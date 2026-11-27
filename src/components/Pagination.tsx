"use client";

import Link from "next/link";

interface PaginationProps {
  page: number;
  totalCount: number;
  pageSize?: number;
  basePath: string;
  searchParams: Record<string, string | undefined>;
}

export default function Pagination({
  page,
  totalCount,
  pageSize = 25,
  basePath,
  searchParams,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  if (totalCount === 0) return null;

  const buildUrl = (targetPage: number) => {
    const params = new URLSearchParams();
    Object.entries(searchParams).forEach(([k, v]) => {
      if (v && k !== "page") params.set(k, v);
    });
    params.set("page", String(targetPage));
    return `${basePath}?${params.toString()}`;
  };

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-4 text-sm text-slate-600">
      <div>
        إجمالي السجلات: <span className="font-bold text-slate-900">{totalCount}</span>{" "}
        — صفحة <span className="font-bold text-slate-900">{page}</span> من{" "}
        <span className="font-bold text-slate-900">{totalPages}</span>
      </div>

      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link href={buildUrl(page - 1)} className="btn-secondary px-3 py-1.5 text-xs">
            السابق
          </Link>
        ) : (
          <span className="btn-secondary cursor-not-allowed px-3 py-1.5 text-xs opacity-40">
            السابق
          </span>
        )}

        {page < totalPages ? (
          <Link href={buildUrl(page + 1)} className="btn-secondary px-3 py-1.5 text-xs">
            التالي
          </Link>
        ) : (
          <span className="btn-secondary cursor-not-allowed px-3 py-1.5 text-xs opacity-40">
            التالي
          </span>
        )}
      </div>
    </div>
  );
}
