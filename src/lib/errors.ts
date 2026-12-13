// ===========================================================
// نظام إمداد - ترجمة رسائل أخطاء قاعدة البيانات والمصادقة
// Emdad System - Specific Arabic Error Mapping
// ===========================================================

const DB_ERROR_MESSAGES: Record<string, string> = {
  // أخطاء دوال وإجراءات النظام (Postgres RAISE EXCEPTION)
  FORBIDDEN: "ليس لديك صلاحية لتنفيذ هذه العملية",
  INVALID_AMOUNT: "المبلغ غير صالح — يجب أن يكون أكبر من صفر",
  INVALID_STAGE: "مرحلة الصرف غير صالحة أو غير مفعّلة",
  NO_PDN_FITS_REQUESTED_AMOUNT:
    "لا يوجد إذن تسليم مسعّر غير مدفوع يدخل ضمن هذا المبلغ",
  NO_PDN_SELECTED: "يرجى اختيار إذن تسليم واحد على الأقل",
  PDN_NOT_AVAILABLE:
    "أحد الأذون المختارة لم يعد متاحاً أو تم إدراجه في مدفوعة أخرى",
  PAYMENT_NOT_DRAFT: "المدفوعة ليست في حالة مسودة ولا يمكن تعديلها",
  PAYMENT_NOT_FORWARDED: "المدفوعة لم يتم تحويلها للشئون المالية بعد",
  FORBIDDEN_OR_LOCKED:
    "لا يمكن تنفيذ هذا الإجراء لأن السجل مقفل أو ليس لديك صلاحية",
  REASON_REQUIRED: "يرجى إدخال السبب (3 أحرف على الأقل)",
  PDN_EXCEEDS_SOR_TOTAL: "قيمة الإذن تتجاوز المتبقي على طلب الإمداد",
  PDN_LOCKED: "لا يمكن تعديل أو حذف إذن مرتبط بمدفوعة",
  PDN_STATUS_MANAGED_BY_SYSTEM:
    "حالة الإذن يديرها النظام تلقائياً ولا يمكن تعديلها يدوياً",
  SOR_TOTAL_BELOW_COVERED: "إجمالي الطلب أقل من قيمة الأذون المسجلة عليه",
  SOR_NUMBER_LOCKED: "لا يمكن تغيير رقم طلب الإمداد بعد تسجيل أذون تسليم عليه",
  NOT_FOUND: "السجل المطلوب غير موجود أو تم حذفه",
};

const PG_CODE_MESSAGES: Record<string, string> = {
  "23505": "هذا الرقم أو الاسم مسجل من قبل ولا يمكن تكراره",
  "23503":
    "تعذر التنفيذ لأن أحد البيانات المرتبطة غير موجود أو لأن السجل مرتبط بسجلات أخرى",
  "23502": "أحد الحقول الإلزامية فارغ ولم يتم تمرير قيمة له",
  "23514": "قيمة أحد الحقول لا تستوفي شروط الإدخال المسموح بها",
  "22P02": "صيغة أحد الحقول المدخلة غير صالحة",
  "22003": "القيمة الرقمية المدخلة أكبر من الحد المسموح به",
  "22007": "صيغة التاريخ المدخل غير صالحة",
  "22008": "قيمة التاريخ المدخل خارج النطاق الصحيح",
  "42501": "ليس لديك صلاحية تنفيذ هذه العملية على قاعدة البيانات",
  "42703": "يوجد حقل غير معرّف في قاعدة البيانات — يرجى مراجعة تحديثات سوبابيز",
  "42P01": "يوجد جدول غير موجود في قاعدة البيانات — يرجى مراجعة تحديثات سوبابيز",
  "42883": "توجد دالة غير موجودة في قاعدة البيانات — يرجى مراجعة تحديثات سوبابيز",
  "57014": "استغرقت العملية وقتاً أطول من المسموح به، يرجى المحاولة مرة أخرى",
  "08000": "تعذر الاتصال بقاعدة البيانات، يرجى المحاولة بعد لحظات",
  "08003": "انقطع الاتصال بقاعدة البيانات، يرجى المحاولة مرة أخرى",
  "08006": "تعذر الاتصال بقاعدة البيانات، يرجى المحاولة بعد لحظات",
  PGRST116: "السجل المطلوب غير موجود أو لم يتم إرجاع أي بيانات",
  PGRST204: "حقل غير معرّف في هيكل قاعدة البيانات — يرجى مراجعة تحديثات سوبابيز",
  PGRST301: "انتهت صلاحية جلسة الدخول، يرجى تسجيل الدخول مرة أخرى",
  PGRST302: "انتهت صلاحية جلسة الدخول، يرجى تسجيل الدخول مرة أخرى",
};

