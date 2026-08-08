// Break event log — see ARCHITECTURE.md §5. Append-only; weekly compliance
// is recomputed from raw events at read time rather than stored as a
// running aggregate, per the doc's explicit instruction.
export interface BreakEvent {
  id: string
  timestamp: number // epoch ms
  outcome: 'completed' | 'skipped'
  triggeringApp: string
}

export interface WeeklyStats {
  completed: number
  skipped: number
  total: number
  complianceRate: number // 0-1; 0 when there's no data yet
}

interface EventsSchema {
  events: BreakEvent[]
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

type EventsStore = import('electron-store').default<EventsSchema>

let storePromise: Promise<EventsStore> | null = null

function getStore(): Promise<EventsStore> {
  storePromise ??= import('electron-store').then(
    ({ default: Store }) => new Store<EventsSchema>({ name: 'events', defaults: { events: [] } })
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

export async function getWeeklyStats(): Promise<WeeklyStats> {
  const store = await getStore()
  const cutoff = Date.now() - WEEK_MS
  const recent = store.get('events').filter((event) => event.timestamp >= cutoff)

  const completed = recent.filter((event) => event.outcome === 'completed').length
  const skipped = recent.filter((event) => event.outcome === 'skipped').length
  const total = completed + skipped

  return { completed, skipped, total, complianceRate: total === 0 ? 0 : completed / total }
}
