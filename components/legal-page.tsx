import Link from 'next/link'
import { Logo } from '@/components/ui-kit'
import { SITE } from '@/lib/site'

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh max-w-2xl bg-background px-6 py-8 text-foreground">
      <Link href="/" aria-label="アプリに戻る">
        <Logo />
      </Link>
      <h1 className="mt-8 text-2xl font-extrabold">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">施行日：{SITE.effectiveDate}</p>
      <div className="mt-6 flex flex-col gap-7 text-[15px] leading-loose">{children}</div>
      <Link href="/" className="mt-10 inline-block text-sm font-bold text-primary underline">
        アプリに戻る
      </Link>
    </main>
  )
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 [&_ul]:list-disc [&_ul]:pl-5">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  )
}

/** 登録画面などから、入力中の内容を消さずに読めるよう別のタブで開く。 */
export function LegalLinks() {
  const cls = 'font-semibold text-primary underline'
  return (
    <>
      <a href="/terms" target="_blank" className={cls}>
        利用規約
      </a>
      と
      <a href="/privacy" target="_blank" className={cls}>
        プライバシーポリシー
      </a>
    </>
  )
}
