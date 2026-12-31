import fs from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { app, BrowserWindow, ipcMain, Menu, safeStorage, shell } from 'electron'
import http from 'isomorphic-git/http/node'
import { createBrain, type Platform } from '@shared-mind/services'
import { methods } from './methods.ts'

const dir = join(app.getPath('userData'), 'brain')
const page = join(import.meta.dirname, 'pages/index.html')

function tokenStore(): Platform['token'] {
  const file = join(dir, 'token')
  let current: string | null = null
  // Without a system keyring Linux only obfuscates, so the token stays in memory.
  const safe = () =>
    safeStorage.isEncryptionAvailable() && (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text')
  return {
    async get() {
      if (!current && safe() && fs.existsSync(file)) current = safeStorage.decryptString(fs.readFileSync(file))
      return current
    },
    async set(token) {
      current = token
      if (!safe()) return
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(file, safeStorage.encryptString(token), { mode: 0o600 })
    },
    async clear() {
      current = null
      fs.rmSync(file, { force: true })
    },
  }
}

const brain = createBrain({
  fs, http, dir,
  author: 'Memória Web (desktop)',
  token: tokenStore(),
  // Loaded on first use: the converters are heavy and most sessions never need them.
  convert: async (...args) => (await import('@shared-mind/services/convert')).convert(...args),
})

function open() {
  const win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 360, minHeight: 480, backgroundColor: '#1e1e1e',
    webPreferences: { preload: join(import.meta.dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false },
  })
  // Only the links of the token guide leave the app, and they open in the browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://github.com/')) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', event => event.preventDefault())
  win.on('close', event => {
    // The page writes half a second after typing stops. Ask for it now, and wait for the write to land.
    event.preventDefault()
    win.hide()
    const asked = win.webContents.executeJavaScript("dispatchEvent(new Event('pagehide'))").catch(() => {})
    Promise.race([asked, new Promise(done => setTimeout(done, 1000))])
      .then(() => new Promise(done => setTimeout(done, 100)))
      // A sync on a dead connection could hold the queue for minutes, and nothing is typed during one.
      .then(() => Promise.race([brain.repository(), new Promise(done => setTimeout(done, 5000))]))
      .finally(() => win.destroy())
  })
  win.loadFile(page)
}

// Two processes on the same folder would overwrite each other's drafts.
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows()
    if (win?.isMinimized()) win.restore()
    win?.show()
  })
  app.on('window-all-closed', () => app.quit())
  app.whenReady().then(() => {
    // macOS takes copy and paste from the menu. Elsewhere the menu would steal Ctrl+W from the tabs.
    Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]) : null)
    for (const name of methods) {
      ipcMain.handle(`brain:${name}`, (event, ...args) => {
        if (event.senderFrame?.url.split('#')[0] !== pathToFileURL(page).href) throw new Error('Origem não permitida')
        return (brain[name] as (...args: unknown[]) => unknown)(...args)
      })
    }
    open()
  })
}
