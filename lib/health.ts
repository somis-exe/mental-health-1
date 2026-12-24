export type Screen = 'record' | 'patient' | 'report' | 'chat' | 'hospital' | 'profile'

export type AccountType = 'self' | 'guardian'

export type Mood = 1 | 2 | 3 | 4 | 5

export const MOODS: { value: Mood; emoji: string; label: string; color: string }[] = [
  { value: 5, emoji: '😆', label: '非常に良い', color: 'oklch(0.63 0.083 162)' },
  { value: 4, emoji: '🙂', label: '良い', color: 'oklch(0.7 0.09 150)' },
  { value: 3, emoji: '😐', label: 'ふつう', color: 'oklch(0.75 0.11 90)' },
  { value: 2, emoji: '😕', label: '悪い', color: 'oklch(0.72 0.12 55)' },
  { value: 1, emoji: '😢', label: '非常に悪い', color: 'oklch(0.62 0.16 32)' },
]

export const CONCERNS = [
  '気分が落ち込む',
  '眠れない',
  '不安感が強い',
  '食欲がない',
  'やる気が出ない',
  '集中できない',
  'その他',
]

export const SYMPTOMS = ['頭痛', '気持ち悪さ', '眠気', 'だるさ', 'めまい', 'イライラ']

/** 気分面の体調（身体症状の SYMPTOMS とは別枠）。 */
export const MOOD_SYMPTOMS = ['不安感が強い', '気分の落ち込み', '涙もろい', '焦り・落ち着かない', 'やる気が出ない', '孤独感']

export const APPETITE = ['しっかり食べた', '普通', 'あまり食べていない'] as const

export const EXERCISE = ['なし', 'あり', 'ハード'] as const

/** Ordinal score (higher = better appetite) so appetite can be plotted like mood/sleep. */
export const APPETITE_SCORE: Record<string, number> = {
  [APPETITE[0]]: 3,
  [APPETITE[1]]: 2,
  [APPETITE[2]]: 1,
}

/** Ordinal score (higher = more activity) so exercise can be plotted like mood/sleep. */
export const EXERCISE_SCORE: Record<string, number> = {
  [EXERCISE[0]]: 0,
  [EXERCISE[1]]: 1,
  [EXERCISE[2]]: 2,
}

export const SLEEP_ONSET = ['すぐ眠れた', '普通', 'なかなか眠れない'] as const

export const GENDERS = ['女性', '男性', 'その他', '回答しない'] as const

export type MoodSlot = 'morning' | 'noon' | 'night'

export const MOOD_SLOTS: { value: MoodSlot; label: string }[] = [
  { value: 'morning', label: '朝' },
  { value: 'noon', label: '昼' },
  { value: 'night', label: '夜' },
]

export type Profile = {
  nickname: string
  birthYear: string
  birthMonth: string
  birthDay: string
  gender: string
  concerns: string[]
  freeNote: string
  trackPeriod: boolean
  accountType: AccountType
  /** ユーザーが自分で追加した服薬・体の症状・気分の症状の候補。一度追加すると翌日以降も選択肢として使える。 */
  customMedications: string[]
  customSymptoms: string[]
  customMoodSymptoms: string[]
}

/** Period tracking is offered only for these genders, and can be turned off in profile settings. */
export function periodTrackingEnabled(profile: Profile): boolean {
  return (profile.gender === '女性' || profile.gender === 'その他') && profile.trackPeriod
}

export type DailyRecord = {
  id?: string
  date: string
  moodMorning: Mood | null
  moodNoon: Mood | null
  moodNight: Mood | null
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
  medications: string[]
  suicidalIdeation: boolean | null
  selfHarm: boolean | null
  period: boolean | null
  memo: string
}

/** "HH:MM" -> minutes since 00:00. */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

