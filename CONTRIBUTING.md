# Contributing

Ideas, bug reports and pull requests are welcome.

```
git clone https://github.com/adnanshoukat786/ai-team-call
cd ai-team-call && npm install
npm start          # the app
npm test           # all tests, no Claude account or download needed
```

There is no build step. The page is plain JavaScript in `web/`, the app is plain Node.js in `src/`.

| File | Job |
| --- | --- |
| `src/call.js` | Who speaks, what they say, when they stop |
| `src/work.js` | Teammates at work, results, the second check |
| `src/safety.js` | Every step of a teammate is decided here |
| `src/schedule.js` | Tasks with a time |
| `src/speech.js`, `*-worker.js`, `src/phonemes.js`, `src/lips.js` | Hearing, voices and mouths |
| `web/character.js` | The characters, drawn with one WebGL shader |
| `web/demo.js` | The demo without a server |

**Good first ideas:** a new body shape or hat in `web/character.js`, a new ready-made teammate in `web/templates.js`, a better pronunciation in `src/phonemes.js`.

Please keep it small, keep the words on the screen simple, and add a test when you touch `src/safety.js`.
