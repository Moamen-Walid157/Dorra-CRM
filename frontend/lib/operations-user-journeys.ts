/**
 * Arabic employee user-journeys for تبويب التشغيل.
 * Shown as step-by-step guidance so staff know how each screen works.
 */

export type JourneyStep = {
  title: string
  detail: string
  /** CSS selector for spotlight target (e.g. [data-tour="product-materials"]) */
  highlight?: string
}

export type UserJourney = {
  id: string
  title: string
  summary: string
  /** Optional highlight for the welcome slide */
  highlight?: string
  steps: JourneyStep[]
  tip?: string
}

/** Match by subtab + optional nested id (nested wins when present). */
const JOURNEYS: Record<string, UserJourney> = {
  overview: {
    id: "overview",
    title: "رحلة الموظف — نظرة عامة على التشغيل",
    summary: "هنا ترى ملخص أوامر الشغل والإنتاج بسرعة قبل الدخول للتفاصيل.",
    steps: [
      { title: "راجع المؤشرات", detail: "تفقّد أعداد الأوامر والحالة العامة لليوم." },
      { title: "انتقل للعمل", detail: "من القائمة الجانبية افتح أوامر الشغل أو الإعدادات حسب مهمتك." },
    ],
  },
  "work-orders": {
    id: "work-orders",
    title: "رحلة الموظف — أوامر الشغل",
    summary: "أمر الشغل هو فاتورة الإنتاج: عميل + بنود طباعة/خدمات + ملف PDF.",
    steps: [
      { title: "إضافة أمر شغل", detail: "اختر العميل، ارفع الملفات، حدّد الخامة والمقاس والكمية، ثم احفظ." },
      { title: "الرصيد", detail: "لو الرصيد غير كافٍ يُرحَّل الأمر للمحاسب كمعلق بدون تنفيذ." },
      { title: "سجل الأوامر", detail: "راجع أو عدّل أو تابع حالة الأوامر السابقة من السجل." },
    ],
    tip: "اسم ملف PDF الذكي (مثل 43c 130g 2s 3L koshi) يملأ الكمية والوزن والخامة وعدد الأوجه (2s = وجهين) وعدد الألوان (3L = 3 ألوان) تلقائياً — راجع الحقول دائماً.",
  },
  "add-work-order": {
    id: "add-work-order",
    title: "رحلة الموظف — إضافة أمر شغل",
    summary: "املأ بيانات العميل والطباعة بدقة؛ النظام يخصم الرصيد والمخزون عند التأكيد.",
    steps: [
      { title: "اختر العميل", detail: "يظهر الرصيد وقائمة الأسعار الخاصة إن وُجدت." },
      { title: "ارفع PDF", detail: "يمكن رفع أكثر من ملف؛ راجع الكمية ووجه الطباعة والخامة لكل ملف." },
      { title: "أكمل البنود", detail: "تجليد / غلاف / سلوفان / ريجة / خدمات حسب الطلب." },
      { title: "احفظ", detail: "التأكيد يخصم الرصيد والمخزون. الرصيد الناقص → ترحيل للمحاسب." },
    ],
  },
  "invoice-history": {
    id: "invoice-history",
    title: "رحلة الموظف — سجل أوامر الشغل",
    summary: "ابحث عن أمر سابق للعرض أو التعديل أو المتابعة.",
    steps: [
      { title: "ابحث", detail: "بالعميل أو الرقم أو التاريخ." },
      { title: "عرض / تعديل", detail: "افتح التفاصيل؛ استبدال PDF متاح عند التعديل (حد 2 جيجا)." },
    ],
  },
  "general-settings": {
    id: "general-settings",
    title: "رحلة الموظف — إعدادات التشغيل الأساسية",
    summary: "إعدادات عامة للنظام تؤثر على سلوك التشغيل.",
    steps: [
      { title: "راجع الإعداد", detail: "غيّر فقط ما تفهم أثره على أوامر الشغل والإنتاج." },
      { title: "احفظ", detail: "تأكد من الرسالة نجاح قبل مغادرة الصفحة." },
    ],
  },
  "telegram-settings": {
    id: "telegram-settings",
    title: "رحلة الموظف — بوت Telegram",
    summary: "ربط التنبيهات والإشعارات عبر تيليجرام.",
    steps: [
      { title: "اضبط التوكن والقنوات", detail: "حسب تعليمات الإدارة." },
      { title: "اختبر الإرسال", detail: "تأكد أن التنبيه يصل قبل الاعتماد على البوت يومياً." },
    ],
  },
  "pre-production": {
    id: "pre-production",
    title: "رحلة الموظف — إعدادات ما قبل الانتاج",
    summary: "من هنا تُجهَّز الخامات والمقاسات والأسعار قبل فتح أوامر الشغل.",
    steps: [
      {
        title: "خامات الطباعه ثم تسعيرها",
        detail: "أضف الخامة (اسم/نوع/وزن) ثم سعّرها حسب المقاس.",
        highlight: "[data-tour='product-materials']",
      },
      {
        title: "مقاسات الخامات",
        detail: "اربط كل مقاس بنوع مخزون — هذا ما يخصم الورق عند التأكيد.",
        highlight: "[data-tour='materials-size']",
      },
      {
        title: "تجليد / غلاف / سلوفان / ريجة",
        detail: "فعّل المقاسات/الأنواع ثم ضع الأسعار — للتسعير والإنتاج بلا خصم ورق.",
        highlight: "[data-tour='setting-binding-sizes']",
      },
      {
        title: "خدمات وماكينات",
        detail: "مجموعات الخدمات وأسعارها، ثم الماكينات وسعر الكلكة.",
        highlight: "[data-tour='grouping-service'], [data-tour='manage-printer-groups']",
      },
    ],
    tip: "خصم المخزون يخص ورق الطباعة فقط عبر مقاسات الخامات. باقي الأقسام للتسعير وخطوات الإنتاج.",
  },
  "product-materials": {
    id: "product-materials",
    title: "رحلة الموظف — خامات الطباعه",
    summary: "كتالوج الخامات التي تظهر في أمر الشغل.",
    highlight: "#material-name",
    steps: [
      { title: "أدخل اسم الخامة", detail: "مثال: ورق كوشيه.", highlight: "#material-name" },
      { title: "النوع والوزن", detail: "اختر النوع والجرامات إن وُجدت.", highlight: "#material-type" },
      {
        title: "إضافة",
        detail: "تظهر في القائمة ويمكن ربط مقاساتها لاحقاً في التسعير.",
        highlight: "[data-tour='add-material-btn']",
      },
    ],
  },
  "product-materials-pricing": {
    id: "product-materials-pricing",
    title: "رحلة الموظف — تسعير الخامات",
    summary: "سعر كل خامة حسب المقاس (مع نسبة اختيارية).",
    highlight: "#material",
    steps: [
      { title: "اختر الخامة", detail: "من الخامات المضافة مسبقاً.", highlight: "#material" },
      { title: "اختر المقاس", detail: "من مقاسات الخامات.", highlight: "#size" },
      { title: "السعر والنسبة", detail: "أدخل السعر؛ النسبة تُضاف فوقه إن لزم، ثم أضف.", highlight: "#price" },
    ],
  },
  "materials-size": {
    id: "materials-size",
    title: "رحلة الموظف — مقاسات الخامات",
    summary: "المقاس مربوط بالمخزون — بدونه لا يُخصم الورق صح.",
    highlight: "#size-name",
    steps: [
      { title: "اسم المقاس", detail: "مثل A4 أو A5.", highlight: "#size-name" },
      { title: "نوع المخزون", detail: "مطلوب لربط المقاس بصف المخزون عند التأكيد.", highlight: "#inventory-type" },
      { title: "العدد من الفرخ", detail: "اختياري للتحويل عند إضافة مخزون.", highlight: "#count-farkh" },
    ],
  },
  "setting-binding-sizes": {
    id: "setting-binding-sizes",
    title: "رحلة الموظف — مقاسات التجليد",
    summary: "حدّد أي مقاسات متاحة للتجليد في أمر الشغل.",
    steps: [
      { title: "فعّل المقاسات", detail: "علّم على المقاسات المستخدمة." },
      { title: "احفظ", detail: "ثم انتقل لتسعير التجليد إن كان مصرحاً لك." },
    ],
  },
  "setting-binding-pricing-tab": {
    id: "setting-binding-pricing-tab",
    title: "رحلة الموظف — تسعير التجليد",
    summary: "سعر حسب نوع التجليد والمقاس.",
    steps: [
      { title: "نوع التجليد", detail: "سوفت / هارد / دبوس…" },
      { title: "المقاس والسعر", detail: "اختر مقاساً مفعّلاً وأدخل السعر ثم أضف." },
    ],
  },
  "setting-cover-sizes": {
    id: "setting-cover-sizes",
    title: "رحلة الموظف — مقاسات الغلاف",
    summary: "تفعيل المقاسات المتاحة للغلاف.",
    steps: [
      { title: "فعّل المقاسات", detail: "اختر المقاسات ثم احفظ." },
      { title: "التسعير", detail: "من تبويب تسعير الغلاف." },
    ],
  },
  "setting-cover-pricing-tab": {
    id: "setting-cover-pricing-tab",
    title: "رحلة الموظف — تسعير الغلاف",
    summary: "سعر الغلاف حسب المقاس.",
    steps: [
      { title: "اختر المقاس", detail: "من المقاسات المفعّلة." },
      { title: "أدخل السعر", detail: "ثم اضغط إضافة." },
    ],
  },
  "setting-slovan-sizes": {
    id: "setting-slovan-sizes",
    title: "رحلة الموظف — مقاسات السلوفان",
    summary: "تفعيل مقاسات السلوفان المستخدمة.",
    steps: [
      { title: "فعّل واحفظ", detail: "ثم أكمل الأنواع والتسعير من التبويبات." },
    ],
  },
  "setting-slovan-types": {
    id: "setting-slovan-types",
    title: "رحلة الموظف — أنواع السلوفان",
    summary: "أضف أنواع السلوفان (مطفي / لماع…).",
    steps: [
      { title: "أدخل النوع", detail: "ثم أضف للقائمة." },
      { title: "سعّر لاحقاً", detail: "من تبويب تسعير السلوفان مع المقاس." },
    ],
  },
  "setting-slovan-pricing": {
    id: "setting-slovan-pricing",
    title: "رحلة الموظف — تسعير السلوفان",
    summary: "سعر حسب النوع والمقاس.",
    steps: [
      { title: "النوع والمقاس", detail: "اخترهما ثم أدخل السعر وأضف." },
    ],
  },
  "setting-rig-types": {
    id: "setting-rig-types",
    title: "رحلة الموظف — نوع الريجة",
    summary: "تعريف أنواع الريجة (الانثنائات) المستخدمة.",
    steps: [
      { title: "أضف النوع", detail: "اكتب الاسم ثم إضافة." },
      { title: "التسعير", detail: "من تبويب تسعير الريجة." },
    ],
  },
  "setting-rig-pricing": {
    id: "setting-rig-pricing",
    title: "رحلة الموظف — تسعير الريجة",
    summary: "سعر لكل نوع ريجة.",
    steps: [
      { title: "اختر النوع", detail: "ثم أدخل السعر وأضف." },
    ],
  },
  "grouping-service": {
    id: "grouping-service",
    title: "رحلة الموظف — إعدادات الخدمات",
    summary: "مجموعات الخدمات وأسعارها لأمر الشغل.",
    steps: [
      { title: "أضف مجموعة", detail: "مثال: تغليف / تشطيب." },
      { title: "أضف خدمة", detail: "اربطها بالمجموعة وضع السعر." },
    ],
  },
  services: {
    id: "services",
    title: "رحلة الموظف — إعدادات الخدمات",
    summary: "إدارة مجموعات وخدمات التسعير.",
    steps: [
      { title: "مجموعة ثم خدمة", detail: "أنشئ المجموعة أولاً ثم أضف الخدمات بأسعارها." },
    ],
  },
  "manage-printer-groups": {
    id: "manage-printer-groups",
    title: "رحلة الموظف — الماكينات",
    summary: "تسجيل الماكينات وتوجيه الإنتاج وسعر الكلكة.",
    steps: [
      { title: "إضافة ماكينة", detail: "الاسم والنوع وسعر الكلكة." },
      { title: "احفظ", detail: "تظهر في الجدول وشاشات الماكينات." },
    ],
    tip: "الماكينات لا تخصم خامات — للكلكة وتوجيه الإنتاج فقط.",
  },
  products: {
    id: "products",
    title: "رحلة الموظف — المنتجات",
    summary: "إضافة منتجات جاهزة ومتابعة سجلها.",
    steps: [
      { title: "إضافة منتج", detail: "بيانات المنتج والمواصفات." },
      { title: "السجل", detail: "عرض أو تعديل المنتجات المحفوظة." },
    ],
  },
  "add-product": {
    id: "add-product",
    title: "رحلة الموظف — إضافة منتج",
    summary: "تعريف منتج يمكن استخدامه في الأوامر.",
    steps: [
      { title: "املأ البيانات", detail: "الاسم والمواصفات المرتبطة." },
      { title: "احفظ", detail: "يظهر في سجل المنتجات." },
    ],
  },
  "products-history": {
    id: "products-history",
    title: "رحلة الموظف — سجل المنتجات",
    summary: "قائمة المنتجات المحفوظة.",
    steps: [
      { title: "ابحث واعرض", detail: "افتح المنتج للتفاصيل أو التعديل." },
    ],
  },
  inventory: {
    id: "inventory",
    title: "رحلة الموظف — المخزون",
    summary: "كميات الخامات المعرّفة في إعدادات ما قبل الانتاج.",
    steps: [
      { title: "عرّف الخامات", detail: "أضف الخامات ومقاساتها من إعدادات ما قبل الانتاج." },
      { title: "مخزون الخامات", detail: "أضف الكمية لكل خامة ومقاس." },
      { title: "مخزون العملاء", detail: "اختر العميل وسجّل الخامات الخاصة به." },
    ],
  },
  "store-content-types": {
    id: "store-content-types",
    title: "رحلة الموظف — انواع المخزون",
    summary: "أساس ربط مقاسات الخامات بصفوف المخزون.",
    steps: [
      { title: "أضف النوع", detail: "مثل فرخ جاير — يُختار لاحقاً في مقاسات الخامات." },
    ],
  },
  "sheet-conversion": {
    id: "sheet-conversion",
    title: "رحلة الموظف — مخزون الخامات",
    summary: "كميات الخامات التي تُخصم تلقائياً عند تأكيد أمر الشغل.",
    steps: [
      { title: "راجع الخامات", detail: "لكل خامة رصيد مستقل لكل مقاس." },
      { title: "عدّل الكمية", detail: "استخدم إضافة أو صرف أو جرد، وتابع التغييرات في سجل الحركات." },
    ],
  },
  "client-materials": {
    id: "client-materials",
    title: "رحلة الموظف — خامات العملاء",
    summary: "مخزون خامات يخص عميلاً معيّناً (تعاقد).",
    steps: [
      { title: "اختر العميل", detail: "ثم أدر كميات خاماته." },
      { title: "عند أمر الشغل", detail: "يمكن الخصم من مخزون العميل إن اختير المصدر «عميل»." },
    ],
  },
  "delivery-store": {
    id: "delivery-store",
    title: "رحلة الموظف — مخزن التسليم",
    summary: "متابعة تسليم الأوامر للعملاء.",
    steps: [
      { title: "راجع الجاهز للتسليم", detail: "حسب حالة أمر الشغل." },
      { title: "سجّل التسليم", detail: "عند استلام العميل أو المندوب." },
    ],
  },
}

export function resolveOperationsJourney(
  subtab: string,
  nestedSubtab?: string
): UserJourney | null {
  if (nestedSubtab && JOURNEYS[nestedSubtab]) return JOURNEYS[nestedSubtab]
  if (subtab && JOURNEYS[subtab]) return JOURNEYS[subtab]
  // Nested empty on pre-production landing
  if (subtab === "pre-production") return JOURNEYS["pre-production"]
  if (subtab === "work-orders") return JOURNEYS["work-orders"]
  if (subtab === "inventory") return JOURNEYS["inventory"]
  if (subtab === "products") return JOURNEYS["products"]
  return null
}
