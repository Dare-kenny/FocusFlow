// Settings — see ARCHITECTURE.md §5. Local JSON via electron-store, which
// ships ESM-only, so it's loaded with a dynamic import like the other
// ESM-only dependencies in this app (see sensors/).
export interface Settings {
  monitoredApps: string[]
  workIntervalMinutes: number
  breakDurationSeconds: number
  idleThresholdSeconds: number
  launchAtStartup: boolean
  onboardingComplete: boolean
}

const DEFAULT_SETTINGS: Settings = {
  monitoredApps: [],
  workIntervalMinutes: 20,
  breakDurationSeconds: 20,
  idleThresholdSeconds: 60,
  launchAtStartup: false,
  onboardingComplete: false
}

type SettingsStore = import('electron-store').default<Settings>

let storePromise: Promise<SettingsStore> | null = null

function getStore(): Promise<SettingsStore> {
  storePromise ??= import('electron-store').then(
    ({ default: Store }) => new Store<Settings>({ name: 'settings', defaults: DEFAULT_SETTINGS })
  )
  return storePromise
}

export async function getSettings(): Promise<Settings> {
  const store = await getStore()
  return store.store
}

export async function updateSettings(partial: Partial<Settings>): Promise<Settings> {
  const store = await getStore()
  for (const key of Object.keys(partial) as (keyof Settings)[]) {
    store.set(key, partial[key])
  }
  return store.store
}
