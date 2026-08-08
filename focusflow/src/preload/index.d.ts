import { ElectronAPI } from '@electron-toolkit/preload'
import type {
  EngineStatePayload,
  OverlayShowPayload,
  Settings,
  WeeklyStats
} from '../main/ipc/channels'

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
  engine: {
    getState: () => Promise<EngineStatePayload>
    onState: (callback: (payload: EngineStatePayload) => void) => () => void
  }
  apps: {
    running: () => Promise<string[]>
    pickExecutable: () => Promise<string | null>
  }
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: API
  }
}
