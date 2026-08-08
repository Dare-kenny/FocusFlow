import { powerMonitor } from 'electron'

// Spike: does powerMonitor.getSystemIdleTime() report real idle seconds?
export function startIdleSpike(): void {
  setInterval(() => {
    console.log('[spike:idle]', powerMonitor.getSystemIdleTime(), 'seconds idle')
  }, 1000)
}
