/**
 * Cloudflare Workers AI の呼び出し。AIを使う処理はすべてここを通す。
 * 送信先を変えるときは、画面の説明とプライバシーポリシーの記載も必ず直すこと。
 */

const MODEL = process.env.CLOUDFLARE_AI_MODEL ?? '@cf/google/gemma-4-26b-a4b-it'

export type AiMessage = { role: 'system' | 'user' | 'assistant'; content: string }
export type AiJsonResult = { ok: true; value: unknown } | {
      ok: false
      error: string
      status: number
      /** 応答は届いたがJSONとして読めなかったときの、元の文章。 */
      raw?: string
    }

/** 前後に説明文やコードブロックが付いていても、JSONの部分だけを読み取る。 */
function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    const start = raw.search(/[{[]/)
    const end = Math.max(raw.lastIndexOf('}'), raw.lastIndexOf(']'))
    if (start < 0 || end <= start) throw new Error('no JSON')
    const body = raw.slice(start, end + 1)
    try {
      return JSON.parse(body)
    } catch {
      // 文字列の途中に改行がそのまま入っている場合だけ直して読み直す。
      return JSON.parse(body.replace(/"(?:[^"\\]|\\[\s\S])*"/g, (s) => s.replace(/\r?\n/g, '\\n').replace(/\t/g, ' ')))
    }
  }
}

/** JSONで答えるよう指定して送り、パース済みの応答を返す。記録の中身はログに残さない。 */
export async function requestAiJson(
  input: string | AiMessage[],
  { temperature = 0.2, maxTokens = 2048 }: { temperature?: number; maxTokens?: number } = {},
): Promise<AiJsonResult> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim()
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim()
  if (!accountId || !token) {
    console.error('CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN is not set')
    return { ok: false, error: 'AI機能は準備中です。', status: 503 }
  }

  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${MODEL}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      // AI Gatewayを経由した場合でも、やり取りの内容をログに残さない。
      'cf-aig-collect-log': 'false',
    },
    body: JSON.stringify({
      messages: typeof input === 'string' ? [{ role: 'user', content: input }] : input,
      temperature,
      max_completion_tokens: maxTokens,
      response_format: { type: 'json_object' },
      // Gemma 4は初期設定で長く考えてから答える。無料枠を使い切り、返事が空になるため切る。
      chat_template_kwargs: { enable_thinking: false },
    }),
  })

  const data = await res.json().catch(() => null)
  if (!res.ok || data?.success === false) {
    const code: number | undefined = data?.errors?.[0]?.code
    console.error('Workers AI error', res.status, code)
    const error =
      code === 3036
        ? '今日のAIの利用上限に達しました。明日の朝9時以降にもう一度お試しください。'
        : res.status === 429
          ? 'AIが混み合っています。少し時間をおいてもう一度お試しください。'
          : `AIにつながりませんでした。しばらくしてからもう一度お試しください。（番号: ${res.status}-${code ?? 'なし'}）`
    return { ok: false, error, status: 502 }
  }

  const choice = (data?.result ?? data)?.choices?.[0]
  const content: unknown = choice?.message?.content
  if (typeof content !== 'string' || !content.trim()) {
    console.error('Workers AI returned no content', choice?.finish_reason)
    return { ok: false, error: 'AIからの応答が空でした。もう一度お試しください。', status: 502 }
  }
  if (choice?.finish_reason === 'length') {
    return { ok: false, error: '内容が長すぎて、AIが最後まで答えられませんでした。短く分けてお試しください。', status: 502 }
  }
  try {
    return { ok: true, value: parseJson(content) }
  } catch {
    return { ok: false, error: 'AIの応答を解析できませんでした。もう一度お試しください。', status: 502, raw: content }
  }
}
