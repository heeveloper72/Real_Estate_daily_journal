import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { sendPriceAlert } from '@/lib/resend'
import type { Verdict } from '@/types'

function authCheck(request: Request): boolean {
  const auth = request.headers.get('authorization')
  return auth === `Bearer ${process.env.CRON_SECRET}`
}

const DAILY_EMAIL_LIMIT = 100

export async function GET(request: Request) {
  if (!authCheck(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const supabase = await createServiceClient()
    const today = new Date().toISOString().split('T')[0]

    // 오늘 발송된 이메일 수 확인
    const { count: sentToday } = await supabase
      .from('alert_history')
      .select('*', { count: 'exact', head: true })
      .gte('sent_at', `${today}T00:00:00`)

    if ((sentToday ?? 0) >= DAILY_EMAIL_LIMIT) {
      return NextResponse.json({ message: 'Daily email limit reached', sentToday })
    }

    let remaining = DAILY_EMAIL_LIMIT - (sentToday ?? 0)

    // 알림 활성화된 모든 사용자 조회
    const { data: profiles, error: profilesErr } = await supabase
      .from('profiles')
      .select('id, email, alert_threshold, alert_enabled')
      .eq('alert_enabled', true)

    if (profilesErr) throw profilesErr
    if (!profiles || profiles.length === 0) {
      return NextResponse.json({ message: 'No users with alerts enabled' })
    }

    let totalAlertsSent = 0
    let totalChecked = 0

    for (const profile of profiles) {
      if (remaining <= 0) break

      // 사용자의 최신 스냅샷들 (property당 1개만)
      const { data: snapshots } = await supabase
        .from('snapshots')
        .select('id, property_id, price_at_view, area, viewed_at, property:properties(id, name, address), memo:memos(*)')
        .eq('user_id', profile.id)
        .order('viewed_at', { ascending: false })
        .limit(50)

      if (!snapshots) continue

      // property당 최신 스냅샷만 사용
      const latestByProperty = new Map<number, typeof snapshots[0]>()
      for (const snap of snapshots) {
        if (!latestByProperty.has(snap.property_id)) {
          latestByProperty.set(snap.property_id, snap)
        }
      }

      for (const [, snap] of latestByProperty) {
        if (remaining <= 0) break
        totalChecked++

        // 해당 부동산 최신 실거래가
        const { data: latestPH } = await supabase
          .from('price_history')
          .select('price')
          .eq('property_id', snap.property_id)
          .order('deal_date', { ascending: false })
          .limit(1)
          .single()

        if (!latestPH) continue

        const changeRate = ((latestPH.price - snap.price_at_view) / snap.price_at_view) * 100

        if (changeRate < profile.alert_threshold) continue

        // 이미 이 스냅샷에 대해 알림 보냈는지 확인
        const { count: alreadySent } = await supabase
          .from('alert_history')
          .select('*', { count: 'exact', head: true })
          .eq('snapshot_id', snap.id)
          .gte('base_price', snap.price_at_view * 0.99) // 거의 동일한 기준가

        if ((alreadySent ?? 0) > 0) continue

        // alert_history INSERT
        await supabase.from('alert_history').insert({
          user_id: profile.id,
          snapshot_id: snap.id,
          threshold: profile.alert_threshold,
          base_price: snap.price_at_view,
          current_price: latestPH.price,
          change_rate: changeRate,
        })

        // 이메일 발송
        const property = Array.isArray(snap.property) ? snap.property[0] : snap.property
        const memo = Array.isArray(snap.memo) ? snap.memo[0] : snap.memo

        try {
          await sendPriceAlert({
            to: profile.email,
            propertyName: property?.name ?? `부동산 #${snap.property_id}`,
            propertyId: snap.property_id,
            area: snap.area ?? 0,
            viewedAt: snap.viewed_at,
            basePrice: snap.price_at_view,
            currentPrice: latestPH.price,
            changeRate,
            verdict: (memo?.verdict as Verdict) ?? null,
            reason: memo?.reason ?? null,
          })
          totalAlertsSent++
          remaining--
        } catch (emailErr) {
          console.error('Email send failed:', emailErr)
        }
      }
    }

    return NextResponse.json({
      success: true,
      usersChecked: profiles.length,
      snapshotsChecked: totalChecked,
      alertsSent: totalAlertsSent,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
