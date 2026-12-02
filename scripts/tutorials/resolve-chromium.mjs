/**
 * Resolve patchright Chromium the same way the browser-automation skill does.
 */
import { createRequire } from 'module'
import { existsSync, readdirSync, readFileSync } from 'fs'
import { homedir } from 'os'
import { dirname, join, resolve } from 'path'
import { fileURLToPath } from 'url'

const byVersion = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })

const EDITOR_EXTENSION_DIRS = [
  '.vscode', '.vscode-insiders', '.vscode-oss', '.cursor', '.windsurf', '.trae', '.kiro', '.positron',
].flatMap((d) => [join(homedir(), d, 'extensions'), join(homedir(), `${d}-server`, 'extensions')])

function candidateRoots() {
  const roots = []
  const add = (dir) => {
    if (!dir) return
    const withSlash = dir.endsWith('/') || dir.endsWith('\\') ? dir : dir + '/'
    if (!roots.includes(withSlash)) roots.push(withSlash)
  }

  add(process.env.CODEGPT_RUNTIME_MODULES)

  const home = process.env.CODEGPT_HOME || join(homedir(), '.codegpt')
  try {
    add(JSON.parse(readFileSync(join(home, 'runtime.json'), 'utf8'))?.modulesRoot)
  } catch {}

  const skillBrowser = join(homedir(), '.claude', 'skills', 'browser-automation')
  add(resolve(skillBrowser, '..', '..'))
  add(resolve(skillBrowser, '..', '..', '..'))

  // Also try relative from this file if skill is linked nearby
  const here = dirname(fileURLToPath(import.meta.url))
  add(resolve(here, '..', '..', '..', '..', '.claude', 'skills'))

  for (const base of EDITOR_EXTENSION_DIRS) {
    if (!existsSync(base)) continue
    const newest = readdirSync(base).filter((d) => d.startsWith('danielsanmedium.dscodegpt-')).sort(byVersion).pop()
    if (newest) add(join(base, newest, 'standalone'))
  }

  const jetbrains = join(homedir(), '.jetbrains-codegpt')
  if (existsSync(jetbrains)) {
    const newest = readdirSync(jetbrains).filter((d) => /^\d+\.\d+\.\d+$/.test(d)).sort(byVersion).pop()
    if (newest) add(join(jetbrains, newest, 'standalone'))
  }

  add(process.cwd())
  return roots
}

function systemBrowserPaths() {
  const env = process.env
  const home = homedir()
  if (process.platform === 'win32') {
    const roots = [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA].filter(Boolean)
    return [
      'Google\\Chrome\\Application\\chrome.exe',
      'Microsoft\\Edge\\Application\\msedge.exe',
      'Chromium\\Application\\chrome.exe',
      'BraveSoftware\\Brave-Browser\\Application\\brave.exe',
    ].flatMap((rel) => roots.map((r) => join(r, rel)))
  }
  if (process.platform === 'darwin') {
    return [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      join(home, 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),
    ]
  }
  return ['/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
}

/** Prefer a real Chrome binary over missing headless_shell. */
export function resolveBrowserExecutable(chromium) {
  if (process.env.CODEGPT_BROWSER_PATH && existsSync(process.env.CODEGPT_BROWSER_PATH)) {
    return process.env.CODEGPT_BROWSER_PATH
  }
  let pinned = ''
  try {
    pinned = chromium.executablePath?.() || ''
  } catch {}

  const candidates = []
  if (pinned) {
    candidates.push(pinned)
    // Also try sibling chromium-* folder from sandbox cache (full chrome, not headless_shell)
    const m = pinned.match(/^(.*[\\/]playwright[\\/])/)
    if (m) {
      try {
        const base = m[1]
        for (const d of readdirSync(base)) {
          if (!/^chromium-\d+$/i.test(d)) continue
          candidates.push(
            join(base, d, 'chrome-win64', 'chrome.exe'),
            join(base, d, 'chrome-mac', 'Chromium'),
            join(base, d, 'chrome-linux', 'chrome'),
          )
        }
      } catch {}
    }
  }
  candidates.push(...systemBrowserPaths())
  for (const p of candidates) {
    if (p && existsSync(p)) return p
  }
  return pinned || null
}

export function resolveChromium() {
  const roots = candidateRoots()
  for (const root of roots) {
    try {
      const mod = createRequire(root)('patchright')
      const chromium = mod?.chromium ?? mod?.default?.chromium
      if (chromium) {
        const executablePath = resolveBrowserExecutable(chromium)
        return { chromium, root, executablePath, engine: 'patchright' }
      }
    } catch {}
  }
  // Fallback: local playwright if installed under scripts/tutorials
  try {
    const here = dirname(fileURLToPath(import.meta.url))
    const mod = createRequire(join(here, 'package.json'))('playwright')
    const chromium = mod?.chromium ?? mod?.default?.chromium
    if (chromium) {
      const executablePath = resolveBrowserExecutable(chromium)
      return { chromium, root: here, executablePath, engine: 'playwright' }
    }
  } catch {}

  throw new Error(
    'Could not resolve patchright/playwright. Checked:\n  ' + roots.join('\n  '),
  )
}
