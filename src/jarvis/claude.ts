import Anthropic from '@anthropic-ai/sdk'

import type { ChatTurn } from './keys'

export const JARVIS_MODEL = 'claude-opus-5-5'

const SYSTEM = `You are Jarvis, the built-in assistant of JohnniX, a small music-mixing app.
The app is a six-channel mixer (each channel has level, pan and tone knobs, plus mute and solo),
a master fader, play/stop and a tempo control for a four-bar loop.
Answer briefly and in a friendly, confident tone. Reply in the language the user writes in.
Use plain text; short lists are fine, but no Markdown headings or tables.`


/**
 * Streams Jarvis's reply. The key never leaves this device except to go to api.anthropic.com.
 * Calls onText with each new piece of text and resolves with the full reply.
 */
export async function askJarvis(
  apiKey: string,
  history: ChatTurn[],
  onText: (delta: string) => void,
  signal: AbortSignal,
): Promise<string> {
  // Browser use is allowed on purpose: the key is the user's own, typed into their own device.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true })

  const stream = client.beta.messages.stream(
    {
      model: JARVIS_MODEL,
      max_tokens: 4000,
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      messages: history.map((t) => ({ role: t.role, content: t.text })),
    },
    { signal },
  )
  stream.on('text', onText)
  const final = await stream.finalMessage()

  const text = final.content
    .flatMap((b) => (b.type === 'text' ? [b.text] : []))
    .join('')
  if (final.stop_reason === 'refusal') {
    return text || 'Sorry, I can’t help with that one.'
  }
  return text
}

export function describeError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) return 'That API key was rejected. Check it in settings.'
  if (err instanceof Anthropic.PermissionDeniedError) return 'This key isn’t allowed to use this model.'
  if (err instanceof Anthropic.RateLimitError) return 'Too many requests right now. Try again in a moment.'
  if (err instanceof Anthropic.APIConnectionError) return 'Can’t reach Claude. Are you online?'
  if (err instanceof Anthropic.APIError) return `Claude error ${err.status ?? ''}: ${err.message}`
  return 'Something went wrong. Try again.'
}
