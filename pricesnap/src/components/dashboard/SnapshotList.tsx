'use client'

import { useRouter } from 'next/navigation'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import type { Snapshot, Memo, Property, Verdict } from '@/types'
import { formatPrice, formatChangeRate } from '@/lib/utils'
import { VERDICT_LABELS } from '@/types'

interface SnapshotWithDetails extends Snapshot {
  property: Property
  memo?: Memo | null
  latestPrice?: number | null
}

interface Props {
  snapshots: SnapshotWithDetails[]
  alertThreshold: number
}

export default function SnapshotList({ snapshots, alertThreshold }: Props) {
  const router = useRouter()

  if (snapshots.length === 0) {
    return (
      <div className="text-center py-12 text-slate-500">
        <p className="text-lg mb-2">아직 기록된 스냅샷이 없습니다</p>
        <p className="text-sm">지도에서 부동산 상세 페이지를 열면 가격이 자동 기록됩니다.</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {snapshots.map(snap => {
        const changeRate = snap.latestPrice && snap.price_at_view
          ? ((snap.latestPrice - snap.price_at_view) / snap.price_at_view) * 100
          : null
        const isAlert = changeRate !== null && changeRate >= alertThreshold
        const verdict = snap.memo?.verdict as Verdict | undefined

        return (
          <div
            key={snap.id}
            onClick={() => router.push(`/property/${snap.property_id}`)}
            className={`bg-white rounded-xl border p-4 cursor-pointer hover:shadow-md transition-shadow ${
              isAlert ? 'border-red-200 bg-red-50' : 'border-slate-200'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-900 truncate">{snap.property?.name}</p>
                <p className="text-xs text-slate-500 truncate">{snap.property?.address}</p>
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-sm text-slate-600">
                    기록: <span className="font-medium">{formatPrice(snap.price_at_view)}</span>
                  </span>
                  <span className="text-xs text-slate-400">
                    {new Date(snap.viewed_at).toLocaleDateString('ko-KR')}
                  </span>
                </div>
                {verdict && (
                  <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                    verdict === 'cheap' ? 'bg-green-100 text-green-700' :
                    verdict === 'fair' ? 'bg-blue-100 text-blue-700' :
                    'bg-red-100 text-red-700'
                  }`}>
                    {VERDICT_LABELS[verdict]}
                  </span>
                )}
              </div>
              <div className="text-right flex-shrink-0">
                {snap.latestPrice && (
                  <p className="text-sm text-slate-700 font-medium">
                    현재 {formatPrice(snap.latestPrice)}
                  </p>
                )}
                {changeRate !== null && (
                  <p className={`text-sm font-bold mt-0.5 ${
                    isAlert ? 'text-red-600' : changeRate >= 0 ? 'text-orange-500' : 'text-blue-600'
                  }`}>
                    {formatChangeRate(changeRate)}
                    {isAlert && ' 🔔'}
                  </p>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
