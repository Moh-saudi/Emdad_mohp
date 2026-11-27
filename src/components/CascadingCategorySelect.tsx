"use client";

import { useMemo, useState } from "react";

export interface CategoryNode {
  id: string;
  parent_id: string | null;
  code: string;
  name_ar: string;
  is_active: boolean;
}

interface CascadingCategorySelectProps {
  categories: CategoryNode[];
  name?: string;
  defaultValue?: string;
  required?: boolean;
}

export default function CascadingCategorySelect({
  categories,
  name = "category_id",
  defaultValue = "",
  required = true,
}: CascadingCategorySelectProps) {
  // Build initial path from root to defaultValue
  const initialPath = useMemo(() => {
    if (!defaultValue) return [] as string[];
    const map = new Map(categories.map((c) => [c.id, c]));
    const path: string[] = [];
    let cur = map.get(defaultValue);
    while (cur) {
      path.unshift(cur.id);
      cur = cur.parent_id ? map.get(cur.parent_id) : undefined;
    }
    return path;
  }, [categories, defaultValue]);

  const [selectedPath, setSelectedPath] = useState<string[]>(initialPath);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.is_active || selectedPath.includes(c.id)),
    [categories, selectedPath]
  );

  // Build levels: level 0 has parent_id === null, level i has parent_id === selectedPath[i-1]
  const levels = useMemo(() => {
    const result: { level: number; options: CategoryNode[]; selected: string }[] = [];
    let parentId: string | null = null;
    for (let i = 0; i <= selectedPath.length; i++) {
      const options = activeCategories.filter((c) => c.parent_id === parentId);
      if (options.length === 0) break;
      const selected = selectedPath[i] || "";
      result.push({ level: i, options, selected });
      if (!selected) break;
      parentId = selected;
    }
    return result;
  }, [activeCategories, selectedPath]);

  const leafValue =
    selectedPath.length > 0 ? selectedPath[selectedPath.length - 1] : "";

  const handleLevelChange = (level: number, value: string) => {
    const next = selectedPath.slice(0, level);
    if (value) next.push(value);
    setSelectedPath(next);
  };

  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={leafValue} required={required} />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {levels.map(({ level, options, selected }) => (
          <select
            key={level}
            value={selected}
            onChange={(e) => handleLevelChange(level, e.target.value)}
            required={level === 0 && required}
            className="input-field"
          >
            <option value="">
              {level === 0 ? "اختر الفئة الرئيسية..." : "اختر الفئة الفرعية..."}
            </option>
            {options.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.name_ar}
              </option>
            ))}
          </select>
        ))}
      </div>
    </div>
  );
}
