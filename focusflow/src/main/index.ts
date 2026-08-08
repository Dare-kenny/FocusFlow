import 'dotenv/config'
import { app, ipcMain, type Tray } from 'electron'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { FocusEngine } from './engine/focusEngine'
import { getActiveWindowInfo } from './sensors/activeWindow'
import { getIdleSeconds } from './sensors/idle'
import { createDashboardWindow } from './windows/dashboard'
import { closeOverlay, showOverlay } from './windows/overlay'
import { createTray, type FocusController } from './windows/tray'
import { CHANNELS } from './ipc/channels'
import { getSettings, updateSettings, type Settings } from './store/settings'
import { getWeeklyStats, recordBreakEvent } from './store/events'

// Without this, launching a second copy would start a second sensor loop
// and fire two independent sets of break overlays — see ARCHITECTURE.md §8
// Phase 3.
const gotSingleInstanceLock = app.requestSingleInstanceLock()
if (!gotSingleInstanceLock) {
  app.quit()
}

let tray: Tray | null = null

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
// every threshold comparison in the engine false forever. The fallback is
// the persisted setting's value, so .env acts as a dev-only override on
// top of the real settings store rather than a replacement for it.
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

function resolveMonitoredApps(settingsValue: string[]): string[] {
  const raw = process.env['MONITORED_APPS']
  return raw !== undefined ? raw.split(',') : settingsValue
}

// Wires real sensors into the pure engine and the engine's events into the
// window manager — see the arrows in ARCHITECTURE.md §2's diagram. Settings
// are read once at startup from the persisted store (ARCHITECTURE.md §5);
// .env values, if set, override them for this run only — dev convenience,
// not persisted. Changing settings via settings:set takes effect on the
// next restart, matching Phase 4's exit criteria rather than requiring the
// engine to be reconfigured live mid-session.
async function startFocusEngine(): Promise<FocusController> {
  const settings = await getSettings()

  const engine = new FocusEngine({
    monitoredApps: resolveMonitoredApps(settings.monitoredApps),
    workIntervalSeconds: envNumber('WORK_INTERVAL_SECONDS', settings.workIntervalMinutes * 60),
    idleThresholdSeconds: envNumber('IDLE_THRESHOLD_SECONDS', settings.idleThresholdSeconds)
  })
  const breakDurationSeconds = envNumber('BREAK_DURATION_SECONDS', settings.breakDurationSeconds)

  // The monitored app's window id and owner name, as of the most recent
  // tick where it was actually being tracked — this is what lets the
  // overlay follow that specific window, and what gets logged as the
  // triggering app once the break ends.
  let currentWindowId: number | null = null
  let currentTriggeringApp: string | null = null

  engine.on((event) => {
    console.log('[engine]', event)
    if (event.type === 'breakDue') {
      showOverlay({ tips: RESTORATIVE_TIPS, breakDurationSeconds, windowId: currentWindowId })
    } else if (event.type === 'breakCompleted' || event.type === 'breakSkipped') {
      closeOverlay()
      const outcome = event.type === 'breakCompleted' ? 'completed' : 'skipped'
      recordBreakEvent(outcome, currentTriggeringApp ?? 'unknown').catch((error) =>
        console.error('[store] failed to record break event', error)
      )
    }
  })

  ipcMain.on(CHANNELS.OVERLAY_SKIP, () => engine.skipBreak())
  ipcMain.on(CHANNELS.OVERLAY_DONE, () => engine.completeBreak())

  // "Pause for 1 hour" is a sensor-layer concern, not a new engine state —
  // it just stops feeding the engine ticks for a while, rather than adding
  // a fifth state to the diagram in ARCHITECTURE.md §4.
  let pausedUntil = 0

  setInterval(async () => {
    if (Date.now() < pausedUntil) return
    const info = await getActiveWindowInfo()
    const idleSeconds = getIdleSeconds()
    engine.tick({ activeApp: info?.ownerName ?? null, idleSeconds })
    if (info && engine.getState() === 'Tracking') {
      currentWindowId = info.windowId
      currentTriggeringApp = info.ownerName
    }
  }, 1000)

  return {
    pauseForOneHour: () => {
      pausedUntil = Date.now() + 60 * 60 * 1000
    },
    breakNow: () => engine.forceBreak()
  }
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(async () => {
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

  ipcMain.handle(CHANNELS.SETTINGS_GET, () => getSettings())
  ipcMain.handle(CHANNELS.SETTINGS_SET, (_event, partial: Partial<Settings>) =>
    updateSettings(partial)
  )
  ipcMain.handle(CHANNELS.STATS_WEEK, () => getWeeklyStats())

  // Only touches the real Windows startup registry for packaged builds —
  // never during `npm run dev`, which would otherwise add the raw electron
  // dev binary to the developer's actual login items.
  if (app.isPackaged) {
    const settings = await getSettings()
    app.setLoginItemSettings({ openAtLogin: settings.launchAtStartup })
  }

  createDashboardWindow()
  const focusController = await startFocusEngine()
  // Held in a module-level variable — Electron garbage-collects (and
  // silently removes) a Tray that nothing keeps a reference to.
  tray = createTray(focusController, () => createDashboardWindow())

  app.on('second-instance', () => {
    createDashboardWindow()
  })

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked; createDashboardWindow() reuses the existing
    // (possibly hidden) window instead of creating a duplicate.
    createDashboardWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q. On Windows/Linux this is now effectively dead
// in normal use — the dashboard hides rather than closes, and the tray
// keeps the app alive — but it's kept as a safety net.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  tray?.destroy()
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
