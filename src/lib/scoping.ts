import { getDescendantBodyIds } from "@/lib/org-levels";

export function expandCategoryIds(
  rootIds: string[],
  categories: { id: string; parent_id: string | null }[]
): Set<string> {
  const result = new Set<string>(rootIds);
  let added = true;
  while (added) {
    added = false;
    for (const c of categories) {
      if (c.parent_id && result.has(c.parent_id) && !result.has(c.id)) {
        result.add(c.id);
        added = true;
      }
    }
  }
  return result;
}

export function getExpandedUserScope(
  assignedBodyIds: string[],
  assignedCategoryIds: string[],
  allBodies: { id: string; parent_id: string | null }[],
  allCategories: { id: string; parent_id: string | null }[]
): {
  hasBodyScope: boolean;
  allowedBodyIds: Set<string>;
  hasCategoryScope: boolean;
  allowedCategoryIds: Set<string>;
} {
  const hasBodyScope = assignedBodyIds.length > 0;
  const allowedBodyIds = new Set<string>();
  if (hasBodyScope) {
    for (const id of assignedBodyIds) {
      for (const desc of getDescendantBodyIds(id, allBodies)) {
        allowedBodyIds.add(desc);
      }
    }
  }

  const hasCategoryScope = assignedCategoryIds.length > 0;
  const allowedCategoryIds = hasCategoryScope
    ? expandCategoryIds(assignedCategoryIds, allCategories)
    : new Set<string>();

  return {
    hasBodyScope,
    allowedBodyIds,
    hasCategoryScope,
    allowedCategoryIds,
  };
}

/**
 * Includes ancestors of allowed items so cascading selects can navigate from root down to the allowed nodes.
 */
export function filterTreeWithAncestors<
  T extends { id: string; parent_id: string | null }
>(items: T[], allowedIds: Set<string>): T[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const keep = new Set<string>(allowedIds);
  for (const id of allowedIds) {
    let cur = byId.get(id);
    while (cur?.parent_id) {
      keep.add(cur.parent_id);
      cur = byId.get(cur.parent_id);
    }
  }
  return items.filter((item) => keep.has(item.id));
}
