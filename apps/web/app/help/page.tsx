import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { EXAMPLE, NEW_REPOSITORY, NEW_TOKEN, promptFor } from '@myswarm/pages/links'

export const metadata: Metadata = { title: 'Help | MySwarm' }

const Out = ({ to, children }: { to: string; children: ReactNode }) => <a className="button out" href={to} target="_blank" rel="noreferrer">{children}</a>

export default () => (
  <main className="help">
    <div>
      <p><a href="/">← MySwarm</a></p>
      <h1>Getting started</h1>
      <p>MySwarm is a single knowledge base for your projects, shared by all your AIs. What one writes down, the others can read, and you do not have to explain everything again.</p>
      <p>The notes live in a private repository in your GitHub account. To connect, you need two things: the <b>address</b> of that repository and a <b>token</b>, which is an access key for that repository only.</p>

      <h2 id="repository">1. Create the notes repository</h2>
      <ol>
        <li>Sign in to GitHub and click the button below. <Out to={NEW_REPOSITORY}>Create repository on GitHub</Out></li>
        <li>The name is already filled in as <code>my-swarm-memory</code>. Change it if you like.</li>
        <li>Check that <b>Private</b> is selected. If the repository is public, anyone can read your notes.</li>
        <li>Leave everything else as it is and click <b>Create repository</b>.</li>
        <li>Copy the address of the page that opens. It looks like this: <code>https://github.com/your-username/my-swarm-memory</code></li>
      </ol>
      <p className="hint">Use a new repository, just for the notes. Do not reuse the one of an existing project.</p>

      <h2 id="token">2. Create the token</h2>
      <ol>
        <li>Click the button below. The name, expiration and permission are already filled in. <Out to={NEW_TOKEN}>Create token on GitHub</Out></li>
        <li>Under <b>Repository access</b>, choose <b>Only select repositories</b> and pick only the notes repository.</li>
        <li>Under <b>Permissions</b>, check that <b>Contents</b> is set to <b>Read and write</b>.</li>
        <li>Click <b>Generate token</b>.</li>
        <li>Copy the code that starts with <code>github_pat_</code>. GitHub shows it only once.</li>
      </ol>
      <p className="hint">The token works like a password. Paste it only into MySwarm, never into a chat, an email or a note.</p>

      <h2 id="connect">3. Connect</h2>
      <p><a href="/app">Open the app</a>, click <b>I already have the address and the token</b> and fill in:</p>
      <table>
        <thead><tr><th>Field</th><th>What to paste</th></tr></thead>
        <tbody>
          <tr><td>Notes repository</td><td>The address from step 1, not the one with your project’s code</td></tr>
          <tr><td>Access token</td><td>The code from step 2</td></tr>
        </tbody>
      </table>
      <p>Click <b>Connect</b>. You do this once per browser.</p>

      <h2 id="projects">Add your projects</h2>
      <p>On <b>Home</b>, click <b>Add project</b> and paste the address, such as <code>https://github.com/your-username/your-project</code>. The project can be public or private, and in any Git service.</p>
      <p>MySwarm creates a note for it in your private repository, with the address in the first line. That is how an AI working on that code knows which memory to read. Nothing is written in the project, so whoever visits it sees no sign of your notes.</p>

      <h2 id="notes">4. Write a reminder and link it to the memory</h2>
      <p>Click <b>New reminder</b> and write. It starts out <b>loose</b>: it stays in this browser only, and your AIs cannot read it.</p>
      <p>Below the title, answer <b>This is about</b>: <b>Topic</b>, <b>Project</b> or <b>Person</b>. This only organizes things: it sets the region of the core where the reminder appears. You can change it while the reminder is loose.</p>
      <p>On <b>Home</b>, pull the line from the reminder to the core, or click <b>Remember</b>. Once GitHub confirms it, it becomes memory and your AIs can read it.</p>
      <p>No longer want it remembered? Pull its dot to the <b>forgetting zone</b>, or click <b>Forget</b>. The reminder becomes loose again. The GitHub history still keeps the old version.</p>
      <p>To link one reminder to another, write its name in double brackets: <code>[[Reminder name]]</code>. To store a PDF, document or image, click <b>Add file</b>. Text is extracted from PDF, Word, Excel and PowerPoint files so your AIs can read it.</p>
      <p><b>Sync</b> brings this browser and GitHub to the same state: it sends what you changed and fetches what your AIs wrote. Loose reminders are not sent.</p>

      <h2 id="quick">Quick notes, for ideas on the go</h2>
      <p>Click <b>Quick notes</b>, then <b>New note</b>, and write. There is no title to fill in and no button to save: the note saves as you type and syncs by itself a moment later. Without a connection it waits on the device and syncs when the connection returns.</p>
      <p>Quick notes are not part of the memory. They go to the same private repository, in a separate branch called <code>quick-notes</code>, which your AIs do not open unless you ask them to. So do not write passwords there either.</p>
      <p>When an idea belongs to a project, open the note and click <b>Connect to memory</b>. Choose the reminder it is about: the note becomes a reminder linked to that one, goes to GitHub, and stays in the list marked <b>In memory</b>.</p>
      <p>On a phone, add <code>/app#quick</code> to the home screen to open straight into your notes.</p>

      <h2 id="ai">5. Connect your AIs</h2>
      <p>The AI must be able to use Git and have access to the notes repository. Send this message, with your address, to each one you use, such as Claude Code, Copilot, Antigravity CLI (Gemini), or an agent tool running DeepSeek or Grok:</p>
      <pre>{promptFor(EXAMPLE)}</pre>
      <p className="hint">MySwarm creates the AGENTS.md file when you connect. It teaches the AI how to use the memory. So far we have tested it with Claude Code only. Copilot and Antigravity CLI (Gemini) read these instructions according to their documentation. With DeepSeek, Grok and other models, it depends on the tool being able to use Git.</p>

      <h2 id="problems">If something goes wrong</h2>
      <dl>
        <dt>“GitHub refused the token”</dt>
        <dd>The token was copied only in part, has expired or lacks permission. Create another one in step 2.</dd>
        <dt>“Repository not found”</dt>
        <dd>Check the address. If it is right, the token has no access to that repository: repeat step 2 and pick the notes repository.</dd>
        <dt>“The app is already open in another tab”</dt>
        <dd>Use the other tab, or close it and click <b>Try again</b>.</dd>
        <dt>“This repository is public”</dt>
        <dd>MySwarm accepts private repositories only. If that is the repository of a project, leave it as it is: connect the one from step 1, which holds just your notes, and then use <b>Add project</b>. If it is your notes repository, open <b>Settings</b> on GitHub, then <b>Change visibility</b>, and make it private.</dd>
        <dt>“This looks like the repository of a project”</dt>
        <dd>The repository has files that are not notes, and nothing was changed in it. Connect the one from step 1. If you really keep your notes together with other files, click <b>Connect to it anyway</b>.</dd>
        <dt>“Offline”</dt>
        <dd>Your notes are still saved in this browser. Sync when you are back online.</dd>
        <dt>“This device already uses…”</dt>
        <dd>This browser is already connected to another repository. To switch, click <b>Sign out</b> and connect the other one.</dd>
        <dt>How do I sign out?</dt>
        <dd>Click <b>Sign out</b> at the top of the screen. On a phone, the button is on Home. The notes and the token are erased from this browser, and what was already synced stays on GitHub. To sign in again you will need the address and the token.</dd>
      </dl>

      <h2 id="data">Where your data lives</h2>
      <p>The notes live in your browser and in your GitHub repository. The token is stored in the browser, so do not use it on a shared computer. While syncing, notes and token pass through this site on their way to GitHub and are not stored here. On a borrowed computer, click <b>Sign out</b> when you finish. To cut off access, delete the token in your GitHub settings.</p>

      <p><a className="button primary" href="/app">Connect now</a></p>

      <p className="hint" id="about">MySwarm is an independent project, not affiliated with GitHub. Part of the code comes from <a href="https://github.com/josedinizdev/shared-mind" target="_blank" rel="noreferrer">Shared Mind</a>, by josedinizdev, with modifications, under the <a href="/license.txt" target="_blank">Apache 2.0 license</a>.</p>
    </div>
  </main>
)
