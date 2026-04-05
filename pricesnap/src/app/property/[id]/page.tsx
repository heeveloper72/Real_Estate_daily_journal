export const dynamic = 'force-dynamic'

import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import PropertyDetailClient from '@/components/property/PropertyDetailClient'
import type { Property, PriceHistory, Snapshot, Memo } from '@/types'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function PropertyPage({ params }: PageProps) {
  const { id } = await params
  const propertyId = parseInt(id, 10)
  if (isNaN(propertyId)) notFound()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // 단지 정보
  const { data: property } = await supabase
    .from('properties')
    .select('*')
    .eq('id', propertyId)
    .single()

  if (!property) notFound()

  // 최근 5년 실거래가 (최신순 100건)
  const fiveYearsAgo = new Date()
  fiveYearsAgo.setFullYear(fiveYearsAgo.getFullYear() - 5)
  const { data: priceHistory } = await supabase
    .from('price_history')
    .select('*')
    .eq('property_id', propertyId)
    .gte('deal_date', fiveYearsAgo.toISOString().split('T')[0])
    .order('deal_date', { ascending: false })
    .limit(100)

  // 최신 실거래가 (대표 시세)
  const latestPrice = priceHistory && priceHistory.length > 0
    ? priceHistory[0].price
    : null

  // 내 스냅샷 이력 (로그인 시)
  let existingSnapshots: (Snapshot & { memo?: Memo | null })[] = []
  if (user) {
    const { data: snaps } = await supabase
      .from('snapshots')
      .select('*, memo:memos(*)')
      .eq('user_id', user.id)
      .eq('property_id', propertyId)
      .order('viewed_at', { ascending: false })
      .limit(20)

    if (snaps) {
      existingSnapshots = snaps.map(s => ({
        ...s,
        memo: Array.isArray(s.memo) ? s.memo[0] ?? null : s.memo,
      }))
    }
  }

  // 가장 많이 거래된 평형
  const areaCounts: Record<number, number> = {}
  for (const h of (priceHistory ?? [])) {
    areaCounts[h.area] = (areaCounts[h.area] ?? 0) + 1
  }
  const selectedArea = Object.entries(areaCounts)
    .sort(([, a], [, b]) => b - a)[0]?.[0]
  const selectedAreaNum = selectedArea ? parseFloat(selectedArea) : null

  return (
    <div className="min-h-screen bg-slate-50">
      {/* 상단 네비 */}
      <header className="bg-white border-b border-slate-200 px-4 py-3 flex items-center gap-3">
        <Link href="/" className="text-slate-500 hover:text-slate-900 text-sm">
          ← 지도로
        </Link>
        <span className="text-slate-300">|</span>
        <span className="font-semibold text-slate-900 truncate">{(property as Property).name}</span>
      </header>

      <PropertyDetailClient
        property={property as Property}
        priceHistory={(priceHistory ?? []) as PriceHistory[]}
        existingSnapshots={existingSnapshots}
        latestPrice={latestPrice}
        selectedArea={selectedAreaNum}
      />
    </div>
  )
}
