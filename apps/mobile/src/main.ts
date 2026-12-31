import { SecureStorage } from '@aparajita/capacitor-secure-storage'
import { Capacitor } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { createWebviewBrain } from '@shared-mind/services/webview'
import { http } from './http.ts'

const brain = createWebviewBrain({
  http,
  author: 'Memória Web (mobile)',
  token: {
    get: async () => (await SecureStorage.get('github-token')) as string | null,
    set: token => SecureStorage.set('github-token', token),
    clear: async () => { await SecureStorage.remove('github-token') },
  },
})

window.brain = {
  ...brain,
  // A WebView ignores download links, so the original leaves the app through the share sheet.
  ...(Capacitor.isNativePlatform() && {
    async share(path: string) {
      const data = Buffer.from(await brain.readFile(path)).toString('base64')
      const { uri } = await Filesystem.writeFile({ path: path.slice(path.lastIndexOf('/') + 1), directory: Directory.Cache, data })
      await Share.share({ files: [uri] }).catch(error => {
        if (!/cancel/i.test(error.message)) throw error
      })
    },
  }),
}

await import('@shared-mind/pages')
