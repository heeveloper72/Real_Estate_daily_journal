import { NextResponse } from 'next/server'

/**
 * 일일 통합 Cron 엔드포인트
 * Vercel Hobby 플랜은 cron 1개만 허용하므로,
 * collect-prices → check-alerts 를 순서대로 내부 호출합니다.
 */
export async function GET(request: Request) {
  const auth = request.headers.get('authorization')
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  const headers = { Authorization: `Bearer ${process.env.CRON_SECRET}` }

  const results: Record<string, unknown> = {}

  // 1. 실거래가 수집
  try {
    const collectRes = await fetch(`${baseUrl}/api/cron/collect-prices`, { headers })
    results.collectPrices = await collectRes.json()
  } catch (err) {
    results.collectPrices = { error: String(err) }
  }

  // 2. 알림 체크
  try {
    const alertRes = await fetch(`${baseUrl}/api/cron/check-alerts`, { headers })
    results.checkAlerts = await alertRes.json()
  } catch (err) {
    results.checkAlerts = { error: String(err) }
  }

  return NextResponse.json({ success: true, results })
}
