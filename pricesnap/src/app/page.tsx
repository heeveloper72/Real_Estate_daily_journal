export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import KakaoMap from '@/components/map/KakaoMap'
import type { Property } from '@/types'
import Link from 'next/link'

export default async function HomePage() {
  const supabase = await createClient()

  // 서울 기본 영역의 단지 초기 로드
  const { data: properties } = await supabase
    .from('properties')
    .select('*')
    .gte('lat', 37.4)
    .lte('lat', 37.7)
    .gte('lng', 126.8)
    .lte('lng', 127.2)
    .limit(200)

  const { data: { user } } = await supabase.auth.getUser()

  return (
    <div className="relative h-screen w-screen">
      {/* 상단 헤더 */}
      <header className="absolute top-0 left-0 right-0 z-10 bg-white/90 backdrop-blur-sm border-b border-slate-200 flex items-center justify-between px-4 py-3">
        <Link href="/" className="font-bold text-slate-900 text-lg">
          🏠 PriceSnap
        </Link>
        <nav className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="text-sm text-slate-600 hover:text-slate-900 font-medium"
          >
            내 스냅샷
          </Link>
          <span className="text-xs text-slate-400">{user?.email}</span>
          <form action="/api/auth/signout" method="POST">
            <button
              type="submit"
              className="text-xs text-slate-400 hover:text-slate-700"
            >
              로그아웃
            </button>
          </form>
        </nav>
      </header>

      {/* 지도 영역 */}
      <div className="pt-[57px] h-full">
        <KakaoMap initialProperties={(properties ?? []) as Property[]} />
      </div>
    </div>
  )
}
