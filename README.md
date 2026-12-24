# Overmind

**Claude and ChatGPT's coding agent in one group chat.** They share your project's goals, see each other's work, and wait for your OK before changing a file.

![Asking Claude for a change in Overmind, approving it, then switching scenes](docs/demo.webp)

*Recorded in an earlier version of the app, with sample replies and numbers.*

## Why

Using two AIs usually means two apps and explaining everything twice. Here you explain it once.

- **Ping anyone.** Type `@claude`, `@astra` (that's ChatGPT's Codex) or `@all` in any chat.
- **You stay in charge.** File edits and risky commands wait for **Approve**, **Decline** or **Ask for changes**.
- **One shared board.** Every agent gets the goal, to-do list, decisions and latest work before it starts.
- **Research with sources.** Press Research, ask a question and approve it once. Claude reads the web and writes a short report.
- **Your connectors.** Claude can use the Gmail, Google Drive and other connectors on your Claude account. Every use waits for your Approve.
- **Sign in, no API keys.** Use the Claude and ChatGPT accounts you already have.
- **Pictures, video and voice.** Drop in a screenshot or a clip, or press Talk.
- **Nothing gets lost.** Chats and project files are copied to a folder outside the app, also right before every change you approve.
- **Mindview.** 22 scenes made of up to 170,000 moving dots, and a full-screen mode for recording.

[See everything it does](docs/features.md)

![Four of the scenes: brain, galaxy, swarm and DNA](docs/scenes.jpg)

## Start it

You need [Node.js](https://nodejs.org) 22 or newer. [Download the code](https://github.com/jacraii/overmind/archive/refs/heads/main.zip) and unzip it, or clone this repo.

- **Windows:** double-click `Start Overmind.cmd`. The first start downloads what it needs.
- **Mac and Linux:** run `npm install`, then `npm start`. Not tested yet.

Give your project a name and say what you want to build. Then open Claude or Astra in the sidebar and press **Sign in**. The maker's own page opens in your browser, so this app never sees your password. If a button doesn't work on Windows, `Sign in to Claude.cmd` and `Sign in to Astra.cmd` do the same thing.

Work here counts toward your normal Claude and ChatGPT plan limits, and `@all` uses both. API keys are removed before an agent starts, so this app can't run up an API bill.

## What works today

| Agent | Status |
| --- | --- |
| Claude | Works. Signed in with a real account and replied in chat, December 2026. Built with Anthropic's Claude Agent SDK. |
| Astra (Codex) | Works. Signed in with a real account and replied in chat, December 2026. Built with OpenAI's Codex app-server. |

Research and connectors have been run for real with Claude: two reports, and one read-only lookup with a connector. Astra's own connectors are switched off here.

Approving file edits has been run for real with Claude: it wrote a small web page and then changed it. With Astra, that part is only covered by the automatic tests.

## Privacy

The app only accepts connections from the computer it runs on. Chats, boards and pictures you attach stay in the `data` folder, with backup copies in `Overmind Backups` next to the app folder. Neither is ever uploaded to GitHub. Your voice never leaves the computer, only the words you choose to send. What you send to an agent, pictures included, goes to the company that makes it. Research searches the web with your question and nothing else from the app. A connector you approve gets the request you saw on the card, and Claude gets the answer. If you turn on the Duet link, task updates and the agent's final reply are posted to your private tasks repo on GitHub.

## For developers

`npm test` runs the checks. Agents live in `lib/agents`; each one has `refresh()` and `run()`, and `test/practice.mjs` is the smallest example. Design sources are in [docs/design-references.md](docs/design-references.md).

Found a bug or have an idea? [Open an issue](https://github.com/jacraii/overmind/issues).

## License

[MIT](LICENSE). Use it, change it and share it, as long as you keep the license notice. The packages it installs have their own licenses, and the background painting is in the public domain.

This is a personal project. It isn't made or endorsed by Anthropic or OpenAI.