/** Minutes since 00:00 (wrapped to 0-1439) -> "HH:MM". */
export function minutesToTime(minutes: number): string {
  const wrapped = ((minutes % 1440) + 1440) % 1440
  const h = Math.floor(wrapped / 60)
  const m = wrapped % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** Hours between bedtime and wake time, handling sleep that crosses midnight. */
export function sleepDurationHours(start: string, end: string): number {
  const diff = (timeToMinutes(end) - timeToMinutes(start) + 1440) % 1440
  return Math.round((diff / 60) * 4) / 4
}

/** Nearest 15-minute mark, so times from before this granularity was enforced still fit the picker. */
export function snapToQuarterHour(time: string): string {
  return minutesToTime(Math.round(timeToMinutes(time) / 15) * 15)
}

/** "00:00", "00:15", ... "23:45" — the fixed set of selectable bedtime/wake times. */
export const TIME_OPTIONS_15MIN: string[] = Array.from({ length: 96 }, (_, i) => minutesToTime(i * 15))

/** Bedtime/wake time (23:00 start) that reproduce a given sleep duration, for records saved before times were tracked. */
export function deriveSleepTimes(hours: number): { start: string; end: string } {
  const start = '23:00'
  return { start, end: minutesToTime(timeToMinutes(start) + hours * 60) }
}

/** Non-null (slot, value) pairs for a record, in morning→noon→night order. */
export function dayMoodEntries(record: DailyRecord): { slot: MoodSlot; value: Mood }[] {
  const pairs: { slot: MoodSlot; value: Mood | null }[] = [
    { slot: 'morning', value: record.moodMorning },
    { slot: 'noon', value: record.moodNoon },
    { slot: 'night', value: record.moodNight },
  ]
  return pairs.filter((p): p is { slot: MoodSlot; value: Mood } => p.value !== null)
}

/** Representative mood for the day, averaged across whichever slots were recorded. */
export function averageMood(record: DailyRecord): Mood | null {
  const entries = dayMoodEntries(record)
  if (entries.length === 0) return null
  const avg = entries.reduce((s, e) => s + e.value, 0) / entries.length
  return Math.round(avg) as Mood
}

export type ReportMetricKey = 'mood' | 'sleep' | 'appetite' | 'exercise' | 'bath' | 'medication' | 'period'

/** Single day-level numeric value for a metric, or null if that day has no data for it. */
export function metricDayValue(key: ReportMetricKey, record: DailyRecord): number | null {
  switch (key) {
    case 'mood':
      return averageMood(record)
    case 'sleep':
      return record.sleepHours
    case 'appetite':
      return record.appetite !== null ? (APPETITE_SCORE[record.appetite] ?? null) : null
    case 'exercise':
      return record.exercise !== null ? (EXERCISE_SCORE[record.exercise] ?? null) : null
    case 'bath':
      return record.bath === null ? null : record.bath ? 1 : 0
    case 'medication':
      return record.medication === null ? null : record.medication ? 1 : 0
    case 'period':
      return record.period === null ? null : record.period ? 1 : 0
  }
}

export const DEFAULT_PROFILE: Profile = {
  nickname: '',
  birthYear: '1995',
  birthMonth: '4',
  birthDay: '1',
  gender: '',
  concerns: [],
  freeNote: '',
  trackPeriod: true,
  accountType: 'self',
  customMedications: [],
  customSymptoms: [],
  customMoodSymptoms: [],
}

export function formatToday(): string {
  return formatFullDate(new Date().toISOString())
}

export function formatFullDate(iso: string): string {
  return new Intl.DateTimeFormat('ja-JP', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  }).format(new Date(iso))
}

export function formatRecordDate(iso: string): string {
  return new Intl.DateTimeFormat('ja-JP', {
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  }).format(new Date(iso))
}

/** Local YYYY-MM-DD key so records are grouped by calendar day. */
export function dayKey(iso: string): string {
  const d = new Date(iso)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Build an ISO timestamp (09:00 local) from a YYYY-MM-DD date input value. */
export function isoFromDateInput(value: string): string {
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date()
  date.setFullYear(y, m - 1, d)
  date.setHours(9, 0, 0, 0)
  return date.toISOString()
}

export function offsetDayISO(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  d.setHours(9, 0, 0, 0)
  return d.toISOString()
}

export function moodMeta(value: Mood) {
  return MOODS.find((m) => m.value === value) ?? MOODS[2]
}

export function toDateInputValue(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10)
}

