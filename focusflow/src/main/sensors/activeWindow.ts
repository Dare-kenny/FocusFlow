// The only place in the app that knows active-win exists. It ships ESM-only,
// so it's loaded with a dynamic import from this CJS main process.
export async function getActiveWindowOwnerName(): Promise<string | null> {
  const activeWindow = (await import('active-win')).default
  const win = await activeWindow()
  return win?.owner.name ?? null
}
