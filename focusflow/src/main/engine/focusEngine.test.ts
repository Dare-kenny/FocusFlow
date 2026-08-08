import { describe, expect, it } from 'vitest'
import { FocusEngine } from './focusEngine'
import type { FocusEngineConfig } from './types'

const baseConfig: FocusEngineConfig = {
  monitoredApps: ['VSCode'],
  workIntervalSeconds: 5,
  idleThresholdSeconds: 3
}

describe('FocusEngine', () => {
  it('accumulates only while a monitored app is focused', () => {
    const engine = new FocusEngine(baseConfig)

    engine.tick({ activeApp: 'VSCode', idleSeconds: 0 })
    engine.tick({ activeApp: 'VSCode', idleSeconds: 0 })

    expect(engine.getState()).toBe('Tracking')
    expect(engine.getAccumulatedSeconds()).toBe(2)
  })

  it('resets the accumulator on crossing the idle threshold', () => {
    const engine = new FocusEngine(baseConfig)

    engine.tick({ activeApp: 'VSCode', idleSeconds: 0 })
    engine.tick({ activeApp: 'VSCode', idleSeconds: 1 })
    expect(engine.getAccumulatedSeconds()).toBe(2)

    engine.tick({ activeApp: 'VSCode', idleSeconds: 3 }) // idleThresholdSeconds = 3
    expect(engine.getState()).toBe('Paused')
    expect(engine.getAccumulatedSeconds()).toBe(0)
  })

  it('fires breakDue at exactly the configured work interval', () => {
    const engine = new FocusEngine(baseConfig) // workIntervalSeconds = 5
    const events: string[] = []
    engine.on((event) => events.push(event.type))

    for (let i = 0; i < 4; i++) engine.tick({ activeApp: 'VSCode', idleSeconds: 0 })
    expect(events).not.toContain('breakDue')
    expect(engine.getState()).toBe('Tracking')

    engine.tick({ activeApp: 'VSCode', idleSeconds: 0 }) // 5th tick crosses the interval
    expect(events).toContain('breakDue')
    expect(engine.getState()).toBe('Break')
  })

  it('stops the count when switching to an unmonitored app', () => {
    const engine = new FocusEngine(baseConfig)

    engine.tick({ activeApp: 'VSCode', idleSeconds: 0 })
    engine.tick({ activeApp: 'VSCode', idleSeconds: 0 })
    engine.tick({ activeApp: 'Chrome', idleSeconds: 0 })

    expect(engine.getState()).toBe('Idle')
    expect(engine.getAccumulatedSeconds()).toBe(0)

    engine.tick({ activeApp: 'Chrome', idleSeconds: 0 })
    expect(engine.getState()).toBe('Idle')
    expect(engine.getAccumulatedSeconds()).toBe(0)
  })

  it('resumes tracking from Paused once the monitored app regains focus before the idle threshold', () => {
    const engine = new FocusEngine(baseConfig)

    engine.tick({ activeApp: 'VSCode', idleSeconds: 0 })
    engine.tick({ activeApp: 'VSCode', idleSeconds: 3 }) // -> Paused, resets to 0
    expect(engine.getState()).toBe('Paused')

    engine.tick({ activeApp: 'VSCode', idleSeconds: 0 }) // input resumes, monitored app focused
    expect(engine.getState()).toBe('Tracking')
    expect(engine.getAccumulatedSeconds()).toBe(1)
  })

  it('returns to Idle from Paused when input resumes on an unmonitored app', () => {
    const engine = new FocusEngine(baseConfig)

    engine.tick({ activeApp: 'VSCode', idleSeconds: 0 })
    engine.tick({ activeApp: 'VSCode', idleSeconds: 3 }) // -> Paused
    engine.tick({ activeApp: 'Chrome', idleSeconds: 0 }) // input resumes, other app focused

    expect(engine.getState()).toBe('Idle')
  })

  it('ignores ticks during Break until completeBreak or skipBreak is called', () => {
    const engine = new FocusEngine({ ...baseConfig, workIntervalSeconds: 1 })

    engine.tick({ activeApp: 'VSCode', idleSeconds: 0 }) // -> Break immediately
    expect(engine.getState()).toBe('Break')

    engine.tick({ activeApp: 'VSCode', idleSeconds: 0 })
    expect(engine.getState()).toBe('Break')

    engine.skipBreak()
    expect(engine.getState()).toBe('Idle')
  })

  it('emits breakCompleted when completeBreak is called from Break', () => {
    const engine = new FocusEngine({ ...baseConfig, workIntervalSeconds: 1 })
    const events: string[] = []
    engine.on((event) => events.push(event.type))

    engine.tick({ activeApp: 'VSCode', idleSeconds: 0 }) // -> Break
    engine.completeBreak()

    expect(events).toContain('breakCompleted')
    expect(engine.getState()).toBe('Idle')
  })

  it('forceBreak triggers a break immediately regardless of accumulated seconds', () => {
    const engine = new FocusEngine(baseConfig)
    const events: string[] = []
    engine.on((event) => events.push(event.type))

    engine.forceBreak()

    expect(events).toContain('breakDue')
    expect(engine.getState()).toBe('Break')
    expect(engine.getAccumulatedSeconds()).toBe(0)
  })

  it('reports the ended session duration when leaving Tracking', () => {
    const engine = new FocusEngine(baseConfig)
    const stateChanges: Array<{ state: string; endedSessionSeconds?: number }> = []
    engine.on((event) => {
      if (event.type === 'stateChanged') {
        stateChanges.push({ state: event.state, endedSessionSeconds: event.endedSessionSeconds })
      }
    })

    engine.tick({ activeApp: 'VSCode', idleSeconds: 0 }) // -> Tracking
    engine.tick({ activeApp: 'VSCode', idleSeconds: 0 })
    engine.tick({ activeApp: 'VSCode', idleSeconds: 3 }) // -> Paused, 2-second session ended

    const pausedTransition = stateChanges.find((change) => change.state === 'Paused')
    expect(pausedTransition?.endedSessionSeconds).toBe(2)

    const trackingTransition = stateChanges.find((change) => change.state === 'Tracking')
    expect(trackingTransition?.endedSessionSeconds).toBeUndefined()
  })

  it('forceBreak is a no-op when already in Break', () => {
    const engine = new FocusEngine({ ...baseConfig, workIntervalSeconds: 1 })
    engine.tick({ activeApp: 'VSCode', idleSeconds: 0 }) // -> Break

    const events: string[] = []
    engine.on((event) => events.push(event.type))
    engine.forceBreak()

    expect(events).toEqual([])
    expect(engine.getState()).toBe('Break')
  })
})
