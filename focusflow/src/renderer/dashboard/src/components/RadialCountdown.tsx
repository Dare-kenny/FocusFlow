import type { EngineStatePayload } from '../../../../main/ipc/channels'

interface Props {
  state: EngineStatePayload
}

const SIZE = 220
const STROKE_WIDTH = 12
const RADIUS = (SIZE - STROKE_WIDTH) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

const CAPTION: Record<EngineStatePayload['state'], string> = {
  Idle: 'Open a monitored app to start tracking',
  Tracking: 'until next break',
  Paused: 'paused while you were away',
  Break: 'look away from the screen'
}

// SVG circle animated via stroke-dasharray — see ARCHITECTURE.md §8 Phase 5,
// no chart library needed for this.
function RadialCountdown({ state }: Props): React.JSX.Element {
  const progress =
    state.workIntervalSeconds === 0 ? 0 : state.accumulatedSeconds / state.workIntervalSeconds
  const offset = CIRCUMFERENCE * (1 - Math.min(progress, 1))

  return (
    <div className="countdown-wrap">
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="var(--track-bg)"
          strokeWidth={STROKE_WIDTH}
        />
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={STROKE_WIDTH}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          style={{ transition: 'stroke-dashoffset 0.3s linear' }}
        />
        <text
          x="50%"
          y="50%"
          textAnchor="middle"
          dominantBaseline="middle"
          className="countdown-time"
        >
          {formatTime(state.remainingSeconds)}
        </text>
      </svg>
      <div className="countdown-caption">{CAPTION[state.state]}</div>
    </div>
  )
}

export default RadialCountdown
