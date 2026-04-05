import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { fetchMolitTransactions } from '@/lib/molit-api'
import { sleep, getYearMonth, getPrevYearMonth } from '@/lib/utils'

function authCheck(request: Request): boolean {
  const auth = request.headers.get('authorization')
  return auth === `Bearer ${process.env.CRON_SECRET}`
}

export async function GET(request: Request) {
  if (!authCheck(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const supabase = await createServiceClient()

    // properties 테이블에서 고유 dong_code 목록 조회
    const { data: rows, error: dongErr } = await supabase
      .from('properties')
      .select('dong_code, id, name')

    if (dongErr) throw dongErr
    if (!rows || rows.length === 0) {
      return NextResponse.json({ message: 'No properties found' })
    }

    // 고유 dong_code
    const dongCodes = [...new Set(rows.map(r => r.dong_code))]
    const months = [getYearMonth(), getPrevYearMonth(1)]

    let totalInserted = 0
    let totalErrors = 0

    for (const dongCode of dongCodes) {
      for (const yearMonth of months) {
        try {
          const transactions = await fetchMolitTransactions(dongCode, yearMonth)
          await sleep(500)

          for (const tx of transactions) {
            // 단지명으로 property 매핑
            const property = rows.find(
              r => r.dong_code === dongCode &&
                   r.name.replace(/\s/g, '') === tx.aptName.replace(/\s/g, '')
            )
            if (!property) continue

            const { error: insertErr } = await supabase
              .from('price_history')
              .upsert(
                {
                  property_id: property.id,
                  deal_date: tx.dealDate,
                  area: tx.area,
                  price: tx.price,
                  floor: tx.floor || null,
                  trade_type: 'sale',
                },
                { onConflict: 'property_id,deal_date,area,floor,price', ignoreDuplicates: true }
              )

            if (insertErr && insertErr.code !== '23505') {
              totalErrors++
            } else {
              totalInserted++
            }
          }
        } catch (err) {
          totalErrors++
          console.error(`Error fetching ${dongCode} ${yearMonth}:`, err)
        }
      }
    }

    return NextResponse.json({
      success: true,
      dongCodesProcessed: dongCodes.length,
      totalInserted,
      totalErrors,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
