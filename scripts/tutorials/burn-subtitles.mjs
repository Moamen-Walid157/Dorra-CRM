/**
 * Burn Arabic step subtitles into tutorial MP4s.
 * Usage: node scripts/tutorials/burn-subtitles.mjs
 */
import { spawnSync } from 'child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, unlinkSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = join(__dirname, '..', '..', 'docs', 'tutorials', 'pre-production')
const SUBS = join(__dirname, 'subtitles')
const TMP = join(OUT, '_burned')

function ffmpegAvailable() {
  const r = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' })
  return r.status === 0
}

function escapeAssPath(p) {
  // ffmpeg ass filter on Windows: escape drive colon and use forward slashes
  return p.replace(/\\/g, '/').replace(':', '\\:')
}

function burn(id) {
  const mp4 = join(OUT, `${id}.mp4`)
  const ass = join(SUBS, `${id}.ass`)
  const dest = join(TMP, `${id}.mp4`)
  if (!existsSync(mp4)) {
    console.error('Missing video:', mp4)
    return false
  }
  if (!existsSync(ass)) {
    console.error('Missing subtitles:', ass)
    return false
  }
  const assEsc = escapeAssPath(ass)
  const args = [
    '-y',
    '-i', mp4,
    '-vf', `ass='${assEsc}'`,
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-an',
    '-movflags', '+faststart',
    dest,
  ]
  console.log('Burning', id, '...')
  const r = spawnSync('ffmpeg', args, { encoding: 'utf8' })
  if (r.status !== 0) {
    console.error(r.stderr?.slice(-1000) || r.stdout)
    return false
  }
  try {
    copyFileSync(dest, mp4)
    unlinkSync(dest)
  } catch (e) {
    console.error(e)
    return false
  }
  console.log('✓', id)
  return true
}

function main() {
  if (!ffmpegAvailable()) {
    console.error('ffmpeg not found on PATH')
    process.exit(1)
  }
  mkdirSync(TMP, { recursive: true })
  const ids = readdirSync(SUBS)
    .filter((f) => f.endsWith('.ass'))
    .map((f) => f.replace(/\.ass$/, ''))
  let ok = 0
  for (const id of ids) {
    if (burn(id)) ok++
  }
  console.log(`\nBurned ${ok}/${ids.length} videos with Arabic step subtitles.`)
  process.exit(ok === ids.length ? 0 : 2)
}

main()
