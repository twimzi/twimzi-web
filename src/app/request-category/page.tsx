import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function submitRequest(formData: FormData) {
  "use server";
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/request-category");
  const { error } = await supabase.rpc("submit_category_request", {
    p_business_name: String(formData.get("business_name") || "").trim(),
    p_requested_category: String(formData.get("requested_category") || "").trim(),
    p_website_url: String(formData.get("website_url") || "").trim() || null,
    p_business_description: String(formData.get("business_description") || "").trim() || null,
    p_suggested_parent_id: String(formData.get("parent_id") || "").trim() || null,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/category-requests");
  redirect("/request-category?submitted=1");
}

export default async function RequestCategoryPage({searchParams}:{searchParams:Promise<{submitted?:string}>}) {
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: categories } = await supabase.rpc("search_category_taxonomy", {p_query:null,p_limit:250});
  return <main className="mx-auto max-w-3xl px-4 py-12">
    <Link href="/add-business" className="text-sm font-semibold text-[var(--color-primary)]">← Back to business registration</Link>
    <div className="mt-7 rounded-3xl border border-[var(--color-border)] bg-white p-6 shadow-sm sm:p-9">
      <p className="text-sm font-bold uppercase tracking-wider text-[var(--color-primary)]">Twimzi category directory</p>
      <h1 className="mt-2 text-3xl font-extrabold">Suggest a business category</h1>
      <p className="mt-3 text-sm leading-6 text-[var(--color-text-muted)]">Can&apos;t find a category that accurately describes your business? Tell us what you do. Our team will review your suggestion and add or map it to the right category.</p>
      {params.submitted === "1" ? <div role="status" className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">Your category suggestion has been submitted. Our team will review it. You can continue using the closest available category in the meantime.</div> : null}
      {!user ? <div className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">Please <Link className="font-bold underline" href="/login?next=/request-category">sign in</Link> to submit a category suggestion.</div> : <form action={submitRequest} className="mt-7 grid gap-5">
        <div><label className="mb-2 block text-sm font-semibold" htmlFor="business_name">Business name *</label><input id="business_name" name="business_name" required minLength={2} maxLength={160} className="min-h-12 w-full rounded-xl border border-[var(--color-border)] px-4 text-sm" placeholder="Your registered or trading name"/></div>
        <div><label className="mb-2 block text-sm font-semibold" htmlFor="website_url">Business website</label><input id="website_url" name="website_url" type="url" maxLength={500} className="min-h-12 w-full rounded-xl border border-[var(--color-border)] px-4 text-sm" placeholder="https://example.com"/></div>
        <div><label className="mb-2 block text-sm font-semibold" htmlFor="requested_category">What category should we add? *</label><input id="requested_category" name="requested_category" required minLength={2} maxLength={120} className="min-h-12 w-full rounded-xl border border-[var(--color-border)] px-4 text-sm" placeholder="e.g. Industrial Automation & Control Systems"/></div>
        <div><label className="mb-2 block text-sm font-semibold" htmlFor="parent_id">Closest existing industry (optional)</label><select id="parent_id" name="parent_id" defaultValue="" className="min-h-12 w-full rounded-xl border border-[var(--color-border)] bg-white px-4 text-sm"><option value="">Not sure</option>{(categories||[]).filter((c:{parent_id:string|null})=>!c.parent_id).map((c:{id:string;category_name:string})=><option key={c.id} value={c.id}>{c.category_name}</option>)}</select></div>
        <div><label className="mb-2 block text-sm font-semibold" htmlFor="business_description">What products or services do you provide?</label><textarea id="business_description" name="business_description" rows={5} maxLength={2000} className="w-full rounded-xl border border-[var(--color-border)] px-4 py-3 text-sm" placeholder="Describe your business, products, services and customers."/></div>
        <button type="submit" className="min-h-12 rounded-xl bg-[var(--color-primary)] px-6 text-sm font-bold text-white hover:opacity-90">Submit category suggestion</button>
      </form>}
    </div>
  </main>;
}
