export interface Profile {
  id: string
  email: string
  full_name: string | null
  alert_threshold: number
  alert_enabled: boolean
  created_at: string
}

export interface Property {
  id: number
  name: string
  address: string
  dong_code: string
  type: string
  built_year: number | null
  total_units: number | null
  lat: number | null
  lng: number | null
  created_at: string
}

export interface PriceHistory {
  id: number
  property_id: number
  deal_date: string
  area: number
  price: number
  floor: number | null
  trade_type: string
  created_at: string
}

export interface Snapshot {
  id: number
  user_id: string
  property_id: number
  viewed_at: string
  price_at_view: number
  area: number | null
  data_source: string
  // joined
  property?: Property
  memo?: Memo | null
}

export interface Memo {
  id: number
  snapshot_id: number
  verdict: 'cheap' | 'fair' | 'expensive' | null
  reason: string | null
  tags: string[] | null
  created_at: string
}

export interface AlertHistory {
  id: number
  user_id: string
  snapshot_id: number
  threshold: number
  base_price: number
  current_price: number
  change_rate: number
  sent_at: string
}

export type Verdict = 'cheap' | 'fair' | 'expensive'

export const VERDICT_LABELS: Record<Verdict, string> = {
  cheap: '싸다',
  fair: '적정',
  expensive: '비싸다',
}

export const PRESET_TAGS = ['재건축', '학군', '교통', '신축', '입지', '공급과잉', '역세권', '대단지']
