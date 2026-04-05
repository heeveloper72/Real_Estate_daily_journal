import type { Snapshot, Memo, Verdict } from '@/types'

interface SnapshotWithMemo extends Snapshot {
  memo?: Memo | null
  latestPrice?: number | null
}

interface Props {
  snapshots: SnapshotWithMemo[]
}

interface Stat {
  label: string
  correct: number
  total: number
}

export default function AccuracyStats({ snapshots: snaps }: Props) {
  const withVerdict = snaps.filter(s => s.memo?.verdict && s.latestPrice)

  const stats: Record<Verdict, Stat> = {
    cheap: { label: '"싸다" → 실제 상승', correct: 0, total: 0 },
    fair: { label: '"적정" → 소폭 변동', correct: 0, total: 0 },
    expensive: { label: '"비싸다" → 실제 하락', correct: 0, total: 0 },
  }

  for (const s of withVerdict) {
    const v = s.memo!.verdict as Verdict
    if (!stats[v]) continue
    stats[v].total++
    const rate = ((s.latestPrice! - s.price_at_view) / s.price_at_view) * 100
    if (v === 'cheap' && rate > 0) stats[v].correct++
    if (v === 'fair' && Math.abs(rate) <= 5) stats[v].correct++
    if (v === 'expensive' && rate < 0) stats[v].correct++
  }

  if (withVerdict.length === 0) {
    return (
      <p className="text-sm text-slate-500 text-center py-4">
        판단 메모가 있는 스냅샷이 없습니다.
      </p>
    )
  }

  return (
    <div className="space-y-3">
      {(Object.values(stats) as Stat[]).map(stat => {
        const pct = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : null
        return (
          <div key={stat.label}>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-700">{stat.label}</span>
              <span className="font-medium text-slate-900">
                {pct !== null ? `${pct}%` : '데이터 없음'}
                {stat.total > 0 && (
                  <span className="text-slate-400 font-normal ml-1">({stat.correct}/{stat.total})</span>
                )}
              </span>
            </div>
            {pct !== null && (
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-slate-900 rounded-full transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
