import { NextResponse } from 'next/server'
import {
  FIELD_INSTRUCTIONS,
  FIELDS_JSON_SHAPE,
  asBool,
  normalizeParsedFields,
  type ImportedDay,
} from '@/lib/ai-record-parse'
import { requestAiJson } from '@/lib/ai'
import { requireAiUser } from '@/lib/ai-access'

export const maxDuration = 60

/** 一度に読み取れる文字数の上限。長すぎるとAIの応答が途中で切れるため、超える場合は分けて貼ってもらう。 */
const MAX_TEXT_LENGTH = 20000

function buildPrompt(text: string, today: string): string {
  return [
    'あなたは、患者が別のメモアプリや日記アプリに書きためていた過去の体調記録を、体調記録アプリの項目に変換するアシスタントです。',
    '以下は患者が貼り付けたメモです。複数の日付の記録が含まれていることがあります。',
    '---',
    text,
    '---',
    '',
    `今日の日付は ${today} です。`,
    '',
    'メモを日付ごとに分け、1日につき1つのオブジェクトを作ってください。',
    '- year, month, day: その記録の日付（整数）。メモに年が書かれていない場合、yearは推測せずnullにしてください。「昨日」などの相対表現は、前後の記録の日付から判断してください。',
    '- 日付が判断できない文章は、直前の日付の記録に含めてください。どの日付にも結びつけられない場合は出力しないでください。',
    '- 同じ日付の記述が複数箇所にある場合は1つのオブジェクトにまとめてください。',
    '',
    '各日の記述から、次の項目に当てはまるものがあれば値を埋めてください。書かれていない・判断できない項目はnullにしてください。',
    '項目に当てはまらない内容（具体的な出来事、感情の背景、心配事など）は要約せずそのまま "memo" にまとめてください。',
    '',
    ...FIELD_INSTRUCTIONS,
    '  （気分は「最悪」「つらい」=1、「悪い」「しんどい」=2、「普通」「まあまあ」=3、「良い」=4、「最高」「すごく良い」=5 のように、気分を表す言葉から判断してください）',
    '- medications: 飲んだ薬の名前が書かれていれば、その名前を配列で（メモに書かれた表記のまま）。なければ空配列。',
    '- period: 生理についての記述があればtrue/false。言及がなければnull。',
    '',
    '出力は次のJSON形式のみを返してください（説明文やコードブロックは不要）。日付の古い順に並べてください:',
    `{"days": [{"year": number|null, "month": number, "day": number, ${FIELDS_JSON_SHAPE}, "medications": string[], "period": boolean|null}]}`,
    '',
    '医学的な診断や治療方針の判断は行わないでください。メモに書かれていないことを推測して埋めないでください。',
  ].join('\n')
}

function isValidDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

function toDateString(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/**
 * AIが返した年・月・日からYYYY-MM-DDを作る。年が書かれていなければ、今日以前で最も近い年を補う
 * （AIに年を推測させると間違えやすいため、ここで決める）。未来・不正な日付はnull。
 */
function normalizeDate(obj: Record<string, unknown>, today: string): string | null {
  const month = Number(obj.month)
  const day = Number(obj.day)
  if (!Number.isInteger(month) || !Number.isInteger(day)) return null
  const year = Number(obj.year)
  if (obj.year !== null && obj.year !== undefined && Number.isInteger(year)) {
    const date = toDateString(year, month, day)
    return isValidDate(date) && date <= today ? date : null
  }
  const thisYear = Number(today.slice(0, 4))
  for (const y of [thisYear, thisYear - 1]) {
    const date = toDateString(y, month, day)
    if (isValidDate(date) && date <= today) return date
  }
  return null
}

export async function POST(req: Request) {
  const access = await requireAiUser()
  if (!access.ok) return access.response

  const body = await req.json().catch(() => null)
  const text = typeof body?.text === 'string' ? body.text.trim() : ''
  const today =
    typeof body?.today === 'string' && isValidDate(body.today) ? body.today : new Date().toISOString().slice(0, 10)
  if (!text) {
    return NextResponse.json({ error: 'メモの本文が入力されていません。' }, { status: 400 })
  }
  if (text.length > MAX_TEXT_LENGTH) {
    return NextResponse.json(
      {
        error: `一度に読み取れるのは${MAX_TEXT_LENGTH.toLocaleString()}文字までです（現在${text.length.toLocaleString()}文字）。期間を分けて貼り付けてください。`,
      },
      { status: 400 },
    )
  }

  try {
    const ai = await requestAiJson(buildPrompt(text, today), { maxTokens: 16000 })
    if (!ai.ok) return NextResponse.json({ error: ai.error }, { status: ai.status })

    const value = ai.value as { days?: unknown } | unknown[] | null
    const rawDays = Array.isArray(value) ? value : Array.isArray(value?.days) ? value.days : null
    if (!rawDays) {
      return NextResponse.json({ error: 'AIの応答を解析できませんでした。' }, { status: 502 })
    }

    const days: ImportedDay[] = []
    let skipped = 0
    for (const raw of rawDays) {
      if (typeof raw !== 'object' || raw === null) continue
      const obj = raw as Record<string, unknown>
      const date = normalizeDate(obj, today)
      if (!date) {
        skipped++
        continue
      }
      const medications = Array.isArray(obj.medications)
        ? Array.from(
            new Set(
              obj.medications
                .filter((m): m is string => typeof m === 'string')
                .map((m) => m.trim())
                .filter((m) => m.length > 0 && m.length <= 40),
            ),
          ).slice(0, 10)
        : []
      const fields = normalizeParsedFields(obj)
      days.push({
        ...fields,
        date,
        medications,
        // 薬の名前が書かれていれば服薬ありとみなす（CSVインポートと同じ扱い）。
        medication: medications.length > 0 ? true : fields.medication,
        period: asBool(obj.period),
      })
    }

    days.sort((a, b) => a.date.localeCompare(b.date))
    return NextResponse.json({ days, skipped })
  } catch (e) {
    console.error('AI request failed', e)
    return NextResponse.json({ error: 'AI解析中にエラーが発生しました。' }, { status: 500 })
  }
}
