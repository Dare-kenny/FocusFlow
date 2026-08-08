// Spike: can we read the OS foreground window every second?
// active-win ships ESM-only, so it's loaded with a dynamic import from this CJS main process.
export function startActiveWindowSpike(): void {
  setInterval(async () => {
    const activeWindow = (await import('active-win')).default
    const win = await activeWindow()
    console.log('[spike:active-window]', win ? `${win.owner.name} — "${win.title}"` : 'none')
  }, 1000)
}
