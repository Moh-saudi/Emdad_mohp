// ===========================================================
// نظام إمداد - رسائل خطأ قاعدة البيانات
// Emdad System - Error Code to Arabic Message Mapping
// ===========================================================

const DB_ERROR_MESSAGES: Record<string, string> = {
  FORBIDDEN: "ليس لديك صلاحية لتنفيذ هذه العملية",
  INVALID_AMOUNT: "المبلغ غير صالح",
  INVALID_STAGE: "مرحلة الصرف غير صالحة أو غير مفعّلة",
  NO_PDN_FITS_REQUESTED_AMOUNT:
    "لا يوجد إذن تسليم مسعّر غير مدفوع يدخل ضمن هذا المبلغ",
  NO_PDN_SELECTED: "يرجى اختيار إذن تسليم واحد على الأقل",
  PDN_NOT_AVAILABLE:
    "أحد الأذون المختارة لم يعد متاحاً أو تم إدراجه في مدفوعة أخرى",
  PAYMENT_NOT_DRAFT: "المدفوعة ليست في حالة مسودة",
  PAYMENT_NOT_FORWARDED: "المدفوعة لم يتم تحويلها بعد",
  FORBIDDEN_OR_LOCKED: "لا يمكن إلغاء هذه المدفوعة في حالتها الحالية",
  REASON_REQUIRED: "يرجى إدخال السبب (3 أحرف على الأقل)",
  PDN_EXCEEDS_SOR_TOTAL: "قيمة الإذن تتجاوز المتبقي على طلب الإمداد",
  PDN_LOCKED: "لا يمكن تعديل أو حذف إذن مرتبط بمدفوعة",
  PDN_STATUS_MANAGED_BY_SYSTEM: "حالة الإذن يديرها النظام فقط",
  SOR_TOTAL_BELOW_COVERED: "إجمالي الطلب أقل من قيمة الأذون المسجلة عليه",
  SOR_NUMBER_LOCKED: "لا يمكن تغيير رقم الطلب بعد تسجيل أذون عليه",
  "23505": "هذا الرقم مسجل من قبل",
  "42501": "ليس لديك صلاحية تنفيذ هذه العملية على قاعدة البيانات",
  NOT_FOUND: "السجل غير موجود",
};

export function getErrorMessage(code: string): string {
  // استخراج كود الخطأ من رسالة Postgres
  const match = code.match(/^([A-Z_0-9]+)/);
  const key = match ? match[1] : code;
  return DB_ERROR_MESSAGES[key] || "حدث خطأ غير متوقع، يرجى المحاولة مرة أخرى";
}

export function parseSupabaseError(error: any): string {
  if (!error) return "";
  const msg = error?.message || error?.details || String(error);
  // Postgres custom exceptions
  const pgMsg = msg.match(/^([A-Z_0-9]+)/) ? msg : null;
  if (pgMsg) return getErrorMessage(msg);
  // Postgres unique violation / RLS violation
  if (error?.code === "23505") return getErrorMessage("23505");
  if (error?.code === "42501") return getErrorMessage("42501");
  return getErrorMessage(msg) || msg;
}
