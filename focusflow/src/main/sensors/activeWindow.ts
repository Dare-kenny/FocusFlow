// The only place in the app that knows get-windows exists. It ships
// ESM-only, so it's loaded with a dynamic import from this CJS main process.
export interface ActiveWindowInfo {
  ownerName: string
  windowId: number
}

export async function getActiveWindowInfo(): Promise<ActiveWindowInfo | null> {
  const { activeWindow } = await import('get-windows')
  const win = await activeWindow()
  if (!win) return null
  return { ownerName: win.owner.name, windowId: win.id }
}