const PATTERN_MESSAGES: Array<[RegExp, string]> = [
  // أخطاء المصادقة والحسابات (Supabase Auth)
  [
    /user already registered|already been registered|email_exists/i,
    "البريد الإلكتروني مسجل لمستخدم آخر من قبل",
  ],
  [
    /invalid login credentials/i,
    "البريد الإلكتروني أو كلمة المرور غير صحيحة",
  ],
  [
    /password should be at least|weak_password|password is too short/i,
    "كلمة المرور ضعيفة أو أقصر من الحد الأدنى المطلوب (8 أحرف على الأقل)",
  ],
  [
    /new password should be different|same_password/i,
    "كلمة المرور الجديدة يجب أن تختلف عن كلمة المرور الحالية",
  ],
  [
    /invalid email|unable to validate email/i,
    "صيغة البريد الإلكتروني غير صحيحة",
  ],
  [
    /rate limit|too many requests|over_request_rate_limit/i,
    "تم تجاوز عدد المحاولات المسموح به، يرجى الانتظار قليلاً ثم المحاولة",
  ],
  [
    /jwt expired|session.*expired|not authenticated|auth session missing/i,
    "انتهت صلاحية جلسة الدخول، يرجى إعادة تسجيل الدخول",
  ],
  // أخطاء قيود Postgres النصية
  [
    /row-level security/i,
    "ليس لديك صلاحية تنفيذ هذه العملية على قاعدة البيانات",
  ],
  [
    /duplicate key value violates unique constraint/i,
    "هذه القيمة مسجلة من قبل ولا يمكن تكرارها",
  ],
  [
    /violates foreign key constraint/i,
    "تعذر التنفيذ لأن السجل مرتبط ببيانات أخرى أو لأن البيانات المرتبطة غير موجودة",
  ],
  [
    /null value in column|violates not-null constraint/i,
    "أحد الحقول الإلزامية غير مكتمل",
  ],
  [
    /violates check constraint/i,
    "قيمة أحد الحقول غير مطابقة للشروط المسموح بها",
  ],
  [
    /invalid input syntax for type date/i,
    "صيغة التاريخ المدخل غير صالحة — يرجى التأكد من اليوم والشهر والسنة",
  ],
  [
    /invalid input syntax for type numeric/i,
    "القيمة الرقمية المدخلة غير صالحة",
  ],
  [
    /invalid input syntax for type uuid/i,
    "أحد الاختيارات غير صالح، يرجى إعادة اختيار الطلب أو الشركة أو المخزن",
  ],
  [
    /invalid input value for enum/i,
    "القيمة المختارة غير مدعومة حالياً في قاعدة البيانات — يرجى التأكد من تطبيق آخر تحديث في سوبابيز",
  ],
  // أخطاء الشبكة والاتصال
  [
    /fetch failed|failed to fetch|networkerror|econnrefused|etimedout|enotfound/i,
    "تعذر الاتصال بالخادم، يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى",
  ],
];

