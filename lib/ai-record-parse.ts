import {
  SYMPTOMS,
  MOOD_SYMPTOMS,
  APPETITE,
  EXERCISE,
  SLEEP_ONSET,
  sleepDurationHours,
  timeToMinutes,
  minutesToTime,
  snapToQuarterHour,
} from '@/lib/health'

/**
 * 自由記述の文章からAI（Gemini）で体調記録の項目を抽出するための共通処理。
 * 1日分の日記解析（/api/diary-parse）と、複数日分のメモ取り込み（/api/memo-import）の両方から使う。
 */

const MODEL = process.env.GEMINI_MODEL ?? 'gemini-flash-lite-latest'

export type ParsedRecordFields = {
  moodMorning: number | null
  moodNoon: number | null
  moodNight: number | null
  symptoms: string[]
  moodSymptoms: string[]
  sleepStart: string | null
  sleepEnd: string | null
  sleepHours: number | null
  sleepOnset: string | null
  nightWaking: boolean | null
  appetite: string | null
  exercise: string | null
  bath: boolean | null
  medication: boolean | null
  suicidalIdeation: boolean | null
  selfHarm: boolean | null
  memo: string
}

/** メモ取り込み（/api/memo-import）で返す1日分の記録。 */
export type ImportedDay = ParsedRecordFields & {
  /** YYYY-MM-DD */
  date: string
  medications: string[]
  period: boolean | null
}

/** 各項目の抽出ルール（プロンプトの箇条書き部分）。 */
export const FIELD_INSTRUCTIONS: string[] = [
  '- moodMorning, moodNoon, moodNight: 朝・昼・夜の気分。1(非常に悪い)〜5(非常に良い)の整数。言及がなければnull。',
  `- symptoms: 次の候補から当てはまるものだけを配列で（身体症状）: ${SYMPTOMS.join('、')}`,
  `- moodSymptoms: 次の候補から当てはまるものだけを配列で（気分面の症状）: ${MOOD_SYMPTOMS.join('、')}`,
  '- sleepStart: 就寝時刻の言及があればHH:MM（24時間表記、15分単位に丸める）。言及がなければnull。',
  '- sleepEnd: 起床時刻の言及があればHH:MM（24時間表記、15分単位に丸める）。言及がなければnull。',
  '- sleepHours: 睡眠時間（数値、時間）の言及があれば設定。言及がなければnull。sleepStart・sleepEndの一方または両方と同時に言及されていてもよい（例:「6時間睡眠、7時起床」なら sleepEnd="07:00", sleepHours=6, sleepStartはnull）。',
  `- sleepOnset: 次のいずれか、言及がなければnull: ${SLEEP_ONSET.join('、')}`,
  '- nightWaking: 夜中に目が覚めたかどうか。true/false、言及がなければnull。',
  `- appetite: 次のいずれか、言及がなければnull: ${APPETITE.join('、')}`,
  `- exercise: 次のいずれか、言及がなければnull: ${EXERCISE.join('、')}`,
  '- bath: 入浴したかどうか。true/false、言及がなければnull。',
  '- medication: 服薬したかどうか。true/false、言及がなければnull。',
  '- suicidalIdeation: 死にたい気持ち・希死念慮についての明確な記述がある場合のみtrue/false。言及がなければnull。推測で判断しないこと。',
  '- selfHarm: 自傷行為についての明確な記述がある場合のみtrue/false。言及がなければnull。推測で判断しないこと。',
  '- memo: 上記の項目に当てはまらない内容。なければ空文字。',
]

/** 1日分のJSONの形（プロンプトで出力形式として示す）。 */
export const FIELDS_JSON_SHAPE =
  '"moodMorning": number|null, "moodNoon": number|null, "moodNight": number|null, "symptoms": string[], "moodSymptoms": string[], "sleepStart": string|null, "sleepEnd": string|null, "sleepHours": number|null, "sleepOnset": string|null, "nightWaking": boolean|null, "appetite": string|null, "exercise": string|null, "bath": boolean|null, "medication": boolean|null, "suicidalIdeation": boolean|null, "selfHarm": boolean|null, "memo": string'

function asMood(v: unknown): number | null {
  const n = typeof v === 'number' ? v : Number(v)
  if (!Number.isFinite(n)) return null
  const rounded = Math.round(n)
  return rounded >= 1 && rounded <= 5 ? rounded : null
}

