const KEY_STORAGE = 'johnnix.jarvis.apiKey'

export function loadKey(): string {
  try {
    return localStorage.getItem(KEY_STORAGE) ?? ''
  } catch {
    return ''
  }
}

export function saveKey(key: string) {
  try {
    if (key) localStorage.setItem(KEY_STORAGE, key)
    else localStorage.removeItem(KEY_STORAGE)
  } catch {
    // Storage blocked (private mode): the key lives only for this session.
  }
}

export type ChatTurn = { role: 'user' | 'assistant'; text: string }
