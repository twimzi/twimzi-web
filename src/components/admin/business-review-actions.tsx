"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function BusinessReviewActions({ businessId, status }: { businessId: string; status: string | null }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const [decision, setDecision] = useState<"approved" | "rejected" | null>(null);

  function review(next: "approved" | "rejected") {
    if (next === "rejected" && !reason.trim()) {
      setError("Enter a reason so the business owner knows what to correct.");
      return;
    }
    setError("");
    startTransition(async () => {
      const supabase = createSupabaseBrowserClient();
      const { error: reviewError } = await supabase.rpc("admin_review_business", {
        p_business_id: businessId,
        p_decision: next,
        p_reason: next === "rejected" ? reason.trim() : null,
      });
      if (reviewError) {
        setError(reviewError.message);
        return;
      }
      setDecision(next);
      router.refresh();
    });
  }

  if (status !== "pending") return null;
  if (decision) return <p className="text-xs font-semibold text-emerald-700">Review saved: {decision}</p>;

  return <div className="mt-2 min-w-64 space-y-2">
    <textarea value={reason} onChange={event => setReason(event.target.value)} rows={2} placeholder="Rejection reason (required only when rejecting)" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800" />
    {error ? <p role="alert" className="text-xs text-red-600">{error}</p> : null}
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={isPending} onClick={() => review("approved")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"><CheckCircle2 className="h-3.5 w-3.5" /> Approve</button>
      <button type="button" disabled={isPending} onClick={() => review("rejected")} className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"><XCircle className="h-3.5 w-3.5" /> Reject</button>
    </div>
  </div>;
}
