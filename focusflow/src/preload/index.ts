import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import {
  CHANNELS,
  type EngineStatePayload,
  type OverlayShowPayload,
  type Settings,
  type WeeklyStats
} from '../main/ipc/channels'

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
  },
  settings: {
    get(): Promise<Settings> {
      return ipcRenderer.invoke(CHANNELS.SETTINGS_GET)
    },
    set(partial: Partial<Settings>): Promise<Settings> {
      return ipcRenderer.invoke(CHANNELS.SETTINGS_SET, partial)
    }
  },
  stats: {
    week(): Promise<WeeklyStats> {
      return ipcRenderer.invoke(CHANNELS.STATS_WEEK)
    }
  },
  engine: {
    getState(): Promise<EngineStatePayload> {
      return ipcRenderer.invoke(CHANNELS.ENGINE_STATE)
    },
    onState(callback: (payload: EngineStatePayload) => void): () => void {
      const listener = (_event: IpcRendererEvent, payload: EngineStatePayload): void =>
        callback(payload)
      ipcRenderer.on(CHANNELS.ENGINE_STATE, listener)
      return () => ipcRenderer.removeListener(CHANNELS.ENGINE_STATE, listener)
    }
  },
  apps: {
    running(): Promise<string[]> {
      return ipcRenderer.invoke(CHANNELS.APPS_RUNNING)
    },
    pickExecutable(): Promise<string | null> {
      return ipcRenderer.invoke(CHANNELS.APPS_PICK_EXECUTABLE)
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
