# PriceSnap — Korean Real Estate Price Tracker

## Stack
- **Frontend**: Next.js 16 App Router | TypeScript | Tailwind CSS
- **UI Components**: Custom shadcn-compatible components in `src/components/ui/`
- **Map**: Kakao Maps JS API (client-only, autoload=false pattern)
- **DB + Auth**: Supabase Free (PostgreSQL + Auth)
- **Email**: Resend Free (100/day limit)
- **Data**: MOLIT (국토교통부) 실거래가 API (XML)
- **Scheduler**: Vercel Cron → `/api/cron/daily` (combines collect + alert)

## Key Conventions
- Server Components by default; `'use client'` only when needed
- Supabase browser client: `@/lib/supabase/client.ts`
- Supabase server client: `@/lib/supabase/server.ts` (uses cookies())
- Supabase service client: `createServiceClient()` from server.ts (for cron jobs)
- All monetary values stored as **integer manwon (만원)**
- `dong_code` is the **5-digit** 법정동코드 (시군구 level) for MOLIT API
- MOLIT API returns XML; parsed with `fast-xml-parser`
- MOLIT 거래금액 has commas — strip before parseInt
- MOLIT API key must be **URL-decoded** in `.env.local`

## Project Structure
```
src/
  app/
    page.tsx              # 메인 지도 (Server Component)
    login/page.tsx        # 로그인/회원가입
    property/[id]/page.tsx # 부동산 상세 (Server + Client)
    dashboard/page.tsx    # 내 스냅샷 대시보드
    api/
      auth/signout/       # 로그아웃
      snapshot/           # POST: 스냅샷 저장
      cron/daily/         # GET: 일일 배치 (collect + alert)
      cron/collect-prices/ # GET: 실거래가 수집
      cron/check-alerts/  # GET: 변동률 체크 + 이메일
  components/
    ui/                   # Button, Input, Card, Badge, Toast...
    map/KakaoMap.tsx      # 카카오맵 클라이언트 컴포넌트
    property/             # PropertyDetailClient, MemoForm, PriceChart
    dashboard/            # SnapshotList, AccuracyStats, AlertSettings
  lib/
    supabase/             # client.ts, server.ts
    molit-api.ts          # 국토부 API 래퍼
    resend.ts             # Resend 이메일 래퍼
    utils.ts              # formatPrice, sleep, cn, etc.
  types/index.ts          # TypeScript 타입 정의
supabase/schema.sql       # DB 스키마 (Supabase SQL Editor에서 실행)
scripts/seed.ts           # 초기 데이터 시딩 (npx tsx scripts/seed.ts)
```

## Environment Variables
See `.env.local.example` for all required keys.

## Free Tier Limits
| Service | Limit | Expected Usage |
|---------|-------|----------------|
| Supabase DB | 500MB | ~50MB |
| Supabase Auth | 50K MAU | 100 users |
| Vercel Cron | 1/day | 1 combined job |
| Kakao Maps | 300K/day | ~3K/day |
| Resend | 100/day, 3K/month | ~300/month |
| MOLIT API | Unlimited | ~500/month |

## Setup Steps
1. Create Supabase project → run `supabase/schema.sql`
2. Get Kakao Maps app key (JavaScript 키 + REST 키)
3. Get MOLIT API key from data.go.kr (decode the URL-encoded key)
4. Get Resend API key + verify sender domain
5. Copy `.env.local.example` → `.env.local` and fill in values
6. Run `npm run dev` to start local development
7. Run `npx tsx scripts/seed.ts` to seed initial data
8. Deploy to Vercel + set environment variables
