import { NextResponse } from 'next/server'
import {
  FIELD_INSTRUCTIONS,
  FIELDS_JSON_SHAPE,
  normalizeParsedFields,
} from '@/lib/ai-record-parse'
import { requestAiJson } from '@/lib/ai'
import { requireAiUser } from '@/lib/ai-access'

export const maxDuration = 60

function buildPrompt(text: string): string {
  return [
    'あなたは患者が書いた自由な日記文から、体調記録アプリの入力項目を抽出するアシスタントです。',
    '以下は患者が書いた今日の体調の日記です。',
    '---',
    text,
    '---',
    '',
    '日記の内容から、次の項目に当てはまるものがあれば値を埋めてください。書かれていない・判断できない項目はnullにしてください。',
    '項目に当てはまらない内容（具体的な出来事、感情の背景、心配事など）は要約せずそのまま "memo" にまとめてください。',
    '',
    ...FIELD_INSTRUCTIONS,
    '',
    '出力は次のJSON形式のみを返してください（説明文やコードブロックは不要）:',
    `{${FIELDS_JSON_SHAPE}}`,
    '',
    '医学的な診断や治療方針の判断は行わないでください。日記に書かれていないことを推測して埋めないでください。',
  ].join('\n')
}

export async function POST(req: Request) {
  const access = await requireAiUser()
  if (!access.ok) return access.response

  const body = await req.json().catch(() => null)
  const text = typeof body?.text === 'string' ? body.text.trim() : ''
  if (!text) {
    return NextResponse.json({ error: '日記の本文が入力されていません。' }, { status: 400 })
  }

  try {
    const ai = await requestAiJson(buildPrompt(text))
    if (!ai.ok) return NextResponse.json({ error: ai.error }, { status: ai.status })
    if (typeof ai.value !== 'object' || ai.value === null) {
      return NextResponse.json({ error: 'AIの応答を解析できませんでした。' }, { status: 502 })
    }

    const result = normalizeParsedFields(ai.value as Record<string, unknown>)
    return NextResponse.json({ result })
  } catch (e) {
    console.error('AI request failed', e)
    return NextResponse.json({ error: 'AI解析中にエラーが発生しました。' }, { status: 500 })
  }
}