export function formatRangeLabel(iso: string): string {
  const d = new Date(iso)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

export type ProfileRow = {
  id: string
  nickname: string
  birth_year: string
  birth_month: string
  birth_day: string
  gender: string
  concerns: string[]
  free_note: string
  track_period: boolean
  account_type: string
  custom_medications: string[]
  custom_symptoms: string[]
  custom_mood_symptoms: string[]
}

export function profileFromRow(row: ProfileRow): Profile {
  return {
    nickname: row.nickname,
    birthYear: row.birth_year,
    birthMonth: row.birth_month,
    birthDay: row.birth_day,
    gender: row.gender,
    concerns: row.concerns,
    freeNote: row.free_note,
    trackPeriod: row.track_period ?? true,
    accountType: row.account_type === 'guardian' ? 'guardian' : 'self',
    customMedications: row.custom_medications ?? [],
    customSymptoms: row.custom_symptoms ?? [],
    customMoodSymptoms: row.custom_mood_symptoms ?? [],
  }
}

export function profileToRow(profile: Profile, userId: string): ProfileRow {
  return {
    id: userId,
    nickname: profile.nickname,
    birth_year: profile.birthYear,
    birth_month: profile.birthMonth,
    birth_day: profile.birthDay,
    gender: profile.gender,
    concerns: profile.concerns,
    free_note: profile.freeNote,
    track_period: profile.trackPeriod,
    account_type: profile.accountType,
    custom_medications: profile.customMedications,
    custom_symptoms: profile.customSymptoms,
    custom_mood_symptoms: profile.customMoodSymptoms,
  }
}

export type DailyRecordRow = {
  id: string
  user_id: string
  date: string
  mood_morning: number | null
  mood_noon: number | null
  mood_night: number | null
  symptoms: string[]
  mood_symptoms: string[]
  sleep_start: string | null
  sleep_end: string | null
  sleep_hours: number | null
  sleep_onset: string | null
  night_waking: boolean | null
  appetite: string | null
  exercise: string | null
  bath: boolean | null
  medication: boolean | null
  medications: string[]
  suicidal_ideation: boolean | null
  self_harm: boolean | null
  period: boolean | null
  memo: string
}

export function recordFromRow(row: DailyRecordRow): DailyRecord {
  return {
    id: row.id,
    date: row.date,
    moodMorning: row.mood_morning as Mood | null,
    moodNoon: row.mood_noon as Mood | null,
    moodNight: row.mood_night as Mood | null,
    symptoms: row.symptoms,
    moodSymptoms: row.mood_symptoms ?? [],
    sleepStart: row.sleep_start,
    sleepEnd: row.sleep_end,
    sleepHours: row.sleep_hours,
    sleepOnset: row.sleep_onset,
    nightWaking: row.night_waking,
    appetite: row.appetite,
    exercise: row.exercise,
    bath: row.bath,
    medication: row.medication,
    medications: row.medications ?? [],
    suicidalIdeation: row.suicidal_ideation,
    selfHarm: row.self_harm,
    period: row.period,
    memo: row.memo,
  }
}

export function recordToRow(record: DailyRecord, userId: string) {
  return {
    user_id: userId,
    date: record.date,
    mood_morning: record.moodMorning,
    mood_noon: record.moodNoon,
    mood_night: record.moodNight,
    symptoms: record.symptoms,
    mood_symptoms: record.moodSymptoms,
    sleep_start: record.sleepStart,
    sleep_end: record.sleepEnd,
    sleep_hours: record.sleepHours,
    sleep_onset: record.sleepOnset,
    night_waking: record.nightWaking,
    appetite: record.appetite,
    exercise: record.exercise,
    bath: record.bath,
    medication: record.medication,
    medications: record.medications,
    suicidal_ideation: record.suicidalIdeation,
    self_harm: record.selfHarm,
    period: record.period,
    memo: record.memo,
  }
}

/** Row shape of the shared_daily_records view — the patient's records as visible to a linked guardian. */
export type SharedDailyRecordRow = Omit<DailyRecordRow, 'memo' | 'suicidal_ideation' | 'self_harm'>

/**
 * A guardian-visible record, normalized to DailyRecord so chart/report utilities work unchanged.
 * memo and safety fields are excluded at the SQL view level and filled with empty values here.
 */
export function sharedRecordFromRow(row: SharedDailyRecordRow): DailyRecord {
  return recordFromRow({ ...row, memo: '', suicidal_ideation: null, self_harm: null })
}

/** Rule-based (no external API) talking points for a doctor visit, derived from the records. */
export function generateTalkingPoints(records: DailyRecord[]): string[] {
  if (records.length === 0) return []

  const sorted = [...records].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
  const n = sorted.length
  const allMoodValues = sorted.flatMap((r) => dayMoodEntries(r).map((e) => e.value))
  const avgMood = allMoodValues.length > 0 ? allMoodValues.reduce((s, v) => s + v, 0) / allMoodValues.length : null
  const sleepValues = sorted.map((r) => r.sleepHours).filter((h): h is number => h !== null)
  const avgSleep = sleepValues.length > 0 ? sleepValues.reduce((s, v) => s + v, 0) / sleepValues.length : null

  const points: string[] = []

  const daysWithMood = sorted.filter((r) => averageMood(r) !== null)
  const lowMoodDays = daysWithMood.filter((r) => (averageMood(r) as Mood) <= 2).length
  if (daysWithMood.length > 0 && lowMoodDays / daysWithMood.length >= 0.3) {
    points.push(`この期間、気分が落ち込んだ日が${lowMoodDays}日ありました（全${n}日中）。`)
  }

  const nightDipDays = sorted.filter((r) => r.moodMorning !== null && r.moodNight !== null && r.moodNight < r.moodMorning)
  const daysWithBothEnds = sorted.filter((r) => r.moodMorning !== null && r.moodNight !== null)
  if (daysWithBothEnds.length >= 3 && nightDipDays.length / daysWithBothEnds.length >= 0.5) {
    points.push(`朝に比べて夜に気分が落ち込む日が多く見られました（${nightDipDays.length}/${daysWithBothEnds.length}日）。`)
  }

  const recentThree = sorted.slice(-3)
  if (recentThree.length === 3 && recentThree.every((r) => r.sleepHours !== null && r.sleepHours < 5)) {
    points.push('直近3日間、睡眠時間が5時間を切る日が続いています。')
  } else if (avgSleep !== null && avgSleep < 5) {
    points.push(`この期間の平均睡眠時間は${avgSleep.toFixed(1)}時間と短めです。`)
  }

  const symptomCounts = new Map<string, number>()
  for (const r of sorted) {
    for (const s of r.symptoms) symptomCounts.set(s, (symptomCounts.get(s) ?? 0) + 1)
  }
  const topSymptom = [...symptomCounts.entries()].sort((a, b) => b[1] - a[1])[0]
  if (topSymptom && topSymptom[1] >= 2) {
    points.push(`「${topSymptom[0]}」の記録が${topSymptom[1]}回ありました。`)
  }

  const nightWakingCount = sorted.filter((r) => r.nightWaking).length
  if (nightWakingCount / n >= 0.4) {
    points.push(`途中で目が覚めた日が${nightWakingCount}日ありました。`)
  }

  const lowAppetiteCount = sorted.filter((r) => r.appetite === APPETITE[2]).length
  if (lowAppetiteCount >= 2) {
    points.push(`食欲が落ちている日が${lowAppetiteCount}日ありました。`)
  }

  const periodDays = sorted.filter((r) => r.period === true).length
  if (periodDays > 0) {
    points.push(`この期間、生理があった日が${periodDays}日ありました。`)
  }

  // Safety-critical: always surface first, ahead of other points, when present.
  const selfHarmDays = sorted.filter((r) => r.selfHarm === true).length
  if (selfHarmDays > 0) {
    points.unshift(`この期間、自傷行為の記録が${selfHarmDays}日ありました。`)
  }
  const suicidalIdeationDays = sorted.filter((r) => r.suicidalIdeation === true).length
  if (suicidalIdeationDays > 0) {
    points.unshift(`この期間、希死念慮（死にたい気持ち）の記録が${suicidalIdeationDays}日ありました。`)
  }

  if (points.length === 0) {
    const moodPart = avgMood !== null ? `気分の平均は${avgMood.toFixed(1)} / 5、` : ''
    const sleepPart = avgSleep !== null ? `平均睡眠時間は${avgSleep.toFixed(1)}時間でした。` : '記録が少なく、傾向はまだ見えません。'
    points.push(`この期間の${moodPart}${sleepPart}大きな変化は見られません。`)
  }

  return points.slice(0, 5)
}

/**
 * CSVの列定義（日本語ヘッダー）。ここが列の並び順・書き方の唯一の定義元で、
 * recordsToCSV/parseRecordsCSV と、インポート方法の案内（CsvManualSheet等）の両方から参照する。
 */
export const CSV_FIELD_INFO: { header: string; note: string; example: string }[] = [
  { header: '日付', note: '必須。YYYY-MM-DD形式', example: '2026-07-28' },
  { header: '朝の気分', note: `未記録は空欄。候補: ${MOODS.map((m) => m.label).join('、')}`, example: 'ふつう' },
  { header: '昼の気分', note: `未記録は空欄。候補: ${MOODS.map((m) => m.label).join('、')}`, example: 'ふつう' },
  { header: '夜の気分', note: `未記録は空欄。候補: ${MOODS.map((m) => m.label).join('、')}`, example: '良い' },
  { header: '体の症状', note: `複数は「、」区切り。候補: ${SYMPTOMS.join('、')}`, example: '頭痛、だるさ' },
  { header: '気分の症状', note: `複数は「、」区切り。候補: ${MOOD_SYMPTOMS.join('、')}`, example: '不安感が強い' },
  { header: '就寝時刻', note: 'HH:MM形式（24時間表記）', example: '23:30' },
  { header: '起床時刻', note: 'HH:MM形式（24時間表記）', example: '07:00' },
  { header: '睡眠時間', note: '数値のみ（時間、単位は不要）', example: '7.5' },
  { header: '入眠の早さ', note: `候補: ${SLEEP_ONSET.join('、')}`, example: '普通' },
  { header: '途中で目が覚めた', note: 'あり・なしのいずれか', example: 'なし' },
  { header: '食欲', note: `候補: ${APPETITE.join('、')}`, example: '普通' },
  { header: '運動', note: `候補: ${EXERCISE.join('、')}`, example: 'あり' },
  { header: '入浴', note: 'あり・なしのいずれか', example: 'あり' },
  { header: '服薬', note: '飲んだ薬の名前。複数は「、」区切り（未記録は空欄）', example: '頭痛薬' },
  { header: '希死念慮', note: 'あり・なしのいずれか', example: '' },
  { header: '自傷', note: 'あり・なしのいずれか', example: '' },
  { header: '生理', note: 'あり・なしのいずれか', example: '' },
  { header: 'メモ', note: '自由記述', example: '' },
]

function csvEscape(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

function boolToCsv(v: boolean | null): string {
  return v === null ? '' : v ? 'あり' : 'なし'
}

function boolFromCsv(v: string): boolean | null {
  const t = v.trim()
  if (t === 'あり') return true
  if (t === 'なし') return false
  return null
}

function moodToCsv(v: Mood | null): string {
  return v === null ? '' : moodMeta(v).label
}

function moodFromCsv(v: string): Mood | null {
  return MOODS.find((m) => m.label === v.trim())?.value ?? null
}

/** 複数選択項目は "、" 区切り。値に読点以外のカンマ・改行等があれば引用符でエスケープする（RFC4180準拠）。 */
export function recordsToCSV(records: DailyRecord[]): string {
  const sorted = [...records].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
  const lines = sorted.map((r) =>
    [
      dayKey(r.date),
      moodToCsv(r.moodMorning),
      moodToCsv(r.moodNoon),
      moodToCsv(r.moodNight),
      r.symptoms.join('、'),
      r.moodSymptoms.join('、'),
      r.sleepStart ?? '',
      r.sleepEnd ?? '',
      r.sleepHours ?? '',
      r.sleepOnset ?? '',
      boolToCsv(r.nightWaking),
      r.appetite ?? '',
      r.exercise ?? '',
      boolToCsv(r.bath),
      r.medications.join('、'),
      boolToCsv(r.suicidalIdeation),
      boolToCsv(r.selfHarm),
      boolToCsv(r.period),
      r.memo,
    ]
      .map((v) => csvEscape(String(v)))
      .join(','),
  )
  return '﻿' + [CSV_FIELD_INFO.map((c) => c.header).join(','), ...lines].join('\r\n')
}

/** CSVインポートの書式を示すサンプル（ヘッダー＋記入例1行）。 */
export function sampleRecordsCSV(): string {
  const row = CSV_FIELD_INFO.map((c) => csvEscape(c.example)).join(',')
  return '﻿' + [CSV_FIELD_INFO.map((c) => c.header).join(','), row].join('\r\n')
}

/** 引用符・改行・カンマを含むフィールドに対応した簡易CSVパーサ（RFC4180準拠）。 */
function parseCSVText(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  const s = text.replace(/^﻿/, '')
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += c
      }
    } else if (c === '"') {
      inQuotes = true
    } else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += c
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => !(r.length === 1 && r[0] === ''))
}

