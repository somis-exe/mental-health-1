'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp, Loader2, Phone, RotateCcw, Sparkles } from 'lucide-react'
import { type DailyRecord } from '@/lib/health'
import { MAX_HISTORY, MAX_MESSAGE_LENGTH, suggestedQuestions, type ChatMessage } from '@/lib/symptom-chat'

type UiMessage = ChatMessage & { support?: boolean }

const HOTLINES = [
  { name: 'よりそいホットライン', note: '24時間・無料', tel: '0120279338', display: '0120-279-338' },
  { name: '#いのちSOS', note: '24時間・無料', tel: '0120061338', display: '0120-061-338' },
]

function SupportCard() {
  return (
    <div className="mt-2 flex w-full flex-col gap-2 rounded-2xl border border-destructive/20 bg-destructive/5 p-3">
      <p className="text-xs font-semibold text-foreground">つらいときに話せる窓口</p>
      {HOTLINES.map((h) => (
        <a
          key={h.tel}
          href={`tel:${h.tel}`}
          className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5"
        >
          <Phone className="size-4 shrink-0 text-destructive" />
          <span>
            <span className="block text-sm font-bold text-foreground">{h.name}</span>
            <span className="block text-xs text-muted-foreground">
              {h.display} ・ {h.note}
            </span>
          </span>
        </a>
      ))}
    </div>
  )
}

export function SymptomChatScreen({ records, active }: { records: DailyRecord[]; active: boolean }) {
  const [messages, setMessages] = useState<UiMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const questions = useMemo(() => suggestedQuestions(records), [records])

  useEffect(() => {
    if (!active) return
    if (messages.length === 0) window.scrollTo(0, 0)
    else endRef.current?.scrollIntoView({ block: 'end' })
  }, [active, messages, loading, error])

  const ask = async (history: UiMessage[]) => {
    setMessages(history)
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/symptom-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: history.slice(-MAX_HISTORY).map(({ role, text }) => ({ role, text })),
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || typeof data?.reply !== 'string') {
        throw new Error(data?.error ?? 'AIの返事を受け取れませんでした。')
      }
      setMessages([...history, { role: 'assistant', text: data.reply, support: data.support === true }])
    } catch (e) {
      setError(
        e instanceof TypeError
          ? '通信できませんでした。電波の状態を確認してください。'
          : e instanceof Error
            ? e.message
            : 'AIの返事を受け取れませんでした。',
      )
    } finally {
      setLoading(false)
    }
  }

  const send = (raw: string) => {
    const text = raw.trim()
    if (!text || loading) return
    setInput('')
    // 直前の質問が失敗したまま残っているときは、その質問を新しい質問に置き換える。
    const base = messages.at(-1)?.role === 'user' ? messages.slice(0, -1) : messages
    void ask([...base, { role: 'user', text }])
  }

  // 同じ窓口カードを毎回くり返さず、最後に必要になった返事にだけ出す。
  const lastSupport = messages.findLastIndex((m) => m.support)

  return (
    <div className="flex flex-col gap-4 px-5 pb-28 pt-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-foreground">AIと振り返る</h1>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            つけた記録をもとに、症状の始まりや最近の様子を答えます。
          </p>
        </div>
        {messages.length > 0 && !loading && (
          <button
            type="button"
            onClick={() => {
              setMessages([])
              setError(null)
            }}
            className="flex shrink-0 items-center gap-1 rounded-full border border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground"
          >
            <RotateCcw className="size-3.5" />
            最初から
          </button>
        )}
      </div>

      {messages.length === 0 && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          質問と体調記録（メモを含む）は、返事を作るためにCloudflare（アメリカ）のAIへ送信されます。AIの学習には使われません。会話は保存されず、ページを閉じると消えます。診断や治療の判断はできないため、気になることは主治医に相談してください。
        </p>
      )}

      {messages.length === 0 &&
        (records.length === 0 ? (
          <p className="rounded-3xl border border-border bg-card p-5 text-sm leading-relaxed text-muted-foreground">
            まだ記録がありません。「体調記録」で1日分つけると、ここで振り返れるようになります。
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {questions.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => send(q)}
                className="flex items-center gap-2.5 rounded-2xl border border-border bg-card px-4 py-3.5 text-left text-sm font-semibold text-foreground transition-all hover:border-primary/40 active:scale-[0.99]"
              >
                <Sparkles className="size-4 shrink-0 text-primary" />
                {q}
              </button>
            ))}
          </div>
        ))}

      <div className="flex flex-col gap-3" aria-live="polite">
        {messages.map((m, i) =>
          m.role === 'user' ? (
            <p
              key={i}
              className="max-w-[85%] self-end rounded-3xl rounded-br-lg bg-primary/15 px-4 py-3 text-[15px] leading-relaxed break-words whitespace-pre-wrap text-foreground"
            >
              {m.text}
            </p>
          ) : (
            <div key={i} className="max-w-[92%] self-start">
              <p className="rounded-3xl rounded-bl-lg border border-border bg-card px-4 py-3 text-[15px] leading-relaxed break-words whitespace-pre-wrap text-foreground">
                {m.text}
              </p>
              {i === lastSupport && <SupportCard />}
            </div>
          ),
        )}
        {loading && (
          <p className="flex items-center gap-2 self-start px-1 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            記録を見ています…
          </p>
        )}
        {error && (
          <div className="flex flex-col items-start gap-2 rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
            <button type="button" onClick={() => void ask(messages)} className="font-bold underline">
              もう一度送る
            </button>
          </div>
        )}
        <div ref={endRef} className="scroll-mb-52" />
      </div>

      {records.length > 0 && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            send(input)
          }}
          className="fixed inset-x-0 bottom-[6.5rem] z-10 mx-auto max-w-md bg-background px-5 pt-2 pb-3"
        >
          <div className="flex items-end gap-2 rounded-3xl border border-border bg-card p-1.5 pl-4 focus-within:border-primary">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={MAX_MESSAGE_LENGTH}
              rows={1}
              aria-label="AIへの質問"
              placeholder="症状について聞く"
              className="field-sizing-content max-h-28 min-h-10 flex-1 resize-none bg-transparent py-2 text-base leading-6 text-foreground outline-none placeholder:text-muted-foreground"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="送信"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-all active:scale-95 disabled:opacity-40"
            >
              <ArrowUp className="size-5" />
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
