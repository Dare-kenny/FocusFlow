import { useEffect, useRef, useState } from 'react'
import type {
  EngineStatePayload,
  Settings,
  WeeklyStats as WeeklyStatsPayload
} from '../../../main/ipc/channels'
import Onboarding from './components/Onboarding'
import RadialCountdown from './components/RadialCountdown'
import WeeklyStats from './components/WeeklyStats'
import SettingsView from './components/Settings'
import { HomeIcon, GearIcon } from './components/Icons'

type View = 'dashboard' | 'settings'

function App(): React.JSX.Element {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [engineState, setEngineState] = useState<EngineStatePayload | null>(null)
  const [weeklyStats, setWeeklyStats] = useState<WeeklyStatsPayload | null>(null)
  const [view, setView] = useState<View>('dashboard')
  const previousState = useRef<EngineStatePayload['state'] | null>(null)

  useEffect(() => {
    window.api.settings.get().then(setSettings)
    window.api.engine.getState().then(setEngineState)
    window.api.stats.week().then(setWeeklyStats)
  }, [])

  useEffect(() => {
    return window.api.engine.onState((payload) => {
      setEngineState(payload)
      // A break just finished (Break -> Idle/Tracking) — the event log
      // changed, so refresh the weekly view.
      if (previousState.current === 'Break' && payload.state !== 'Break') {
        window.api.stats.week().then(setWeeklyStats)
      }
      previousState.current = payload.state
    })
  }, [])

  if (!settings || !engineState) {
    return <div className="app-shell" />
  }

  if (!settings.onboardingComplete) {
    return <Onboarding onComplete={setSettings} />
  }

  const trackingLabel =
    engineState.state === 'Tracking' || engineState.state === 'Paused'
      ? `Currently tracking: ${settings.monitoredApps[0] ?? 'a monitored app'}`
      : 'Not currently tracking'

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-logo">FocusFlow</div>
        <nav className="sidebar-nav">
          <button
            className={`nav-item ${view === 'dashboard' ? 'active' : ''}`}
            onClick={() => setView('dashboard')}
          >
            <HomeIcon />
            Dashboard
          </button>
          <button
            className={`nav-item ${view === 'settings' ? 'active' : ''}`}
            onClick={() => setView('settings')}
          >
            <GearIcon />
            Settings
          </button>
        </nav>
        <div className="sidebar-status">{trackingLabel}</div>
      </aside>

      <main className="page">
        {view === 'dashboard' ? (
          <>
            <div className="page-header">
              <h1>Welcome back</h1>
              <p>Your eyes are doing great today</p>
            </div>
            <RadialCountdown state={engineState} />
            {weeklyStats && <WeeklyStats stats={weeklyStats} />}
          </>
        ) : (
          <SettingsView
            settings={settings}
            onChange={setSettings}
            onDone={() => setView('dashboard')}
          />
        )}
      </main>
    </div>
  )
}

export default App