/**
 * 同じ日の記録2件を1件にまとめる。baseで記録済みの項目はそのまま残し、未記録（null）の項目だけincomingで埋める。
 * 症状・薬は和集合、メモは重複しなければ改行でつなぐ。idと日付はbaseのものを使う。
 */
export function mergeRecords(base: DailyRecord, incoming: DailyRecord): DailyRecord {
  const union = (a: string[], b: string[]) => Array.from(new Set([...a, ...b]))
  const memo =
    !incoming.memo || base.memo.includes(incoming.memo)
      ? base.memo
      : base.memo
        ? `${base.memo}\n${incoming.memo}`
        : incoming.memo
  return {
    id: base.id,
    date: base.date,
    moodMorning: base.moodMorning ?? incoming.moodMorning,
    moodNoon: base.moodNoon ?? incoming.moodNoon,
    moodNight: base.moodNight ?? incoming.moodNight,
    symptoms: union(base.symptoms, incoming.symptoms),
    moodSymptoms: union(base.moodSymptoms, incoming.moodSymptoms),
    // 就寝・起床・睡眠時間は組で整合している必要があるので、まとめてどちらか一方を採用する。
    ...(base.sleepStart !== null || base.sleepEnd !== null || base.sleepHours !== null
      ? { sleepStart: base.sleepStart, sleepEnd: base.sleepEnd, sleepHours: base.sleepHours }
      : { sleepStart: incoming.sleepStart, sleepEnd: incoming.sleepEnd, sleepHours: incoming.sleepHours }),
    sleepOnset: base.sleepOnset ?? incoming.sleepOnset,
    nightWaking: base.nightWaking ?? incoming.nightWaking,
    appetite: base.appetite ?? incoming.appetite,
    exercise: base.exercise ?? incoming.exercise,
    bath: base.bath ?? incoming.bath,
    medication: base.medication ?? incoming.medication,
    medications: union(base.medications, incoming.medications),
    suicidalIdeation: base.suicidalIdeation ?? incoming.suicidalIdeation,
    selfHarm: base.selfHarm ?? incoming.selfHarm,
    period: base.period ?? incoming.period,
    memo,
  }
}

