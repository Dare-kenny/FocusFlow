import { app, BrowserWindow, shell } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import icon from '../../../resources/icon.png?asset'

let dashboardWindow: BrowserWindow | null = null
let isQuitting = false

// The tray's Quit item calls app.quit(), which fires before-quit before any
// window's close event — this is how the window below tells a real quit
// apart from the user just clicking the titlebar X.
app.on('before-quit', () => {
  isQuitting = true
})

// Idempotent: reuses the existing window (creating one only the first time)
// so tray "Open Dashboard" and the dock/activate handler never spawn dupes.
export function createDashboardWindow(): BrowserWindow {
  if (dashboardWindow && !dashboardWindow.isDestroyed()) {
    dashboardWindow.show()
    dashboardWindow.focus()
    return dashboardWindow
  }

  const window = new BrowserWindow({
    width: 900,
    height: 670,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  window.on('ready-to-show', () => {
    window.show()
  })

  // Background app behaviour — see ARCHITECTURE.md §8 Phase 3. Closing the
  // window hides it instead of quitting; the tray keeps the app alive.
  window.on('close', (event) => {
    if (isQuitting) return
    event.preventDefault()
    window.hide()
  })

  window.on('closed', () => {
    dashboardWindow = null
  })

  window.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    window.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/dashboard/index.html`)
  } else {
    window.loadFile(join(__dirname, '../renderer/dashboard/index.html'))
  }

  dashboardWindow = window
  return window
}

// For pushing live state (engine:state) without creating a window if none
// is currently open — the tray/engine loop should never spawn a dashboard
// just to talk to it.
export function getDashboardWindow(): BrowserWindow | null {
  return dashboardWindow && !dashboardWindow.isDestroyed() ? dashboardWindow : null
}
