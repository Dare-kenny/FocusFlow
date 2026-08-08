// Channel names and payload shapes for the whole app — see ARCHITECTURE.md §6.
// Imported by both main and preload so a typo becomes a compile error.
// engine:state is reserved for the Phase 5 dashboard UI.
export const CHANNELS = {
  ENGINE_STATE: 'engine:state',
  OVERLAY_SHOW: 'overlay:show',
  OVERLAY_DONE: 'overlay:done',
  OVERLAY_SKIP: 'overlay:skip',
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',
  STATS_WEEK: 'stats:week'
} as const

export interface OverlayShowPayload {
  tips: string[]
  breakDurationSeconds: number
}

export type { Settings } from '../store/settings'
export type { WeeklyStats } from '../store/events'