/** recordsToCSVが出力した形式のCSVを読み込む。日付が不正な行はスキップする。 */
export function parseRecordsCSV(text: string): DailyRecord[] {
  const rows = parseCSVText(text)
  if (rows.length === 0) return []
  const header = rows[0].map((h) => h.trim())
  const colIndex = (col: string) => header.indexOf(col)
  if (colIndex('日付') === -1) return []

  const get = (row: string[], col: string) => {
    const i = colIndex(col)
    return i === -1 || i >= row.length ? '' : row[i]
  }

  const records: DailyRecord[] = []
  for (const row of rows.slice(1)) {
    const dateStr = get(row, '日付').trim()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) continue
    const sleepHoursStr = get(row, '睡眠時間').trim()
    const sleepHoursNum = Number(sleepHoursStr)
    const sleepOnsetVal = get(row, '入眠の早さ').trim()
    const appetiteVal = get(row, '食欲').trim()
    const exerciseVal = get(row, '運動').trim()
    const medicationsVal = get(row, '服薬').split('、').map((s) => s.trim()).filter(Boolean)
    records.push({
      date: isoFromDateInput(dateStr),
      moodMorning: moodFromCsv(get(row, '朝の気分')),
      moodNoon: moodFromCsv(get(row, '昼の気分')),
      moodNight: moodFromCsv(get(row, '夜の気分')),
      symptoms: get(row, '体の症状').split('、').map((s) => s.trim()).filter(Boolean),
      moodSymptoms: get(row, '気分の症状').split('、').map((s) => s.trim()).filter(Boolean),
      sleepStart: get(row, '就寝時刻').trim() || null,
      sleepEnd: get(row, '起床時刻').trim() || null,
      sleepHours: sleepHoursStr && Number.isFinite(sleepHoursNum) ? sleepHoursNum : null,
      sleepOnset: (SLEEP_ONSET as readonly string[]).includes(sleepOnsetVal) ? sleepOnsetVal : null,
      nightWaking: boolFromCsv(get(row, '途中で目が覚めた')),
      appetite: (APPETITE as readonly string[]).includes(appetiteVal) ? appetiteVal : null,
      exercise: (EXERCISE as readonly string[]).includes(exerciseVal) ? exerciseVal : null,
      bath: boolFromCsv(get(row, '入浴')),
      medication: medicationsVal.length > 0 ? true : null,
      medications: medicationsVal,
      suicidalIdeation: boolFromCsv(get(row, '希死念慮')),
      selfHarm: boolFromCsv(get(row, '自傷')),
      period: boolFromCsv(get(row, '生理')),
      memo: get(row, 'メモ'),
    })
  }
  return records
}


