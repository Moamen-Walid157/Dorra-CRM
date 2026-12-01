/**
 * Play an alarm-like sound for low stock alerts (no external file).
 * Used on محتويات المخازن, home page, and التشغيل overview when any مقاس ≤ 20.
 */
export function playLowStockAlarm(): void {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
    const gain = ctx.createGain()
    gain.gain.value = 0.2
    gain.connect(ctx.destination)
    const beep = (startTime: number, duration: number, freq: number) => {
      const osc = ctx.createOscillator()
      osc.connect(gain)
      osc.frequency.value = freq
      osc.type = "sine"
      osc.start(startTime)
      osc.stop(startTime + duration)
    }
    const gap = 0.25
    const len = 0.2
    ;[0, 1, 2, 3, 4, 5].forEach((i) => {
      const t = ctx.currentTime + i * (len + gap)
      beep(t, len, 880)
    })
    ;[6, 7, 8].forEach((i) => {
      const t = ctx.currentTime + i * (len + gap)
      beep(t, len, 660)
    })
  } catch {
    // ignore if audio not allowed
  }
}
