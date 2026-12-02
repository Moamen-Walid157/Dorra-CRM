/**
 * Per-video walkthroughs — each step calls caps.mark() so subtitles match the footage.
 */
import {
  pause,
  openPreProduction,
  openCard,
  switchInnerTab,
  backToPreProduction,
  fillByLabel,
  selectByLabel,
  clickButton,
  DEMO_PREFIX,
} from './helpers.mjs'

const stamp = () => new Date().toISOString().slice(11, 19).replace(/:/g, '')

/** Wait until حفظ is enabled (sizes finished loading), then click — or skip. */
async function clickSaveIfReady(page) {
  const saveBtn = page.locator('button').filter({ hasText: /ح.?فظ|حفظ/ }).locator('visible=true').first()
  if (!(await saveBtn.count())) return
  for (let i = 0; i < 40; i++) {
    if (await saveBtn.isEnabled().catch(() => false)) {
      await saveBtn.click()
      await pause(page, 800)
      return
    }
    await pause(page, 500)
  }
}

export async function scenarioPrintingMaterialsPricing(page, caps) {
  await openPreProduction(page, caps)
  await openCard(page, 'خامات الطباعه', caps)

  caps.mark('الخطوة: أدخل اسم الخامة والنوع والوزن')
  const matName = `${DEMO_PREFIX}كوشيه-${stamp()}`
  await fillByLabel(page, 'اسم الخامه', matName)
  await selectByLabel(page, 'نوع الخامه', 1).catch(() => {})
  await selectByLabel(page, 'الوزن', 1).catch(() => {})
  caps.mark('الخطوة: اضغط «إضافة خامه»')
  const addMat = page.getByRole('button', { name: /إضافة خامه|إضافة خامة|تحديث/ }).first()
  await addMat.waitFor({ state: 'visible', timeout: 20000 })
  await addMat.click()
  await pause(page, 1200)

  await switchInnerTab(page, 'تسعير الخامات', caps)
  caps.mark('الخطوة: انتظر تحميل قائمة الخامات…')
  const matSel = page.locator('#material')
  await matSel.waitFor({ state: 'visible', timeout: 30000 })
  for (let i = 0; i < 40; i++) {
    const n = await matSel.locator('option').count()
    if (n > 1) break
    await pause(page, 500)
  }
  caps.mark('الخطوة: اختر الخامة والمقاس والسعر ثم أضف')
  await selectByLabel(page, 'الخامة', 1).catch(async () => {
    const opts = await matSel.locator('option').allTextContents()
    const match = opts.find((t) => t.includes(DEMO_PREFIX) || t.includes('كوشيه') || t.trim().length > 2)
    if (match) await matSel.selectOption({ label: match.trim() })
  })
  await pause(page, 500)
  await selectByLabel(page, 'اختر المقاس', 1).catch(() => {})
  await page.locator('#price').fill('12.5')
  await pause(page, 300)
  await page.locator('#percentage').fill('10')
  await pause(page, 400)
  caps.mark('الخطوة: اضغط إضافة لحفظ السعر')
  // Prefer the pricing form primary button (not sidebar/nav)
  const addPrice = page
    .locator('button')
    .filter({ hasText: /^اض|^إضافة$|^تحديث$/ })
    .locator('visible=true')
    .last()
  if (await addPrice.count()) {
    await addPrice.click()
  } else {
    await page.locator('button.bg-\\[\\#3639A6\\], button[class*="3639A6"]').locator('visible=true').last().click().catch(() => {})
  }
  await pause(page, 1200)
  caps.mark('تم — الخامة تدخل أمر الشغل والسعر يُحسب عند الفاتورة')
  await backToPreProduction(page, caps)
}

export async function scenarioMaterialSizes(page, caps) {
  await openPreProduction(page, caps)
  await openCard(page, 'مقاسات الخامات', caps)

  caps.mark('الخطوة: أدخل اسم المقاس واختر نوع المخزون')
  const sizeName = `${DEMO_PREFIX}مقاس-${stamp()}`
  await page.locator('#size-name').fill(sizeName)
  await pause(page, 300)
  await selectByLabel(page, 'نوع المخزون', 1).catch(() => {})
  await page.locator('#count-farkh').fill('4').catch(() => {})
  await pause(page, 300)
  caps.mark('الخطوة: اضغط إضافة لحفظ المقاس')
  await clickButton(page, /اض|تحديث/)
  await pause(page, 1200)
  caps.mark('تم — المقاس مربوط بالمخزون لخصم الورق عند التأكيد')
  await backToPreProduction(page, caps)
}

