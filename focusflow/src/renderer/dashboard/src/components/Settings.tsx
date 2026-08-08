import { useState } from 'react'
import type { Settings as SettingsType } from '../../../../main/ipc/channels'
import { BellIcon, ShieldIcon } from './Icons'

interface Props {
  settings: SettingsType
  // Fires on every field change to keep the parent's settings state in
  // sync — must NOT navigate away, or every toggle/slider interaction
  // would instantly kick the user back to the dashboard. Only the "Done"
  // button (onDone) navigates.
  onChange: (settings: SettingsType) => void
  onDone: () => void
}

type Section = 'general' | 'monitored' | 'break' | 'privacy'

const SECTIONS: { id: Section; label: string }[] = [
  { id: 'general', label: 'General' },
  { id: 'monitored', label: 'Monitored Apps' },
  { id: 'break', label: 'Break Settings' },
  { id: 'privacy', label: 'Privacy' }
]

const SECTION_COPY: Record<Section, { title: string; subtitle: string }> = {
  general: { title: 'General Settings', subtitle: 'Manage application behavior and preferences' },
  monitored: {
    title: 'Monitored Applications',
    subtitle: 'Choose which apps trigger eye strain monitoring'
  },
  break: { title: 'Break Settings', subtitle: 'Customize your break intervals and duration' },
  privacy: { title: 'Privacy & Data', subtitle: 'How FocusFlow handles your information' }
}

// Settings page mirrors the design mockups: sub-navigated sections, sliders
// and toggles that save immediately ("Changes are saved automatically"),
// rather than an explicit Save/Cancel form.
function Settings({ settings, onChange, onDone }: Props): React.JSX.Element {
  const [section, setSection] = useState<Section>('general')
  const [local, setLocal] = useState(settings)

  async function update(partial: Partial<SettingsType>): Promise<void> {
    setLocal((prev) => ({ ...prev, ...partial }))
    const saved = await window.api.settings.set(partial)
    setLocal(saved)
    onChange(saved)
  }

  async function addApplication(): Promise<void> {
    const exeName = await window.api.apps.pickExecutable()
    if (!exeName || local.monitoredApps.includes(exeName)) return
    await update({ monitoredApps: [...local.monitoredApps, exeName] })
  }

  return (
    <>
      <div className="page-header">
        <h1>Settings</h1>
      </div>

      <div className="settings-layout">
        <nav className="settings-nav">
          <div className="settings-nav-label">Settings</div>
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              className={`settings-nav-item ${section === s.id ? 'active' : ''}`}
              onClick={() => setSection(s.id)}
            >
              {s.label}
              <span>&rsaquo;</span>
            </button>
          ))}
        </nav>

        <div className="settings-content">
          <div className="page-header" style={{ marginBottom: '1.25rem' }}>
            <h1 style={{ fontSize: '1.5rem' }}>{SECTION_COPY[section].title}</h1>
            <p>{SECTION_COPY[section].subtitle}</p>
          </div>

          {section === 'general' && (
            <div className="settings-panel">
              <div className="settings-row">
                <div>
                  <div className="settings-row-label">Launch on startup</div>
                  <div className="settings-row-desc">
                    Automatically start FocusFlow when your computer boots
                  </div>
                </div>
                <input
                  type="checkbox"
                  className="toggle-switch"
                  checked={local.launchAtStartup}
                  onChange={(e) => update({ launchAtStartup: e.target.checked })}
                />
              </div>
              <div className="settings-row">
                <div>
                  <div className="settings-row-label">Sound notifications</div>
                  <div className="settings-row-desc">Play a sound when break time begins</div>
                </div>
                <input
                  type="checkbox"
                  className="toggle-switch"
                  checked={local.soundEnabled}
                  onChange={(e) => update({ soundEnabled: e.target.checked })}
                />
              </div>
              <div className="settings-row">
                <div>
                  <div className="settings-row-label">Desktop notifications</div>
                  <div className="settings-row-desc">Show system notifications for breaks</div>
                </div>
                <input
                  type="checkbox"
                  className="toggle-switch"
                  checked={local.desktopNotificationsEnabled}
                  onChange={(e) => update({ desktopNotificationsEnabled: e.target.checked })}
                />
              </div>
            </div>
          )}

          {section === 'monitored' && (
            <div className="settings-panel" style={{ padding: '1.25rem' }}>
              <div className="app-row-list" style={{ marginBottom: '0.75rem' }}>
                {local.monitoredApps.map((app) => (
                  <div className="app-row" key={app}>
                    {app}
                    <button
                      className="app-row-remove"
                      onClick={() =>
                        update({ monitoredApps: local.monitoredApps.filter((a) => a !== app) })
                      }
                      aria-label={`Stop monitoring ${app}`}
                    >
                      &#10005;
                    </button>
                  </div>
                ))}
              </div>
              <button className="secondary-button" onClick={addApplication}>
                + Add Application
              </button>
            </div>
          )}

          {section === 'break' && (
            <>
              <div className="settings-panel">
                <div
                  className="settings-row"
                  style={{ flexDirection: 'column', alignItems: 'stretch', gap: '0.6rem' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <div>
                      <div className="settings-row-label">Work interval (minutes)</div>
                      <div className="settings-row-desc">Time between breaks</div>
                    </div>
                    <div className="settings-row-value">{local.workIntervalMinutes}</div>
                  </div>
                  <input
                    type="range"
                    className="slider-input"
                    min={1}
                    max={60}
                    value={local.workIntervalMinutes}
                    onChange={(e) => update({ workIntervalMinutes: Number(e.target.value) })}
                  />
                </div>
                <div
                  className="settings-row"
                  style={{ flexDirection: 'column', alignItems: 'stretch', gap: '0.6rem' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <div>
                      <div className="settings-row-label">Break duration (seconds)</div>
                      <div className="settings-row-desc">How long each break lasts</div>
                    </div>
                    <div className="settings-row-value">{local.breakDurationSeconds}</div>
                  </div>
                  <input
                    type="range"
                    className="slider-input"
                    min={5}
                    max={120}
                    value={local.breakDurationSeconds}
                    onChange={(e) => update({ breakDurationSeconds: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div className="info-box">
                <BellIcon />
                <div>
                  <strong>Following the 20-20-20 rule</strong>
                  For optimal eye health, we recommend keeping work intervals at 20 minutes and
                  break duration at 20 seconds.
                </div>
              </div>
            </>
          )}

          {section === 'privacy' && (
            <div className="settings-panel" style={{ padding: '1.25rem' }}>
              <div className="privacy-highlight">
                <div className="kpi-icon good">
                  <ShieldIcon />
                </div>
                <div>
                  <h3>Your data stays local</h3>
                  <p>
                    FocusFlow runs entirely on your device. We don&rsquo;t collect, store, or
                    transmit any of your usage data to external servers.
                  </p>
                </div>
              </div>
              <ul className="privacy-list">
                <li>Application usage tracking is local only</li>
                <li>Break statistics stored on your device</li>
                <li>No analytics or telemetry sent</li>
                <li>No account or login required</li>
              </ul>
            </div>
          )}

          <div className="settings-footer">
            <span>Changes are saved automatically</span>
            <button className="primary-button" onClick={onDone}>
              Done
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

export default Settings
