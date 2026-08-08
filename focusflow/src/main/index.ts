import 'dotenv/config'
import { app, BrowserWindow, ipcMain } from 'electron'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { FocusEngine } from './engine/focusEngine'
import { getActiveWindowOwnerName } from './sensors/activeWindow'
import { getIdleSeconds } from './sensors/idle'
import { createDashboardWindow } from './windows/dashboard'
import { closeOverlays, showOverlays } from './windows/overlay'
import { CHANNELS } from './ipc/channels'

const RESTORATIVE_TIPS = [
  'Look at something at least 20 feet away.',
  'Roll your shoulders back and let them drop.',
  'Blink slowly, ten times.',
  'Stand up and stretch your arms overhead.',
  'Take a few slow, deep breaths.'
]

// Reads a numeric env var, falling back (with a warning) if it's unset OR
// set to something that doesn't parse — Number(undefined ?? fallback) is
// fine, but Number(garbageString) silently returns NaN, which would make
// every threshold comparison in the engine false forever.
function envNumber(name: string, fallback: number): number {
  const raw = process.env[name]
  if (raw === undefined) return fallback
  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) {
    console.warn(`[config] ${name}="${raw}" is not a valid number, using default ${fallback}`)
    return fallback
  }
  return parsed
}

// Wires real sensors into the pure engine and the engine's events into the
// window manager — see the arrows in ARCHITECTURE.md §2's diagram.
// monitoredApps/intervals are env-overridable until Phase 4 wires up the
// real settings store; defaults match ARCHITECTURE.md §5.
function startFocusEngine(): void {
  const engine = new FocusEngine({
    monitoredApps: (process.env['MONITORED_APPS'] ?? 'Code.exe,Code,WindowsTerminal.exe').split(
      ','
    ),
    workIntervalSeconds: envNumber('WORK_INTERVAL_SECONDS', 20 * 60),
    idleThresholdSeconds: envNumber('IDLE_THRESHOLD_SECONDS', 60)
  })
  const breakDurationSeconds = envNumber('BREAK_DURATION_SECONDS', 20)

  engine.on((event) => {
    console.log('[engine]', event)
    if (event.type === 'breakDue') {
      showOverlays({ tips: RESTORATIVE_TIPS, breakDurationSeconds })
    } else if (event.type === 'breakCompleted' || event.type === 'breakSkipped') {
      closeOverlays()
    }
  })

  ipcMain.on(CHANNELS.OVERLAY_SKIP, () => engine.skipBreak())
  ipcMain.on(CHANNELS.OVERLAY_DONE, () => engine.completeBreak())

  setInterval(async () => {
    const activeApp = await getActiveWindowOwnerName()
    const idleSeconds = getIdleSeconds()
    engine.tick({ activeApp, idleSeconds })
  }, 1000)
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  // Set app user model id for windows
  electronApp.setAppUserModelId('com.electron')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // IPC test
  ipcMain.on('ping', () => console.log('pong'))

  createDashboardWindow()
  startFocusEngine()

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createDashboardWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
