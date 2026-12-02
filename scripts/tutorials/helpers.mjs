/** Shared navigation helpers for pre-production tutorial recordings. */

export const BASE_URL = process.env.DORRA_BASE_URL || 'http://localhost:3000'
export const EMAIL = process.env.DORRA_EMAIL || 'Dorra@26.local'
export const PASSWORD = process.env.DORRA_PASSWORD || '151673'
export const DEMO_PREFIX = 'تدريب-'

export async function pause(page, ms = 500) {
  await page.waitForTimeout(ms)
}

/**
 * @param {import('playwright').Page} page
 * @param {{ mark?: (t: string) => void }} [caps]
 */
export async function login(page, caps) {
  caps?.mark?.('تسجيل الدخول إلى نظام درة…')
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 90000 })
  await pause(page, 600)

  const email = page.locator('input[type="email"]').first()
  const pass = page.locator('input[type="password"]').first()
  const loginBtn = page.getByRole('button', { name: 'تسجيل الدخول' })

  const alreadyIn = await page.getByText('التشغيل', { exact: true }).first().isVisible().catch(() => false)
  if (alreadyIn && !(await loginBtn.isVisible().catch(() => false))) {
    caps?.mark?.('تم فتح لوحة التحكم')
    return
  }

  await email.waitFor({ state: 'visible', timeout: 30000 })
  await email.fill(EMAIL)
  await pause(page, 250)
  await pass.fill(PASSWORD)
  await pause(page, 250)
  caps?.mark?.('جاري تسجيل الدخول…')
  await loginBtn.click()

  // Wait until main nav is ready — do NOT wait for dashboard charts
  const opsNav = page.getByText('التشغيل', { exact: true }).first()
  await opsNav.waitFor({ state: 'visible', timeout: 90000 })
  await pause(page, 800)
  caps?.mark?.('تم الدخول — نبدأ خطوات الإعداد')
}

/** Open التشغيل → إعدادات ما قبل الانتاج card grid */
export async function openPreProduction(page, caps) {
  caps?.mark?.('الخطوة: افتح تبويب «التشغيل»')
  const opsTab = page.getByText('التشغيل', { exact: true }).first()
  await opsTab.click()
  await pause(page, 700)

  caps?.mark?.('الخطوة: اختر «إعدادات ما قبل الانتاج»')
  const pre = page.getByText('إعدادات ما قبل الانتاج', { exact: true }).first()
  await pre.waitFor({ state: 'visible', timeout: 30000 })
  await pre.click()
  await page.getByText('اختر القسم الذي تريد إعداده').waitFor({ state: 'visible', timeout: 30000 }).catch(() => {})
  await pause(page, 700)
}

/** Click a pre-production landing card by its title */
export async function openCard(page, label, caps) {
  caps?.mark?.(`الخطوة: افتح بطاقة «${label}»`)
  const cardTitle = page.locator('h3', { hasText: label }).first()
  await cardTitle.waitFor({ state: 'visible', timeout: 30000 })
  await cardTitle.locator('xpath=ancestor::div[contains(@class,"cursor-pointer")][1]').click()
  await pause(page, 900)
}

export async function switchInnerTab(page, label, caps) {
  caps?.mark?.(`الخطوة: انتقل لتبويب «${label}»`)
  const tab = page.locator('button').filter({ hasText: label }).locator('visible=true').first()
  await tab.waitFor({ state: 'visible', timeout: 20000 })
  await tab.click()
  await pause(page, 800)
}

export async function backToPreProduction(page, caps) {
  caps?.mark?.('العودة إلى قائمة إعدادات ما قبل الانتاج')
  const back = page.getByRole('button', { name: /العودة إلى إعدادات ما قبل الانتاج/ }).first()
  if (await back.isVisible().catch(() => false)) {
    await back.click()
    await pause(page, 800)
  }
}

export async function fillByLabel(page, labelText, value) {
  const label = page.locator(`label:has-text("${labelText}")`).first()
  const forId = await label.getAttribute('for').catch(() => null)
  if (forId) {
    await page.locator(`#${forId}`).fill(value)
  } else {
    await label.locator('xpath=following::input[1]').fill(value)
  }
  await pause(page, 300)
}

export async function selectByLabel(page, labelText, optionTextOrIndex) {
  const label = page.locator(`label:has-text("${labelText}")`).first()
  const forId = await label.getAttribute('for').catch(() => null)
  const select = forId
    ? page.locator(`#${forId}`)
    : label.locator('xpath=following::select[1]')
  await select.waitFor({ state: 'visible', timeout: 15000 })
  if (typeof optionTextOrIndex === 'number') {
    const options = await select.locator('option').all()
    let idx = optionTextOrIndex
    const firstVal = await options[0]?.getAttribute('value')
    if (firstVal === '' && idx === 0 && options.length > 1) idx = 1
    const val = await options[idx].getAttribute('value')
    await select.selectOption(val)
  } else {
    await select.selectOption({ label: optionTextOrIndex }).catch(async () => {
      await select.selectOption({ value: optionTextOrIndex })
    })
  }
  await pause(page, 350)
}

export async function clickButton(page, name, opts = {}) {
  const pattern =
    name instanceof RegExp
      ? name
      : new RegExp(String(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const btn = page
    .locator('button')
    .filter({ hasText: pattern })
    .locator('visible=true')
    .last()
  await btn.waitFor({ state: 'visible', timeout: opts.timeout || 20000 })
  await btn.scrollIntoViewIfNeeded().catch(() => {})
  await btn.click({ force: false })
  await pause(page, opts.after || 700)
}

export async function scrollIntoView(page, selector) {
  const el = page.locator(selector).first()
  if (await el.count()) {
    await el.scrollIntoViewIfNeeded()
    await pause(page, 300)
  }
}
