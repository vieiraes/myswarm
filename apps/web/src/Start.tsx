import { useEffect, useState } from 'react'
import { App } from '@myswarm/pages/app'
import { createWebviewBrain, fetchHttp } from '@myswarm/services/webview'

const TOKEN = 'shared-mind-token'

window.brain = createWebviewBrain({
  author: 'MySwarm (web)',
  http: fetchHttp(url => url.replace(/^https:\/\/github\.com\//, '/git/')),
  token: {
    get: async () => localStorage.getItem(TOKEN),
    set: async token => localStorage.setItem(TOKEN, token),
    clear: async () => localStorage.removeItem(TOKEN),
  },
})

// Two tabs on the same storage would overwrite each other's edits. The lock lasts as long as the page.
// Asked for once per page: React runs effects twice in development, and the second request would find the first.
const only = new Promise<boolean>(resolve => {
  navigator.locks.request('shared-mind', { ifAvailable: true }, lock => {
    resolve(!!lock)
    return lock ? new Promise(() => {}) : undefined
  })
})

export function Start() {
  const [mine, setMine] = useState<boolean>()
  useEffect(() => {
    // Asks the browser not to clear the notes when the disk gets full.
    navigator.storage?.persist?.()
    only.then(setMine)
  }, [])
  if (mine === undefined) return null
  if (mine) return <App help="/help" />
  return (
    <main className="connect">
      <div>
        <h1>MySwarm</h1>
        <p>The app is already open in another tab.</p>
        <button className="primary" onClick={() => location.reload()}>Try again</button>
      </div>
    </main>
  )
}