function asEnum(v: unknown, options: readonly string[]): string | null {
  return typeof v === 'string' && options.includes(v) ? v : null
}

export function asBool(v: unknown): boolean | null {
  return typeof v === 'boolean' ? v : null
}

function asTime(v: unknown): string | null {
  return typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null
}

/** AIが返した1日分のオブジェクトを検証し、候補外の値や不正な値を取り除く。 */
export function normalizeParsedFields(parsed: Record<string, unknown>): ParsedRecordFields {
  const sleepHoursRaw = Number(parsed.sleepHours)
  let sleepHours =
    parsed.sleepHours !== null && Number.isFinite(sleepHoursRaw) && sleepHoursRaw > 0 && sleepHoursRaw <= 24
      ? sleepHoursRaw
      : null
  let sleepStart = asTime(parsed.sleepStart)
  let sleepEnd = asTime(parsed.sleepEnd)

  // Only one endpoint was mentioned directly — derive the other from the stated duration.
  if (sleepStart && !sleepEnd && sleepHours !== null) {
    sleepEnd = snapToQuarterHour(minutesToTime(timeToMinutes(sleepStart) + sleepHours * 60))
  } else if (sleepEnd && !sleepStart && sleepHours !== null) {
    sleepStart = snapToQuarterHour(minutesToTime(timeToMinutes(sleepEnd) - sleepHours * 60))
  }
  // Both endpoints but no stated duration — compute it so the record shows sleep hours.
  if (sleepStart && sleepEnd && sleepHours === null) {
    sleepHours = sleepDurationHours(sleepStart, sleepEnd)
  }

  return {
    moodMorning: asMood(parsed.moodMorning),
    moodNoon: asMood(parsed.moodNoon),
    moodNight: asMood(parsed.moodNight),
    symptoms: Array.isArray(parsed.symptoms)
      ? parsed.symptoms.filter((s): s is string => typeof s === 'string' && SYMPTOMS.includes(s))
      : [],
    moodSymptoms: Array.isArray(parsed.moodSymptoms)
      ? parsed.moodSymptoms.filter((s): s is string => typeof s === 'string' && MOOD_SYMPTOMS.includes(s))
      : [],
    sleepStart,
    sleepEnd,
    sleepHours,
    sleepOnset: asEnum(parsed.sleepOnset, SLEEP_ONSET),
    nightWaking: asBool(parsed.nightWaking),
    appetite: asEnum(parsed.appetite, APPETITE),
    exercise: asEnum(parsed.exercise, EXERCISE),
    bath: asBool(parsed.bath),
    medication: asBool(parsed.medication),
    suicidalIdeation: asBool(parsed.suicidalIdeation),
    selfHarm: asBool(parsed.selfHarm),
    memo: typeof parsed.memo === 'string' ? parsed.memo.trim() : '',
  }
}

export type GeminiJsonResult = { ok: true; value: unknown } | { ok: false; error: string; status: number }

type GeminiPart = { parts: { text: string }[] }
export type GeminiInput = string | { systemInstruction: GeminiPart; contents: ({ role: 'user' | 'model' } & GeminiPart)[] }

/** GeminiにJSON出力を指定してプロンプト（または会話履歴）を送り、パース済みの応答を返す。 */
export async function requestGeminiJson(input: GeminiInput): Promise<GeminiJsonResult> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return { ok: false, error: 'サーバーにGEMINI_API_KEYが設定されていません。', status: 500 }
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(typeof input === 'string' ? { contents: [{ parts: [{ text: input }] }] } : input),
        generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
      }),
    },
  )

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    console.error('Gemini API error', res.status, errText)
    const error =
      res.status === 429
        ? 'AIの利用上限に達しました。少し時間をおいて再度お試しください。'
        : `AI解析に失敗しました（エラーコード: ${res.status}）。しばらくしてから再度お試しください。`
    return { ok: false, error, status: 502 }
  }

  const data = await res.json()
  const raw: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text
  if (!raw) {
    return { ok: false, error: 'AIからの応答が空でした。', status: 502 }
  }

  try {
    return { ok: true, value: JSON.parse(raw) }
  } catch {
    return { ok: false, error: 'AIの応答を解析できませんでした。', status: 502 }
  }
}
