import type { Profile } from '@/lib/health'

/** 本人アカウントを登録でき、AI機能を使える年齢の下限。変えるときは利用規約とプライバシーポリシーも直す。 */
export const MIN_AGE = 16

type Birth = Pick<Profile, 'birthYear' | 'birthMonth' | 'birthDay'>

/** 日本時間の今日の時点での満年齢。生年月日がそろっていなければnull。 */
export function ageOf(birth: Birth, now: Date = new Date()): number | null {
  const [y, m, d] = [birth.birthYear, birth.birthMonth, birth.birthDay].map(Number)
  if (!y || !m || !d) return null
  const [ty, tm, td] = new Date(now.getTime() + 9 * 3_600_000).toISOString().slice(0, 10).split('-').map(Number)
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0)
}

/** AI機能を使えるか。保護者アカウントは登録時に18歳以上であることを確認している。 */
export function canUseAi(profile: Birth & Pick<Profile, 'accountType'>): boolean {
  if (profile.accountType === 'guardian') return true
  const age = ageOf(profile)
  return age !== null && age >= MIN_AGE
}
