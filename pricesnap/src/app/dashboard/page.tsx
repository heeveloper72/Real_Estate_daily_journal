export const dynamic = 'force-dynamic'

import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import SnapshotList from '@/components/dashboard/SnapshotList'
import AccuracyStats from '@/components/dashboard/AccuracyStats'
import AlertSettings from '@/components/dashboard/AlertSettings'
import type { Snapshot, Memo, Property } from '@/types'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  // 프로필
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  // 내 스냅샷 (최신순, 최대 100개)
  const { data: snapshots } = await supabase
    .from('snapshots')
    .select('*, property:properties(*), memo:memos(*)')
    .eq('user_id', user.id)
    .order('viewed_at', { ascending: false })
    .limit(100)

  // 각 스냅샷에 대해 해당 부동산의 최신 실거래가 조회
  const propertyIds = [...new Set((snapshots ?? []).map(s => s.property_id))]

  const latestPriceMap: Record<number, number> = {}
  if (propertyIds.length > 0) {
    const { data: latestPrices } = await supabase
      .from('price_history')
      .select('property_id, price, deal_date')
      .in('property_id', propertyIds)
      .order('deal_date', { ascending: false })

    if (latestPrices) {
      const seen = new Set<number>()
      for (const p of latestPrices) {
        if (!seen.has(p.property_id)) {
          seen.add(p.property_id)
          latestPriceMap[p.property_id] = p.price
        }
      }
    }
  }

  const snapshotsWithDetails = (snapshots ?? []).map(s => ({
    ...s,
    property: Array.isArray(s.property) ? s.property[0] : s.property,
    memo: Array.isArray(s.memo) ? s.memo[0] ?? null : s.memo,
    latestPrice: latestPriceMap[s.property_id] ?? null,
  }))

  const alertThreshold = profile?.alert_threshold ?? 10

  return (
    <div className="min-h-screen bg-slate-50">
      {/* 헤더 */}
      <header className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/" className="text-slate-500 hover:text-slate-900 text-sm">
            ← 지도로
          </Link>
          <span className="font-bold text-slate-900">내 스냅샷</span>
        </div>
        <span className="text-xs text-slate-400">{user.email}</span>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {/* 스냅샷 목록 */}
        <section>
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            기록된 부동산 ({snapshotsWithDetails.length}개)
          </h2>
          <SnapshotList
            snapshots={snapshotsWithDetails as Parameters<typeof SnapshotList>[0]['snapshots']}
            alertThreshold={alertThreshold}
          />
        </section>

        {/* 판단 정확도 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">📊 내 판단 정확도</CardTitle>
          </CardHeader>
          <CardContent>
            <AccuracyStats
              snapshots={snapshotsWithDetails as Parameters<typeof AccuracyStats>[0]['snapshots']}
            />
          </CardContent>
        </Card>

        {/* 알림 설정 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">🔔 이메일 알림 설정</CardTitle>
          </CardHeader>
          <CardContent>
            {profile ? (
              <AlertSettings
                userId={user.id}
                alertThreshold={profile.alert_threshold}
                alertEnabled={profile.alert_enabled}
              />
            ) : (
              <p className="text-sm text-slate-500">프로필 정보를 불러올 수 없습니다.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
