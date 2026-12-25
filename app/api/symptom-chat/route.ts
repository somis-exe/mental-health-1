import { NextResponse } from 'next/server'
import { requestAiJson } from '@/lib/ai'
import { requireAiUser } from '@/lib/ai-access'
import { recordFromRow } from '@/lib/health'
import {
  CRISIS_REPLY,
  MAX_HISTORY,
  MAX_MESSAGE_LENGTH,
  buildFacts,
  buildSystemPrompt,
  hasRecentSafetyRecord,
  isSafetyRecordQuestion,
  mentionsCrisis,
  type ChatMessage,
} from '@/lib/symptom-chat'

export const maxDuration = 60

function parseMessages(value: unknown): ChatMessage[] | null {
  if (!Array.isArray(value)) return null
  const messages: ChatMessage[] = []
  for (const m of value.slice(-MAX_HISTORY)) {
    const text = typeof m?.text === 'string' ? m.text.trim() : ''
    if ((m?.role !== 'user' && m?.role !== 'assistant') || !text) return null
    messages.push({ role: m.role, text: text.slice(0, 2000) })
  }
  // 会話履歴は利用者の発言から始める必要がある。
  while (messages[0]?.role === 'assistant') messages.shift()
  return messages.at(-1)?.role === 'user' ? messages : null
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const messages = parseMessages(body?.messages)
  if (!messages) {
    return NextResponse.json({ error: '質問が入力されていません。' }, { status: 400 })
  }
  const question = messages[messages.length - 1].text
  if (question.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json({ error: `質問は${MAX_MESSAGE_LENGTH}文字以内で入力してください。` }, { status: 400 })
  }

  try {
    const access = await requireAiUser()
    if (!access.ok) return access.response
    const { supabase, userId } = access

    // 危険のサインがある発言には、AIの出来に左右されない決まった文と相談窓口を返す。
    // 記録の日数などを振り返る質問には答え、窓口は返事に添える（下のsupport）。
    if (mentionsCrisis(question) && !isSafetyRecordQuestion(question)) {
      return NextResponse.json({ reply: CRISIS_REPLY, support: true })
    }

    const { data: rows, error } = await supabase
      .from('daily_records')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false })
    if (error) {
      console.error('Failed to load records for symptom chat', error)
      return NextResponse.json({ error: '記録を読み込めませんでした。' }, { status: 500 })
    }
    const records = (rows ?? []).map(recordFromRow)

    const ai = await requestAiJson(
      [
        { role: 'system', content: buildSystemPrompt(buildFacts(records)) },
        // 過去の返事も出力と同じJSONの形で渡す。文章のまま渡すと、AIがまねてJSONで答えなくなる。
        ...messages.map((m) => ({
          role: m.role,
          content: m.role === 'assistant' ? JSON.stringify({ reply: m.text, crisis: false }) : m.text,
        })),
      ],
      { maxTokens: 3072 },
    )
    // JSONではなく普通の文章で答えたときは、その文章を返事として使う。
    const plain = !ai.ok && ai.raw && !/[{}]|```/.test(ai.raw) ? ai.raw.trim() : null
    if (!ai.ok && !plain) return NextResponse.json({ error: ai.error }, { status: ai.status })

    const value: { reply?: unknown; crisis?: unknown } | null = ai.ok
      ? (ai.value as { reply?: unknown; crisis?: unknown } | null)
      : { reply: plain }
    const reply = typeof value?.reply === 'string' ? value.reply.replace(/\*\*/g, '').trim() : ''
    if (!reply) {
      return NextResponse.json({ error: 'AIの応答を解析できませんでした。' }, { status: 502 })
    }
    const support =
      value?.crisis === true ||
      // 文章で答えたときは crisis の判定が付かないため、返事の内容からも確かめる。
      (plain !== null && mentionsCrisis(plain)) ||
      messages.some((m) => m.role === 'user' && mentionsCrisis(m.text)) ||
      hasRecentSafetyRecord(records)
    return NextResponse.json({ reply, support })
  } catch (e) {
    console.error('Symptom chat failed', e)
    return NextResponse.json({ error: 'AIとの通信中にエラーが発生しました。' }, { status: 500 })
  }
}
