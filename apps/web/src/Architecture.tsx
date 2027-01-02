import type { ReactNode } from 'react'

/** A line between two boxes: across on a wide screen, down on a phone. `to` and `from` say which ends have a tip. */
const Line = ({ area, label, detail, to = true, from = true }: { area: string; label: string; detail?: string; to?: boolean; from?: boolean }) => (
  <div className="line" style={{ gridArea: area }}>
    <p><b>{label}</b>{detail && <span>{detail}</span>}</p>
    <i data-from={from || undefined} data-to={to || undefined} aria-hidden="true" />
  </div>
)
const Box = ({ area, title, where, main, children }: { area: string; title: string; where: string; main?: boolean; children: ReactNode }) => (
  <div className="part" data-main={main || undefined} style={{ gridArea: area }}>
    <h4>{title}</h4>
    <p className="place">{where}</p>
    {children}
  </div>
)

/** What exists, where it lives and what goes from one to the other. */
export const Architecture = () => (
  <figure className="map" aria-labelledby="map-title">
    <h3 id="map-title">Where everything lives</h3>
    <div className="parts system">
      <Box area="app" title="MySwarm app" where="Your browser, computer or Android phone">
        <ul><li>Where you write and read</li><li>A copy of the notes, to work offline</li><li>Your GitHub token</li></ul>
      </Box>
      <Line area="sync" label="Notes, over Git" detail="On the web they pass through this site, which stores nothing" />
      <Box area="memory" title="Memory repository" where="Your GitHub, always private" main>
        <dl>
          <div><dt>main</dt><dd>The memory: <code>projects/</code> <code>people/</code> <code>notes/</code> <code>files/</code> and <code>AGENTS.md</code>, with the rules for the AIs</dd></div>
          <div><dt>quick-notes</dt><dd>Your quick notes, apart from the memory</dd></div>
        </dl>
      </Box>
      <Line area="git" label="Memory, over Git" detail="Read before working, write when done" />
      <Box area="ais" title="Your AIs" where="Your coding tools">
        <p>Claude, Copilot, Gemini, DeepSeek, Grok and others that can use Git</p>
      </Box>
      <Line area="code" label="Code" />
      <Box area="projects" title="Your projects" where="Their own repositories, public or private">
        <p>You add a project by its address. MySwarm writes nothing in it.</p>
      </Box>
      <figcaption style={{ gridArea: 'note' }}>
        <b>One memory repository for all your projects.</b> Your projects can be public or private. Each one is a note in the memory, found by the address of its code, so what you and your AIs write down stays private even when the code is open.
      </figcaption>
    </div>
  </figure>
)

/** The states of a note, and what takes it from one to the other. */
export const Life = () => (
  <figure className="map" aria-labelledby="life-title">
    <h3 id="life-title">How a note becomes memory</h3>
    <div className="parts life">
      <Box area="loose" title="Loose reminder" where="Only on your device">
        <p>Your AIs cannot read it.</p>
      </Box>
      <div className="both" style={{ gridArea: 'pull' }}>
        <Line area="auto" label="Remember" from={false} />
        <Line area="auto" label="Forget" to={false} />
      </div>
      <Box area="memory" title="In memory" where="Your GitHub, in main" main>
        <p>All your AIs can read it. After you edit it, click <b>Sync</b>.</p>
      </Box>
      <Line area="connect" label="Connect to memory" to={false} />
      <Box area="quick" title="Quick note" where="Your GitHub, in quick-notes">
        <p>Saves and syncs by itself. It is not memory until you connect it.</p>
      </Box>
    </div>
  </figure>
)
