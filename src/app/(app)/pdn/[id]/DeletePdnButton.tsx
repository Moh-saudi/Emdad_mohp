"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deletePdnAction } from "../actions";

export default function DeletePdnButton({ pdnId }: { pdnId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleDelete = () => {
    if (!confirm("هل أنت متأكد من حذف إذن التسليم؟ لا يمكن التراجع عن هذا الإجراء.")) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await deletePdnAction(pdnId);
      if (res?.error) setError(res.error);
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleDelete}
        disabled={isPending}
        className="btn-danger"
      >
        <Trash2 className="h-4 w-4" />
        <span>{isPending ? "جاري الحذف..." : "حذف"}</span>
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
