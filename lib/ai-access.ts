import { NextResponse } from 'next/server'
import { MIN_AGE, canUseAi } from '@/lib/age'
import { profileFromRow } from '@/lib/health'
import { createClient } from '@/lib/supabase/server'

type Access =
  | { ok: true; supabase: Awaited<ReturnType<typeof createClient>>; userId: string }
  | { ok: false; response: NextResponse }

const deny = (error: string, status: number): Access => ({
  ok: false,
  response: NextResponse.json({ error }, { status }),
})

/** AI機能のAPIの入口。ログイン済みで、対象年齢の利用者だけを通す。 */
export async function requireAiUser(): Promise<Access> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return deny('ログインし直してからお試しください。', 401)

  const { data: row, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
  if (error) return deny('基本情報を読み込めませんでした。', 500)
  if (!row || !canUseAi(profileFromRow(row))) return deny(`AI機能は${MIN_AGE}歳以上の方が使えます。`, 403)
  return { ok: true, supabase, userId: user.id }
}
