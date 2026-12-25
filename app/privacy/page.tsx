import type { Metadata } from 'next'
import { LegalPage, LegalSection } from '@/components/legal-page'
import { MIN_AGE } from '@/lib/age'
import { SITE } from '@/lib/site'

export const metadata: Metadata = { title: `プライバシーポリシー — ${SITE.name}` }

export default function PrivacyPage() {
  return (
    <LegalPage title="プライバシーポリシー">
      <p>
        {SITE.operator}（以下「運営者」）は、{SITE.name}（以下「本アプリ」）で扱う情報を次のとおり取り扱います。
      </p>
      <LegalSection title="1. 集める情報">
        <ul>
          <li>登録の情報：メールアドレス。Googleでログインした場合は、Googleから受け取る名前などの基本情報</li>
          <li>基本情報：ニックネーム、生年月日、性別、気になっていること、自由記述</li>
          <li>体調の記録：気分、症状、睡眠、食欲、運動、入浴、服薬、生理、希死念慮・自傷の有無、メモ</li>
          <li>連携の情報：保護者との連携、共有した病院</li>
          <li>利用状況：ページの閲覧数など（Vercel Analytics）。記録の中身は含みません</li>
        </ul>
        <p>体調の記録には、病状や服薬など、特に配慮が必要な情報が含まれます。本人の同意を得て集めます。</p>
      </LegalSection>
      <LegalSection title="2. 使う目的">
        <ul>
          <li>記録の保存・表示、レポートの作成、AI機能、保護者との共有など、本アプリの機能を提供するため</li>
          <li>問い合わせへの対応、不具合の調査、安全な運営のため</li>
          <li>個人がわからない形で利用状況を調べ、本アプリを良くするため</li>
        </ul>
        <p>広告には使いません。情報を売ることもありません。</p>
      </LegalSection>
      <LegalSection title="3. 保護者との共有">
        <p>
          本人が発行した連携コードを保護者が入力すると、保護者は本人の体調の記録を見られるようになります。メモ、希死念慮、自傷の記録は共有されません。連携は本人が「基本情報」からいつでも解除できます。
        </p>
      </LegalSection>
      <LegalSection title="4. AI機能で送る情報">
        <ul>
          <li>AI機能を使ったときだけ、返事を作るために必要な情報を、Cloudflare, Inc.（アメリカ）のWorkers AIへ送ります。</li>
          <li>送るのは、入力した文章と、機能によっては体調の記録（メモ、希死念慮・自傷の有無を含む）です。メールアドレスとニックネームの項目は送りません。</li>
          <li>Cloudflareは、送られた内容をAIの学習に使わず、処理が終わったあとは保存しないと説明しています。</li>
          <li>「AI相談」の会話は保存されず、ページを閉じると消えます。</li>
          <li>送りたくない場合は、AI機能を使わなくても記録やレポートを利用できます。</li>
        </ul>
      </LegalSection>
      <LegalSection title="5. 情報を預けている会社">
        <ul>
          <li>Supabase：登録の情報と記録の保存</li>
          <li>Vercel Inc.（アメリカ）：本アプリの配信、閲覧数の集計</li>
          <li>Cloudflare, Inc.（アメリカ）：AI機能</li>
          <li>Google LLC（アメリカ）：Googleでログインした場合の本人確認</li>
        </ul>
        <p>
          情報が日本の外で扱われることがあります。上の場合と、法令にもとづく場合や人の命を守るために必要な場合を除き、本人の同意なく第三者に渡しません。
        </p>
      </LegalSection>
      <LegalSection title={`6. ${MIN_AGE}歳未満の方`}>
        <p>
          {MIN_AGE}歳未満の方は、本人のアカウントを新しく登録できません。{MIN_AGE}歳未満の方の情報が登録されているとわかったときは、本人や保護者と相談のうえ、削除などの対応をします。
        </p>
      </LegalSection>
      <LegalSection title="7. 安全のための取り組み">
        <p>通信の暗号化、ログインによる本人確認、本人以外が記録を見られないようにする設定を行います。</p>
      </LegalSection>
      <LegalSection title="8. 確認・訂正・削除">
        <p>
          記録と基本情報は、本アプリで確認・訂正できます。情報の開示、利用の停止、アカウントとデータの削除を希望する方は、下の連絡先までお知らせください。本人であることを確認してから対応します。
        </p>
      </LegalSection>
      <LegalSection title="9. 変更">
        <p>内容を変えるときは、本アプリでお知らせします。大切な変更のときは、あらためて同意をお願いすることがあります。</p>
      </LegalSection>
      <LegalSection title="連絡先">
        <p>
          {SITE.operator}
          <br />
          {SITE.contact}
        </p>
      </LegalSection>
    </LegalPage>
  )
}
