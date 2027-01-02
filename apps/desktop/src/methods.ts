import type { BrainApi } from '@myswarm/model'

// A record, so the compiler complains when BrainApi grows and this list does not.
const all: Record<Exclude<keyof BrainApi, 'share'>, true> = {
  repository: true, connect: true, load: true, write: true, rename: true, remove: true, files: true,
  readFile: true, attach: true, history: true, versions: true, unsynced: true, loose: true, remember: true, forget: true, disconnect: true, pull: true, sync: true,
  quickNotes: true, quickSave: true, quickRemove: true, quickConnect: true, quickUnsynced: true, quickSync: true,
}
export const methods = Object.keys(all) as (keyof typeof all)[]
