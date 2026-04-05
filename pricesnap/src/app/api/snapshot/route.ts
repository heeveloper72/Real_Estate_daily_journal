import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { propertyId, priceAtView, area } = await request.json()

    if (!propertyId || !priceAtView) {
      return NextResponse.json({ error: 'propertyId and priceAtView are required' }, { status: 400 })
    }

    // upsert: 오늘 같은 부동산 중복 방지 (unique index: user_id, property_id, viewed_at::date)
    const { data: snapshot, error } = await supabase
      .from('snapshots')
      .upsert(
        {
          user_id: user.id,
          property_id: propertyId,
          price_at_view: priceAtView,
          area: area ?? null,
          viewed_at: new Date().toISOString(),
        },
        {
          onConflict: 'user_id,property_id',
          ignoreDuplicates: true,
        }
      )
      .select()
      .maybeSingle()

    if (error) {
      // 중복 (unique violation) 은 정상 처리
      if (error.code === '23505') {
        return NextResponse.json({ message: 'already exists today' }, { status: 200 })
      }
      throw error
    }

    return NextResponse.json({ snapshot })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
