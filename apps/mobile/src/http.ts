import { Capacitor, CapacitorHttp } from '@capacitor/core'
import type { HttpClient } from 'isomorphic-git'
import { answer, fetchHttp, readBody } from '@myswarm/services/webview'

/** Git over the system's HTTP: GitHub does not allow git requests from a web page. */
const native: HttpClient = {
  async request({ url, method = 'GET', headers = {}, body }) {
    const response = await CapacitorHttp.request({
      url, method, headers, responseType: 'arraybuffer',
      // "file" is how the plugin takes base64 and sends the bytes.
      ...(body && { data: (await readBody(body)).toString('base64'), dataType: 'file' as const }),
    })
    const received = typeof response.data === 'string' ? new Uint8Array(Buffer.from(response.data, 'base64')) : new Uint8Array()
    return answer(response.url || url, response.status, response.headers, received)
  },
}

export const http = Capacitor.isNativePlatform() ? native : fetchHttp()
