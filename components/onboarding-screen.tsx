'use client'

import { useState } from 'react'
import { Sparkles, Loader2, HeartHandshake, UserRound } from 'lucide-react'
import { Chip, FieldLabel } from '@/components/ui-kit'
import { CONCERNS, GENDERS, DEFAULT_PROFILE, type Profile, type AccountType } from '@/lib/health'
import { redeemLinkCode } from '@/lib/links'
import { LegalLinks } from '@/components/legal-page'
import { MIN_AGE, ageOf } from '@/lib/age'
import { cn } from '@/lib/utils'

const YEARS = Array.from({ length: 90 }, (_, i) => String(new Date().getFullYear() - i))
const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1))
const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1))

function DateSelect({
  value,
  onChange,
  options,
  suffix,
  label,
}: {
  value: string
  onChange: (v: string) => void
  options: string[]
  suffix: string
  label: string
}) {
  return (
    <div className="relative flex-1">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full appearance-none rounded-2xl border border-border bg-card py-3.5 pl-4 pr-8 text-sm font-medium text-foreground outline-none transition-all focus:border-primary focus:ring-2 focus:ring-primary/20"
      >
        <option value="" disabled>
          {suffix}
        </option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
            {suffix}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
        ▾
      </span>
    </div>
  )
}

export function OnboardingScreen({
  onComplete,
  onEnterApp,
  onCancel,
}: {
  onComplete: (p: Profile) => Promise<void>
  onEnterApp: () => void
  onCancel: () => void
}) {
  const [profile, setProfile] = useState<Profile>({
    ...DEFAULT_PROFILE,
    birthYear: '',
    birthMonth: '',
    birthDay: '',
  })
  const [agreed, setAgreed] = useState(false)
  const [guardianConfirmed, setGuardianConfirmed] = useState(false)
  const [linkCode, setLinkCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [linkError, setLinkError] = useState<string | null>(null)
  const [profileCreated, setProfileCreated] = useState(false)

  const isGuardian = profile.accountType === 'guardian'

  const age = isGuardian ? null : ageOf(profile)
  const tooYoung = age !== null && age < MIN_AGE
  const missing = isGuardian
    ? !guardianConfirmed && '保護者であることの確認にチェックを入れてください'
    : age === null && '生年月日を選んでください'
  const blocked = tooYoung || !!missing || !agreed

  const update = <K extends keyof Profile>(key: K, val: Profile[K]) =>
    setProfile((p) => ({ ...p, [key]: val }))

  const toggleConcern = (c: string) =>
    setProfile((p) => ({
      ...p,
      concerns: p.concerns.includes(c)
        ? p.concerns.filter((x) => x !== c)
        : [...p.concerns, c],
    }))

  const handleSubmit = async () => {
    setBusy(true)
    setLinkError(null)
    try {
      if (!profileCreated) {
        // 保護者には生年月日を聞かないため、これまでと同じ初期値で保存する。
        const { birthYear, birthMonth, birthDay } = DEFAULT_PROFILE
        await onComplete(isGuardian ? { ...profile, birthYear, birthMonth, birthDay } : profile)
        setProfileCreated(true)
      }
      if (isGuardian && linkCode.trim()) {
        try {
          await redeemLinkCode(linkCode.trim())
        } catch (e) {
          setLinkError(e instanceof Error ? e.message : '連携に失敗しました。')
          setBusy(false)
          return
        }
      }
      onEnterApp()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="px-6 pb-2 pt-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
          <Sparkles className="size-3.5" />
          はじめの設定
        </span>
        <h1 className="mt-3 text-pretty text-2xl font-extrabold leading-snug text-foreground">
          あなたのことを
          <br />
          少しだけ教えてください
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          入力した内容は、あとから変更できます。
        </p>
      </header>

      <div className="flex flex-1 flex-col gap-7 px-6 pb-8 pt-6">
        <div>
          <FieldLabel>アカウントの種類</FieldLabel>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['self', '本人として記録する', UserRound],
                ['guardian', '保護者として見守る', HeartHandshake],
              ] as [AccountType, string, typeof UserRound][]
            ).map(([type, label, Icon]) => (
              <button
                key={type}
                type="button"
                onClick={() => update('accountType', type)}
                aria-pressed={profile.accountType === type}
                className={cn(
                  'flex flex-col items-center gap-2 rounded-2xl border px-3 py-4 text-sm font-medium transition-all active:scale-[0.98]',
                  profile.accountType === type
                    ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30'
                    : 'border-border bg-card text-muted-foreground hover:border-primary/40',
                )}
              >
                <Icon className="size-6" />
                {label}
              </button>
            ))}
          </div>
          {isGuardian && (
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              保護者向けアカウントでは、連携した本人の体調記録（メモ・希死念慮・自傷の記録を除く）を見たり、保護者から見た様子を記録したりできます。
            </p>
          )}
        </div>

        <div>
          <FieldLabel>ニックネーム</FieldLabel>
          <input
            value={profile.nickname}
            onChange={(e) => update('nickname', e.target.value)}
            placeholder="例：はるちゃん"
            className="w-full rounded-2xl border border-border bg-card px-4 py-3.5 text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>

        {isGuardian && (
          <div>
            <FieldLabel>連携コード（あとからでも設定できます）</FieldLabel>
            <p className="mb-2 text-xs leading-relaxed text-muted-foreground">
              本人のアカウントの「基本情報」で発行した連携コードを入力してください。
            </p>
            <input
              value={linkCode}
              onChange={(e) => setLinkCode(e.target.value.toUpperCase())}
              placeholder="例：ABCD2345"
              maxLength={8}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              className="w-full rounded-2xl border border-border bg-card px-4 py-3.5 text-center font-mono text-lg font-bold tracking-[0.2em] text-foreground outline-none transition-all placeholder:text-sm placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
            {linkError && <p className="mt-2 text-sm text-destructive">{linkError}</p>}
          </div>
        )}

        {!isGuardian && (
          <>
        <div>
          <FieldLabel>生年月日</FieldLabel>
          <div className="flex gap-2">
            <DateSelect
              label="年"
              value={profile.birthYear}
              onChange={(v) => update('birthYear', v)}
              options={YEARS}
              suffix="年"
            />
            <DateSelect
              label="月"
              value={profile.birthMonth}
              onChange={(v) => update('birthMonth', v)}
              options={MONTHS}
              suffix="月"
            />
            <DateSelect
              label="日"
              value={profile.birthDay}
              onChange={(v) => update('birthDay', v)}
              options={DAYS}
              suffix="日"
            />
          </div>
          {tooYoung && (
            <div className="mt-3 rounded-2xl border border-border bg-secondary/60 p-4 text-sm leading-relaxed text-foreground">
              <p className="font-bold">ごめんなさい。今は{MIN_AGE}歳以上の方だけが登録できます。</p>
              <p className="mt-2">話したいことや、つらいことがあるときは、ここに電話できます。</p>
              <a href="tel:0120078310" className="mt-3 block rounded-xl bg-card px-3 py-2.5 font-bold">
                24時間子供SOSダイヤル　0120-0-78310
                <span className="block text-xs font-normal text-muted-foreground">24時間・無料</span>
              </a>
              <a href="tel:0120997777" className="mt-2 block rounded-xl bg-card px-3 py-2.5 font-bold">
                チャイルドライン　0120-99-7777
                <span className="block text-xs font-normal text-muted-foreground">
                  毎日16〜21時・無料（12月29日〜1月3日は休み）
                </span>
              </a>
            </div>
          )}
        </div>

        <div>
          <FieldLabel>性別</FieldLabel>
          <div className="grid grid-cols-2 gap-2">
            {GENDERS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => update('gender', g)}
                aria-pressed={profile.gender === g}
                className={cn(
                  'rounded-2xl border px-3 py-3.5 text-sm font-medium transition-all active:scale-[0.98]',
                  profile.gender === g
                    ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30'
                    : 'border-border bg-card text-muted-foreground hover:border-primary/40',
                )}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {(profile.gender === '女性' || profile.gender === 'その他') && (
          <div>
            <FieldLabel>生理の記録</FieldLabel>
            <p className="mb-2 text-xs leading-relaxed text-muted-foreground">
              オンにすると、体調記録の入力画面に生理の有無の項目が表示されます。あとから変更できます。
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  [true, '記録する'],
                  [false, '記録しない'],
                ] as const
              ).map(([v, label]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => update('trackPeriod', v)}
                  aria-pressed={profile.trackPeriod === v}
                  className={cn(
                    'rounded-2xl border px-3 py-3.5 text-sm font-medium transition-all active:scale-[0.98]',
                    profile.trackPeriod === v
                      ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30'
                      : 'border-border bg-card text-muted-foreground hover:border-primary/40',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <FieldLabel>いま気になっていること（複数選択可）</FieldLabel>
          <div className="flex flex-wrap gap-2">
            {CONCERNS.map((c) => (
              <Chip key={c} active={profile.concerns.includes(c)} onClick={() => toggleConcern(c)}>
                {c}
              </Chip>
            ))}
          </div>
        </div>

        <div>
          <FieldLabel>自由記述</FieldLabel>
          <textarea
            value={profile.freeNote}
            onChange={(e) => update('freeNote', e.target.value)}
            rows={4}
            placeholder="その他、気になることがあれば自由に書いてください"
            className="w-full resize-none rounded-2xl border border-border bg-card px-4 py-3.5 text-sm leading-relaxed text-foreground outline-none transition-all placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>
          </>
        )}
      </div>

      <div className="flex flex-col gap-3 px-6 pb-44">
        {isGuardian && (
          <label className="flex items-start gap-3 text-sm leading-relaxed text-foreground">
            <input
              type="checkbox"
              checked={guardianConfirmed}
              onChange={(e) => setGuardianConfirmed(e.target.checked)}
              className="mt-1 size-4.5 shrink-0 accent-primary"
            />
            本人の保護者で、18歳以上です
          </label>
        )}
        <label className="flex items-start gap-3 text-sm leading-relaxed text-foreground">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-1 size-4.5 shrink-0 accent-primary"
          />
          <span>
            <LegalLinks />
            を読み、体調や服薬などの記録が保存されることを含めて同意します
          </span>
        </label>
        <button
          type="button"
          onClick={onCancel}
          className="mt-2 self-start text-sm font-semibold text-muted-foreground underline"
        >
          登録をやめてログアウトする
        </button>
      </div>

      {/* Sticky footer */}
      <div
        className={cn(
          'fixed inset-x-0 bottom-0 border-t border-border bg-background/85 px-6 pb-7 pt-4 backdrop-blur-md',
          tooYoung && 'hidden',
        )}
      >
        <div className="mx-auto max-w-md">
          {blocked && !tooYoung && (
            <p className="mb-2 text-center text-xs text-muted-foreground">
              {missing || '規約とプライバシーポリシーへの同意にチェックを入れてください'}
            </p>
          )}
          <button
            type="button"
            onClick={handleSubmit}
            disabled={busy || blocked}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 text-base font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary/90 active:scale-[0.99] disabled:opacity-60"
          >
            {busy && <Loader2 className="size-5 animate-spin" />}
            この内容で登録して始める
          </button>
          {linkError && profileCreated && (
            <button
              type="button"
              onClick={() => {
                setLinkCode('')
                setLinkError(null)
                onEnterApp()
              }}
              className="mt-2 w-full rounded-2xl py-2.5 text-sm font-bold text-muted-foreground transition-all hover:bg-muted active:scale-[0.99]"
            >
              連携せずに始める（あとから設定できます）
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
