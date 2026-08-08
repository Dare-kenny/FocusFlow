import 'dotenv/config'
import { app, dialog, ipcMain, Notification, type Tray } from 'electron'
import { basename } from 'path'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { FocusEngine } from './engine/focusEngine'
import { getActiveWindowInfo } from './sensors/activeWindow'
import { getIdleSeconds } from './sensors/idle'
import { createDashboardWindow, getDashboardWindow } from './windows/dashboard'
import { closeOverlay, showOverlay } from './windows/overlay'
import { createTray, type FocusController } from './windows/tray'
import { CHANNELS, type EngineStatePayload } from './ipc/channels'
import { getSettings, updateSettings, type Settings } from './store/settings'
import { getWeeklyStats, recordBreakEvent, recordWorkSession } from './store/events'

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

// Windows chrome, not real user-facing apps — nobody wants their break timer
// tracking "how long was the taskbar's shell process open."
const OS_CHROME_PROCESSES = new Set([
  'Windows Explorer',
  'Windows Shell Experience Host',
  'Windows Terminal Host'
])

// Wires real sensors into the pure engine and the engine's events into the
// window manager — see the arrows in ARCHITECTURE.md §2's diagram. Settings
// are read once at startup from the persisted store (ARCHITECTURE.md §5);
// .env values, if set, override them for this run only — dev convenience,
// not persisted. Changing settings via settings:set takes effect on the
// next restart, matching Phase 4's exit criteria rather than requiring the
// engine to be reconfigured live mid-session.
async function startFocusEngine(): Promise<FocusController> {
  const settings = await getSettings()

  const workIntervalSeconds = envNumber('WORK_INTERVAL_SECONDS', settings.workIntervalMinutes * 60)
  const monitoredApps = resolveMonitoredApps(settings.monitoredApps)
  const engine = new FocusEngine({
    monitoredApps,
    workIntervalSeconds,
    idleThresholdSeconds: envNumber('IDLE_THRESHOLD_SECONDS', settings.idleThresholdSeconds)
  })
  const breakDurationSeconds = envNumber('BREAK_DURATION_SECONDS', settings.breakDurationSeconds)

  // The monitored app's window id and owner name, as of the most recent
  // tick where it was actually being tracked — this is what lets the
  // overlay follow that specific window, and what gets logged as the
  // triggering app once the break ends.
  let currentWindowId: number | null = null
  let currentTriggeringApp: string | null = null

  function computeStatePayload(): EngineStatePayload {
    return {
      state: engine.getState(),
      accumulatedSeconds: engine.getAccumulatedSeconds(),
      remainingSeconds: Math.max(workIntervalSeconds - engine.getAccumulatedSeconds(), 0),
      workIntervalSeconds
    }
  }

  function broadcastState(): void {
    const dashboard = getDashboardWindow()
    if (!dashboard) return
    dashboard.webContents.send(CHANNELS.ENGINE_STATE, computeStatePayload())
  }

  engine.on((event) => {
    console.log('[engine]', event)
    broadcastState()
    if (event.type === 'breakDue') {
      showOverlay({
        tips: RESTORATIVE_TIPS,
        breakDurationSeconds,
        windowId: currentWindowId,
        soundEnabled: settings.soundEnabled
      })
      if (settings.desktopNotificationsEnabled && Notification.isSupported()) {
        new Notification({ title: 'FocusFlow', body: 'Time to look away for a moment.' }).show()
      }
    } else if (event.type === 'breakCompleted' || event.type === 'breakSkipped') {
      closeOverlay()
      const outcome = event.type === 'breakCompleted' ? 'completed' : 'skipped'
      recordBreakEvent(outcome, currentTriggeringApp ?? 'unknown').catch((error) =>
        console.error('[store] failed to record break event', error)
      )
    } else if (event.type === 'stateChanged' && event.endedSessionSeconds) {
      recordWorkSession(event.endedSessionSeconds).catch((error) =>
        console.error('[store] failed to record work session', error)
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
    // Apps added via the running-apps checklist are stored by ownerName
    // ("Google Chrome"); apps added via the file-picker are stored by
    // exeName ("chrome.exe") since we can't know a not-running app's
    // friendly display name. Match whichever the configured list actually
    // contains, so both ways of adding an app work.
    const activeApp =
      info && monitoredApps.includes(info.exeName) ? info.exeName : (info?.ownerName ?? null)
    engine.tick({ activeApp, idleSeconds })
    if (info && engine.getState() === 'Tracking') {
      currentWindowId = info.windowId
      currentTriggeringApp = info.ownerName
    }
  }, 1000)

  return {
    pauseForOneHour: () => {
      pausedUntil = Date.now() + 60 * 60 * 1000
    },
    breakNow: () => engine.forceBreak(),
    getState: computeStatePayload,
    // Mutates the array in place rather than reassigning — the tick loop's
    // `monitoredApps` closure and the engine's `config.monitoredApps` both
    // hold this exact same array reference, so this is what lets adding an
    // app from Settings take effect immediately instead of on next restart.
    // A MONITORED_APPS env override, if set, is dev-only and intentionally
    // takes precedence for the whole run — skip live updates while it's active.
    setMonitoredApps: (apps: string[]) => {
      if (process.env['MONITORED_APPS'] !== undefined) return
      monitoredApps.length = 0
      monitoredApps.push(...apps)
    }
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
  ipcMain.handle(CHANNELS.STATS_WEEK, () => getWeeklyStats())

  // apps:running backs the settings/onboarding app picker — deduplicated
  // owner names from every currently open window, excluding this app's own
  // windows (matched by executable path, not display name, since that
  // varies between dev and packaged builds) and OS chrome processes.
  ipcMain.handle(CHANNELS.APPS_RUNNING, async () => {
    const { openWindows } = await import('get-windows')
    const windows = await openWindows()
    const names = new Set<string>()
    for (const window of windows) {
      if (window.owner.path === process.execPath) continue
      if (OS_CHROME_PROCESSES.has(window.owner.name)) continue
      names.add(window.owner.name)
    }
    return [...names].sort((a, b) => a.localeCompare(b))
  })

  // Lets a user monitor an app that isn't currently running by picking its
  // executable directly, rather than only choosing from open windows.
  // defaultPath opens straight into Program Files — without it the dialog
  // starts wherever the OS defaults to (usually Documents), and finding a
  // real installed app's .exe several folders deep is tedious.
  ipcMain.handle(CHANNELS.APPS_PICK_EXECUTABLE, async () => {
    const dashboard = getDashboardWindow()
    const options: Electron.OpenDialogOptions = {
      title: 'Choose an application to monitor',
      defaultPath: process.env['ProgramFiles'],
      properties: ['openFile'],
      filters: [
        { name: 'Applications', extensions: ['exe'] },
        { name: 'All files', extensions: ['*'] }
      ]
    }
    const result = dashboard
      ? await dialog.showOpenDialog(dashboard, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) return null
    return basename(result.filePaths[0])
  })

  // Only touches the real Windows startup registry for packaged builds —
  // never during `npm run dev`, which would otherwise add the raw electron
  // dev binary to the developer's actual login items.
  if (app.isPackaged) {
    const settings = await getSettings()
    app.setLoginItemSettings({ openAtLogin: settings.launchAtStartup })
  }

  createDashboardWindow()
  const focusController = await startFocusEngine()
  // Registered here (rather than alongside the other settings handlers
  // above) so it can push monitoredApps changes straight into the running
  // engine — otherwise an app added from Settings wouldn't be tracked until
  // the whole app restarted, regardless of which app it was.
  ipcMain.handle(CHANNELS.SETTINGS_SET, async (_event, partial: Partial<Settings>) => {
    const updated = await updateSettings(partial)
    if (partial.monitoredApps) focusController.setMonitoredApps(updated.monitoredApps)
    return updated
  })
  // Pull-based counterpart to the push in broadcastState() — lets the
  // dashboard fetch a snapshot on mount instead of waiting for the next
  // engine event, which could be seconds away (or a race with when its
  // listener is actually set up).
  ipcMain.handle(CHANNELS.ENGINE_STATE, () => focusController.getState())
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
