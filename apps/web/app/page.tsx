import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { Brand } from '@myswarm/pages/brand'
import { EXAMPLE, NEW_REPOSITORY, NEW_TOKEN, promptFor } from '@myswarm/pages/links'
import { Copy } from '../src/Copy.tsx'
import { Demo } from '../src/Demo.tsx'
import './landing.css'

const CODE = 'https://github.com/vieiraes/myswarm'
const description = 'A single knowledge base for your projects, shared by Claude, Copilot, Gemini, DeepSeek, Grok and other AIs. It lives in your own GitHub. Free and open source.'

export const metadata: Metadata = {
  title: 'MySwarm: one memory for all your AIs',
  description,
  robots: 'index, follow',
  metadataBase: new URL('https://myswarm.fly.dev'),
  alternates: { canonical: '/' },
  openGraph: { title: 'MySwarm', description, url: '/', locale: 'en_US', type: 'website', images: [{ url: '/share.png', width: 1200, height: 630 }] },
}

const Out = ({ to, children }: { to: string; children: ReactNode }) => <a href={to} target="_blank" rel="noreferrer">{children}</a>

const uses = [
  ['Many AIs, one memory', 'Start with Claude and continue with Copilot. The second one reads what the first one wrote down.'],
  ['All your projects in one place', 'Each project has its own note, and notes link to each other. A decision made in one can help another. Prefer to keep them apart? Use one repository for each.'],
  ['Return to a paused project', 'What was decided and what is left are written down. You do not have to rebuild it from memory.'],
  ['Stop repeating the context', 'Who the client is, how you like your code, why that idea was dropped: write it down once.'],
  ['Documents your AIs can read', 'The app extracts the text of PDF, Word, Excel and PowerPoint files and stores it next to the original.'],
]

const ais = [
  ['Claude', 'Claude Code', 'Tested'],
  ['Copilot', 'Agent mode, with access to Git', 'Not tested yet'],
  ['Gemini', 'Antigravity CLI', 'Not tested yet'],
  ['DeepSeek, Grok and other models', 'Inside an agent tool that can use Git', 'Not tested yet'],
]

const note = `# Bakery website

Online store with pickup at the counter.

## Decided
- Card payments only at first
- No sign-up: name and phone are enough

## To do
- [ ] Photos of the cakes
- [ ] Pickup hours on Sundays

## People
- [[Ana Souza]]: bakery owner`

const commands = `git clone ${CODE}.git
cd myswarm
npm install
npm run web`

