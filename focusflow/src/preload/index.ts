import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import { CHANNELS, type OverlayShowPayload } from '../main/ipc/channels'

// Custom APIs for renderer
const api = {
  overlay: {
    onShow(callback: (payload: OverlayShowPayload) => void): () => void {
      const listener = (_event: IpcRendererEvent, payload: OverlayShowPayload): void =>
        callback(payload)
      ipcRenderer.on(CHANNELS.OVERLAY_SHOW, listener)
      return () => ipcRenderer.removeListener(CHANNELS.OVERLAY_SHOW, listener)
    },
    skip(): void {
      ipcRenderer.send(CHANNELS.OVERLAY_SKIP)
    },
    done(): void {
      ipcRenderer.send(CHANNELS.OVERLAY_DONE)
    }
  }
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
