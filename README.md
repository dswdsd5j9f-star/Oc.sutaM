# Mixpult

A six-channel mix console with a built-in four-bar loop in A minor, built with React, Vite and the Web Audio API.

```bash
npm install
npm run dev
```

- Drag knobs sideways and faders up or down; double-click any control to reset it.
- If the browser blocks audio, the loop still runs and drives the meters.

## Chat with Claude in the terminal

```bash
npm run chat
```

It asks for your Anthropic API key (typing is hidden; it is kept in memory only) unless `ANTHROPIC_API_KEY` is set or you are signed in with `ant auth login`. `/clear` starts over, `/exit` or Ctrl+D quits.

## Layout

| Path | What it holds |
| --- | --- |
| `src/mix/` | Mixer state: channel defaults, reducer, gain/dB math |
| `src/audio/MixEngine.ts` | Web Audio graph: per-channel tone → fader → pan + reverb send, master limiter |
| `src/audio/pattern.ts` | The loop: drums, bass, chords and lead per step |
| `src/hooks/useLoopPlayer.ts` | Lookahead scheduler and meter envelopes |
| `src/components/` | `TransportBar`, `ChannelStrip`, `MasterStrip`, `Knob`, `Fader`, `Meter`, `ToggleButton` |
| `scripts/chat.ts` | Command-line chat with Claude (`npm run chat`) |
| `src/index.css` | Colour, type and size tokens |
