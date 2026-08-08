import { useEffect, useState } from 'react'

interface Props {
  selected: string[]
  onChange: (selected: string[]) => void
}

// Sourced from the running process list rather than free-text entry — see
// ARCHITECTURE.md §8 Phase 5 exit criteria.
function AppPicker({ selected, onChange }: Props): React.JSX.Element {
  const [running, setRunning] = useState<string[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    window.api.apps
      .running()
      .then(setRunning)
      .finally(() => setLoading(false))
  }, [])

  // Apps picked previously (e.g. during onboarding) but not currently
  // running still need to show up as checked, or a saved selection would
  // silently vanish from the list the next time the picker opens.
  const options = [...new Set([...running, ...selected])].sort((a, b) => a.localeCompare(b))

  function toggle(name: string): void {
    onChange(
      selected.includes(name)
        ? selected.filter((existing) => existing !== name)
        : [...selected, name]
    )
  }

  if (loading) return <div className="empty-state">Loading running apps…</div>

  return (
    <div className="add-app-picker">
      {options.length === 0 && <div className="empty-state">No apps detected.</div>}
      {options.map((name) => (
        <label key={name}>
          <input type="checkbox" checked={selected.includes(name)} onChange={() => toggle(name)} />
          {name}
        </label>
      ))}
    </div>
  )
}

export default AppPicker
