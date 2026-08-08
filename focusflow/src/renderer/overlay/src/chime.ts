// Synthesizes a short two-note chime instead of shipping a bundled audio
// asset — avoids an unnecessary binary resource for a couple of sine waves.
export function playChime(): void {
  const ctx = new AudioContext()
  const now = ctx.currentTime

  const notes: Array<{ freq: number; start: number }> = [
    { freq: 587.33, start: 0 }, // D5
    { freq: 880, start: 0.15 } // A5
  ]

  for (const { freq, start } of notes) {
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()

    oscillator.type = 'sine'
    oscillator.frequency.value = freq
    gain.gain.setValueAtTime(0, now + start)
    gain.gain.linearRampToValueAtTime(0.2, now + start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, now + start + 0.6)

    oscillator.connect(gain).connect(ctx.destination)
    oscillator.start(now + start)
    oscillator.stop(now + start + 0.6)
  }

  setTimeout(() => ctx.close(), 1000)
}
