import { BrowserWindow, screen } from 'electron'

// Spike: can a transparent, always-on-top, fullscreen window sit above everything else?
export function startOverlaySpike(): void {
  const { bounds } = screen.getPrimaryDisplay()

  const win = new BrowserWindow({
    ...bounds,
    transparent: true,
    frame: false,
    fullscreen: true,
    skipTaskbar: true,
    resizable: false
  })

  win.setAlwaysOnTop(true, 'screen-saver')
  win.loadURL(
    'data:text/html,<body style="margin:0;height:100vh;display:flex;align-items:center;' +
      'justify-content:center;background:rgba(0,0,0,0.6);color:white;font:40px sans-serif;">' +
      'Overlay spike — should sit above everything<br>(closes itself in 5s)</body>'
  )

  console.log('[spike:overlay] transparent always-on-top window created')

  // Spike-only: auto-close so it can't trap input during a throwaway test.
  // The real overlay (Phase 2) closes via the Skip/Done buttons instead.
  setTimeout(() => win.close(), 5000)
}
