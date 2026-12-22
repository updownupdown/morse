# MorsePlay

A web app for learning Morse code by sending and receiving.

<a href="https://updownupdown.github.io/morse/" target="_blank">Open MorsePlay</a>

## What's in it

- **Learn**: every code with its sound, a list of the characters you miss most, learning and know, and a guide to timing.
- **Practice**
  - **Send** and **Receive**: Auto practice follows the Koch order, starting with two characters and adding the next once you know them. Specific drills cover letters, numbers, symbols, words, sentences and abbreviations.
  - **On Air**: a conversation with a station in Morse at three levels, and stream copy, which plays line after line to type, with levels from Beginner to Hard (or Auto, which moves with you) and controls to replay a word or line, undo a letter or show one.
- **Translate**: text to Morse and back.

It keys with a straight key or Iambic A, Iambic B and Ultimatic paddles, by touch, mouse or keyboard. Progress is remembered per character in the browser, and weak characters come up more often. The app installs to a home screen and works offline. Vibration and an on-screen light can stand in for sound.

## Development

```
npm install
npm run dev      # local server
npm test         # unit tests (Vitest)
npm run lint     # ESLint
npm run build    # type-check and build to dist/
```

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`.

## Layout

| Path | What lives there |
| --- | --- |
| `src/morse/` | Timing, playback schedules and the key decoder. No React. |
| `src/progress/` | Per-character records, mastery, Koch lessons and adaptive picking. |
| `src/quiz/` | The Send and Receive round as a pure state machine. |
| `src/data/` | Codes, word lists, abbreviations and On Air conversation scripts. |
| `src/components/` | Screens and shared UI. |
| `src/hooks/` | Audio, the straight key and paddles, routing, storage. |
