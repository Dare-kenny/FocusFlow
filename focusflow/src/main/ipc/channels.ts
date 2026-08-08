import type { FocusState } from '../engine/types'

// Channel names and payload shapes for the whole app — see ARCHITECTURE.md §6.
// Imported by both main and preload so a typo becomes a compile error.
// apps:running isn't in the original doc table — added for the Phase 5
// settings/onboarding app picker, sourced from the running process list.
export const CHANNELS = {
  ENGINE_STATE: 'engine:state',
  OVERLAY_SHOW: 'overlay:show',
  OVERLAY_DONE: 'overlay:done',
  OVERLAY_SKIP: 'overlay:skip',
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',
  STATS_WEEK: 'stats:week',
  APPS_RUNNING: 'apps:running',
  APPS_PICK_EXECUTABLE: 'apps:pick-executable'
} as const

export interface OverlayShowPayload {
  tips: string[]
  breakDurationSeconds: number
  soundEnabled: boolean
}

export interface EngineStatePayload {
  state: FocusState
  accumulatedSeconds: number
  remainingSeconds: number
  workIntervalSeconds: number
}

export type { Settings } from '../store/settings'
export type { WeeklyStats } from '../store/events'
export type { FocusState } from '../engine/types'
