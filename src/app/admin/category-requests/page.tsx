import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function requireAdmin() {
  const supabase = await createSupabaseServerClient();
  const {data:{user}} = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const {data:admin} = await supabase.rpc("is_super_admin");
  if (admin !== true) redirect("/");
  return supabase;
}

async function reviewRequest(formData: FormData) {
  "use server";
  const supabase = await requireAdmin();
  const {error} = await supabase.rpc("admin_review_category_request", {
    p_request_id: String(formData.get("request_id") || ""),
    p_decision: String(formData.get("decision") || ""),
    p_category_name: String(formData.get("category_name") || "").trim() || null,
    p_category_code: String(formData.get("category_code") || "").trim() || null,
    p_parent_id: String(formData.get("parent_id") || "").trim() || null,
    p_admin_note: String(formData.get("admin_note") || "").trim() || null,
    p_existing_category_id: String(formData.get("existing_category_id") || "").trim() || null,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/category-requests");
  revalidatePath("/admin/categories");
}

export default async function AdminCategoryRequests() {
  const supabase = await requireAdmin();
  const [{data:requests,error},{data:categories}] = await Promise.all([
    supabase.rpc("admin_list_category_requests",{p_status:"pending",p_limit:100,p_offset:0}),
    supabase.rpc("search_category_taxonomy",{p_query:null,p_limit:250})
  ]);
  return <div className="pb-12">
    <p className="text-sm font-semibold text-[var(--color-primary)]">Taxonomy governance</p>
    <h1 className="mt-1 text-3xl font-extrabold">Category requests</h1>
    <p className="mt-2 text-sm text-[var(--color-text-muted)]">Review missing-category suggestions. Approve by creating a new category or mapping the request to an existing category to prevent duplicates.</p>
    {error ? <div className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error.message}</div> : null}
    <div className="mt-7 grid gap-5">
      {(requests||[]).length===0 ? <div className="rounded-2xl border border-[var(--color-border)] bg-white p-8 text-center text-sm text-[var(--color-text-muted)]">No pending category requests.</div> : (requests||[]).map((r:{id:string;business_name:string;website_url:string|null;requested_category:string;business_description:string|null;suggested_parent_id:string|null;created_at:string})=><article key={r.id} className="rounded-2xl border border-[var(--color-border)] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-extrabold">{r.requested_category}</h2><p className="mt-1 text-sm text-[var(--color-text-muted)]">Requested for {r.business_name} · {new Date(r.created_at).toLocaleDateString("en-IN")}</p>{r.website_url?<a href={r.website_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-semibold text-[var(--color-primary)] underline">{r.website_url}</a>:null}</div><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">Pending</span></div>
        {r.business_description?<p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-[var(--color-text-secondary)]">{r.business_description}</p>:null}
        <form action={reviewRequest} className="mt-5 grid gap-3 rounded-xl bg-[var(--color-secondary)] p-4 md:grid-cols-2">
          <input type="hidden" name="request_id" value={r.id}/>
          <div className="md:col-span-2"><label className="mb-1 block text-xs font-bold">Map to an existing category (optional)</label><select name="existing_category_id" defaultValue="" className="min-h-11 w-full rounded-lg border border-[var(--color-border)] bg-white px-3 text-sm"><option value="">Create a new category instead</option>{(categories||[]).map((c:{id:string;category_name:string;category_code:string})=><option key={c.id} value={c.id}>{c.category_name} ({c.category_code})</option>)}</select></div>
          <div><label className="mb-1 block text-xs font-bold">New category name</label><input name="category_name" defaultValue={r.requested_category} maxLength={120} className="min-h-11 w-full rounded-lg border border-[var(--color-border)] bg-white px-3 text-sm"/></div>
          <div><label className="mb-1 block text-xs font-bold">Unique category code</label><input name="category_code" defaultValue={r.requested_category.toUpperCase().replace(/[^A-Z0-9]+/g,"_").replace(/^_|_$/g,"").slice(0,60)} maxLength={60} className="min-h-11 w-full rounded-lg border border-[var(--color-border)] bg-white px-3 text-sm"/></div>
          <div><label className="mb-1 block text-xs font-bold">Parent industry (optional)</label><select name="parent_id" defaultValue={r.suggested_parent_id||""} className="min-h-11 w-full rounded-lg border border-[var(--color-border)] bg-white px-3 text-sm"><option value="">Root category</option>{(categories||[]).filter((c:{parent_id:string|null})=>!c.parent_id).map((c:{id:string;category_name:string})=><option key={c.id} value={c.id}>{c.category_name}</option>)}</select></div>
          <div><label className="mb-1 block text-xs font-bold">Admin note</label><input name="admin_note" maxLength={1000} className="min-h-11 w-full rounded-lg border border-[var(--color-border)] bg-white px-3 text-sm" placeholder="Optional review note"/></div>
          <div className="flex flex-wrap gap-2 md:col-span-2"><button name="decision" value="approve" className="rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-white">Approve / map category</button><button name="decision" value="duplicate" className="rounded-lg border border-amber-300 bg-white px-4 py-2.5 text-sm font-bold text-amber-800">Mark duplicate</button><button name="decision" value="reject" className="rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-bold text-red-700">Reject</button></div>
        </form>
      </article>)}
    </div>
  </div>;
}
