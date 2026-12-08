"use client";

import { useEffect, useRef, useState } from "react";
import { Search, X, Check, Loader2, ChevronDown } from "lucide-react";

export interface ComboboxOption<T = unknown> {
  id: string;
  label: string;
  subtitle?: string;
  badge?: string;
  badgeVariant?: "violet" | "teal" | "slate";
  meta?: string;
  data?: T;
}

interface SearchableComboboxProps<T = unknown> {
  name?: string;
  required?: boolean;
  value: string;
  selectedOption?: ComboboxOption<T> | null;
  options: ComboboxOption<T>[];
  searchValue: string;
  onSearchChange: (q: string) => void;
  onSelect: (option: ComboboxOption<T> | null) => void;
  placeholder?: string;
  emptyText?: string;
  isLoading?: boolean;
  hasError?: boolean;
}

const BADGE_CLASSES = {
  violet: "border-violet-200 bg-violet-100 text-violet-900",
  teal: "border-teal-200 bg-teal-50 text-teal-800",
  slate: "border-slate-200 bg-slate-100 text-slate-700",
};

export default function SearchableCombobox<T = unknown>({
  name,
  required,
  value,
  selectedOption,
  options,
  searchValue,
  onSearchChange,
  onSelect,
  placeholder = "ابحث واختر...",
  emptyText = "لا توجد نتائج مطابقة",
  isLoading = false,
  hasError = false,
}: SearchableComboboxProps<T>) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    setActiveIndex(0);
  }, [options.length, searchValue]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === "ArrowDown" || e.key === "Enter")) {
      setOpen(true);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) =>
        options.length > 0 ? (prev + 1) % options.length : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        options.length > 0 ? (prev - 1 + options.length) % options.length : 0
      );
    } else if (e.key === "Enter" && open && options[activeIndex]) {
      e.preventDefault();
      onSelect(options[activeIndex]);
      setOpen(false);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const displaySelected = selectedOption && !open;

  return (
    <div ref={containerRef} className="relative">
      {name && (
        <input
          type="text"
          name={name}
          value={value}
          required={required}
          onChange={() => {}}
          tabIndex={-1}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-0 opacity-0"
        />
      )}

      {displaySelected ? (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 transition ${
            hasError
              ? "border-red-500 ring-1 ring-red-200"
              : "border-teal-600/60 bg-teal-50/20"
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              setTimeout(() => inputRef.current?.focus(), 0);
            }}
            className="flex min-w-0 flex-1 items-center gap-2 text-right"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white">
              <Check className="h-3 w-3" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate text-sm font-bold text-slate-900">
                  {selectedOption.label}
                </span>
                {selectedOption.badge && (
                  <span
                    className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                      BADGE_CLASSES[selectedOption.badgeVariant || "slate"]
                    }`}
                  >
                    {selectedOption.badge}
                  </span>
                )}
              </div>
              {(selectedOption.subtitle || selectedOption.meta) && (
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  {selectedOption.subtitle && (
                    <span className="truncate">{selectedOption.subtitle}</span>
                  )}
                  {selectedOption.meta && (
                    <span className="font-semibold tabular-nums text-teal-800">
                      {selectedOption.meta}
                    </span>
                  )}
                </div>
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelect(null);
              onSearchChange("");
              setOpen(true);
              setTimeout(() => inputRef.current?.focus(), 0);
            }}
            title="مسح وتغيير الاختيار"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="relative">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={searchValue}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              onSearchChange(e.target.value);
              if (!open) setOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            style={{ paddingRight: "2.4rem", paddingLeft: "2.4rem" }}
            className={`input-field bg-white ${
              hasError ? "border-red-500 focus:border-red-500" : ""
            }`}
            autoComplete="off"
          />
          <div className="absolute left-3 top-1/2 flex -translate-y-1/2 items-center gap-1">
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
            ) : searchValue ? (
              <button
                type="button"
                onClick={() => {
                  onSearchChange("");
                  inputRef.current?.focus();
                }}
                className="rounded p-0.5 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </div>
        </div>
      )}

      {open && (
        <div className="absolute z-40 mt-1.5 max-h-72 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
          {isLoading && options.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
              <span>جاري البحث...</span>
            </div>
          ) : options.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              {emptyText}
            </div>
          ) : (
            <div className="space-y-0.5">
              {options.map((opt, idx) => {
                const isSelected = opt.id === value;
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      onSelect(opt);
                      setOpen(false);
                    }}
                    className={`flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2 text-right transition ${
                      isSelected
                        ? "bg-teal-50 text-teal-950"
                        : isActive
                        ? "bg-slate-100/90 text-slate-900"
                        : "text-slate-800 hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold">{opt.label}</span>
                        {opt.badge && (
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                              BADGE_CLASSES[opt.badgeVariant || "slate"]
                            }`}
                          >
                            {opt.badge}
                          </span>
                        )}
                      </div>
                      {opt.subtitle && (
                        <div className="mt-0.5 truncate text-[11px] text-slate-500">
                          {opt.subtitle}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {opt.meta && (
                        <span className="text-xs font-bold tabular-nums text-teal-800">
                          {opt.meta}
                        </span>
                      )}
                      {isSelected && (
                        <Check className="h-4 w-4 text-teal-700" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
