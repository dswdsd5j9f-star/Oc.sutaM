// A small command-line chat with Claude.
// Run: npm run chat   (type /exit or press Ctrl+D to quit, /clear to start over)
//
// Credentials: the zero-arg client reads ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN,
// or an `ant auth login` profile, in that order.
import Anthropic from '@anthropic-ai/sdk'
import * as readline from 'node:readline/promises'
import { stdin as input, stdout as output } from 'node:process'

const MODEL = 'claude-opus-5-5'

const client = new Anthropic()
const rl = readline.createInterface({ input, output })
let history: Anthropic.Beta.BetaMessageParam[] = []

console.log(`Chatting with ${MODEL}. /clear resets, /exit quits.\n`)

rl.on('close', () => {
  console.log('\nBye.')
  process.exit(0)
})

while (true) {
  const line = (await rl.question('you › ')).trim()
  if (!line) continue
  if (line === '/exit' || line === '/quit') break
  if (line === '/clear') {
    history = []
    console.log('(conversation cleared)\n')
    continue
  }

  history.push({ role: 'user', content: line })
  process.stdout.write('claude › ')

  try {
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 64000,
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      messages: history,
    })
    stream.on('text', (text) => process.stdout.write(text))
    const final = await stream.finalMessage()

    // Keep the full content (thinking blocks included) so later turns stay valid.
    history.push({ role: 'assistant', content: final.content })
    if (final.stop_reason === 'refusal') {
      process.stdout.write('[Claude declined to answer this one.]')
    } else if (final.stop_reason === 'max_tokens') {
      process.stdout.write('\n[reply cut off at max_tokens]')
    }
    process.stdout.write('\n\n')
  } catch (err) {
    history.pop() // drop the unanswered user turn so the history stays valid
    if (err instanceof Anthropic.AuthenticationError) {
      console.error('\nNot authenticated: set ANTHROPIC_API_KEY or run `ant auth login`.\n')
    } else if (err instanceof Anthropic.RateLimitError) {
      console.error('\nRate limited; wait a moment and try again.\n')
    } else if (err instanceof Anthropic.APIError) {
      console.error(`\nAPI error ${err.status ?? ''}: ${err.message}\n`)
    } else {
      throw err
    }
  }
}

rl.close()
