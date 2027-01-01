<div align="center">

# AI Team Call

**Hop on a live call with your own AI team.**<br>
Create teammates, give them tasks, and talk to them like colleagues. They ask before they send.

<img src="docs/demo.gif" alt="A call with four animated AI teammates: Mia answers, asks before sending an email, and a new teammate is created in the settings" width="100%">

[**Try the demo in your browser**](https://adnanshoukat786.github.io/ai-team-call/) · [Install](#install) · [How it stays safe](#how-it-stays-safe)

</div>

## What you can do

- **Just talk.** Say "Good morning, everyone" and each teammate reports. Ask Otto about invoices and Otto answers. Interrupt whenever you like.
- **Make your own team.** Name, job, voice, color, shape, hat. Or describe who you need in one sentence and let Claude create them.
- **Give real tasks.** "Draft a reply to Dana." "Check my website every morning at seven." Teammates work in the background while you keep talking.
- **Stay in control.** Before anything is sent, deleted or paid, you see exactly what will happen and click yes or no.
- **Connect your apps.** Gmail, Slack, Notion, Calendar and everything else that is connected to your Claude.
- **Share teammates.** Save one as a file and send it to a friend. Your folders, apps and notes stay with you.

Speech runs on your computer. No extra speech service, no extra key, and your voice never leaves your machine.

## Install

You need a Mac or Linux computer, [Node.js 20 or newer](https://nodejs.org), and [Claude Code](https://claude.com/product/claude-code), signed in once (`claude auth login`).

```
npx github:adnanshoukat786/ai-team-call
```

The page opens by itself. On the first start you can load the voices (843 MB, or 606 MB with the smaller hearing model). Until then you can already type. English only for now.

<details>
<summary>What does it cost?</summary>

The app is free. Your team thinks with your own Claude Code, so it uses your Claude plan or your API key (`ANTHROPIC_API_KEY`), with their normal limits. Talking uses Sonnet and tasks use Opus by default. You can choose smaller models and switch the second check off under **Team settings > You and the app**.

</details>
<details>
<summary>Does it work on Windows?</summary>

It is not tested there yet. If you try it, please tell us in an issue what happens.

</details>

## How it stays safe

| A teammate wants to | What happens |
| --- | --- |
| Look something up in a place you allowed | It just does it |
| Change a file in a folder you allowed | It does it, or asks first if you prefer |
| Send, delete, pay, post, or run a command that changes something | **It always asks you first** |
| Open files with passwords and keys | Never |
| Use an app or folder you did not switch on | Never |

After a task that changed something, a second Claude checks the result with fresh eyes. Tasks that were missed while the app was closed are offered to you, they do not start on their own.

The rules are in one short file, [`src/safety.js`](src/safety.js), with [tests](test/rules.test.js). More in [SECURITY.md](SECURITY.md).

## How it works

```
your voice ─▶ Silero VAD + Parakeet ─▶ who should answer? ─▶ Claude Code (one per teammate)
                                                                   │
your ears  ◀─ Kokoro voice + lip movements ◀─ sentence by sentence ◀┤
                                                                   ▼
                                     tasks in the background ─▶ safety gate ─▶ your click
```

Plain Node.js and plain JavaScript, three dependencies, no build step. The characters are not videos or pictures. One small WebGL shader draws them live, and their mouths follow the exact length of every sound.

Want to change something? See [CONTRIBUTING.md](CONTRIBUTING.md). A new hat is a good first pull request.

## Thanks

To the makers of [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), [Parakeet](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3), [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx), [misaki](https://github.com/hexgrad/misaki) and [Bricolage Grotesque](https://github.com/ateliertriay/bricolage). All licenses are in [THIRD_PARTY.md](THIRD_PARTY.md).

Made by [Adnan Shoukat](https://adnanshoukat.com), who builds AI automations for companies. MIT license. Not affiliated with Anthropic.
