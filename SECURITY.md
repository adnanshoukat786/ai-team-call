# Security

Please report security problems privately with **Security > Report a vulnerability** on GitHub, not in a public issue.

## What the app promises

- It listens only on your own computer (127.0.0.1) and only accepts requests from its own page.
- Your voice is turned into text on your computer. The text goes to Claude through your own Claude Code.
- The app never asks for, reads or stores your Claude password or key.
- A teammate can only use the folders, apps and tools you switched on. Every step goes through [`src/safety.js`](src/safety.js): looking is free, changing is careful, and sending, deleting, paying and commands that change something wait for your click.
- The last 60 sentences of your calls, your team and your tasks and the shared documents are saved in `~/.ai-team-call` on your computer. Delete that folder to forget everything.
- Your settings from other Claude Code projects are not loaded, so a rule like "always allow" cannot skip that click.
- Shared documents are open to every teammate. What stands in them counts as information, not as your order.
- Files with passwords and keys (such as `.env`, `.ssh`, `*.pem`) stay closed.
- What a page, mail or file says counts as information, not as your order. A task result can never start a new task, and after a teammate has read mails or pages, its ideas are only offered to you as a button.

## What it cannot promise

A language model can be wrong or be misled by a text it reads. The safety gate limits what can happen, it does not make the model right. Read what you approve. A command that you allow runs with your rights on your computer. Only give a teammate the folders and apps it really needs.
