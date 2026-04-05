'use client'

import { useEffect, useState } from 'react'
import { useToast } from '@/components/ui/toast'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import MemoForm from './MemoForm'
import PriceChart from './PriceChart'
import type { Property, PriceHistory, Snapshot, Memo, Verdict } from '@/types'
import { formatPrice, formatChangeRate } from '@/lib/utils'
import { VERDICT_LABELS } from '@/types'

interface Props {
  property: Property
  priceHistory: PriceHistory[]
  existingSnapshots: (Snapshot & { memo?: Memo | null })[]
  latestPrice: number | null
  selectedArea: number | null
}

export default function PropertyDetailClient({
  property,
  priceHistory,
  existingSnapshots,
  latestPrice,
  selectedArea,
}: Props) {
  const { toast } = useToast()
  const [snapshotSaved, setSnapshotSaved] = useState(false)
  const [currentSnapshotId, setCurrentSnapshotId] = useState<number | null>(null)
  const [snapshots, setSnapshots] = useState(existingSnapshots)

  // 오늘 이미 스냅샷이 있는지 확인
  const today = new Date().toISOString().split('T')[0]
  const todaySnapshot = snapshots.find(s => s.viewed_at.startsWith(today))

  useEffect(() => {
    if (todaySnapshot) {
      setCurrentSnapshotId(todaySnapshot.id)
      setSnapshotSaved(true)
      return
    }

    if (!latestPrice) return

    // 자동 스냅샷 저장
    fetch('/api/snapshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        propertyId: property.id,
        priceAtView: latestPrice,
        area: selectedArea,
      }),
    })
      .then(r => r.json())
      .then(data => {
        if (data.snapshot) {
          setCurrentSnapshotId(data.snapshot.id)
          setSnapshotSaved(true)
          setSnapshots(prev => [data.snapshot, ...prev])
          toast({ title: '가격 기록됨 ✓', description: formatPrice(latestPrice) })
        }
      })
      .catch(() => {
        // 미로그인 또는 오류 시 무시
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 평형별 그룹
  const areas = [...new Set(priceHistory.map(h => h.area))].sort((a, b) => a - b)

  const verdictColors: Record<Verdict, string> = {
    cheap: 'bg-green-100 text-green-800',
    fair: 'bg-blue-100 text-blue-800',
    expensive: 'bg-red-100 text-red-800',
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
      {/* 단지 기본 정보 */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="text-xl">{property.name}</CardTitle>
              <p className="text-sm text-slate-500 mt-1">{property.address}</p>
            </div>
            {latestPrice && (
              <div className="text-right">
                <p className="text-xs text-slate-500">최근 시세</p>
                <p className="text-lg font-bold text-slate-900">{formatPrice(latestPrice)}</p>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex gap-4 text-sm text-slate-600">
            {property.built_year && <span>건축 {property.built_year}년</span>}
            {property.total_units && <span>{property.total_units.toLocaleString()}세대</span>}
            <span>{property.type === 'apartment' ? '아파트' : property.type}</span>
          </div>
        </CardContent>
      </Card>

      {/* 시세 추이 차트 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">실거래가 추이</CardTitle>
        </CardHeader>
        <CardContent>
          <PriceChart priceHistory={priceHistory} area={selectedArea ?? undefined} />
        </CardContent>
      </Card>

      {/* 최근 실거래 목록 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">최근 실거래</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {priceHistory.slice(0, 20).map(h => (
              <div key={h.id} className="flex items-center justify-between text-sm py-1">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">{h.deal_date.slice(0, 7)}</span>
                  <span className="text-slate-700">{h.area}㎡</span>
                  <span className="text-slate-500">{h.floor}층</span>
                </div>
                <span className="font-medium">{formatPrice(h.price)}</span>
              </div>
            ))}
            {priceHistory.length === 0 && (
              <p className="text-sm text-slate-500 text-center py-2">거래 내역이 없습니다.</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 메모 섹션 */}
      {snapshotSaved && currentSnapshotId && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">📝 내 판단 메모</CardTitle>
          </CardHeader>
          <CardContent>
            <MemoForm
              snapshotId={currentSnapshotId}
              existingMemo={todaySnapshot?.memo ?? null}
            />
          </CardContent>
        </Card>
      )}

      {!snapshotSaved && !latestPrice && (
        <Card>
          <CardContent className="py-4">
            <p className="text-sm text-slate-500 text-center">
              실거래 데이터가 없어 스냅샷을 기록할 수 없습니다.
            </p>
          </CardContent>
        </Card>
      )}

      {/* 과거 열람 이력 */}
      {snapshots.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">내 열람 이력</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {snapshots.map((snap, idx) => {
              const changeRate = latestPrice && snap.price_at_view
                ? ((latestPrice - snap.price_at_view) / snap.price_at_view) * 100
                : null

              return (
                <div key={snap.id}>
                  {idx > 0 && <Separator className="mb-3" />}
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm text-slate-500">
                        {new Date(snap.viewed_at).toLocaleDateString('ko-KR')}
                      </p>
                      <p className="font-medium">{formatPrice(snap.price_at_view)}</p>
                      {snap.memo?.verdict && (
                        <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-medium ${verdictColors[snap.memo.verdict as Verdict]}`}>
                          {VERDICT_LABELS[snap.memo.verdict as Verdict]}
                        </span>
                      )}
                      {snap.memo?.reason && (
                        <p className="text-xs text-slate-500 mt-1">{snap.memo.reason}</p>
                      )}
                    </div>
                    {changeRate !== null && (
                      <div className={`text-sm font-bold ${changeRate >= 0 ? 'text-red-600' : 'text-blue-600'}`}>
                        {formatChangeRate(changeRate)}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
