"use client";

import { useState, useTransition } from "react";

type CategoryOption = { id: string; name: string };

type Props = {
  businessId: string;
  currentCategoryId: string;
  currentCategoryName: string | null;
  categories: CategoryOption[];
  onSave: (formData: FormData) => Promise<void>;
};

export function BusinessCategoryEditor({
  businessId,
  currentCategoryId,
  currentCategoryName,
  categories,
  onSave,
}: Props) {
  const [categoryId, setCategoryId] = useState(currentCategoryId);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function save() {
    setMessage("");
    setError("");
    const formData = new FormData();
    formData.set("business_id", businessId);
    formData.set("category_id", categoryId);
    startTransition(async () => {
      try {
        await onSave(formData);
        setMessage("Saved");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Unable to update category.");
      }
    });
  }

  return (
    <div className="min-w-[210px]">
      <select
        aria-label="Primary business category"
        value={categoryId}
        onChange={(event) => setCategoryId(event.target.value)}
        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-[var(--color-primary)]"
      >
        <option value="">No category selected</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>{category.name}</option>
        ))}
      </select>
      <div className="mt-1.5 flex items-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={pending || categoryId === currentCategoryId}
          className="rounded-md bg-[var(--color-primary)] px-2.5 py-1.5 text-[11px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending ? "Saving…" : "Save"}
        </button>
        <span className="text-[11px] text-slate-500">{message || currentCategoryName || "Uncategorised"}</span>
      </div>
      {error ? <p className="mt-1 max-w-[220px] text-[11px] text-red-600">{error}</p> : null}
    </div>
  );
}
