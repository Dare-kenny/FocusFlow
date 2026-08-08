import { ElectronAPI } from '@electron-toolkit/preload'
import type { OverlayShowPayload, Settings, WeeklyStats } from '../main/ipc/channels'

export interface API {
  overlay: {
    onShow: (callback: (payload: OverlayShowPayload) => void) => () => void
    skip: () => void
    done: () => void
  }
  settings: {
    get: () => Promise<Settings>
    set: (partial: Partial<Settings>) => Promise<Settings>
  }
  stats: {
    week: () => Promise<WeeklyStats>
  }
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: API
  }
}
