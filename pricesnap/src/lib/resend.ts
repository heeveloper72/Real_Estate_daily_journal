import { Resend } from 'resend'
import { formatPrice, formatChangeRate } from './utils'
import { VERDICT_LABELS, type Verdict } from '@/types'

function getResend() {
  return new Resend(process.env.RESEND_API_KEY!)
}

interface AlertEmailParams {
  to: string
  propertyName: string
  propertyId: number
  area: number
  viewedAt: string
  basePrice: number
  currentPrice: number
  changeRate: number
  verdict: Verdict | null
  reason: string | null
}

function buildAlertHtml(p: AlertEmailParams): string {
  const verdictText = p.verdict ? VERDICT_LABELS[p.verdict] : '기록 없음'
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://your-app.vercel.app'

  return `
<!DOCTYPE html>
<html lang="ko">
<head><meta charset="UTF-8"><title>PriceSnap 알림</title></head>
<body style="font-family: sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a;">
  <h2 style="color: #ef4444; margin-bottom: 4px;">📈 시세 상승 알림</h2>
  <p style="color: #64748b; margin-top: 0;">[PriceSnap]</p>

  <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin: 16px 0;">
    <h3 style="margin: 0 0 8px;">${p.propertyName}</h3>
    <p style="margin: 4px 0; color: #64748b;">전용 ${p.area}㎡</p>
  </div>

  <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
    <tr>
      <td style="padding: 8px 0; color: #64748b; width: 40%;">기록 시점</td>
      <td style="padding: 8px 0; font-weight: 500;">${new Date(p.viewedAt).toLocaleDateString('ko-KR')}</td>
    </tr>
    <tr>
      <td style="padding: 8px 0; color: #64748b;">기록 가격</td>
      <td style="padding: 8px 0; font-weight: 500;">${formatPrice(p.basePrice)}</td>
    </tr>
    <tr>
      <td style="padding: 8px 0; color: #64748b;">현재 시세</td>
      <td style="padding: 8px 0; font-weight: 500; color: #ef4444;">${formatPrice(p.currentPrice)}</td>
    </tr>
    <tr>
      <td style="padding: 8px 0; color: #64748b;">변동률</td>
      <td style="padding: 8px 0; font-weight: 700; color: #ef4444;">${formatChangeRate(p.changeRate)} ▲</td>
    </tr>
    <tr>
      <td style="padding: 8px 0; color: #64748b;">당시 판단</td>
      <td style="padding: 8px 0;">${verdictText}${p.reason ? ` — ${p.reason}` : ''}</td>
    </tr>
  </table>

  <a href="${appUrl}/property/${p.propertyId}"
     style="display: inline-block; background: #0f172a; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-size: 14px; margin-top: 8px;">
    자세히 보기 →
  </a>

  <p style="margin-top: 24px; font-size: 12px; color: #94a3b8;">
    이 알림은 PriceSnap에서 발송되었습니다. 알림을 끄려면 대시보드에서 설정을 변경하세요.
  </p>
</body>
</html>
`
}

export async function sendPriceAlert(params: AlertEmailParams): Promise<void> {
  const subject = `[PriceSnap] ${params.propertyName} 시세가 ${formatChangeRate(params.changeRate)} 상승했습니다`

  await getResend().emails.send({
    from: process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev',
    to: params.to,
    subject,
    html: buildAlertHtml(params),
  })
}
