import { app, Menu, nativeImage, Tray } from 'electron'
import icon from '../../../resources/icon.png?asset'
import type { EngineStatePayload } from '../ipc/channels'

export interface FocusController {
  pauseForOneHour: () => void
  breakNow: () => void
  getState: () => EngineStatePayload
  setMonitoredApps: (apps: string[]) => void
}

// Background app behaviour — see ARCHITECTURE.md §8 Phase 3. The returned
// Tray must be held onto by the caller; Electron garbage-collects it (and
// silently removes the icon) if nothing keeps a reference alive.
export function createTray(controller: FocusController, openDashboard: () => void): Tray {
  const trayIcon = nativeImage.createFromPath(icon).resize({ width: 16, height: 16 })
  const tray = new Tray(trayIcon)
  tray.setToolTip('FocusFlow')

  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Break now', click: () => controller.breakNow() },
      { label: 'Pause for 1 hour', click: () => controller.pauseForOneHour() },
      { type: 'separator' },
      { label: 'Open Dashboard', click: () => openDashboard() },
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() }
    ])
  )

  tray.on('click', () => openDashboard())

  return tray
}
