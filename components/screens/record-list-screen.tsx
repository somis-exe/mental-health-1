'use client'

import { useRef, useState } from 'react'
import {
  Plus,
  Moon,
  NotebookPen,
  Pill,
  Pencil,
  Droplets,
  ChevronDown,
  Download,
  Upload,
  Loader2,
  HelpCircle,
  Sparkles,
  X,
} from 'lucide-react'
import {
  averageMood,
  dayMoodEntries,
  formatRecordDate,
  moodMeta,
  recordsToCSV,
  parseRecordsCSV,
  sampleRecordsCSV,
  CSV_FIELD_INFO,
  type DailyRecord,
} from '@/lib/health'
import { cn } from '@/lib/utils'
import { MemoImportSheet } from '@/components/memo-import-sheet'

const SLOT_LABELS = { morning: '朝', noon: '昼', night: '夜' } as const

export function RecordCard({ record, onEdit }: { record: DailyRecord; onEdit?: () => void }) {
  const [memoExpanded, setMemoExpanded] = useState(false)
  const rep = averageMood(record)
  const meta = moodMeta(rep ?? 3)
  const entries = dayMoodEntries(record)
  return (
    <article className="rounded-3xl border border-border bg-card p-4 shadow-sm shadow-black/[0.02]">
      <div className="flex items-center gap-3">
        <span
          className="flex size-11 shrink-0 items-center justify-center rounded-2xl text-2xl"
          style={{ backgroundColor: `color-mix(in oklch, ${meta.color} 14%, transparent)` }}
          aria-hidden
        >
          {meta.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-sm font-bold text-foreground">
              {formatRecordDate(record.date)}
            </p>
            <span className="flex shrink-0 items-center gap-2">
              <span className="text-xs font-semibold" style={{ color: meta.color }}>
                {meta.label}
              </span>
              {onEdit && (
                <button
                  type="button"
                  onClick={onEdit}
                  aria-label="この記録を編集"
                  className="flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Pencil className="size-3.5" />
                </button>
              )}
            </span>
          </div>
          {entries.length > 0 && (
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-medium text-muted-foreground">
              {entries.map(({ slot, value }) => (
                <span key={slot} className="flex items-center gap-1">
                  {SLOT_LABELS[slot]}
                  <span className="text-sm leading-none">{moodMeta(value).emoji}</span>
                </span>
              ))}
            </div>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-muted-foreground">
            {record.sleepHours !== null && (
              <span className="flex items-center gap-1">
                <Moon className="size-3.5" />
                {record.sleepHours}時間
              </span>
            )}
            {record.medications.length > 0 ? (
              <span className="flex items-center gap-1">
                <Pill className="size-3.5" />
                {record.medications.join('、')}
              </span>
            ) : (
              record.medication && (
                <span className="flex items-center gap-1">
                  <Pill className="size-3.5" />
                  服薬あり
                </span>
              )
            )}
            {record.period && (
              <span className="flex items-center gap-1">
                <Droplets className="size-3.5" />
                生理
              </span>
            )}
          </div>
        </div>
      </div>

      {record.symptoms.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {record.symptoms.map((s) => (
            <span
              key={s}
              className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground"
            >
              {s}
            </span>
          ))}
        </div>
      )}

      {record.moodSymptoms.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {record.moodSymptoms.map((s) => (
            <span
              key={s}
              className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary"
            >
              {s}
            </span>
          ))}
        </div>
      )}

      {record.memo && (
        <button
          type="button"
          onClick={() => setMemoExpanded((v) => !v)}
          aria-expanded={memoExpanded}
          className="mt-3 flex w-full items-start gap-1.5 rounded-2xl bg-muted/60 px-3 py-2 text-left transition-colors hover:bg-muted"
        >
          <p
            className={cn(
              'flex-1 text-[13px] leading-relaxed text-foreground/80',
              !memoExpanded && 'line-clamp-2',
            )}
          >
            {record.memo}
          </p>
          <ChevronDown
            className={cn(
              'mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform',
              memoExpanded && 'rotate-180',
            )}
          />
        </button>
      )}
    </article>
  )
}

/** CSVインポートの書き方を説明するモーダル。列の並び・書式をCSV_FIELD_INFOから表示し、サンプルCSVをダウンロードできる。 */
function CsvManualSheet({ onClose }: { onClose: () => void }) {
  const handleDownloadSample = () => {
    const csv = sampleRecordsCSV()
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'サンプル_体調記録.csv'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-foreground/30 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="mx-auto flex max-h-[85vh] w-full max-w-md flex-col rounded-t-3xl border border-border bg-background shadow-2xl animate-in slide-in-from-bottom-4 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-lg font-extrabold text-foreground">CSVインポートの書き方</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
          >
            <X className="size-4.5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">
          <ul className="mb-4 flex flex-col gap-1.5 text-xs leading-relaxed text-muted-foreground">
            <li>・1行目は見出し行です。列の名前は下の表の通りにしてください。</li>
            <li>・「日付」は必須です。日付が正しく読み取れない行は取り込まれません。</li>
            <li>・同じ日付の行が既にある場合は、後から取り込んだ内容で上書きされます。</li>
            <li>・空欄はすべて「未記録」として扱われます。</li>
          </ul>
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/60">
                  <th className="px-3 py-2 font-semibold text-foreground">項目名</th>
                  <th className="px-3 py-2 font-semibold text-foreground">書き方</th>
                  <th className="px-3 py-2 font-semibold text-foreground">例</th>
                </tr>
              </thead>
              <tbody>
                {CSV_FIELD_INFO.map((c) => (
                  <tr key={c.header} className="border-b border-border last:border-0">
                    <td className="px-3 py-2 font-semibold text-foreground">{c.header}</td>
                    <td className="px-3 py-2 text-muted-foreground">{c.note}</td>
                    <td className="px-3 py-2 text-muted-foreground">{c.example || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="border-t border-border px-5 py-4">
          <button
            type="button"
            onClick={handleDownloadSample}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-border bg-card py-3 text-sm font-semibold text-foreground transition-all hover:bg-muted active:scale-[0.98]"
          >
            <Download className="size-4" />
            サンプルCSVをダウンロード
          </button>
        </div>
      </div>
    </div>
  )
}

export function RecordListScreen({
  records,
  onNew,
  onEdit,
  mode = 'self',
  aiEnabled,
  onImportRecords,
}: {
  records: DailyRecord[]
  onNew: () => void
  onEdit: (record: DailyRecord) => void
  mode?: 'self' | 'guardian'
  aiEnabled: boolean
  onImportRecords?: (records: DailyRecord[]) => Promise<number>
}) {
  const isGuardian = mode === 'guardian'
  const sorted = [...records].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  )
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [importing, setImporting] = useState(false)
  const [importMessage, setImportMessage] = useState<string | null>(null)
  const [showCsvManual, setShowCsvManual] = useState(false)
  const [showMemoImport, setShowMemoImport] = useState(false)

  const handleDownload = () => {
    const csv = recordsToCSV(records)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `体調記録_${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !onImportRecords) return
    setImportMessage(null)
    setImporting(true)
    try {
      const text = await file.text()
      const parsed = parseRecordsCSV(text)
      if (parsed.length === 0) {
        setImportMessage('有効な記録が見つかりませんでした。CSVの形式をご確認ください。')
        return
      }
      const count = await onImportRecords(parsed)
      setImportMessage(`${count}件の記録をインポートしました。`)
    } catch {
      setImportMessage('インポートに失敗しました。もう一度お試しください。')
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 px-5 pb-8 pt-4">
      <div>
        <h1 className="text-xl font-extrabold text-foreground">
          {isGuardian ? 'みまもり記録の一覧' : '体調記録の一覧'}
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {isGuardian
            ? '保護者から見た本人の様子の記録です。右下のボタンから今日の記録を追加しましょう。'
            : 'これまでの記録を振り返れます。右下のボタンから今日の記録を追加しましょう。'}
        </p>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleDownload}
          disabled={records.length === 0}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-border bg-card py-2.5 text-[13px] font-semibold text-foreground transition-all hover:bg-muted active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Download className="size-4" />
          CSVダウンロード
        </button>
        {onImportRecords && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-border bg-card py-2.5 text-[13px] font-semibold text-foreground transition-all hover:bg-muted active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {importing ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
            {importing ? 'インポート中…' : 'CSVインポート'}
          </button>
        )}
        {onImportRecords && (
          <button
            type="button"
            onClick={() => setShowCsvManual(true)}
            aria-label="CSVインポートの書き方"
            className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-border bg-card text-muted-foreground transition-all hover:bg-muted hover:text-foreground active:scale-[0.98]"
          >
            <HelpCircle className="size-4.5" />
          </button>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={handleFileSelected}
        />
      </div>
      {onImportRecords && aiEnabled && (
        <button
          type="button"
          onClick={() => {
            setImportMessage(null)
            setShowMemoImport(true)
          }}
          disabled={importing}
          className="-mt-2 flex items-center justify-center gap-1.5 rounded-2xl border border-primary/30 bg-primary/5 py-2.5 text-[13px] font-semibold text-primary transition-all hover:bg-primary/10 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Sparkles className="size-4" />
          メモアプリの記録を貼り付けて取り込む（AI）
        </button>
      )}
      {importMessage && (
        <p className="-mt-2 text-xs leading-relaxed text-muted-foreground">{importMessage}</p>
      )}
      {showCsvManual && <CsvManualSheet onClose={() => setShowCsvManual(false)} />}
      {showMemoImport && onImportRecords && (
        <MemoImportSheet
          records={records}
          onImportRecords={onImportRecords}
          onClose={() => setShowMemoImport(false)}
          onImported={setImportMessage}
        />
      )}

      {sorted.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <NotebookPen className="size-7" />
          </span>
          <p className="text-sm font-semibold text-foreground">まだ記録がありません</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            右下の「＋」ボタンから、今日の体調を記録してみましょう。
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {sorted.map((r) => (
            <RecordCard key={r.date} record={r} onEdit={() => onEdit(r)} />
          ))}
        </div>
      )}

      {/* Floating add button */}
      <button
        type="button"
        onClick={onNew}
        aria-label="今日の記録を追加"
        className="fixed bottom-24 right-1/2 z-30 flex size-15 translate-x-[calc(min(50vw,14rem)-2rem)] items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-all hover:bg-primary/90 active:scale-95"
      >
        <Plus className="size-7" strokeWidth={2.5} />
      </button>
    </div>
  )
}
