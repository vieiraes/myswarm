import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import type { PromiseFsClient } from 'isomorphic-git'

const at = (path: string) => ({ path, directory: Directory.Data })
const fail = (code: string, path: string) => Object.assign(new Error(`${code}: ${path}`), { code })

async function stat(path: string) {
  // The plugin's error codes differ by platform, and a failed stat here means one thing.
  const info = await Filesystem.stat(at(path)).catch(() => { throw fail('ENOENT', path) })
  const folder = info.type === 'directory'
  return {
    type: folder ? 'dir' : 'file', mode: folder ? 0o40000 : 0o100644, size: info.size, ino: 0, uid: 0, gid: 0, dev: 0,
    mtimeMs: info.mtime, ctimeMs: info.ctime ?? info.mtime,
    isFile: () => !folder, isDirectory: () => folder, isSymbolicLink: () => false,
  }
}

const base64 = (data: Uint8Array) => Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('base64')
const utf8 = (options?: string | { encoding?: string }) => (typeof options === 'string' ? options : options?.encoding) === 'utf8'

/** The part of Node's fs.promises that isomorphic-git uses, inside the app's private folder. */
const promises = {
  stat,
  lstat: stat,
  async readFile(path: string, options?: string | { encoding?: string }) {
    try {
      const { data } = await Filesystem.readFile({ ...at(path), ...(utf8(options) && { encoding: Encoding.UTF8 }) })
      if (typeof data !== 'string') return new Uint8Array(await data.arrayBuffer())
      return utf8(options) ? data : new Uint8Array(Buffer.from(data, 'base64'))
    } catch (error) {
      if ((await stat(path)).isDirectory()) throw fail('EISDIR', path)
      throw error
    }
  },
  async writeFile(path: string, data: string | Uint8Array) {
    const text = typeof data === 'string'
    await Filesystem.writeFile({ ...at(path), recursive: true, data: text ? data : base64(data), ...(text && { encoding: Encoding.UTF8 }) })
  },
  async readdir(path: string) {
    if (!(await stat(path)).isDirectory()) throw fail('ENOTDIR', path)
    return (await Filesystem.readdir(at(path))).files.map(file => file.name)
  },
  async mkdir(path: string, options?: { recursive?: boolean }) {
    if (await stat(path).catch(() => null)) {
      if (options?.recursive) return
      throw fail('EEXIST', path)
    }
    await Filesystem.mkdir({ ...at(path), recursive: true })
  },
  async unlink(path: string) {
    await stat(path)
    await Filesystem.deleteFile(at(path))
  },
  async rmdir(path: string) {
    await stat(path)
    await Filesystem.rmdir(at(path))
  },
  async rm(path: string) {
    const info = await stat(path).catch(() => null)
    if (info?.isDirectory()) await Filesystem.rmdir({ ...at(path), recursive: true })
    else if (info) await Filesystem.deleteFile(at(path))
  },
  async rename(from: string, to: string) {
    await stat(from)
    if (await stat(to).catch(() => null)) await Filesystem.deleteFile(at(to))
    await Filesystem.rename({ from, to, directory: Directory.Data, toDirectory: Directory.Data })
  },
  readlink: async (path: string) => { throw fail('EINVAL', path) },
  symlink: async (_: string, path: string) => { throw fail('EPERM', path) },
}

export const fs = { promises } as PromiseFsClient
