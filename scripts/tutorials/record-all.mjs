/**
 * Record live how-to videos with step-synced Arabic captions.
 *
 * Usage:
 *   node scripts/tutorials/record-all.mjs
 *   node scripts/tutorials/record-all.mjs --only 01,02
 */
import { spawnSync } from 'child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import { resolveChromium } from './resolve-chromium.mjs'
import { login, pause, BASE_URL } from './helpers.mjs'
import { SCENARIOS } from './scenarios.mjs'
import { createCaptionTrack, cuesToAss } from './captions.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT_DIR = join(__dirname, '..', '..', 'docs', 'tutorials', 'pre-production')
const SUBS_DIR = join(__dirname, 'subtitles')
const TMP_DIR = join(__dirname, '.video-tmp')

function parseOnly() {
  const i = process.argv.indexOf('--only')
  if (i === -1) return null
  return new Set(String(process.argv[i + 1] || '').split(',').map((s) => s.trim()).filter(Boolean))
}

function probeDuration(file) {
  const r = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nk=1:nw=1', file],
    { encoding: 'utf8' },
  )
  const n = parseFloat(String(r.stdout || '').trim())
  return Number.isFinite(n) ? n : 0
}

function webmToMp4(webm, mp4) {
  const r = spawnSync(
    'ffmpeg',
    ['-y', '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', mp4],
    { encoding: 'utf8' },
  )
  return r.status === 0 && existsSync(mp4)
}

function burnAss(mp4, ass) {
  const tmp = mp4 + '.burned.mp4'
  const assEsc = ass.replace(/\\/g, '/').replace(':', '\\:')
  const r = spawnSync(
    'ffmpeg',
    ['-y', '-i', mp4, '-vf', `ass='${assEsc}'`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', tmp],
    { encoding: 'utf8' },
  )
  if (r.status !== 0 || !existsSync(tmp)) {
    console.error('burn failed:', r.stderr?.slice(-600))
    return false
  }
  copyFileSync(tmp, mp4)
  unlinkSync(tmp)
  return true
}

async function recordOne(chromium, scenario, executablePath) {
  mkdirSync(TMP_DIR, { recursive: true })
  mkdirSync(OUT_DIR, { recursive: true })
  mkdirSync(SUBS_DIR, { recursive: true })

  const scenarioTmp = join(TMP_DIR, scenario.id)
  mkdirSync(scenarioTmp, { recursive: true })

  const browser = await chromium.launch({
    headless: true,
    executablePath,
    args: ['--disable-dev-shm-usage', '--disable-gpu'],
  })

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'ar-EG',
    recordVideo: {
      dir: scenarioTmp,
      size: { width: 1440, height: 900 },
    },
  })

  const page = await context.newPage()
  page.setDefaultTimeout(45000)
  const caps = createCaptionTrack()

  const result = { id: scenario.id, ok: false, error: null, file: null, bytes: 0, cues: 0 }

  try {
    console.log(`\n▶ Recording ${scenario.id}: ${scenario.title}`)
    await login(page, caps)
    await scenario.run(page, caps)
    await pause(page, 1200)
    result.ok = true
  } catch (err) {
    result.error = err?.message || String(err)
    console.error(`✖ ${scenario.id} failed:`, result.error)
    await page.screenshot({ path: join(OUT_DIR, `${scenario.id}-error.png`), fullPage: true }).catch(() => {})
  }

  await context.close()
  await browser.close()

  const files = existsSync(scenarioTmp) ? readdirSync(scenarioTmp).filter((f) => f.endsWith('.webm')) : []
  if (!files.length) {
    console.error(`✖ No video for ${scenario.id}`)
    return result
  }

  const webm = join(OUT_DIR, `${scenario.id}.webm`)
  const src = join(scenarioTmp, files[0])
  try {
    if (existsSync(webm)) unlinkSync(webm)
    renameSync(src, webm)
  } catch {
    copyFileSync(src, webm)
  }

  const duration = probeDuration(webm) || (caps.cues.at(-1)?.at ?? 30) + 2
  const assPath = join(SUBS_DIR, `${scenario.id}.ass`)
  writeFileSync(assPath, cuesToAss(caps.cues, duration), 'utf8')
  writeFileSync(join(OUT_DIR, `${scenario.id}-cues.json`), JSON.stringify(caps.cues, null, 2))
  result.cues = caps.cues.length
  console.log(`  captions: ${caps.cues.length} cues, duration≈${duration.toFixed(1)}s`)

  const mp4 = join(OUT_DIR, `${scenario.id}.mp4`)
  if (!webmToMp4(webm, mp4)) {
    console.error('  mp4 convert failed')
    return result
  }
  if (!burnAss(mp4, assPath)) {
    console.error('  subtitle burn failed — plain mp4 kept')
  } else {
    console.log('  ✓ mp4 with synced Arabic step captions')
  }

  result.file = mp4
  result.bytes = existsSync(mp4) ? statSync(mp4).size : 0
  console.log(`✓ Saved ${mp4} (${Math.round(result.bytes / 1024)} KB)`)
  return result
}

async function main() {
  console.log('Base URL:', BASE_URL)
  console.log('Output:', OUT_DIR)

  const { chromium, root, engine, executablePath } = resolveChromium()
  console.log('Browser engine from:', root, engine || 'patchright')
  console.log('Executable:', executablePath)
  if (!executablePath || !existsSync(executablePath)) {
    throw new Error('No usable Chrome/Chromium executable found. Set CODEGPT_BROWSER_PATH.')
  }

  const only = parseOnly()
  const list = only
    ? SCENARIOS.filter((s) => [...only].some((o) => s.id.startsWith(o) || s.id.includes(o)))
    : SCENARIOS

  if (!list.length) {
    console.error('No scenarios matched --only')
    process.exit(1)
  }

  mkdirSync(OUT_DIR, { recursive: true })
  const results = []
  for (const scenario of list) {
    results.push(await recordOne(chromium, scenario, executablePath))
  }

  writeFileSync(join(OUT_DIR, 'recording-summary.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 2))
  const failed = results.filter((r) => !r.ok || !r.file || r.bytes < 10_000)
  if (failed.length) {
    console.error(`\n${failed.length} recording(s) incomplete`)
    process.exitCode = 2
  } else {
    console.log(`\nAll ${results.length} videos recorded with synced captions.`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
