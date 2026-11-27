export type TechnicalBodyLevel =
  | "sector"
  | "central_admin"
  | "general_admin"
  | "admin"
  | "room"
  | "project"
  | "directorate";

export const TECHNICAL_BODY_LEVELS: {
  value: TechnicalBodyLevel;
  label: string;
}[] = [
  { value: "sector", label: "قطاع" },
  { value: "central_admin", label: "إدارة مركزية" },
  { value: "general_admin", label: "إدارة عامة" },
  { value: "admin", label: "إدارة" },
  { value: "room", label: "غرفة" },
  { value: "project", label: "مشروع" },
  { value: "directorate", label: "مديرية" },
];

export const TECHNICAL_BODY_LEVEL_LABELS: Record<TechnicalBodyLevel, string> = {
  sector: "قطاع",
  central_admin: "إدارة مركزية",
  general_admin: "إدارة عامة",
  admin: "إدارة",
  room: "غرفة",
  project: "مشروع",
  directorate: "مديرية",
};

/**
 * Returns a Set containing the target technical body ID and all its descendant IDs.
 */
export function getDescendantBodyIds(
  rootId: string,
  bodies: { id: string; parent_id: string | null }[]
): Set<string> {
  const result = new Set<string>([rootId]);
  let added = true;
  while (added) {
    added = false;
    for (const b of bodies) {
      if (b.parent_id && result.has(b.parent_id) && !result.has(b.id)) {
        result.add(b.id);
        added = true;
      }
    }
  }
  return result;
}
