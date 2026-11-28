"use client";

import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";

interface BackButtonProps {
  fallbackHref: string;
  label?: string;
}

export default function BackButton({
  fallbackHref,
  label = "العودة للسابقة",
}: BackButtonProps) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      className="btn-secondary no-print"
    >
      <ArrowRight className="h-4 w-4" />
      <span>{label}</span>
    </button>
  );
}
