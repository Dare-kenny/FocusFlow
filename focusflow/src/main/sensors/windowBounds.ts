export interface WindowBounds {
  x: number
  y: number
  width: number
  height: number
}

// Windows parks minimized windows at (-32000, -32000) — there's no explicit
// "minimized" flag in get-windows' output, so a sentinel-position check is
// the reliable signal. Confirmed empirically on Windows 11.
const MINIMIZED_SENTINEL_THRESHOLD = -10000

export function looksMinimized(bounds: WindowBounds): boolean {
  return bounds.x <= MINIMIZED_SENTINEL_THRESHOLD || bounds.y <= MINIMIZED_SENTINEL_THRESHOLD
}

// Finds a specific window's current bounds by id, regardless of whether it's
// focused — this is what lets the break overlay follow a window that isn't
// the active one anymore (because the overlay itself now is).
//
// Uses contentBounds over bounds on Windows: `bounds` comes from
// GetWindowRect, which on Windows 10/11 includes an invisible ~9px
// resize-border margin around the window that isn't actually drawn.
// `contentBounds` (GetClientRect) excludes it, so the overlay lines up with
// what's actually visible instead of overhanging past the window's edges.
// Confirmed empirically: 9px inset on left/right/bottom, 0 on top.
export async function findWindowBounds(windowId: number): Promise<WindowBounds | null> {
  const { openWindows } = await import('get-windows')
  const windows = await openWindows()
  const match = windows.find((window) => window.id === windowId)
  if (!match) return null
  return match.platform === 'windows' ? match.contentBounds : match.bounds
}
