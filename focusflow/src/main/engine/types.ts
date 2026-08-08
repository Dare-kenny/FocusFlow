export type FocusState = 'Idle' | 'Tracking' | 'Paused' | 'Break'

export interface FocusEngineConfig {
  monitoredApps: string[]
  workIntervalSeconds: number
  idleThresholdSeconds: number
}

export interface TickInput {
  activeApp: string | null
  idleSeconds: number
}

export type FocusEngineEvent =
  // endedSessionSeconds is only set when leaving Tracking — the duration of
  // the work session that just ended, for screen-time reporting.
  | { type: 'stateChanged'; state: FocusState; previous: FocusState; endedSessionSeconds?: number }
  | { type: 'tick'; accumulatedSeconds: number; remainingSeconds: number }
  | { type: 'breakDue' }
  | { type: 'breakCompleted' }
  | { type: 'breakSkipped' }

export type FocusEngineListener = (event: FocusEngineEvent) => void
