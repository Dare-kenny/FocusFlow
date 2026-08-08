import { useState } from 'react'
import type { Settings } from '../../../../main/ipc/channels'
import AppPicker from './AppPicker'
import { ClockIcon, TargetIcon, EyeIcon } from './Icons'

interface Props {
  onComplete: (settings: Settings) => void
}

// One two-panel screen, matching the actual design mockup, rather than a
// multi-step wizard — the 20-20-20 defaults are already sane (see
// store/settings.ts), so the only real decision a new user needs to make
// is which apps to monitor. Fine-tuning intervals lives in Settings.
function Onboarding({ onComplete }: Props): React.JSX.Element {
  const [monitoredApps, setMonitoredApps] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  async function finish(): Promise<void> {
    setSaving(true)
    const settings = await window.api.settings.set({
      monitoredApps,
      onboardingComplete: true
    })
    onComplete(settings)
  }

  return (
    <div className="onboarding-shell">
      <div className="onboarding-education">
        <h1>The 20-20-20 Rule</h1>
        <p>Every 20 minutes, look at something 20 feet away for 20 seconds to reduce eye strain.</p>

        <div className="onboarding-feature-card">
          <div className="kpi-icon time">
            <ClockIcon />
          </div>
          <div>
            <h3>Every 20 Minutes</h3>
            <p>FocusFlow monitors your active screen time and reminds you to take a break.</p>
          </div>
        </div>
        <div className="onboarding-feature-card">
          <div className="kpi-icon info">
            <TargetIcon />
          </div>
          <div>
            <h3>Look 20 Feet Away</h3>
            <p>Focus on a distant object to relax your eye muscles and reduce strain.</p>
          </div>
        </div>
        <div className="onboarding-feature-card">
          <div className="kpi-icon good">
            <EyeIcon />
          </div>
          <div>
            <h3>For 20 Seconds</h3>
            <p>A quick 20-second break is all it takes to refresh your eyes.</p>
          </div>
        </div>
      </div>

      <div className="onboarding-picker-panel">
        <h1>Get Started</h1>
        <p>Select the apps you want FocusFlow to monitor for screen time</p>
        <div className="onboarding-field" style={{ flex: 1 }}>
          <AppPicker selected={monitoredApps} onChange={setMonitoredApps} />
        </div>
        <button
          className="primary-button"
          disabled={monitoredApps.length === 0 || saving}
          onClick={finish}
          style={{ width: '100%', padding: '0.85rem' }}
        >
          {saving ? 'Starting…' : 'Continue to Dashboard'}
        </button>
      </div>
    </div>
  )
}

export default Onboarding