function extractSpecificConstraintHint(code: string, msg: string): string | null {
  if (code === "23505") {
    if (/pdn_number/i.test(msg)) return "رقم إذن التسليم المسعّر مسجل من قبل ولا يمكن تكراره";
    if (/sor_number/i.test(msg)) return "رقم طلب الإمداد مسجل من قبل ولا يمكن تكراره";
    if (/national_id/i.test(msg)) return "الرقم القومي مسجل لمستخدم آخر ولا يمكن تكراره";
    if (/phone/i.test(msg)) return "رقم الهاتف مسجل لمستخدم آخر ولا يمكن تكراره";
    if (/email/i.test(msg)) return "البريد الإلكتروني مسجل لمستخدم آخر ولا يمكن تكراره";
    if (/companies/i.test(msg)) return "اسم الشركة مسجل من قبل ولا يمكن تكراره";
    if (/storage_locations/i.test(msg)) return "اسم المخزن مسجل من قبل ولا يمكن تكراره";
    if (/categories/i.test(msg)) return "اسم الفئة مسجل من قبل في نفس المستوى";
    if (/technical_bodies/i.test(msg)) return "اسم الجهة الفنية مسجل من قبل في نفس المستوى";
  }
  if (code === "23514") {
    if (/pdn_date|supply_order_date/i.test(msg)) {
      return "تواريخ إذن التسليم وأمر التوريد غير متسقة — يرجى مراجعة التواريخ";
    }
    if (/amount/i.test(msg)) {
      return "المبلغ المدخل غير صالح";
    }
  }
  return null;
}

export function getErrorMessage(code: string): string {
  const trimmed = String(code || "").trim();
  if (!trimmed) return "تعذر إتمام العملية، يرجى المحاولة مرة أخرى";
  if (/[\u0600-\u06FF]/.test(trimmed)) return trimmed;

  const exactCustom = trimmed.match(/^([A-Z][A-Z0-9_]{2,})\b/);
  if (exactCustom && DB_ERROR_MESSAGES[exactCustom[1]]) {
    return DB_ERROR_MESSAGES[exactCustom[1]];
  }
  if (PG_CODE_MESSAGES[trimmed]) {
    return PG_CODE_MESSAGES[trimmed];
  }
  return `تعذر إتمام العملية (${trimmed.slice(0, 80)})`;
}

export function parseSupabaseError(error: any): string {
  if (!error) return "";

  const code = String(error?.code || "").trim();
  const msg = String(
    error?.message || error?.details || error?.error_description || error || ""
  ).trim();

  // 1. إذا كانت الرسالة مترجمة بالفعل بالعربية (من تحققاتنا الداخلية) أرجعها كما هي
  if (msg && /[\u0600-\u06FF]/.test(msg)) {
    return msg;
  }

  // 2. أخطاء دوال النظام المخصصة (مثل FORBIDDEN / PDN_LOCKED / SOR_NUMBER_LOCKED)
  const customMatch = msg.match(/^([A-Z][A-Z0-9_]{2,})\b/);
  if (customMatch && DB_ERROR_MESSAGES[customMatch[1]]) {
    return DB_ERROR_MESSAGES[customMatch[1]];
  }

  // 3. تلميح مخصص حسب القيد (Constraint) قبل الرسالة العامة للكود
  if (code) {
    const specificHint = extractSpecificConstraintHint(code, msg);
    if (specificHint) return specificHint;
    if (PG_CODE_MESSAGES[code]) return PG_CODE_MESSAGES[code];
  }

  // 4. مطابقة أنماط رسائل Supabase Auth و Postgres والشبكة
  for (const [pattern, arabicMessage] of PATTERN_MESSAGES) {
    if (pattern.test(msg)) {
      return arabicMessage;
    }
  }

  // 5. في حالة خطأ جديد غير معروف: نعرض تفاصيل الكود/الرسالة بوضوح بدلاً من رسالة عامة مبهمة
  const detail = code || msg.slice(0, 90);
  return detail
    ? `تعذر إتمام العملية (${detail}) — يرجى مراجعة البيانات أو إبلاغ مدير النظام`
    : "تعذر إتمام العملية، يرجى المحاولة مرة أخرى";
}
