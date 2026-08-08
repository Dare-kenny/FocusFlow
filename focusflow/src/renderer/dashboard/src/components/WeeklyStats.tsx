import type { WeeklyStats as WeeklyStatsPayload } from '../../../../main/ipc/channels'
import { CheckCircleIcon, XCircleIcon, TrendingUpIcon, ClockIcon } from './Icons'

interface Props {
  stats: WeeklyStatsPayload
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function dayLabel(dateKey: string): string {
  // dateKey is YYYY-MM-DD local time; avoid the UTC-parsing footgun of
  // `new Date('YYYY-MM-DD')` by constructing from the parts directly.
  const [year, month, day] = dateKey.split('-').map(Number)
  return DAY_LABELS[new Date(year, month - 1, day).getDay()]
}

function formatClock(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function formatHours(seconds: number): string {
  return `${(seconds / 3600).toFixed(1)}h`
}

function WeeklyStats({ stats }: Props): React.JSX.Element {
  const maxTotal = Math.max(1, ...stats.byDay.map((day) => day.completed + day.skipped))

  return (
    <>
      <div className="kpi-grid">
        <div className="kpi-tile">
          <div className="kpi-icon good">
            <CheckCircleIcon />
          </div>
          <div className="kpi-value">{stats.completed}</div>
          <div className="kpi-label">Breaks Taken</div>
        </div>
        <div className="kpi-tile">
          <div className="kpi-icon skip">
            <XCircleIcon />
          </div>
          <div className="kpi-value">{stats.skipped}</div>
          <div className="kpi-label">Skipped</div>
        </div>
        <div className="kpi-tile">
          <div className="kpi-icon info">
            <TrendingUpIcon />
          </div>
          <div className="kpi-value">{Math.round(stats.complianceRate * 100)}%</div>
          <div className="kpi-label">Compliance</div>
        </div>
        <div className="kpi-tile">
          <div className="kpi-icon time">
            <ClockIcon />
          </div>
          <div className="kpi-value">{formatHours(stats.screenTimeSeconds)}</div>
          <div className="kpi-label">Screen Time</div>
        </div>
      </div>

      <div className="content-grid">
        <div className="panel">
          <h2>Recent Breaks</h2>
          {stats.recentEvents.length === 0 ? (
            <div className="empty-state">No breaks yet this week.</div>
          ) : (
            <div className="recent-breaks-list">
              {stats.recentEvents.map((event) => (
                <div className="recent-break-row" key={event.id}>
                  <span className="recent-break-time">{formatClock(event.timestamp)}</span>
                  <span className={`pill ${event.outcome}`}>
                    {event.outcome === 'completed' ? 'Completed' : 'Skipped'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="panel">
          <h2>This Week</h2>
          <div className="week-chart">
            {stats.byDay.map((day) => {
              const total = day.completed + day.skipped
              return (
                <div className="week-bar" key={day.date}>
                  <div className="week-bar-track">
                    <div
                      className="week-bar-fill"
                      style={{ height: `${(total / maxTotal) * 100}%` }}
                    />
                  </div>
                  <div className="week-bar-label">{dayLabel(day.date)}</div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </>
  )
}

export default WeeklyStats
