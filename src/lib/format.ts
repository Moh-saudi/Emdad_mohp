// ===========================================================
// نظام إمداد - تنسيق الأرقام والتواريخ
// Emdad System - Number and Date Formatting
// ===========================================================

// تنسيق الأموال بالجنيه المصري (أرقام غربية 0-9 افتراضياً)
export function formatMoney(
  amount: number | string | null | undefined,
  useArabicNumerals = false
): string {
  if (amount === null || amount === undefined || amount === "") return "—";
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num)) return "—";

  const formatted = new Intl.NumberFormat(
    useArabicNumerals ? "ar-EG" : "en-US",
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }
  ).format(num);

  return `${formatted} ج.م`;
}

// تنسيق مالي مختصر وسهل القراءة للوحة القيادة (مليار / مليون / ألف ج.م)
export function formatMoneyCompact(
  amount: number | string | null | undefined
): string {
  if (amount === null || amount === undefined || amount === "") return "—";
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num)) return "—";
  const abs = Math.abs(num);
  const sign = num < 0 ? "-" : "";

  if (abs === 0) return "0 ج.م";
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(2)} مليار ج.م`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(2)} مليون ج.م`;
  }
  if (abs >= 1_000) {
    return `${sign}${(abs / 1_000).toFixed(1)} ألف ج.م`;
  }
  return `${sign}${abs.toFixed(0)} ج.م`;
}

// تنسيق التاريخ الميلادي بصيغة DD/MM/YYYY
export function formatDate(
  date: string | Date | null | undefined,
  useArabicNumerals = false
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "—";

  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = String(d.getFullYear());
  const str = `${day}/${month}/${year}`;

  if (useArabicNumerals) {
    return str.replace(/\d/g, (digit) => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]);
  }
  return str;
}

// تنسيق التاريخ والوقت (بتوقيت القاهرة)
export function formatDateTime(
  date: string | Date | null | undefined,
  useArabicNumerals = false
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "—";

  return d.toLocaleString(useArabicNumerals ? "ar-EG" : "en-GB", {
    timeZone: "Africa/Cairo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatPercent(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return "—";
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(num)) return "—";
  return `${num.toFixed(2)}%`;
}

const ONES = [
  "",
  "واحد",
  "اثنان",
  "ثلاثة",
  "أربعة",
  "خمسة",
  "ستة",
  "سبعة",
  "ثمانية",
  "تسعة",
  "عشرة",
  "أحد عشر",
  "اثنا عشر",
  "ثلاثة عشر",
  "أربعة عشر",
  "خمسة عشر",
  "ستة عشر",
  "سبعة عشر",
  "ثمانية عشر",
  "تسعة عشر",
];

const TENS = [
  "",
  "",
  "عشرون",
  "ثلاثون",
  "أربعون",
  "خمسون",
  "ستون",
  "سبعون",
  "ثمانون",
  "تسعون",
];

const HUNDREDS = [
  "",
  "مائة",
  "مئتان",
  "ثلاثمائة",
  "أربعمائة",
  "خمسمائة",
  "ستمائة",
  "سبعمائة",
  "ثمانمائة",
  "تسعمائة",
];

function underThousandToArabic(n: number): string {
  const parts: string[] = [];
  const h = Math.floor(n / 100);
  const rem = n % 100;

  if (h > 0) parts.push(HUNDREDS[h]);

  if (rem > 0) {
    if (rem < 20) {
      parts.push(ONES[rem]);
    } else {
      const unit = rem % 10;
      const ten = Math.floor(rem / 10);
      if (unit > 0) {
        parts.push(`${ONES[unit]} و${TENS[ten]}`);
      } else {
        parts.push(TENS[ten]);
      }
    }
  }
  return parts.join(" و");
}

export function numberToArabicWords(n: number): string {
  if (!Number.isFinite(n)) return "";
  n = Math.floor(Math.abs(n));
  if (n === 0) return "صفر";

  const parts: string[] = [];

  const billions = Math.floor(n / 1_000_000_000);
  n %= 1_000_000_000;
  if (billions > 0) {
    if (billions === 1) parts.push("مليار");
    else if (billions === 2) parts.push("ملياران");
    else if (billions <= 10) parts.push(`${underThousandToArabic(billions)} مليارات`);
    else parts.push(`${underThousandToArabic(billions)} مليار`);
  }

  const millions = Math.floor(n / 1_000_000);
  n %= 1_000_000;
  if (millions > 0) {
    if (millions === 1) parts.push("مليون");
    else if (millions === 2) parts.push("مليونان");
    else if (millions <= 10) parts.push(`${underThousandToArabic(millions)} ملايين`);
    else parts.push(`${underThousandToArabic(millions)} مليون`);
  }

  const thousands = Math.floor(n / 1_000);
  n %= 1_000;
  if (thousands > 0) {
    if (thousands === 1) parts.push("ألف");
    else if (thousands === 2) parts.push("ألفان");
    else if (thousands <= 10) parts.push(`${underThousandToArabic(thousands)} آلاف`);
    else parts.push(`${underThousandToArabic(thousands)} ألف`);
  }

  if (n > 0) {
    parts.push(underThousandToArabic(n));
  }

  return parts.join(" و");
}

export function moneyToArabicWords(amount: number | string): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num) || num < 0) return "";

  const totalPiastres = Math.round(num * 100);
  const pounds = Math.floor(totalPiastres / 100);
  const piastres = totalPiastres % 100;

  let poundUnit = "جنيهاً مصرياً";
  if (pounds === 1) poundUnit = "جنيه مصري";
  else if (pounds === 2) poundUnit = "جنيهان مصريان";
  else if (pounds >= 3 && pounds <= 10) poundUnit = "جنيهات مصرية";

  let result = `${numberToArabicWords(pounds)} ${poundUnit}`;
  if (piastres > 0) {
    let piastreUnit = "قرشاً";
    if (piastres === 1) piastreUnit = "قرش";
    else if (piastres === 2) piastreUnit = "قرشان";
    else if (piastres >= 3 && piastres <= 10) piastreUnit = "قروش";
    result += ` و${numberToArabicWords(piastres)} ${piastreUnit}`;
  }
  return `${result} فقط لا غير`;
}

// توحيد النص العربي للمقارنة ومنع التكرار (أ/إ/آ -> ا، ة -> ه، ى -> ي، توحيد المسافات)
export function normalizeArabicText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\u0640/g, "")
    .replace(/\s+/g, " ")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[\u064B-\u065F]/g, "");
}
