"use client";

import { useMemo, useState } from "react";
import {
  TECHNICAL_BODY_LEVEL_LABELS,
  type TechnicalBodyLevel,
} from "@/lib/org-levels";

export interface TechnicalBodyNode {
  id: string;
  parent_id: string | null;
  body_level: TechnicalBodyLevel;
  name_ar: string;
  is_active: boolean;
}

interface CascadingTechnicalBodySelectProps {
  bodies: TechnicalBodyNode[];
  name?: string;
  defaultValue?: string;
  required?: boolean;
  includeAllOption?: boolean;
}

export default function CascadingTechnicalBodySelect({
  bodies,
  name = "technical_body_id",
  defaultValue = "",
  required = true,
  includeAllOption = false,
}: CascadingTechnicalBodySelectProps) {
  const initialPath = useMemo(() => {
    if (!defaultValue) return [] as string[];
    const map = new Map(bodies.map((b) => [b.id, b]));
    const path: string[] = [];
    let cur = map.get(defaultValue);
    while (cur) {
      path.unshift(cur.id);
      cur = cur.parent_id ? map.get(cur.parent_id) : undefined;
    }
    return path;
  }, [bodies, defaultValue]);

  const [selectedPath, setSelectedPath] = useState<string[]>(initialPath);

  const activeBodies = useMemo(
    () => bodies.filter((b) => b.is_active || selectedPath.includes(b.id)),
    [bodies, selectedPath]
  );

  const levels = useMemo(() => {
    const result: { level: number; options: TechnicalBodyNode[]; selected: string }[] = [];
    let parentId: string | null = null;
    for (let i = 0; i <= selectedPath.length; i++) {
      const options = activeBodies.filter((b) => b.parent_id === parentId);
      if (options.length === 0) break;
      const selected = selectedPath[i] || "";
      result.push({ level: i, options, selected });
      if (!selected) break;
      parentId = selected;
    }
    return result;
  }, [activeBodies, selectedPath]);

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
              {level === 0
                ? includeAllOption
                  ? "كل الجهات الفنية (القطاع / المستوى الأول)..."
                  : "اختر القطاع / الجهة الرئيسية..."
                : "اختر الجهة التابعة..."}
            </option>
            {options.map((opt) => (
              <option key={opt.id} value={opt.id}>
                [{TECHNICAL_BODY_LEVEL_LABELS[opt.body_level] || opt.body_level}]{" "}
                {opt.name_ar}
              </option>
            ))}
          </select>
        ))}
      </div>
    </div>
  );
}
