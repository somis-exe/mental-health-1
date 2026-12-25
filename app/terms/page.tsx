import type { Metadata } from 'next'
import { LegalPage, LegalSection } from '@/components/legal-page'
import { MIN_AGE } from '@/lib/age'
import { SITE } from '@/lib/site'

export const metadata: Metadata = { title: `利用規約 — ${SITE.name}` }

export default function TermsPage() {
  return (
    <LegalPage title="利用規約">
      <p>
        この規約は、{SITE.operator}（以下「運営者」）が提供する{SITE.name}（以下「本アプリ」）を使うときの約束です。登録した方は、この規約に同意したものとします。
      </p>
      <LegalSection title="1. 使える方">
        <ul>
          <li>本人として記録するアカウントは、{MIN_AGE}歳以上の方が登録できます。</li>
          <li>保護者として見守るアカウントは、本人の保護者で18歳以上の方が登録できます。</li>
          <li>{MIN_AGE}歳以上18歳未満の方は、できれば保護者に相談してから使ってください。</li>
          <li>生年月日は正しく入力してください。</li>
        </ul>
      </LegalSection>
      <LegalSection title="2. 本アプリでできること">
        <p>
          体調や気分の記録、記録の振り返り、受診の準備、病院の検索、本人が連携した保護者との共有ができます。
        </p>
      </LegalSection>
      <LegalSection title="3. 医療の代わりにはなりません">
        <ul>
          <li>本アプリは、診断、治療、カウンセリング、緊急時の対応を行うものではありません。</li>
          <li>薬を変えたりやめたりする判断は、必ず主治医や薬剤師に相談してください。</li>
          <li>運営者は記録を常に見ているわけではありません。つらい気持ちを記録しても、運営者から連絡が届くことはありません。</li>
          <li>命の危険があるときは119番、死にたいほどつらいときは「よりそいホットライン」（0120-279-338、24時間・無料）などに連絡してください。</li>
        </ul>
      </LegalSection>
      <LegalSection title="4. AI機能">
        <ul>
          <li>AIの返事は、AIが自動で作った文章です。人が書いたり確認したりしたものではありません。</li>
          <li>まちがいが含まれることがあります。大切なことは、元の記録や専門家に確かめてください。</li>
          <li>利用が多い日は、上限に達して使えなくなることがあります。</li>
        </ul>
      </LegalSection>
      <LegalSection title="5. してはいけないこと">
        <ul>
          <li>他人になりすますこと、他人の情報を許可なく登録すること</li>
          <li>本人の意思に反して連携させ、記録を見ること</li>
          <li>児童生徒や従業員などの感情を、AI機能で判定したり評価したりすること</li>
          <li>不正アクセスなど、本アプリの運営をさまたげること</li>
          <li>法令に違反すること</li>
        </ul>
      </LegalSection>
      <LegalSection title="6. 変更・停止・退会">
        <ul>
          <li>運営者は、本アプリの内容を変えたり、提供を止めたりすることがあります。止めるときは、できるだけ早くお知らせします。</li>
          <li>アカウントとデータの削除を希望する方は、下の連絡先までお知らせください。</li>
          <li>規約に違反した方の利用を止めることがあります。</li>
        </ul>
      </LegalSection>
      <LegalSection title="7. 責任の範囲">
        <p>
          本アプリの不具合などで生じた損害について、運営者に故意または重大な過失がある場合や、法令で責任を免れることができない場合を除き、運営者は責任を負いません。
        </p>
      </LegalSection>
      <LegalSection title="8. 規約の変更と法律">
        <p>
          規約を変えるときは、内容と時期を本アプリで事前にお知らせします。この規約には日本の法律が適用されます。
        </p>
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
