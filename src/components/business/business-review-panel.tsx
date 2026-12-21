"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock3, Send, XCircle } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Props = {
  businessId: string;
  status: string | null;
  submittedAt?: string | null;
  reviewReason?: string | null;
};

export function BusinessReviewPanel({ businessId, status, submittedAt, reviewReason }: Props) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const normalized = (status ?? "draft").toLowerCase();

  function submit() {
    setError("");
    startTransition(async () => {
      const supabase = createSupabaseBrowserClient();
      const { error: submitError } = await supabase.rpc("submit_business_for_review", { p_business_id: businessId });
      if (submitError) {
        setError(submitError.message);
        return;
      }
      router.refresh();
    });
  }

  if (normalized === "approved") {
    return <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
      <div className="flex items-center gap-2 font-semibold text-emerald-800"><CheckCircle2 className="h-5 w-5" /> Listing approved</div>
      <p className="mt-1 text-sm text-emerald-700">Your business listing is approved and can be viewed publicly.</p>
    </div>;
  }

  if (normalized === "pending") {
    return <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
      <div className="flex items-center gap-2 font-semibold text-amber-900"><Clock3 className="h-5 w-5" /> Your listing is under review</div>
      <p className="mt-1 text-sm text-amber-800">Approval may take up to 24 hours. We’ll notify you when the review is completed.</p>
      {submittedAt ? <p className="mt-2 text-xs text-amber-700">Submitted {new Date(submittedAt).toLocaleString("en-IN")}</p> : null}
    </div>;
  }

  return <div className="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-sm">
    <div className="flex items-start gap-3">
      {normalized === "rejected" ? <XCircle className="mt-0.5 h-5 w-5 text-red-600" /> : <Send className="mt-0.5 h-5 w-5 text-[var(--color-primary)]" />}
      <div className="min-w-0 flex-1">
        <h2 className="font-bold text-[var(--color-text)]">{normalized === "rejected" ? "Changes requested" : "Ready to publish your business?"}</h2>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{normalized === "rejected" ? "Please update your profile using the review feedback, then submit it again." : "When your profile is complete, submit it to Twimzi for review. Approval may take up to 24 hours."}</p>
        {reviewReason ? <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800"><strong>Review reason:</strong> {reviewReason}</p> : null}
        {error ? <p role="alert" className="mt-3 text-sm text-red-600">{error}</p> : null}
        <button type="button" onClick={submit} disabled={isPending} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-semibold text-white hover:bg-[var(--color-primary-dark)] disabled:cursor-not-allowed disabled:opacity-60">
          <Send className="h-4 w-4" /> {isPending ? "Submitting…" : "Submit for Approval"}
        </button>
      </div>
    </div>
  </div>;
}
