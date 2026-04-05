import { XMLParser } from 'fast-xml-parser'

const BASE_URL =
  'http://openapi.molit.go.kr/OpenAPI_ToolInstallPackage/service/rest/RTMSOBJSvc/getRTMSDataSvcAptTradeDev'

export interface MolitTransaction {
  aptName: string
  dealDate: string      // YYYY-MM-DD
  area: number          // 전용면적 (㎡)
  price: number         // 거래금액 (만원)
  floor: number
  dongCode: string      // 5자리
  roadAddress: string
  buildYear: number
}

interface RawItem {
  아파트: string
  '전용면적': number | string
  '거래금액': string
  '년': number | string
  '월': number | string
  '일': number | string
  '층': number | string
  '법정동': string
  '도로명': string
  '건축년도': number | string
}

const parser = new XMLParser({ ignoreAttributes: false, parseTagValue: true })

export async function fetchMolitTransactions(
  dongCode: string,
  yearMonth: string
): Promise<MolitTransaction[]> {
  const url = new URL(BASE_URL)
  url.searchParams.set('serviceKey', process.env.MOLIT_API_KEY!)
  url.searchParams.set('LAWD_CD', dongCode)
  url.searchParams.set('DEAL_YMD', yearMonth)
  url.searchParams.set('numOfRows', '100')
  url.searchParams.set('pageNo', '1')

  const res = await fetch(url.toString(), { cache: 'no-store' })
  if (!res.ok) throw new Error(`MOLIT API error: ${res.status}`)

  const xml = await res.text()
  const parsed = parser.parse(xml)

  const items: RawItem[] = parsed?.response?.body?.items?.item
  if (!items) return []

  const list = Array.isArray(items) ? items : [items]

  return list.map(item => {
    const priceStr = String(item['거래금액']).replace(/,/g, '').trim()
    const year = String(item['년']).trim()
    const month = String(item['월']).trim().padStart(2, '0')
    const day = String(item['일']).trim().padStart(2, '0')

    return {
      aptName: String(item['아파트']).trim(),
      dealDate: `${year}-${month}-${day}`,
      area: parseFloat(String(item['전용면적'])),
      price: parseInt(priceStr, 10),
      floor: parseInt(String(item['층']), 10) || 0,
      dongCode,
      roadAddress: String(item['도로명'] || '').trim(),
      buildYear: parseInt(String(item['건축년도']), 10) || 0,
    }
  })
}