export async function scenarioBinding(page, caps) {
  await openPreProduction(page, caps)
  await openCard(page, 'اعدادات التجليد', caps)

  caps.mark('الخطوة: فعّل مقاسات التجليد المطلوبة ثم احفظ')
  await page.locator('label').filter({ has: page.locator('[role="checkbox"], input[type="checkbox"]') }).first()
    .waitFor({ state: 'visible', timeout: 30000 })
    .catch(() => {})
  const checkbox = page.locator('label').filter({ has: page.locator('[role="checkbox"], input[type="checkbox"]') }).first()
  if (await checkbox.isVisible().catch(() => false)) {
    await checkbox.click()
    await pause(page, 400)
  }
  await clickSaveIfReady(page)

  await switchInnerTab(page, 'تسعير التجليد', caps)
  caps.mark('الخطوة: اختر نوع التجليد والمقاس والسعر ثم أضف')
  await page.locator('#binding-type').selectOption({ index: 1 }).catch(() => {})
  await pause(page, 300)
  await page.locator('#binding-size').selectOption({ index: 1 }).catch(() => {})
  await page.locator('#binding-price').fill('5')
  await pause(page, 300)
  await page.locator('button').filter({ hasText: /^إضافة$|^اض|^تحديث$/ }).locator('visible=true').last().click()
  await pause(page, 1200)
  caps.mark('تم — التجليد للتسعير والإنتاج بلا خصم ورق')
  await backToPreProduction(page, caps)
}

export async function scenarioCover(page, caps) {
  await openPreProduction(page, caps)
  await openCard(page, 'اعدادات الغلاف', caps)

  caps.mark('الخطوة: فعّل مقاسات الغلاف ثم احفظ')
  await page.locator('label').filter({ has: page.locator('[role="checkbox"], input[type="checkbox"]') }).first()
    .waitFor({ state: 'visible', timeout: 30000 })
    .catch(() => {})
  const checkbox = page.locator('label').filter({ has: page.locator('[role="checkbox"], input[type="checkbox"]') }).nth(1)
  if (await checkbox.isVisible().catch(() => false)) {
    await checkbox.click()
    await pause(page, 400)
  }
  await clickSaveIfReady(page)

  await switchInnerTab(page, 'تسعير الغلاف', caps)
  caps.mark('الخطوة: اختر المقاس والسعر ثم أضف')
  await page.locator('#cover-size').selectOption({ index: 1 }).catch(() => {})
  await page.locator('#cover-price').fill('3.5')
  await pause(page, 300)
  await page.locator('button').filter({ hasText: /^إضافة$|^اض|^تحديث$/ }).locator('visible=true').last().click()
  await pause(page, 1200)
  caps.mark('تم — الغلاف للتسعير والإنتاج بلا خصم ورق')
  await backToPreProduction(page, caps)
}

export async function scenarioSlovan(page, caps) {
  await openPreProduction(page, caps)
  await openCard(page, 'السلوفان', caps)

  caps.mark('الخطوة: فعّل مقاسات السلوفان ثم احفظ')
  await page.locator('label').filter({ has: page.locator('[role="checkbox"], input[type="checkbox"]') }).first()
    .waitFor({ state: 'visible', timeout: 30000 })
    .catch(() => {})
  const checkbox = page.locator('label').filter({ has: page.locator('[role="checkbox"], input[type="checkbox"]') }).first()
  if (await checkbox.isVisible().catch(() => false)) {
    await checkbox.click()
    await pause(page, 350)
  }
  await clickSaveIfReady(page)

  await switchInnerTab(page, 'أنواع السلوفان', caps)
  caps.mark('الخطوة: أضف نوع سلوفان جديد')
  const typeName = `${DEMO_PREFIX}سلوفان-${stamp()}`
  const labeled = page.locator('input[placeholder*="نوع"], label:has-text("النوع") ~ input, #slovan-type-input').first()
  if (await labeled.isVisible().catch(() => false)) {
    await labeled.fill(typeName)
  } else {
    await page.getByRole('textbox').first().fill(typeName)
  }
  await pause(page, 300)
  await clickButton(page, /اض|تحديث/)
  await pause(page, 900)

  await switchInnerTab(page, 'تسعير السلوفان', caps)
  caps.mark('الخطوة: اختر النوع والمقاس والسعر ثم أضف')
  await page.locator('#slovan-type').selectOption({ index: 1 }).catch(() => {})
  await page.locator('#slovan-size').selectOption({ index: 1 }).catch(() => {})
  await page.locator('#slovan-price').fill('2')
  await pause(page, 300)
  await page.locator('button').filter({ hasText: /^إضافة$|^اض|^تحديث$/ }).locator('visible=true').last().click()
  await pause(page, 1200)
  caps.mark('تم — السلوفان للتسعير والإنتاج بلا خصم ورق')
  await backToPreProduction(page, caps)
}

