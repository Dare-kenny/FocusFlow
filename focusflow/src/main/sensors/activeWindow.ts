import { basename } from 'path'

// The only place in the app that knows get-windows exists. It ships
// ESM-only, so it's loaded with a dynamic import from this CJS main process.
export interface ActiveWindowInfo {
  ownerName: string
  // Executable filename (e.g. "chrome.exe") — apps added via the file-picker
  // in Settings are stored by this instead of ownerName, since we can't know
  // a not-currently-running app's friendly display name.
  exeName: string
  windowId: number
}

export async function getActiveWindowInfo(): Promise<ActiveWindowInfo | null> {
  const { activeWindow } = await import('get-windows')
  const win = await activeWindow()
  if (!win) return null
  return { ownerName: win.owner.name, exeName: basename(win.owner.path), windowId: win.id }
}
