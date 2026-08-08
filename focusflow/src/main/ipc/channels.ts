// Channel names and payload shapes for the whole app — see ARCHITECTURE.md §6.
// Imported by both main and preload so a typo becomes a compile error. Only
// the overlay channels are wired up as of Phase 2; the rest are reserved for
// later phases (dashboard state, settings, stats).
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
