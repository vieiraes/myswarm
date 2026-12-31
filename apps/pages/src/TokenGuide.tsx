import type { ReactNode } from 'react'
import { Copy, LinkExternal } from './icons.ts'
import { NEW_REPOSITORY, NEW_TOKEN } from './links.ts'

const Out = ({ to, children }: { to: string; children: ReactNode }) => <a className="button primary wide" href={to} target="_blank" rel="noreferrer">{children} <LinkExternal /><span className="sr-only">, opens in another tab</span></a>
const Drawing = ({ label, children }: { label: string; children: ReactNode }) => <div className="drawing" role="img" aria-label={`Illustration: ${label}`}>{children}</div>

export const RepositoryStep = ({ next }: { next(): void }) => (
  <>
    <p>This is where your notes are kept. Create a new, <b>private</b> one. Do not reuse the repository of an existing project.</p>
    <Out to={NEW_REPOSITORY}>Create repository on GitHub</Out>
    <p className="hint">On GitHub, leave everything else as it is and click <b>Create repository</b>. Then copy the page address.</p>
    <button type="button" className="button wide" onClick={next}>Done, next</button>
  </>
)

export const TokenStep = ({ next }: { next(): void }) => (
  <>
    <p>The token is a key that lets the app read and write <b>only</b> that repository.</p>
    <Out to={NEW_TOKEN}>Create token on GitHub</Out>
    <ol>
      <li>Under <b>Repository access</b>, choose <b>Only select repositories</b> and pick your notes repository.</li>
      <li>Under <b>Permissions</b>, check <b>Contents: Read and write</b>.</li>
      <li>Click <b>Generate token</b> and copy the code that starts with <code>github_pat_</code>. It is shown only once.</li>
    </ol>
    <details>
      <summary>See what the GitHub screen looks like</summary>
      <Drawing label="under Repository access, Only select repositories is chosen, with the notes repository selected">
        <strong>Repository access</strong>
        <span>○ Public repositories</span>
        <span>○ All repositories</span>
        <span className="mark">◉ Only select repositories</span>
        <span className="mark box-in">your-username/my-swarm-memory</span>
      </Drawing>
      <Drawing label="under Permissions, Contents set to Read and write and Metadata to Read-only">
        <strong>Permissions</strong>
        <span className="mark pair"><span>Contents</span><span>Read and write</span></span>
        <span className="pair"><span>Metadata</span><span>Read-only</span></span>
      </Drawing>
      <Drawing label="the generated token, with the copy button next to it">
        <span className="pair"><span>github_pat_••••••••</span><span className="mark"><Copy /></span></span>
      </Drawing>
    </details>
    <button type="button" className="button wide" onClick={next}>Copied, next</button>
  </>
)
