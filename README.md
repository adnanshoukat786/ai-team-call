<div align="center">

# AI Team Call

**An open source voice assistant with a whole team of AI agents.**<br>
Create your AI teammates, give them tasks, and talk to them on a live call like colleagues. They ask before they send.<br>
Runs on your computer with your own Claude Code.

<img src="docs/demo.gif" alt="A call with four animated AI teammates: Mia answers, asks before sending an email, and a new teammate is created in the settings" width="100%">

[**Try the demo in your browser**](https://adnanshoukat786.github.io/ai-team-call/) · [Install](#install) · [How to use it](#how-to-use-it) · [How it stays safe](#how-it-stays-safe)

</div>

## Why you will like it

- **Just talk.** Say "Good morning, everyone" and each teammate reports. Ask about invoices and Otto answers. Interrupt whenever you like, they stop and listen.
- **They know what is going on.** Teammates look into your mail, calendar, shop or the web while you talk, and answer with real names, numbers and dates.
- **Make your own team.** Name, job, voice, color, shape, hat. Or describe who you need in one sentence.
- **Give real tasks, now or every Monday.** They work in the background while you keep talking.
- **They keep an eye on things.** "Watch my inbox between nine and five." You only hear from them when something is new.
- **One place for documents.** Plans, lists and notes from every call are in shared documents that the whole team can read and improve.
- **You decide.** Before anything is sent, deleted or paid, you see exactly what will happen and click yes or no.
- **Private voice.** Hearing and speaking run on your computer. No extra service, no extra key.

## Install

You need a Mac or Linux computer, [Node.js 20 or newer](https://nodejs.org), and [Claude Code](https://claude.com/product/claude-code), signed in once with `claude auth login`.

```
npx github:adnanshoukat786/ai-team-call
```

The page opens by itself at `http://localhost:4321`. Use the same command to start it again later. English only for now.

## How to use it

### 1. Start the call

Type your first name, load the voices once (843 MB, or 606 MB with the smaller hearing model), and click **Allow** so that your team can look into the apps you choose. Then click **Start call** and talk. You can also type.

<img src="docs/1-start.png" alt="Start screen with the Start call button and the apps that each teammate may look into" width="100%">

**Good first sentences**

| Say | What happens |
| --- | --- |
| "Good morning, everyone." | Each teammate tells you what matters today |
| "Mia, who is waiting for a reply?" | Mia looks into your mail and tells you |
| "Draft an answer to the first one." | Mia works in the background and shows you the result |
| "June, send me a plan every weekday at eight." | It is on the list and runs by itself |
| "Keep an eye on new orders until five." | June looks every hour and only speaks up when there is something new |
| "Remember that I like short mails." | Saved, also for the next call |

### 2. Say yes or no

When a teammate wants to send or change something, a card appears with the full content. Nothing happens before you click.

<img src="docs/2-approve.png" alt="Mia asks before sending an email. The card shows the recipient, the subject and the full text" width="100%">

### 3. Create a teammate

Open **Team settings > Add teammate**. Describe who you need and Claude creates them, or start with a ready-made one.

<img src="docs/3-new-teammate.png" alt="Create a teammate from one sentence or from a template" width="100%">

### 4. Choose the look, the voice and the tools

Change the job in your own words. Switch on only the apps and folders this teammate really needs. Apps come from your own Claude account, for example Gmail, Google Calendar, Slack, Notion or Shopify.

<img src="docs/4-settings.png" alt="Team settings with color, shape, voice, job description and apps" width="100%">

### 5. Plan tasks

Add a task for now, once, every day, every weekday or every week. Or choose **Keep an eye on it**: the teammate looks again and again in the hours you set, and stays silent if nothing is new. Tasks run while the app is open. If it was closed, you are asked before a missed task starts.

<img src="docs/5-task.png" alt="Planning a weekly task for Pax" width="100%">

### 6. Work on documents together

Say "save that as a list" and it appears under **Documents**. Read it, edit it, or ask any teammate to change it. Write down once how your company works, and everyone in the team can look it up. After a call you find short notes there with what was decided and who does what.

<img src="docs/6-documents.png" alt="A shared document with late invoices, and a field to ask a teammate for a change" width="100%">

### 7. Share a teammate

**Share as a file** saves the name, job, look, voice and tasks. Your folders, apps and notes stay with you. A friend opens it with **Open a shared teammate file**.

## Questions

<details>
<summary><b>What is AI Team Call?</b></summary>

A free, open source app for a voice call with several AI agents at once. Each agent has a name, a job, a voice and a face, uses only the apps you allow (for example Gmail, Google Calendar, Slack or Shopify), and works on tasks in the background. Speech recognition and text to speech run locally, the thinking is done by Claude Code.

</details>
<details>
<summary><b>What does it cost?</b></summary>

The app is free. Your team thinks with your own Claude Code, so it uses your Claude plan or your API key (`ANTHROPIC_API_KEY`), with their normal limits. Talking uses Sonnet and tasks use Opus by default. You can choose smaller models and switch the second check off under **Team settings > You and the app**.

</details>
<details>
<summary><b>I see the text but hear nothing.</b></summary>

Check that the browser tab is not muted, and that the voices are loaded (**Team settings > You and the app** shows it at the bottom). Chrome works best.

</details>
<details>
<summary><b>It does not hear me, or it reacts to its own voice.</b></summary>

Allow the microphone next to the address in your browser. Headphones help most. You can also switch off **Stop when I speak** in the settings.

</details>
<details>
<summary><b>An app is missing in the list.</b></summary>

Connect it in [Claude](https://claude.ai/customize/connectors), then click **look again** below the apps.

</details>
<details>
<summary><b>Where is my data?</b></summary>

In the folder `.ai-team-call` in your home folder: team, tasks, settings, documents, voices and the last 60 sentences of your calls. The documents are normal Markdown files in `shared`. Delete it to remove everything. What you say goes to Claude as text, and what teammates read for you too.

</details>
<details>
<summary><b>Does it work on Windows?</b></summary>

It is not tested there yet. If you try it, please tell us in an issue what happens.

</details>

## How it stays safe

| A teammate wants to | What happens |
| --- | --- |
| Look something up in a place you allowed | It just does it |
| Save or change a shared document | It does it, or asks first if you prefer |
| Change a file in a folder you allowed | It does it, or asks first if you prefer |
| Send, delete, pay, post, or run a command that changes something | **It always asks you first** |
| Open files with passwords and keys | Never |
| Use an app or folder you did not switch on | Never |

After a task that changed something, a second Claude checks the result with fresh eyes. Tasks that were missed while the app was closed are offered to you, they do not start on their own.

The rules are in one short file, [`src/safety.js`](src/safety.js), with [tests](test/rules.test.js). More in [SECURITY.md](SECURITY.md).

## How it works

<img src="docs/how-it-works.png" alt="How AI Team Call works: you talk, your computer turns speech into text, the right AI agent answers through Claude Code, and you hear the reply. Tasks run in the background, pass a safety gate and wait for your click" width="100%">

Plain Node.js and plain JavaScript, three dependencies, no build step. The characters are not videos or pictures. One small WebGL shader draws them live, and their mouths follow the exact length of every sound.

Want to change something? See [CONTRIBUTING.md](CONTRIBUTING.md). A new hat is a good first pull request.

## Thanks

To the makers of [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), [Parakeet](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3), [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx), [misaki](https://github.com/hexgrad/misaki) and [Bricolage Grotesque](https://github.com/ateliertriay/bricolage). All licenses are in [THIRD_PARTY.md](THIRD_PARTY.md).

Made by [Adnan Shoukat](https://adnanshoukat.com), who builds AI automations for companies. MIT license. Not affiliated with Anthropic.
