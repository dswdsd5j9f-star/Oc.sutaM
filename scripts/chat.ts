// A small command-line chat with Claude.
// Run: npm run chat   (type /exit or press Ctrl+D to quit, /clear to start over)
//
// Credentials: the zero-arg client reads ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN,
// or an `ant auth login` profile, in that order.
import Anthropic from '@anthropic-ai/sdk'
import * as readline from 'node:readline/promises'
import { Writable } from 'node:stream'
import { stdin as input, stdout } from 'node:process'

const MODEL = 'claude-opus-5-5'

// readline writes through this stream, so typing can be hidden while a key is entered.
let muted = false
const output = new Writable({
  write(chunk: Buffer, _enc, done) {
    if (!muted) stdout.write(chunk)
    done()
  },
})
const rl = readline.createInterface({ input, output, terminal: stdout.isTTY })
let history: Anthropic.Beta.BetaMessageParam[] = []

rl.on('close', () => {
  console.log('\nBye.')
  process.exit(0)
})

/** Reads a line without echoing it, so the key never shows on screen. */
async function askHidden(prompt: string): Promise<string> {
  stdout.write(prompt)
  muted = true
  try {
    return (await rl.question('')).trim()
  } finally {
    muted = false
    stdout.write('\n')
  }
}

/** Checks a client's credential with a free call; returns false on a rejected key. */
async function works(client: Anthropic): Promise<boolean> {
  try {
    await client.models.retrieve(MODEL)
    return true
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) return false
    if (err instanceof Anthropic.APIError) throw err
    // No credential found at all (e.g. no env var and no `ant auth login` profile).
    return false
  }
}

/** Uses an existing credential if one works; otherwise asks for an API key. */
async function getClient(): Promise<Anthropic> {
  if (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) {
    const client = new Anthropic()
    if (await works(client)) return client
    console.log('The key in your environment was rejected.')
  } else {
    try {
      const client = new Anthropic() // picks up an `ant auth login` sign-in, if any
      if (await works(client)) return client
    } catch {
      // no sign-in on this machine; fall through to asking for a key
    }
  }

  console.log('Paste your Anthropic API key (create one at platform.claude.com → API keys).')
  console.log('It is kept in memory for this run only and is not shown or saved.\n')
  while (true) {
    const apiKey = await askHidden('API key › ')
    if (!apiKey) continue
    const client = new Anthropic({ apiKey })
    process.stdout.write('Checking… ')
    if (await works(client)) {
      console.log('OK.\n')
      return client
    }
    console.log('that key was rejected. Try again, or Ctrl+D to quit.\n')
  }
}

const client = await getClient()
console.log(`Chatting with ${MODEL}. /clear resets, /exit quits.\n`)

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
