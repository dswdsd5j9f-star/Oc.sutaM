import { useEffect, useRef, useState } from 'react'
import { loadKey, saveKey, type ChatTurn } from './keys'
import './Jarvis.css'

export function Jarvis() {
  const [open, setOpen] = useState(false)
  const [apiKey, setApiKey] = useState(loadKey)
  const [showSettings, setShowSettings] = useState(() => !loadKey())
  const [draftKey, setDraftKey] = useState('')
  const [turns, setTurns] = useState<ChatTurn[]>([])
  const [streaming, setStreaming] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [input, setInput] = useState('')
  const abortRef = useRef<AbortController | null>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [turns, streaming, error])

  useEffect(() => {
    if (open && !showSettings) inputRef.current?.focus()
  }, [open, showSettings])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  async function send() {
    const text = input.trim()
    if (!text || busy || !apiKey) return
    const history: ChatTurn[] = [...turns, { role: 'user', text }]
    setTurns(history)
    setInput('')
    setError('')
    setStreaming('')
    setBusy(true)
    const ctrl = new AbortController()
    abortRef.current = ctrl
    let partial = ''
    try {
      // The Claude SDK is loaded only when Jarvis is first used, so the mixer still opens fast.
      const { askJarvis } = await import('./claude')
      const reply = await askJarvis(apiKey, history, (d) => {
        partial += d
        setStreaming(partial)
      }, ctrl.signal)
      setTurns([...history, { role: 'assistant', text: reply }])
    } catch (err) {
      if (ctrl.signal.aborted) {
        if (partial) setTurns([...history, { role: 'assistant', text: partial }])
      } else {
        const { describeError } = await import('./claude')
        setError(describeError(err))
        // Put the question back so it can be re-sent.
        setTurns(turns)
        setInput(text)
      }
    } finally {
      setStreaming('')
      setBusy(false)
      abortRef.current = null
    }
  }

  function saveSettings() {
    const k = draftKey.trim()
    if (!k) return
    saveKey(k)
    setApiKey(k)
    setDraftKey('')
    setShowSettings(false)
    setError('')
  }

  function forgetKey() {
    saveKey('')
    setApiKey('')
    setDraftKey('')
    setShowSettings(true)
  }

  return (
    <>
      <button
        type="button"
        className="jarvis-fab"
        aria-expanded={open}
        aria-controls="jarvis-panel"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="jarvis-fab__dot" aria-hidden="true" />
        Jarvis
      </button>

      {open && (
        <section id="jarvis-panel" className="jarvis" role="dialog" aria-label="Jarvis assistant">
          <header className="jarvis__head">
            <div>
              <h2 className="jarvis__title">Jarvis</h2>
              <p className="caption">Powered by Claude</p>
            </div>
            <button
              type="button"
              className="jarvis__icon"
              aria-label="Settings"
              aria-pressed={showSettings}
              onClick={() => setShowSettings((s) => !s)}
            >
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" />
              </svg>
            </button>
            <button type="button" className="jarvis__icon" aria-label="Close" onClick={() => setOpen(false)}>
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M3 3l10 10M13 3 3 13" />
              </svg>
            </button>
          </header>

          {showSettings ? (
            <form
              className="jarvis__settings"
              onSubmit={(e) => {
                e.preventDefault()
                saveSettings()
              }}
            >
              <label htmlFor="jarvis-key" className="jarvis__label">Anthropic API key</label>
              <input
                id="jarvis-key"
                type="password"
                autoComplete="off"
                spellCheck={false}
                placeholder={apiKey ? 'Saved on this device' : 'sk-ant-…'}
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
              />
              <p className="jarvis__hint">
                Jarvis talks to Claude with your own key. It is kept only on this device and sent only to
                Anthropic. Get one at{' '}
                <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer">
                  console.anthropic.com
                </a>
                .
              </p>
              <div className="jarvis__row">
                <button type="submit" className="jarvis__primary" disabled={!draftKey.trim()}>Save key</button>
                {apiKey && (
                  <button type="button" className="jarvis__ghost" onClick={forgetKey}>Forget key</button>
                )}
              </div>
            </form>
          ) : (
            <>
              <div className="jarvis__log" ref={logRef} aria-live="polite">
                {turns.length === 0 && !busy && (
                  <p className="jarvis__empty">Hi, I’m Jarvis. Ask me anything, or ask how to get a better mix.</p>
                )}
                {turns.map((t, i) => (
                  <p key={i} className={`jarvis__msg jarvis__msg--${t.role}`}>{t.text}</p>
                ))}
                {busy && (
                  <p className="jarvis__msg jarvis__msg--assistant">
                    {streaming || <span className="jarvis__typing" aria-label="Jarvis is thinking">…</span>}
                  </p>
                )}
                {error && <p className="jarvis__error" role="alert">{error}</p>}
              </div>

              <form
                className="jarvis__compose"
                onSubmit={(e) => {
                  e.preventDefault()
                  void send()
                }}
              >
                <textarea
                  ref={inputRef}
                  rows={1}
                  placeholder="Ask Jarvis…"
                  aria-label="Message to Jarvis"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      void send()
                    }
                  }}
                />
                {busy ? (
                  <button type="button" className="jarvis__primary" onClick={() => abortRef.current?.abort()}>Stop</button>
                ) : (
                  <button type="submit" className="jarvis__primary" disabled={!input.trim()}>Send</button>
                )}
              </form>
              {turns.length > 0 && !busy && (
                <button type="button" className="jarvis__ghost jarvis__clear" onClick={() => { setTurns([]); setError('') }}>
                  New chat
                </button>
              )}
            </>
          )}
        </section>
      )}
    </>
  )
}