export default () => (
  <div className="landing">
    <header className="top">
      <a className="home" href="/"><Brand /></a>
      <nav aria-label="Sections">
        <a href="#what-for">What it is for</a>
        <a href="#which-ais">Which AIs</a>
        <a href="#how-it-works">How it works</a>
        <a href="#how-to-use">How to use it</a>
        <a href="#your-data">Your data</a>
        <a href="#code">Code</a>
      </nav>
      <a className="button" href="/app">Open the app</a>
    </header>

    <main>
      <section className="hero">
        <div>
          <h1>One memory for all your AIs.</h1>
          <p className="lead">A single knowledge base for your projects, shared by Claude, Copilot, Gemini, DeepSeek, Grok and others. What one writes down, all of them can read.</p>
          <p className="actions"><a className="button main" href="/app">Open MySwarm</a><a className="button" href="#how-to-use">See how to use it</a></p>
          <p className="small">Free and open source. It lives in a private repository in your GitHub account, with no other sign-up.</p>
        </div>
        <Demo />
      </section>

      <section id="what-for" className="split">
        <div>
          <h2>What it is for</h2>
          <p>Each AI keeps its own memory and cannot see the others’. MySwarm is the single place for that knowledge: switch AI, project or device, and what was already learned goes with you.</p>
        </div>
        <dl className="uses">{uses.map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}</dl>
      </section>

      <section id="which-ais" className="split">
        <div>
          <h2>Which AIs it works with</h2>
          <p>The memory does not depend on a vendor or a model. It is a set of text files in a Git repository, with the instructions inside.</p>
          <p>The rule is simple: the tool must be able to use Git and have access to the repository. A chat that only talks cannot save anything.</p>
        </div>
        <div>
          <table className="ais">
            <thead><tr><th>AI</th><th>How to use it</th><th>Status</th></tr></thead>
            <tbody>{ais.map(([name, how, state]) => <tr key={name}><th scope="row">{name}</th><td>{how}</td><td>{state}</td></tr>)}</tbody>
          </table>
          <p className="small">Used it with another one? Tell us on GitHub what worked, so we can complete the list.</p>
        </div>
      </section>

      <section className="split example">
        <div>
          <h2>A note is just text</h2>
          <p>This is an example. You write in the app, the AI writes through Git, and both edit the same Markdown file.</p>
          <p>Double brackets link one note to another. If you ever leave MySwarm, the files stay in your GitHub and open in any editor.</p>
        </div>
        <figure className="file"><figcaption>projects/Bakery website.md</figcaption><pre>{note}</pre></figure>
      </section>

      <section id="how-it-works">
        <h2>How it works</h2>
        <p className="wide-text">Your repository is the single source. Every AI reads from it and writes to it, and nothing depends on a database of ours.</p>
        <ol className="flow">
          <li><h3>You, in the app</h3><p>Write reminders and decide which ones become memory. It runs on the web, on your computer and on Android.</p></li>
          <li className="center"><h3>One knowledge base</h3><p>A private repository of yours, with projects, people, topics, files and the history of every change.</p></li>
          <li><h3>All your AIs</h3><p>They read <code>AGENTS.md</code>, which teaches the rules of the memory, and write through Git.</p></li>
        </ol>
        <dl className="words">
          <div><dt>Remember</dt><dd>Pull the line from a reminder to the core. It goes to the repository and your AIs can read it.</dd></div>
          <div><dt>Forget</dt><dd>Take it to the forgetting zone. It leaves the notes, but the old version stays in the GitHub history.</dd></div>
          <div><dt>Conflict</dt><dd>If you and an AI change the same passage, both versions are kept and the app tells you.</dd></div>
        </dl>
      </section>

      <section id="how-to-use">
        <h2>How to use it</h2>
        <p className="wide-text">You do the first three steps only once. The <a href="/help">help page</a> explains each screen and the most common errors.</p>
        <ol className="how">
          <li><h3>Create a private repository</h3><p>Empty, just for the notes. The link opens with the name and <b>Private</b> already filled in.</p><p><Out to={NEW_REPOSITORY}>Create repository on GitHub</Out></p></li>
          <li><h3>Create a token</h3><p>It is the access key. Under <b>Repository access</b>, choose <b>Only select repositories</b> and pick only that repository.</p><p><Out to={NEW_TOKEN}>Create token on GitHub</Out></p></li>
          <li><h3>Connect</h3><p>Open the app, paste the repository address and the token, and click <b>Connect</b>.</p><p><a href="/app">Open the app</a></p></li>
          <li><h3>Write and link to the memory</h3><p>Click <b>New reminder</b>, write, and go back to <b>Home</b>. Pull the line to the core or click <b>Remember</b>.</p></li>
          <li className="prompt">
            <h3>Connect each of your AIs</h3>
            <p>Send the same message to all of them, with your address, in any project.</p>
            <div className="file"><div className="bar"><span>Message for the AI</span><Copy text={promptFor(EXAMPLE)} /></div><pre>{promptFor(EXAMPLE)}</pre></div>
          </li>
        </ol>
      </section>

      <section id="your-data" className="split">
        <div>
          <h2>Your data</h2>
          <p>Good to know before you start.</p>
        </div>
        <ul className="facts">
          <li><b>Notes live in two places:</b> your browser and your repository.</li>
          <li><b>Syncing goes through this site.</b> GitHub does not accept Git straight from a web page, so the server forwards notes and token without storing them.</li>
          <li><b>The token is stored in the browser.</b> Do not use it on a shared computer.</li>
          <li><b>Public repositories are refused,</b> so nobody reads your notes by accident.</li>
          <li><b>AIs read whatever you link to the memory.</b> Do not write down passwords or client data.</li>
        </ul>
      </section>

      <section id="code" className="split">
        <div>
          <h2>Open source</h2>
          <p>Run it on your machine, host your own copy or help improve it. The README covers the architecture, the tests and how to contribute.</p>
          <p><a className="button" href={CODE} target="_blank" rel="noreferrer">See the code on GitHub</a></p>
        </div>
        <div>
          <div className="file"><div className="bar"><span>Requires Node 24</span><Copy text={commands} /></div><pre>{commands}</pre></div>
          <p className="small">Opens at http://localhost:3000. The same code also builds the desktop and Android apps.</p>
        </div>
      </section>
    </main>

    <footer>
      <p>MySwarm is an independent project, not affiliated with GitHub.</p>
      <p><a href="/help">Help</a> <a href="/help#about">About and license</a> <a href={CODE} target="_blank" rel="noreferrer">GitHub</a></p>
    </footer>
  </div>
)
