'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { useToast } from '@/components/ui/toast'

interface Props {
  userId: string
  alertThreshold: number
  alertEnabled: boolean
}

const THRESHOLD_OPTIONS = [5, 10, 15, 20]

export default function AlertSettings({ userId, alertThreshold, alertEnabled }: Props) {
  const { toast } = useToast()
  const [threshold, setThreshold] = useState(alertThreshold)
  const [enabled, setEnabled] = useState(alertEnabled)
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    setSaving(true)
    const supabase = createClient()
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ alert_threshold: threshold, alert_enabled: enabled })
        .eq('id', userId)

      if (error) throw error
      toast({ title: '알림 설정 저장됨 ✓' })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '저장 실패'
      toast({ title: '오류', description: msg, variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* 알림 ON/OFF */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-slate-900">이메일 알림</p>
          <p className="text-xs text-slate-500">시세 변동 시 이메일로 알림을 받습니다</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={() => setEnabled(prev => !prev)}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
            enabled ? 'bg-slate-900' : 'bg-slate-200'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow ${
              enabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* 변동률 임계값 */}
      {enabled && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-900">알림 기준 변동률</p>
          <Select
            value={String(threshold)}
            onChange={e => setThreshold(parseInt(e.target.value))}
            className="w-32"
          >
            {THRESHOLD_OPTIONS.map(opt => (
              <option key={opt} value={opt}>{opt}% 이상</option>
            ))}
          </Select>
          <p className="text-xs text-slate-500">
            스냅샷 기준가 대비 {threshold}% 이상 상승 시 알림
          </p>
        </div>
      )}

      <Button onClick={handleSave} disabled={saving} size="sm">
        {saving ? '저장 중...' : '저장'}
      </Button>
    </div>
  )
}
