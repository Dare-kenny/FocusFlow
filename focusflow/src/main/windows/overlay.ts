import { BrowserWindow, screen } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import { CHANNELS, type OverlayShowPayload } from '../ipc/channels'

let overlayWindows: BrowserWindow[] = []

// One overlay per connected display — see ARCHITECTURE.md §4/§8 exit criteria.
export function showOverlays(payload: OverlayShowPayload): void {
  closeOverlays() // guard against a stray previous set still being open

  overlayWindows = screen.getAllDisplays().map((display) => {
    const window = new BrowserWindow({
      ...display.bounds,
      show: false,
      transparent: true,
      frame: false,
      fullscreen: true,
      skipTaskbar: true,
      resizable: false,
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        sandbox: false
      }
    })

    // macOS needs the 'screen-saver' level to sit above fullscreen apps — see
    // ARCHITECTURE.md §7's platform constraints table.
    window.setAlwaysOnTop(true, 'screen-saver')

    window.once('ready-to-show', () => window.show())
    window.webContents.once('did-finish-load', () =>
      window.webContents.send(CHANNELS.OVERLAY_SHOW, payload)
    )
    window.on('closed', () => {
      overlayWindows = overlayWindows.filter((w) => w !== window)
    })

    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
      window.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/overlay/index.html`)
    } else {
      window.loadFile(join(__dirname, '../renderer/overlay/index.html'))
    }

    return window
  })
}

// Skip/Done both call this so a break never leaves a window stuck on screen,
// even if only one of several monitors' overlays received the click.
export function closeOverlays(): void {
  for (const window of overlayWindows) {
    if (!window.isDestroyed()) window.close()
  }
  overlayWindows = []
}
