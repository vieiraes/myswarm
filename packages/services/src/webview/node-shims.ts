// What markitdown-ts imports from Node, for the webview. Only the in-memory calls really run:
// the rest exists because the library mentions it when it loads.
export const existsSync = () => false
export const exec = () => {}
export const promisify = (f: unknown) => f
export const extname = (path: string) => /(?<=[^/])\.[^./]*$/.exec(path)?.[0] ?? ''
export const basename = (path: string) => path.slice(path.lastIndexOf('/') + 1)
/** For `unzipper`, used only to open .zip files. */
export const Open = {}
export const generateText = () => Promise.reject(new Error('unavailable'))
export class PassThrough {}
export const URL = globalThis.URL
export class JSDOM {
  readonly window: { document: Document }
  constructor(html: string) {
    this.window = { document: new DOMParser().parseFromString(html, 'text/html') }
  }
}
const never = (): never => { throw new Error('unavailable outside Node') }
export {
  never as readFileSync, never as createReadStream, never as mkdtemp, never as unlink, never as rmdir, never as readFile, never as writeFile,
  never as tmpdir, never as join, never as resolve, never as fileURLToPath, never as inspect,
}
export default { existsSync, extname, basename, readFileSync: never }
