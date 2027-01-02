<p align="center"><img src="apps/web/app/icon.svg" width="88" alt=""></p>

<h1 align="center">MySwarm</h1>

<p align="center">
  <strong>One memory for all your AIs.</strong><br>
  A single knowledge base for your projects, shared by Claude, Copilot, Gemini, DeepSeek, Grok and others.<br>
  It lives in a private repository in your own GitHub account.
</p>

<p align="center">
  <a href="https://myswarm.fly.dev"><strong>Website</strong></a> ·
  <a href="https://myswarm.fly.dev/app">Open the app</a> ·
  <a href="https://myswarm.fly.dev/help">Help</a>
</p>

![A reminder being linked to the memory core](docs/images/core.webp)

- [What it is for](#what-it-is-for)
- [How to use it](#how-to-use-it)
- [Limits and privacy](#limits-and-privacy)
- [Technical documentation](#technical-documentation)
- [Contributing](#contributing)
- [Credits and license](#credits-and-license)

## What it is for

Each AI keeps its own memory and cannot see the others'. When you switch tools or return to a paused project, you have to explain everything again.

MySwarm is the **single place for the knowledge** of your projects, shared by all your AIs:

- **Many AIs, one memory.** Start with Claude and continue with Copilot: the second one reads what the first one wrote down.
- **All your projects in one place, if you want.** Each project has its own note, and notes link to each other. To keep them apart, use one repository for each; the app opens one at a time.
- **Many platforms.** The same app on the web, on your computer and on Android.
- **No vendor lock-in.** Everything is text files in a Git repository you own. If you leave MySwarm, they still open in any editor.
- **Documents your AIs can read.** The app extracts the text of PDF, Word, Excel and PowerPoint files.

### Which AIs it works with

Any AI tool that can use Git and has access to the repository. A chat that only talks cannot save anything.

| AI | How to use it | Instructions file | Status |
|---|---|---|---|
| Claude | Claude Code | `CLAUDE.md`, which points to `AGENTS.md` | Tested |
| Copilot | Agent mode, with access to Git | `AGENTS.md` | Not tested yet |
| Gemini | Antigravity CLI | `GEMINI.md`, which points to `AGENTS.md` | Not tested yet |
| DeepSeek, Grok and other models | Inside an agent tool that can use Git | `AGENTS.md`, mentioned in the message of step 5 | Not tested yet |

## How to use it

You need a GitHub account. Steps 1 to 3 are done only once.

1. **Create an empty, private repository** just for the notes: [create repository](https://github.com/new?name=my-swarm-memory&visibility=private).
2. **Create a token** with [this link](https://github.com/settings/personal-access-tokens/new?name=MySwarm&description=MySwarm+notes&expires_in=365&contents=write), which fills in the name, expiration and permission.
   - Under **Repository access**, choose **Only select repositories** and pick only the notes repository.
   - Under **Permissions**, check that **Contents** is set to **Read and write**.
   - Click **Generate token** and copy the `github_pat_…` code. It is shown only once.
3. **Connect.** Open [the app](https://myswarm.fly.dev/app) and paste the repository address and the token.
4. **Add your projects.** On Home, click **Add project** and paste the address of each one, public or private. Its memory stays in your private notes repository, and nothing is written in the project.
5. **Write a reminder.** It starts out loose: it stays in your browser only. On Home, pull the line to the core, or click **Remember**, and it goes to the repository.
6. **Connect each of your AIs.** Send the same message to all of them, with your address, in any project:

   ```text
   Use the repository https://github.com/your-username/my-swarm-memory as your memory.
   Clone it into its own folder, read AGENTS.md and follow the instructions.
   Find the note of the project you are working on: the line "Repository:" has the address of its code. If there is none, create it in projects/.
   When you start working, read the notes on the subject.
   When you finish, write down what was decided and what is left to do, then push.
   ```

## Limits and privacy

- **The token is readable in the browser** (`localStorage`). Do not use the web version on a shared computer.
- **On the web, syncing goes through the site's server**, because GitHub does not accept Git straight from a web page. The server forwards notes and token without storing them. If you prefer, [host your own copy](#deploying).
- **Forgetting does not erase history.** The note leaves the current version, but Git still keeps the old one.
- **Clearing your browser data erases loose reminders** and anything not synced yet.
- **There is no real-time merging.** A change shows up on the other side at the next sync.
- **Attachments can be up to 50 MB.**
- **Do not store passwords, tokens or client data.** AIs read whatever is in the repository.

## Technical documentation

### Overview

```mermaid
flowchart LR
  subgraph device[Your device]
    UI[React interface] --> B[window.brain]
    B --> D[(drafts.json)]
    B --> G[(Git objects)]
  end
  B <-->|web, through /git/...| S[Next.js server]
  S <-->|forwards| R[(Private repository)]
  B <-->|desktop and Android, directly| R
  R <-->|git pull and push| AI[Your AIs]
```

The interface is the same on the web, on the computer and on Android. It talks only to the `window.brain` contract. Each platform gives the same service its own file system, network and place to keep the token.

| Platform | Built with | Where the token is kept |
|---|---|---|
| Web | Next.js | `localStorage` |
| Computer | Electron | File encrypted by the system. On Linux without a keyring, in memory only |
| Android | Capacitor | Secure storage of the device |

### Code layout

| Folder | What is inside |
|---|---|
| `packages/model` | Types and the `window.brain` contract |
| `packages/utils` | Links, map and name validation, independent of platform |
| `packages/services` | Git, conflicts, default files and document conversion |
| `apps/pages` | React interface, the same everywhere |
| `apps/web` | Website: presentation at `/`, app at `/app` and help at `/help` |
| `apps/desktop` | Desktop app |
| `apps/mobile` | Android app |
| `tests` | Screen tests with Playwright |

### The notes repository

On the first connection, the app creates whatever is missing from this structure:

| Path | Content |
|---|---|
| `AGENTS.md` | Rules of the memory for AIs |
| `CLAUDE.md`, `GEMINI.md` | Only point to `AGENTS.md` |
| `index.md` | Entry point, with the most important notes |
| `notes/` | Topics, one idea per file |
| `projects/` | One note per project |
| `people/` | One note per person |
| `inbox/` | Quick captures by AIs, not organized yet |
| `files/` | Attachments. `Contract.pdf` gets a `Contract.desc.md` next to it, with the extracted text |
| `graph/` | Map of the links, generated by the app. Do not edit |

Notes link to each other with `[[Name]]`, `[[Name|text]]` or `[[Name#Section]]`. A name is unique in the whole repository, because the link carries only the name. Renaming a note in the app updates the links to it.

### Syncing

Git runs on the device itself, with [isomorphic-git](https://isomorphic-git.org). There is no working tree: notes live in Git objects, and what has not been sent yet lives in `drafts.json`. One operation runs at a time.

1. Drafts become a commit. Loose reminders stay out.
2. The app fetches what is new on GitHub and merges it with yours.
3. It rebuilds the extracted texts and the map in `graph/`, if anything changed.
4. It pushes. If a person or an AI pushed first, it fetches again and retries, up to three attempts.

**Conflicts:** when both sides change the same note and the passages cannot be merged automatically, the GitHub version stays in place and yours becomes a copy with `(conflict …)` in its name. Nothing is discarded.

**Time:** Git stores dates in seconds. The app writes the milliseconds in the last line of the commit message, `Exact-Time: …`.

### Quick notes

Quick notes save as you type and sync by themselves. They live in the `quick-notes` branch of the same repository, one file per note, so they never enter the memory, the map or the history of `main`.

- Each file starts with a small header (`modified`, `pinned`, `trashed`, `memory`), and the first line of the text is the title.
- The app saves 0.3 s after the last key and syncs 2 s after it. With the section open it also looks for changes from other devices every 30 s, and stops after 5 minutes without use.
- Edits to the same note on two devices are merged by line. When both changed the same line, both versions stay in the list.
- **Connect to memory** writes the note as a reminder in `main`, with a link to the chosen one. The quick note keeps only the name of that reminder.

### Web server

The site has no database and no required environment variable. It forwards only three paths of the Git protocol to GitHub (`info/refs`, `git-upload-pack` and `git-receive-pack`), in [`apps/web/next.config.ts`](apps/web/next.config.ts). The content security policy (CSP) limits the page's connections to the site itself.

### Running

Requires Node 24.

```bash
git clone https://github.com/vieiraes/myswarm.git
cd myswarm
npm install
npm run web         # opens at http://localhost:3000
npm run desktop     # opens the desktop app
npm run android     # installs on the connected device; needs the Android SDK and Java 21
```

To build the desktop installer:

```bash
npm run dist -w @myswarm/desktop   # output in apps/desktop/release
```

It builds an AppImage, a Windows installer or a DMG, depending on the system it runs on. It is not signed yet, so Windows and macOS show a warning when opening it. Without the Android SDK, the **CI** workflow on GitHub Actions builds the `myswarm-apk` APK.

### Testing

```bash
npm run typecheck
npm test                               # rules, syncing and conversion, with a real Git server
npx playwright install chromium        # first time only
npm run test:e2e                       # screens on phone, tablet, desktop, web and Electron
```

On Linux without a display, use `xvfb-run -a npm run test:e2e`. The tests do not use your GitHub account: they start a Git server on the machine itself.

### Deploying

**Fly.io**, with the [`Dockerfile`](Dockerfile) and [`fly.toml`](fly.toml) of the project. Replace `app` in `fly.toml` with your app name and run:

```bash
fly apps create your-app-name
fly deploy --ha=false
```

The configuration uses one 256 MB machine that stops when nobody is visiting.

**Vercel:** import the repository at [vercel.com/new](https://vercel.com/new) and leave **Root Directory** at the root. [`vercel.json`](vercel.json) publishes only `apps/web`.

## Contributing

1. Open an issue describing the problem or the idea. Do not paste tokens or personal notes.
2. Fork the repository, create a branch and change only what is needed.
3. Run `npm run typecheck`, `npm test` and the screen tests of the part you changed.
4. Open the pull request saying what changes for the person using it.

What helps most right now: trying it with AIs other than Claude Code and telling us what worked.

## Credits and license

Based on [Shared Mind](https://github.com/josedinizdev/shared-mind), by josedinizdev, with modifications: name and look, presentation page, help, step-by-step connection, loose reminders, memory core, forgetting zone, sign-out with a warning, refusal of public repositories, cleanup of empty notes, English interface and deployment to Fly.io.

Licensed under [Apache 2.0](LICENSE). MySwarm is an independent project, not affiliated with GitHub.
