"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, RotateCcw, ShieldAlert, XCircle } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type SpamAction = "mark_spam" | "restore" | "approve" | "reject";

export function BusinessSpamActions({ businessId, isSpam }: { businessId: string; isSpam: boolean }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function run(action: SpamAction) {
    if (action === "reject" && !reason.trim()) {
      setError("Enter a rejection reason before rejecting this business.");
      return;
    }

    setError("");
    startTransition(async () => {
      const supabase = createSupabaseBrowserClient();
      const { error: actionError } = await supabase.rpc("admin_set_business_spam", {
        p_business_id: businessId,
        p_action: action,
        p_reason: reason.trim() || null,
      });

      if (actionError) {
        setError(actionError.message);
        return;
      }

      setReason("");
      if (action === "mark_spam") {
        router.push("/admin/businesses?status=spam");
      } else {
        router.refresh();
      }
    });
  }

  return (
    <div className="mt-2 min-w-52 space-y-2">
      <textarea
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        rows={2}
        maxLength={500}
        placeholder={isSpam ? "Reason (required only for rejection)" : "Spam reason (optional)"}
        aria-label={isSpam ? "Moderation reason" : "Spam reason"}
        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800"
      />
      {error ? <p role="alert" className="text-xs text-red-600">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        {isSpam ? (
          <>
            <button type="button" disabled={isPending} onClick={() => run("approve")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
            </button>
            <button type="button" disabled={isPending} onClick={() => run("restore")} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">
              <RotateCcw className="h-3.5 w-3.5" /> Restore to Pending
            </button>
            <button type="button" disabled={isPending} onClick={() => run("reject")} className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
              <XCircle className="h-3.5 w-3.5" /> Reject
            </button>
          </>
        ) : (
          <button type="button" disabled={isPending} onClick={() => run("mark_spam")} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50">
            <ShieldAlert className="h-3.5 w-3.5" /> Mark as Spam
          </button>
        )}
      </div>
    </div>
  );
}
