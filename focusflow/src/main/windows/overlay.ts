import { BrowserWindow, screen } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import { CHANNELS, type OverlayShowPayload } from '../ipc/channels'
import { findWindowBounds, looksMinimized, type WindowBounds } from '../sensors/windowBounds'

export interface ShowOverlayOptions extends OverlayShowPayload {
  // The specific app window the overlay should track and resize with.
  // Falls back to a fullscreen overlay on the primary display if null —
  // e.g. "Break now" from the tray with nothing currently being tracked.
  windowId: number | null
}

let overlayWindow: BrowserWindow | null = null
let trackingInterval: ReturnType<typeof setInterval> | null = null

const TRACK_INTERVAL_MS = 250

// get-windows reports raw physical pixels (confirmed empirically: at 125%
// scaling, a window's reported height exceeded Electron's entire display
// height). BrowserWindow bounds are logical/DIP pixels — physical ÷
// scaleFactor — so every window on a scaled display needs converting or
// the overlay ends up smaller than, and offset from, the real window.
// Matches against whichever display's physical footprint contains the
// window's center point, so mixed-DPI multi-monitor setups aren't all
// converted using the primary display's factor.
function toLogicalBounds(physicalBounds: WindowBounds): WindowBounds {
  const centerX = physicalBounds.x + physicalBounds.width / 2
  const centerY = physicalBounds.y + physicalBounds.height / 2

  const display =
    screen.getAllDisplays().find((candidate) => {
      const scale = candidate.scaleFactor
      const physicalX = candidate.bounds.x * scale
      const physicalY = candidate.bounds.y * scale
      const physicalWidth = candidate.bounds.width * scale
      const physicalHeight = candidate.bounds.height * scale
      return (
        centerX >= physicalX &&
        centerX < physicalX + physicalWidth &&
        centerY >= physicalY &&
        centerY < physicalY + physicalHeight
      )
    }) ?? screen.getPrimaryDisplay()

  const scale = display.scaleFactor
  return {
    x: Math.round(physicalBounds.x / scale),
    y: Math.round(physicalBounds.y / scale),
    width: Math.round(physicalBounds.width / scale),
    height: Math.round(physicalBounds.height / scale)
  }
}

// Tracks and resizes with a specific app window rather than covering the
// whole screen — a deliberate product choice (see conversation), trading
// the original "look away from everything" fullscreen design for one that
// only interrupts the monitored app itself.
export async function showOverlay(options: ShowOverlayOptions): Promise<void> {
  closeOverlay() // guard against a stray previous window still being open

  const { windowId, ...payload } = options
  const physicalBounds = windowId !== null ? await findWindowBounds(windowId) : null
  // screen.getPrimaryDisplay().bounds is already logical — only the
  // physical-pixel result from findWindowBounds() needs converting.
  const bounds = physicalBounds
    ? toLogicalBounds(physicalBounds)
    : screen.getPrimaryDisplay().bounds

  const window = new BrowserWindow({
    ...bounds,
    show: false,
    transparent: true,
    frame: false,
    skipTaskbar: true,
    resizable: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })
  overlayWindow = window

  // macOS needs the 'screen-saver' level to sit above fullscreen apps — see
  // ARCHITECTURE.md §7's platform constraints table.
  window.setAlwaysOnTop(true, 'screen-saver')

  window.once('ready-to-show', () => window.show())
  window.webContents.once('did-finish-load', () =>
    window.webContents.send(CHANNELS.OVERLAY_SHOW, payload)
  )
  window.on('closed', () => {
    if (overlayWindow === window) overlayWindow = null
    stopTracking()
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    window.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/overlay/index.html`)
  } else {
    window.loadFile(join(__dirname, '../renderer/overlay/index.html'))
  }

  if (windowId !== null) {
    startTracking(window, windowId)
  }
}

// Follows the target window's live position/size every tick, and hides the
// overlay while the target is minimized rather than leaving it glued to
// Windows' (-32000, -32000) minimized sentinel position.
function startTracking(window: BrowserWindow, windowId: number): void {
  trackingInterval = setInterval(async () => {
    if (window.isDestroyed()) {
      stopTracking()
      return
    }

    const physicalBounds = await findWindowBounds(windowId)
    if (!physicalBounds) return // target closed since the break started — stay put

    if (looksMinimized(physicalBounds)) {
      if (window.isVisible()) window.hide()
      return
    }

    if (!window.isVisible()) window.show()
    window.setBounds(toLogicalBounds(physicalBounds))
  }, TRACK_INTERVAL_MS)
}

function stopTracking(): void {
  if (trackingInterval) {
    clearInterval(trackingInterval)
    trackingInterval = null
  }
}

// Skip/Done both call this so a break never leaves a window stuck on screen.
export function closeOverlay(): void {
  stopTracking()
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.close()
  }
  overlayWindow = null
}