export async function scenarioRig(page, caps) {
  await openPreProduction(page, caps)
  await openCard(page, 'الريجة', caps)

  caps.mark('الخطوة: أضف نوع الريجة')
  const typeName = `${DEMO_PREFIX}ريجة-${stamp()}`
  await page.locator('#rig-type').fill(typeName)
  await pause(page, 300)
  await clickButton(page, /اض|تحديث/)
  await pause(page, 900)

  await switchInnerTab(page, 'تسعير الريجة', caps)
  caps.mark('الخطوة: اختر النوع وأدخل السعر ثم أضف')
  await page.locator('#rig-type').selectOption({ index: 1 }).catch(async () => {
    await page.locator('select').first().selectOption({ index: 1 }).catch(() => {})
  })
  await page.locator('#rig-price').fill('1.5')
  await pause(page, 300)
  await page.locator('button').filter({ hasText: /^إضافة$|^اض|^تحديث$/ }).locator('visible=true').last().click()
  await pause(page, 1200)
  caps.mark('تم — الريجة للتسعير وخطوات الإنتاج فقط')
  await backToPreProduction(page, caps)
}

export async function scenarioServices(page, caps) {
  await openPreProduction(page, caps)
  await openCard(page, 'إعدادات الخدمات', caps)

  caps.mark('الخطوة: أنشئ مجموعة خدمات')
  const groupName = `${DEMO_PREFIX}مجموعة-${stamp()}`
  await page.getByLabel(/اسم المجموعة/).fill(groupName).catch(async () => {
    await page.locator('input').first().fill(groupName)
  })
  await pause(page, 300)
  await clickButton(page, /إضافة مجموعة|اض.*مجموعة/)
  await pause(page, 900)

  caps.mark('الخطوة: أضف خدمة داخل المجموعة مع السعر')
  const serviceName = `${DEMO_PREFIX}خدمة-${stamp()}`
  await page.getByLabel(/اسم الخدمة/).fill(serviceName).catch(async () => {
    const inputs = page.locator('input')
    const count = await inputs.count()
    if (count > 1) await inputs.nth(1).fill(serviceName)
  })
  await selectByLabel(page, 'المجموعة', 1).catch(() => {})
  const price = page.getByLabel(/سعر|السعر/).first()
  if (await price.isVisible().catch(() => false)) await price.fill('20')
  await pause(page, 300)
  await clickButton(page, /إضافة خدمة|اض.*خدمة/)
  await pause(page, 1200)
  caps.mark('تم — الخدمات تظهر كبنود تسعير في أمر الشغل')
  await backToPreProduction(page, caps)
}

export async function scenarioMachines(page, caps) {
  await openPreProduction(page, caps)
  await openCard(page, 'الماكينات', caps)

  caps.mark('الخطوة: انتظر تحميل صفحة الماكينات…')
  // Wait out the loading state
  for (let i = 0; i < 40; i++) {
    const loading = await page.getByText('جاري التحميل').first().isVisible().catch(() => false)
    const btn = page.getByRole('button', { name: /ماكينة/ }).first()
    if (!loading && (await btn.isVisible().catch(() => false))) break
    await pause(page, 500)
  }
  caps.mark('الخطوة: اضغط «إضافة ماكينة»')
  const addMachine = page.getByRole('button', { name: /ماكينة/ }).first()
  await addMachine.waitFor({ state: 'visible', timeout: 20000 })
  await addMachine.click()
  await pause(page, 700)

  caps.mark('الخطوة: أدخل الاسم وسعر الكلكة ثم احفظ')
  const name = `${DEMO_PREFIX}ماكينة-${stamp()}`
  await page.locator('#m-name').fill(name)
  await pause(page, 250)
  await page.locator('#m-price').fill('0.25')
  await pause(page, 250)
  await page.getByRole('button', { name: /إضافة|اض/ }).last().click()
  await pause(page, 1400)
  caps.mark('تم — الماكينة لتوجيه الإنتاج والكلكة بلا خصم خامات')
  await backToPreProduction(page, caps)
}

export const SCENARIOS = [
  { id: '01-printing-materials-pricing', title: 'خامات الطباعه وتسعير الخامات', run: scenarioPrintingMaterialsPricing },
  { id: '02-material-sizes', title: 'مقاسات الخامات', run: scenarioMaterialSizes },
  { id: '03-binding', title: 'اعدادات التجليد', run: scenarioBinding },
  { id: '04-cover', title: 'اعدادات الغلاف', run: scenarioCover },
  { id: '05-slovan', title: 'السلوفان', run: scenarioSlovan },
  { id: '06-rig', title: 'الريجة', run: scenarioRig },
  { id: '07-services', title: 'إعدادات الخدمات', run: scenarioServices },
  { id: '08-machines', title: 'الماكينات', run: scenarioMachines },
]
