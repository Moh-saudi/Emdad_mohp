"use client";

import { useEffect, useRef, useState } from "react";
import { Calendar } from "lucide-react";

interface DateInputDMYProps {
  name: string;
  value?: string; // ISO YYYY-MM-DD
  defaultValue?: string; // ISO YYYY-MM-DD
  onChange?: (isoValue: string) => void;
  required?: boolean;
  hasError?: boolean;
  placeholder?: string;
}

function isoToDmy(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return "";
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function normalizeDigits(str: string): string {
  return str
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}

function parseDmyToIso(dmy: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dmy.trim());
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function formatDigitsToDmy(raw: string): string {
  const digits = normalizeDigits(raw).replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export default function DateInputDMY({
  name,
  value,
  defaultValue = "",
  onChange,
  required = false,
  hasError = false,
  placeholder = "يوم/شهر/سنة",
}: DateInputDMYProps) {
  const isControlled = value !== undefined;
  const [internalIso, setInternalIso] = useState(defaultValue);
  const currentIso = isControlled ? value : internalIso;

  const [text, setText] = useState(() => isoToDmy(currentIso));
  const [formatError, setFormatError] = useState<string | null>(null);
  const hiddenDateRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isControlled) {
      if (!value) {
        setText("");
        setFormatError(null);
      } else {
        const formatted = isoToDmy(value);
        if (formatted) {
          setText(formatted);
          setFormatError(null);
        }
      }
    }
  }, [value, isControlled]);

  const commitIso = (nextIso: string) => {
    if (!isControlled) setInternalIso(nextIso);
    onChange?.(nextIso);
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatDigitsToDmy(e.target.value);
    setText(formatted);

    if (!formatted) {
      setFormatError(null);
      commitIso("");
      return;
    }

    if (formatted.length === 10) {
      const iso = parseDmyToIso(formatted);
      if (iso) {
        setFormatError(null);
        commitIso(iso);
      } else {
        setFormatError("تاريخ غير صحيح (يوم/شهر/سنة)");
        commitIso("");
      }
    } else {
      setFormatError(null);
      commitIso("");
    }
  };

  const handleBlur = () => {
    if (text && text.length < 10) {
      setFormatError("أكمل التاريخ بصيغة يوم/شهر/سنة");
    }
  };

  const openNativePicker = () => {
    const el = hiddenDateRef.current;
    if (!el) return;
    if (typeof (el as any).showPicker === "function") {
      try {
        (el as any).showPicker();
        return;
      } catch {
        // fallback below
      }
    }
    el.focus();
    el.click();
  };

  return (
    <div className="relative">
      <input type="hidden" name={name} value={currentIso} />
      <input
        ref={hiddenDateRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={currentIso}
        onChange={(e) => {
          const iso = e.target.value;
          setText(isoToDmy(iso));
          setFormatError(null);
          commitIso(iso);
        }}
        className="pointer-events-none absolute left-2 top-1/2 h-0 w-0 -translate-y-1/2 opacity-0"
      />

      <input
        type="text"
        inputMode="numeric"
        dir="ltr"
        required={required}
        value={text}
        onChange={handleTextChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        maxLength={10}
        style={{ paddingLeft: "2.25rem" }}
        className={`input-field text-left font-mono ${
          hasError || formatError ? "border-red-500 focus:border-red-500" : ""
        }`}
      />

      <button
        type="button"
        onClick={openNativePicker}
        tabIndex={-1}
        title="اختر التاريخ من التقويم"
        className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-teal-700"
      >
        <Calendar className="h-4 w-4" />
      </button>

      {formatError && (
        <p className="mt-0.5 text-[11px] font-bold text-red-700" role="alert">
          {formatError}
        </p>
      )}
    </div>
  );
}
