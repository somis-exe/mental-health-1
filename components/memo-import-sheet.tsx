'use client'

import { useState } from 'react'
import { ArrowLeft, Loader2, Sparkles, X } from 'lucide-react'
import {
  dayKey,
  isoFromDateInput,
  mergeRecords,
  type DailyRecord,
  type Mood,
} from '@/lib/health'
import type { ImportedDay } from '@/lib/ai-record-parse'
import { RecordCard } from '@/components/screens/record-list-screen'
import { cn } from '@/lib/utils'

const MAX_TEXT_LENGTH = 20000

const PLACEHOLDER = `例）
10/3
朝はだるくて起きられなかった。7時間くらい寝た。頭痛あり、薬を飲んだ。夜は少し気分が楽になった。

10/4
よく眠れて気分がいい。散歩した。お風呂に入った。`

type Draft = { key: number; date: string; record: DailyRecord; selected: boolean }

function toDailyRecord(d: ImportedDay): DailyRecord {
  return {
    date: isoFromDateInput(d.date),
    moodMorning: d.moodMorning as Mood | null,
    moodNoon: d.moodNoon as Mood | null,
    moodNight: d.moodNight as Mood | null,
    symptoms: d.symptoms,
    moodSymptoms: d.moodSymptoms,
    sleepStart: d.sleepStart,
    sleepEnd: d.sleepEnd,
    sleepHours: d.sleepHours,
    sleepOnset: d.sleepOnset,
    nightWaking: d.nightWaking,
    appetite: d.appetite,
    exercise: d.exercise,
    bath: d.bath,
    medication: d.medication,
    medications: d.medications,
    suicidalIdeation: d.suicidalIdeation,
    selfHarm: d.selfHarm,
    period: d.period,
    memo: d.memo,
  }
}

/**
 * 他のメモアプリ等に書いていた過去の記録を貼り付け、AIで日付ごとの記録に変換して取り込むシート。
 * 読み取り結果はプレビューで日付の修正・取り込む日の選択ができる。既に記録がある日は上書きせず、空欄だけを埋める形で統合する。
 */
