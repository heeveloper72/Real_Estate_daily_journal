/**
 * 초기 데이터 시딩 스크립트
 * 실행: npx tsx scripts/seed.ts
 *
 * 국토부 실거래가 API에서 분당구/강남구 최근 6개월 데이터를 수집하고
 * Supabase의 properties, price_history 테이블에 저장합니다.
 */

import { createClient } from '@supabase/supabase-js'
import { XMLParser } from 'fast-xml-parser'

// 환경변수 로드 (dotenv 사용)
import { config } from 'dotenv'
import { resolve } from 'path'
config({ path: resolve(process.cwd(), '.env.local') })

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!
const MOLIT_API_KEY = process.env.MOLIT_API_KEY!
const KAKAO_REST_KEY = process.env.KAKAO_REST_API_KEY || ''

const supabase = createClient(SUPABASE_URL, SERVICE_KEY)
const parser = new XMLParser({ ignoreAttributes: false, parseTagValue: true })

// 시딩 대상 지역 (5자리 법정동코드)
const TARGET_DONG_CODES = [
  '41135', // 경기 성남시 분당구
  '11680', // 서울 강남구
  '11650', // 서울 서초구
  '11710', // 서울 송파구
]

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function getYearMonths(monthsBack: number): string[] {
  const months: string[] = []
  const now = new Date()
  for (let i = 0; i < monthsBack; i++) {
    const d = new Date(now)
    d.setMonth(d.getMonth() - i)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    months.push(`${y}${m}`)
  }
  return months
}

async function fetchMolit(dongCode: string, yearMonth: string) {
  const url = new URL(
    'http://openapi.molit.go.kr/OpenAPI_ToolInstallPackage/service/rest/RTMSOBJSvc/getRTMSDataSvcAptTradeDev'
  )
  url.searchParams.set('serviceKey', MOLIT_API_KEY)
  url.searchParams.set('LAWD_CD', dongCode)
  url.searchParams.set('DEAL_YMD', yearMonth)
  url.searchParams.set('numOfRows', '100')
  url.searchParams.set('pageNo', '1')

  const res = await fetch(url.toString())
  const xml = await res.text()
  const parsed = parser.parse(xml)

  const items = parsed?.response?.body?.items?.item
  if (!items) return []
  return Array.isArray(items) ? items : [items]
}

async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  if (!KAKAO_REST_KEY) return null

  try {
    const url = `https://dapi.kakao.com/v2/local/search/address.json?query=${encodeURIComponent(address)}`
    const res = await fetch(url, {
      headers: { Authorization: `KakaoAK ${KAKAO_REST_KEY}` }
    })
    const data = await res.json()
    const doc = data.documents?.[0]
    if (!doc) return null
    return { lat: parseFloat(doc.y), lng: parseFloat(doc.x) }
  } catch {
    return null
  }
}

async function seed() {
  console.log('🌱 PriceSnap 데이터 시딩 시작')
  console.log('대상 지역:', TARGET_DONG_CODES.join(', '))

  const months = getYearMonths(6)
  console.log('대상 기간:', months[months.length - 1], '~', months[0])

  // 단지별로 정보 수집 (dongCode + aptName)
  const propertiesMap = new Map<string, {
    name: string
    dongCode: string
    buildYear: number
    address: string
    transactions: Array<{ dealDate: string; area: number; price: number; floor: number }>
  }>()

  for (const dongCode of TARGET_DONG_CODES) {
    for (const yearMonth of months) {
      console.log(`  📡 ${dongCode} / ${yearMonth} 수집 중...`)
      try {
        const items = await fetchMolit(dongCode, yearMonth)
        for (const item of items) {
          const aptName = String(item['아파트']).trim()
          const key = `${dongCode}:${aptName}`

          const priceStr = String(item['거래금액']).replace(/,/g, '').trim()
          const year = String(item['년']).trim()
          const month = String(item['월']).trim().padStart(2, '0')
          const day = String(item['일']).trim().padStart(2, '0')
          const jibun = String(item['지번'] || '').trim()
          const sigungu = String(item['시군구'] || '').trim()

          if (!propertiesMap.has(key)) {
            propertiesMap.set(key, {
              name: aptName,
              dongCode,
              buildYear: parseInt(String(item['건축년도'])) || 0,
              address: `${sigungu} ${jibun}`.trim(),
              transactions: [],
            })
          }

          propertiesMap.get(key)!.transactions.push({
            dealDate: `${year}-${month}-${day}`,
            area: parseFloat(String(item['전용면적'])),
            price: parseInt(priceStr, 10),
            floor: parseInt(String(item['층']), 10) || 0,
          })
        }
        await sleep(300)
      } catch (err) {
        console.error(`  ❌ ${dongCode} ${yearMonth}:`, err)
      }
    }
  }

  console.log(`\n발견된 단지: ${propertiesMap.size}개`)

  let insertedProperties = 0
  let insertedHistory = 0

  for (const [, prop] of propertiesMap) {
    // geocoding (주소 → 위경도)
    let lat: number | null = null
    let lng: number | null = null
    if (prop.address && KAKAO_REST_KEY) {
      const coords = await geocodeAddress(prop.address)
      if (coords) { lat = coords.lat; lng = coords.lng }
      await sleep(100)
    }

    // properties upsert
    const { data: inserted, error: propErr } = await supabase
      .from('properties')
      .upsert(
        {
          name: prop.name,
          address: prop.address,
          dong_code: prop.dongCode,
          type: 'apartment',
          built_year: prop.buildYear || null,
          lat,
          lng,
        },
        { onConflict: 'name,dong_code' }
      )
      .select('id')
      .single()

    if (propErr) {
      console.error(`  ❌ 단지 저장 실패 (${prop.name}):`, propErr.message)
      continue
    }
    insertedProperties++

    // price_history bulk insert
    const historyRows = prop.transactions.map(tx => ({
      property_id: inserted.id,
      deal_date: tx.dealDate,
      area: tx.area,
      price: tx.price,
      floor: tx.floor || null,
      trade_type: 'sale',
    }))

    const { error: histErr } = await supabase
      .from('price_history')
      .upsert(historyRows, {
        onConflict: 'property_id,deal_date,area,floor,price',
        ignoreDuplicates: true,
      })

    if (!histErr) insertedHistory += historyRows.length
  }

  console.log(`\n✅ 시딩 완료`)
  console.log(`  단지: ${insertedProperties}개`)
  console.log(`  실거래: ${insertedHistory}건`)
}

seed().catch(err => {
  console.error('시딩 실패:', err)
  process.exit(1)
})
