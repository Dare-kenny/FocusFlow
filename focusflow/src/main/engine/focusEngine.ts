import type {
  FocusEngineConfig,
  FocusEngineEvent,
  FocusEngineListener,
  FocusState,
  TickInput
} from './types'

// Pure state machine — see ARCHITECTURE.md §4. Nothing in this file may import
// from `electron`; sensor readings and settings arrive only through the
// constructor and tick(), which is what keeps this unit-testable headless.
export class FocusEngine {
  private state: FocusState = 'Idle'
  private accumulatedSeconds = 0
  private listeners: FocusEngineListener[] = []

  constructor(private readonly config: FocusEngineConfig) {}

  getState(): FocusState {
    return this.state
  }

  getAccumulatedSeconds(): number {
    return this.accumulatedSeconds
  }

  on(listener: FocusEngineListener): void {
    this.listeners.push(listener)
  }

  tick(input: TickInput): void {
    // Break only ends via completeBreak()/skipBreak() — see the state diagram.
    if (this.state === 'Break') return

    const isMonitored =
      input.activeApp !== null && this.config.monitoredApps.includes(input.activeApp)
    const idleExceeded = input.idleSeconds >= this.config.idleThresholdSeconds

    switch (this.state) {
      case 'Idle':
        if (isMonitored && !idleExceeded) this.transitionTo('Tracking')
        break
      case 'Tracking':
        if (idleExceeded) this.transitionTo('Paused')
        else if (!isMonitored) this.transitionTo('Idle')
        break
      case 'Paused':
        if (!idleExceeded) this.transitionTo(isMonitored ? 'Tracking' : 'Idle')
        break
    }

    if (this.state !== 'Tracking') return

    this.accumulatedSeconds += 1
    this.emit({
      type: 'tick',
      accumulatedSeconds: this.accumulatedSeconds,
      remainingSeconds: Math.max(this.config.workIntervalSeconds - this.accumulatedSeconds, 0)
    })

    if (this.accumulatedSeconds >= this.config.workIntervalSeconds) {
      this.transitionTo('Break')
      this.emit({ type: 'breakDue' })
    }
  }

  // "Break now" from the tray — forces a break from any state, bypassing
  // the accumulated-seconds threshold entirely.
  forceBreak(): void {
    if (this.state === 'Break') return
    this.transitionTo('Break')
    this.emit({ type: 'breakDue' })
  }

  completeBreak(): void {
    if (this.state !== 'Break') return
    this.transitionTo('Idle')
    this.emit({ type: 'breakCompleted' })
  }

  skipBreak(): void {
    if (this.state !== 'Break') return
    this.transitionTo('Idle')
    this.emit({ type: 'breakSkipped' })
  }

  private transitionTo(next: FocusState): void {
    const previous = this.state
    if (previous === next) return
    const endedSessionSeconds = previous === 'Tracking' ? this.accumulatedSeconds : undefined
    this.state = next
    // On leaving Tracking, reset rather than freeze — see ARCHITECTURE.md §4.
    // Sixty idle seconds already gave the eyes the rest a break would have.
    if (next !== 'Tracking') this.accumulatedSeconds = 0
    this.emit({ type: 'stateChanged', state: next, previous, endedSessionSeconds })
  }

  private emit(event: FocusEngineEvent): void {
    for (const listener of this.listeners) listener(event)
  }
}
