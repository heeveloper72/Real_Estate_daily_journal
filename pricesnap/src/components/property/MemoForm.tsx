'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/components/ui/toast'
import { PRESET_TAGS, VERDICT_LABELS, type Verdict } from '@/types'
import { cn } from '@/lib/utils'

interface Props {
  snapshotId: number
  existingMemo?: {
    verdict: Verdict | null
    reason: string | null
    tags: string[] | null
  } | null
  onSaved?: () => void
}

export default function MemoForm({ snapshotId, existingMemo, onSaved }: Props) {
  const { toast } = useToast()
  const [verdict, setVerdict] = useState<Verdict | null>(existingMemo?.verdict ?? null)
  const [reason, setReason] = useState(existingMemo?.reason ?? '')
  const [tags, setTags] = useState<string[]>(existingMemo?.tags ?? [])
  const [saving, setSaving] = useState(false)

  function toggleTag(tag: string) {
    setTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag])
  }

  async function handleSave() {
    setSaving(true)
    const supabase = createClient()
    try {
      const { error } = await supabase
        .from('memos')
        .upsert({
          snapshot_id: snapshotId,
          verdict,
          reason: reason.trim() || null,
          tags: tags.length > 0 ? tags : null,
        }, { onConflict: 'snapshot_id' })

      if (error) throw error
      toast({ title: '메모 저장 완료 ✓' })
      onSaved?.()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '저장 실패'
      toast({ title: '오류', description: msg, variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* verdict 선택 */}
      <div>
        <p className="text-sm font-medium text-slate-700 mb-2">현재 시세 판단</p>
        <div className="flex gap-2">
          {(['cheap', 'fair', 'expensive'] as Verdict[]).map(v => (
            <button
              key={v}
              type="button"
              onClick={() => setVerdict(v)}
              className={cn(
                'flex-1 py-2 rounded-lg border text-sm font-medium transition-colors',
                verdict === v
                  ? v === 'cheap'
                    ? 'bg-green-600 border-green-600 text-white'
                    : v === 'fair'
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-red-600 border-red-600 text-white'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              )}
            >
              {VERDICT_LABELS[v]}
            </button>
          ))}
        </div>
      </div>

      {/* 태그 */}
      <div>
        <p className="text-sm font-medium text-slate-700 mb-2">태그</p>
        <div className="flex flex-wrap gap-2">
          {PRESET_TAGS.map(tag => (
            <button
              key={tag}
              type="button"
              onClick={() => toggleTag(tag)}
              className={cn(
                'px-3 py-1 rounded-full border text-xs font-medium transition-colors',
                tags.includes(tag)
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              )}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {/* 판단 근거 */}
      <div>
        <p className="text-sm font-medium text-slate-700 mb-2">판단 근거</p>
        <Textarea
          placeholder="판단 근거를 기록하세요 (예: 인근 신축 대비 저평가, 학군 프리미엄 기대...)"
          value={reason}
          onChange={e => setReason(e.target.value)}
          rows={3}
        />
      </div>

      <Button onClick={handleSave} disabled={saving} className="w-full">
        {saving ? '저장 중...' : '메모 저장'}
      </Button>
    </div>
  )
}
