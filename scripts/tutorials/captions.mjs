/**
 * Step caption track: timestamps are seconds from recording start (page load).
 * Used to generate ASS files that match the real video timeline.
 */

export function createCaptionTrack() {
  const start = Date.now()
  /** @type {{ at: number, text: string }[]} */
  const cues = []

  return {
    /** Mark a subtitle that stays until the next cue (or end). */
    mark(text) {
      const at = Math.max(0, (Date.now() - start) / 1000)
      cues.push({ at: Math.round(at * 100) / 100, text: String(text) })
    },
    get cues() {
      return cues.slice()
    },
    get startMs() {
      return start
    },
  }
}

function fmtAssTime(sec) {
  const s = Math.max(0, sec)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const whole = Math.floor(s % 60)
  const cs = Math.round((s - Math.floor(s)) * 100)
  return `${h}:${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}

/** Escape ASS special chars */
function esc(text) {
  return String(text).replace(/\\/g, '\\\\').replace(/\{/g, '\\{').replace(/\}/g, '\\}')
}

/**
 * Build ASS content from cues.
 * @param {{ at: number, text: string }[]} cues
 * @param {number} durationSec total video length
 */
export function cuesToAss(cues, durationSec) {
  const lines = [
    '[Script Info]',
    'Title: Dorra tutorial steps',
    'ScriptType: v4.00+',
    'PlayResX: 1440',
    'PlayResY: 900',
    'WrapStyle: 0',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    'Style: Default,Segoe UI,38,&H00FFFFFF,&H000000FF,&H00401010,&HCC000000,-1,0,0,0,100,100,0,0,3,3,0,2,40,40,40,1',
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ]

  if (!cues.length) {
    lines.push(`Dialogue: 0,0:00:00.00,${fmtAssTime(durationSec)},Default,,0,0,0,,دليل إعدادات ما قبل الانتاج`)
    return lines.join('\n') + '\n'
  }

  for (let i = 0; i < cues.length; i++) {
    const start = cues[i].at
    const end = i + 1 < cues.length ? cues[i + 1].at : Math.max(start + 2, durationSec - 0.2)
    if (end <= start) continue
    lines.push(
      `Dialogue: 0,${fmtAssTime(start)},${fmtAssTime(end)},Default,,0,0,0,,${esc(cues[i].text)}`,
    )
  }
  return lines.join('\n') + '\n'
}