export function MemoImportSheet({
  records,
  onImportRecords,
  onClose,
  onImported,
}: {
  records: DailyRecord[]
  onImportRecords: (records: DailyRecord[]) => Promise<number>
  onClose: () => void
  onImported: (message: string) => void
}) {
  const [text, setText] = useState('')
  const [drafts, setDrafts] = useState<Draft[] | null>(null)
  const [skipped, setSkipped] = useState(0)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const existingByDay = new Map(records.map((r) => [dayKey(r.date), r]))
  const busy = loading || saving
  const selectedDrafts = drafts?.filter((d) => d.selected) ?? []

  const handleAnalyze = async () => {
    if (!text.trim()) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/memo-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, today: dayKey(new Date().toISOString()) }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error ?? 'AI解析に失敗しました。')
      const days = (data.days ?? []) as ImportedDay[]
      if (days.length === 0) {
        throw new Error('日付ごとの記録を読み取れませんでした。各記録に日付（例: 10/3、2026年10月3日）を書いてから再度お試しください。')
      }
      setDrafts(days.map((d, i) => ({ key: i, date: d.date, record: toDailyRecord(d), selected: true })))
      setSkipped(typeof data.skipped === 'number' ? data.skipped : 0)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'AI解析に失敗しました。')
    } finally {
      setLoading(false)
    }
  }

  const updateDraft = (key: number, patch: Partial<Draft>) =>
    setDrafts((prev) => prev?.map((d) => (d.key === key ? { ...d, ...patch } : d)) ?? null)

  const handleImport = async () => {
    if (selectedDrafts.length === 0) return
    setSaving(true)
    setError(null)
    try {
      // 同じ日付の候補同士、および既存の記録とを1件にまとめてから保存する（既存の記録の内容を優先）。
      const byDay = new Map<string, DailyRecord>()
      for (const d of selectedDrafts) {
        const record = { ...d.record, date: isoFromDateInput(d.date) }
        const key = d.date
        const prev = byDay.get(key) ?? existingByDay.get(key)
        byDay.set(key, prev ? mergeRecords(prev, record) : record)
      }
      const merged = [...byDay.values()]
      const mergedCount = [...byDay.keys()].filter((k) => existingByDay.has(k)).length
      const count = await onImportRecords(merged)
      const failed = merged.length - count
      onImported(
        [
          `メモから${count}日分の記録を取り込みました。`,
          mergedCount > 0 ? `うち${mergedCount}日分は既存の記録に統合しました。` : '',
          failed > 0 ? `${failed}日分は保存に失敗しました。` : '',
        ].join(''),
      )
      onClose()
    } catch {
      setError('取り込みに失敗しました。もう一度お試しください。')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-foreground/30 backdrop-blur-[2px]"
      onClick={busy ? undefined : onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="mx-auto flex max-h-[90vh] w-full max-w-md flex-col rounded-t-3xl border border-border bg-background shadow-2xl animate-in slide-in-from-bottom-4 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-4">
          <div className="flex min-w-0 items-center gap-1">
            {drafts && (
              <button
                type="button"
                onClick={() => setDrafts(null)}
                disabled={busy}
                aria-label="貼り付け画面に戻る"
                className="-ml-2 flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted disabled:opacity-40"
              >
                <ArrowLeft className="size-4.5" />
              </button>
            )}
            <h2 className="truncate text-lg font-extrabold text-foreground">
              {drafts ? '読み取り結果の確認' : 'メモから記録を取り込む'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="閉じる"
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted disabled:opacity-40"
          >
            <X className="size-4.5" />
          </button>
        </div>

        {!drafts ? (
          <>
            <div className="flex flex-col gap-3 overflow-y-auto px-5 py-4">
              <p className="text-xs leading-relaxed text-muted-foreground">
                メモアプリや日記アプリに書いていた過去の記録をそのまま貼り付けてください。AIが日付ごとに分けて、気分・睡眠・症状などの項目に振り分けます。取り込む前に内容を確認できます。
              </p>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={PLACEHOLDER}
                rows={12}
                disabled={loading}
                className="w-full resize-none rounded-2xl border border-border bg-card px-4 py-3 text-sm leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary disabled:opacity-60"
              />
              <div className="flex items-start justify-between gap-3 text-[11px] leading-relaxed text-muted-foreground">
                <span>各記録に日付を書いておくと正確に分けられます。年がない日付は、今日以前で最も近い年として扱います。</span>
                <span
                  className={cn('shrink-0 tabular-nums', text.length > MAX_TEXT_LENGTH && 'font-semibold text-destructive')}
                >
                  {text.length.toLocaleString()} / {MAX_TEXT_LENGTH.toLocaleString()}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                貼り付けた文章は読み取りのためにCloudflare（アメリカ）のAIへ送信されます。AIの学習には使われません。
              </p>
              {error && <p className="text-xs leading-relaxed text-destructive">{error}</p>}
            </div>
            <div className="border-t border-border px-5 py-4">
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={loading || !text.trim() || text.length > MAX_TEXT_LENGTH}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {loading ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                {loading ? 'AIが読み取り中…' : 'AIで読み取る'}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-3 overflow-y-auto px-5 py-4">
              <ul className="flex flex-col gap-1 text-xs leading-relaxed text-muted-foreground">
                <li>・{drafts.length}日分の記録が見つかりました。取り込む日にチェックを入れてください。</li>
                <li>・日付が違う場合はその場で直せます。</li>
                <li>・既に記録がある日は上書きせず、未記録の項目だけを埋めます（メモは追記）。</li>
                {skipped > 0 && <li>・日付を判断できなかった{skipped}件は除外しました。</li>}
              </ul>
              {drafts.map((d) => {
                const exists = existingByDay.has(d.date)
                return (
                  <div
                    key={d.key}
                    className={cn('flex flex-col gap-2 transition-opacity', !d.selected && 'opacity-45')}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={d.selected}
                        onChange={(e) => updateDraft(d.key, { selected: e.target.checked })}
                        aria-label={`${d.date}の記録を取り込む`}
                        className="size-4.5 shrink-0 accent-primary"
                      />
                      <input
                        type="date"
                        value={d.date}
                        max={dayKey(new Date().toISOString())}
                        onChange={(e) => {
                          const v = e.target.value
                          if (v) updateDraft(d.key, { date: v, record: { ...d.record, date: isoFromDateInput(v) } })
                        }}
                        className="rounded-xl border border-border bg-card px-2.5 py-1 text-[13px] font-semibold text-foreground outline-none focus:border-primary"
                      />
                      {exists && (
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                          既存の記録と統合
                        </span>
                      )}
                    </div>
                    <RecordCard record={d.record} />
                  </div>
                )
              })}
              {error && <p className="text-xs leading-relaxed text-destructive">{error}</p>}
            </div>
            <div className="border-t border-border px-5 py-4">
              <button
                type="button"
                onClick={handleImport}
                disabled={saving || selectedDrafts.length === 0}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {saving && <Loader2 className="size-4 animate-spin" />}
                {saving ? '取り込み中…' : `${selectedDrafts.length}日分を取り込む`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
