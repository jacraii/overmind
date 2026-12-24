# Overmind

One screen for talking to your coding agents, watching them work and deciding what they're allowed to do.

![Overmind with sample chats and numbers](docs/screenshot.jpg)

## What it does

- **Group chat and solo chats.** Message everyone or one agent. Type `@` in any chat to pick who to ping, or tap a name above a message. `@claude`, `@astra` (or `@chatgpt`) and `@all` work.
- **One-click sign-in.** Press **Sign in** and the maker's own page opens in your browser, where you can use Google.
- **Pictures and videos.** Add, paste or drop them into the chat. Agents can't watch video, so a clip goes as 4 to 10 still pictures without sound. Pictures and videos an agent saves in the project show up in the chat.
- **Talk.** Press Talk, speak English, press again, and the words land in the message box. [Whisper](https://huggingface.co/onnx-community/whisper-base.en) does this on your computer. The first use downloads it once (about 77 MB). **Speak** reads new replies out loud.
- **Agent map and Usage.** Two windows that open from the sidebar. The map shows each agent's replies, files, board items and actions. Usage shows tokens per day, plan limits and an estimated API price, which isn't a bill.
- **Glass and Clicks.** See-through windows over a painting, and a soft click on every button. Both have a switch. The painting is Thomas Cole's *The Consummation of Empire* (1836), public domain, from Wikimedia Commons.
- **Game backups.** While the app is open, it checks every 10 minutes for changed Roblox place files (`.rbxl`) in your projects, plus Studio's own recovery files, and keeps the last 30 versions of each in `Game Backups/Automatic` next to the app folder. They are on the same drive, so keep a copy somewhere else too.
- **Shared project board.** Every agent gets the goal, to-do list, decisions and latest work before it starts, so you don't repeat yourself.
- **Approve, Decline, Ask for changes.** File edits and commands that aren't read-only wait for you. Astra's commands always wait, even look-only ones.
- **Mindview.** Up to 170,000 dots that turn into 24 scenes, from a brain to a city, a galaxy, a storm at sea and fish that become birds. Each scene gives the screen its own color. Click the picture or a scene button to change it. The names in Swarm, Wires, Words, Network and Duet come from your real project, and City has one lit tower per file (the first 150). Everything else, such as the small robots in Swarm, is decoration.
- **Duet link.** Give Claude Duet a task from anywhere. Duet opens a GitHub issue whose title starts with `Duet:`, it shows up on the board here, and you press Start and pick an agent. Progress and results go back to the issue. Off until you turn it on. It needs the [GitHub CLI](https://cli.github.com) signed in and a private repo named like this one plus `-tasks` (for example `you/overmind-tasks`), so the code can be public while tasks stay private. It only takes tasks from the repo's owner or an app they installed. Tested with a hand-made issue, not yet with Duet itself.
- **The ship.** The dots gather into a full 3D two-masted ship at dusk: sewn sails with real shadows, rigging and pulleys, planking, an anchor, a ship's boat, crew, gulls and choppy waves, in colors measured from the painting that inspired it. The sea gets rougher while an agent is working. It is all drawn by code in `public/sea.js`, with no model or picture files. The **Dot ship** switch draws the ships, sea and sky as about 2.4 million dots instead of a solid picture. If a graphics card can't run it, the ship stays as dots.
- **Live diagrams.** Agents, the board, tokens per day, and your computer's processor and memory.

![Six of the scenes: city, swarm, code wheel, bubbles, DNA and light tree](docs/scenes.jpg)
![The sailing ship in Show mode](docs/ship.jpg)
![The particle city in Show mode](docs/city.jpg)

- **Real numbers only.** If there is no reading, you see a question mark.
- **Sound.** Off until you turn it on. Beeps for activity and a spoken "needs you", using a voice already on your computer.
- **Show mode.** A full-screen version for recording. Turn on **Fast cuts** for a new scene every second.
- **Record.** One button holds the 15-second story, the intro, the top 12 scenes and Show mode. The intro is a clean full-screen opening to record: black, the typed letter, then the dots build the ship. Space starts it, R plays it again, Esc leaves. Adding `#intro` to the address opens it straight away. Top 12 scenes plays the best 12 scenes by themselves, numbered, with up to 500,000 dots each. The 15-second story is cut like a launch film, with its own piano music and a few words over each scene, then a plain light page with the name. It also fits a vertical screen.
- **Wins.** When something on the project board is finished, the dots blow apart and gather again.

## What works today

| Agent | Status |
| --- | --- |
| Claude | Works. Signed in with a real account and replied in chat, December 2026. Built with Anthropic's Claude Agent SDK. |
| Astra (Codex) | Works. Signed in with a real account and replied in chat, December 2026. Built with OpenAI's Codex app-server. |
| Practice bot | Works. It is scripted, not AI, and changes no files. |

Approving file edits is covered by the automatic tests, but hasn't been confirmed with the real accounts yet.

## Start it

You need [Node.js](https://nodejs.org) 22 or newer.

**Windows:** double-click `Start Overmind.cmd`. The first start downloads what it needs.

**Anything else:** run `npm install`, then `npm start`.

To connect Claude, open its chat and press **Sign in to Claude**. Anthropic's own page opens in your browser. This app never sees your password, and the chat changes by itself when you're done.

To connect Astra, press **Sign in to Astra** and use OpenAI's own page the same way. Overmind keeps this sign-in in its own `data/codex` folder, so it never uses another Codex login on the same computer.

If a button doesn't work, `Sign in to Claude.cmd` and `Sign in to Astra.cmd` do the same thing.

Work here counts toward your normal Claude and ChatGPT plan limits. A message to Everyone goes to every connected agent, so it uses both. API keys are removed before an agent starts, so this app can't run up an API bill.

## Privacy

The app only accepts connections from the computer it runs on. Chats, boards and pictures you attach stay in the `data` folder, which is never uploaded to GitHub. Your voice never leaves the computer, only the words you choose to send. What you send to an agent, pictures included, goes to the company that makes it. If you turn on the Duet link, task updates and the agent's final reply are posted to your private tasks repo on GitHub.

## For developers

`npm test` runs the checks. Agents live in `lib/agents`; each one has `refresh()` and `run()`, and `practice.mjs` is the smallest example. Design sources are in [docs/design-references.md](docs/design-references.md).
