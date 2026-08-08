import { useEffect, useState } from 'react'
import type { OverlayShowPayload } from '../../../main/ipc/channels'
import { playChime } from './chime'

function pickTip(tips: string[]): string {
  if (tips.length === 0) return 'Look at something 20 feet away.'
  return tips[Math.floor(Math.random() * tips.length)]
}

function App(): React.JSX.Element {
  const [payload, setPayload] = useState<OverlayShowPayload | null>(null)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [tip, setTip] = useState('')

  useEffect(() => {
    return window.api.overlay.onShow((show) => {
      setTip(pickTip(show.tips))
      setPayload(show)
      setSecondsLeft(show.breakDurationSeconds)
      if (show.soundEnabled) playChime()
    })
  }, [])

  useEffect(() => {
    if (!payload) return
    const interval = setInterval(() => {
      setSecondsLeft((seconds) => Math.max(seconds - 1, 0))
    }, 1000)
    return () => clearInterval(interval)
  }, [payload])

  if (!payload) return <div className="overlay" />

  return (
    <div className="overlay">
      <div className="prompt">Look away — rest your eyes</div>
      <div className="countdown">{secondsLeft}</div>
      <div className="tip">{tip}</div>
      <div className="actions">
        <button className="skip" onClick={() => window.api.overlay.skip()}>
          Skip
        </button>
        <button className="done" onClick={() => window.api.overlay.done()}>
          Done
        </button>
      </div>
    </div>
  )
}

export default App
