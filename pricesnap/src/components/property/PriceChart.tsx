'use client'

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import type { PriceHistory } from '@/types'
import { formatPrice } from '@/lib/utils'

interface Props {
  priceHistory: PriceHistory[]
  area?: number
}

interface YearAvg {
  year: string
  avgPrice: number
  count: number
}

function buildChartData(history: PriceHistory[], area?: number): YearAvg[] {
  const filtered = area
    ? history.filter(h => Math.abs(h.area - area) < 5)
    : history

  const byYear: Record<string, number[]> = {}
  for (const h of filtered) {
    const year = h.deal_date.slice(0, 4)
    if (!byYear[year]) byYear[year] = []
    byYear[year].push(h.price)
  }

  return Object.entries(byYear)
    .map(([year, prices]) => ({
      year,
      avgPrice: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
      count: prices.length,
    }))
    .sort((a, b) => a.year.localeCompare(b.year))
}

export default function PriceChart({ priceHistory, area }: Props) {
  const data = buildChartData(priceHistory, area)

  if (data.length === 0) {
    return <p className="text-sm text-slate-500 py-4 text-center">거래 데이터가 없습니다.</p>
  }

  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={data} margin={{ top: 4, right: 8, left: 8, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
        <XAxis dataKey="year" tick={{ fontSize: 12 }} />
        <YAxis
          tickFormatter={v => `${Math.round(v / 10000)}억`}
          tick={{ fontSize: 11 }}
          width={48}
        />
        <Tooltip
          formatter={(value: unknown) => [formatPrice(Number(value)), '평균 거래가']}
          contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}
        />
        <Line
          type="monotone"
          dataKey="avgPrice"
          stroke="#0f172a"
          strokeWidth={2}
          dot={{ r: 3 }}
          activeDot={{ r: 5 }}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
