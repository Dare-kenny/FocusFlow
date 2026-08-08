// Break event log — see ARCHITECTURE.md §5. Append-only; weekly compliance
// is recomputed from raw events at read time rather than stored as a
// running aggregate, per the doc's explicit instruction.
export interface BreakEvent {
  id: string
  timestamp: number // epoch ms
  outcome: 'completed' | 'skipped'
  triggeringApp: string
}

// Screen time isn't in the original doc's data model — added to back the
// mockups' "Screen Time" stat tile. Same append-only, recompute-at-read-time
// shape as break events: one raw record per finished Tracking session.
export interface WorkSession {
  id: string
  timestamp: number // when the session ended
  durationSeconds: number
}

export interface DayStats {
  date: string // YYYY-MM-DD, local time
  completed: number
  skipped: number
}

export interface WeeklyStats {
  completed: number
  skipped: number
  total: number
  complianceRate: number // 0-1; 0 when there's no data yet
  screenTimeSeconds: number
  byDay: DayStats[] // oldest first, always exactly 7 entries
  recentEvents: BreakEvent[] // newest first, capped
}

interface EventsSchema {
  events: BreakEvent[]
  workSessions: WorkSession[]
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const RECENT_EVENTS_LIMIT = 10

type EventsStore = import('electron-store').default<EventsSchema>

let storePromise: Promise<EventsStore> | null = null

function getStore(): Promise<EventsStore> {
  storePromise ??= import('electron-store').then(
    ({ default: Store }) =>
      new Store<EventsSchema>({ name: 'events', defaults: { events: [], workSessions: [] } })
  )
  return storePromise
}

export async function recordBreakEvent(
  outcome: BreakEvent['outcome'],
  triggeringApp: string
): Promise<void> {
  const store = await getStore()
  const event: BreakEvent = {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    outcome,
    triggeringApp
  }
  store.appendToArray('events', event)
}

export async function recordWorkSession(durationSeconds: number): Promise<void> {
  if (durationSeconds <= 0) return
  const store = await getStore()
  const session: WorkSession = { id: crypto.randomUUID(), timestamp: Date.now(), durationSeconds }
  store.appendToArray('workSessions', session)
}

function toDateKey(timestamp: number): string {
  const d = new Date(timestamp)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export async function getWeeklyStats(): Promise<WeeklyStats> {
  const store = await getStore()
  const cutoff = Date.now() - WEEK_MS
  const allEvents = store.get('events')
  const recent = allEvents.filter((event) => event.timestamp >= cutoff)
  const recentSessions = store.get('workSessions').filter((s) => s.timestamp >= cutoff)

  const completed = recent.filter((event) => event.outcome === 'completed').length
  const skipped = recent.filter((event) => event.outcome === 'skipped').length
  const total = completed + skipped
  const screenTimeSeconds = recentSessions.reduce((sum, s) => sum + s.durationSeconds, 0)

  const byDay: DayStats[] = []
  for (let i = 6; i >= 0; i--) {
    const date = toDateKey(Date.now() - i * 24 * 60 * 60 * 1000)
    const dayEvents = recent.filter((event) => toDateKey(event.timestamp) === date)
    byDay.push({
      date,
      completed: dayEvents.filter((event) => event.outcome === 'completed').length,
      skipped: dayEvents.filter((event) => event.outcome === 'skipped').length
    })
  }

  const recentEvents = [...allEvents]
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, RECENT_EVENTS_LIMIT)

  return {
    completed,
    skipped,
    total,
    complianceRate: total === 0 ? 0 : completed / total,
    screenTimeSeconds,
    byDay,
    recentEvents
  }
}
