import { ElectronAPI } from '@electron-toolkit/preload'
import type { OverlayShowPayload } from '../main/ipc/channels'

export interface API {
  overlay: {
    onShow: (callback: (payload: OverlayShowPayload) => void) => () => void
    skip: () => void
    done: () => void
  }
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: API
  }
}
