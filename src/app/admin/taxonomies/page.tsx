import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type TaxonomyType = "business" | "product" | "service" | "offer" | "business_type";
type Item = {
  id: string;
  parent_id: string | null;
  code: string | null;
  name: string;
  slug: string | null;
  description: string | null;
  icon_name: string | null;
  sort_order: number;
  is_active: boolean;
  is_featured: boolean;
  seo_title: string | null;
  seo_description: string | null;
  usage_count: number;
};
type Params = { type?: string; q?: string; page?: string };

const TYPES: { id: TaxonomyType; label: string; detail: string }[] = [
  { id: "business", label: "Business categories", detail: "Business directory, registration and business profiles" },
  { id: "business_type", label: "Business types", detail: "Manufacturer, retailer, distributor, service provider and more" },
  { id: "product", label: "Product categories", detail: "Dedicated product catalogue taxonomy with multi-level hierarchy" },
  { id: "service", label: "Service categories", detail: "Service catalogue and service discovery" },
  { id: "offer", label: "Offer categories", detail: "Offer and promotion classification" },
];

function validType(value: string | undefined): TaxonomyType {
  return TYPES.some((item) => item.id === value) ? (value as TaxonomyType) : "business";
}
function slugify(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
async function requireAdmin() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data, error } = await supabase.rpc("is_super_admin");
  if (error || data !== true) redirect("/");
  return supabase;
}
function revalidateTaxonomy(type: TaxonomyType) {
  revalidatePath("/admin/taxonomies");
  revalidatePath("/admin/categories");
  revalidatePath("/admin/businesses");
  revalidatePath("/add-business");
  revalidatePath("/products");
  revalidatePath("/services");
  revalidatePath("/offers");
  revalidatePath("/sitemap.xml");
  if (type === "product") revalidatePath("/products");
}
async function saveTaxonomy(formData: FormData) {
  "use server";
  const type = validType(String(formData.get("type") ?? ""));
  const id = String(formData.get("id") ?? "").trim() || null;
  const name = String(formData.get("name") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();
  const suppliedSlug = String(formData.get("slug") ?? "").trim();
  const sort = Number(String(formData.get("sort_order") ?? "0"));
  if (!name) throw new Error("Name is required.");
  if (type !== "product" && !code) throw new Error("Code is required.");
  if (!Number.isSafeInteger(sort) || sort < 0) throw new Error("Sort order must be a non-negative integer.");
  const supabase = await requireAdmin();
  const { error } = await supabase.rpc("admin_save_taxonomy", {
    p_type: type,
    p_id: id,
    p_parent_id: String(formData.get("parent_id") ?? "").trim() || null,
    p_code: code || null,
    p_name: name,
    p_slug: suppliedSlug || slugify(name),
    p_description: String(formData.get("description") ?? "").trim() || null,
    p_icon_name: String(formData.get("icon_name") ?? "").trim() || null,
    p_sort_order: sort,
    p_is_active: formData.get("is_active") === "on",
    p_is_featured: formData.get("is_featured") === "on",
    p_seo_title: String(formData.get("seo_title") ?? "").trim() || null,
    p_seo_description: String(formData.get("seo_description") ?? "").trim() || null,
  });
  if (error) throw new Error(error.message);
  revalidateTaxonomy(type);
}
async function deleteTaxonomy(formData: FormData) {
  "use server";
  const type = validType(String(formData.get("type") ?? ""));
  const id = String(formData.get("id") ?? "").trim();
  if (!id) throw new Error("Record ID is required.");
  const supabase = await requireAdmin();
  const { error } = await supabase.rpc("admin_delete_taxonomy", { p_type: type, p_id: id });
  if (error) throw new Error(error.message);
  revalidateTaxonomy(type);
}
function Stat({ label, value }: { label: string; value: number }) {
  return <div className="rounded-xl border border-[var(--color-border)] bg-white p-4"><p className="text-xs font-semibold text-[var(--color-text-muted)]">{label}</p><p className="mt-1 text-2xl font-extrabold">{value.toLocaleString("en-IN")}</p></div>;
}

export default async function TaxonomyManager({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const type = validType(params.type);
  const search = params.q?.trim() ?? "";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const supabase = await requireAdmin();
  const { data, error } = await supabase.rpc("admin_list_taxonomy", {
    p_type: type, p_search: search || null, p_limit: 101, p_offset: (page - 1) * 100,
  });
  const fetched = (data ?? []) as Item[];
  const hasNext = fetched.length > 100;
  const items = hasNext ? fetched.slice(0, 100) : fetched;
  const { data: parentData } = await supabase.rpc("admin_list_taxonomy", {
    p_type: type, p_search: null, p_limit: 500, p_offset: 0,
  });
  const parents = ((parentData ?? []) as Item[]).filter((item) => item.is_active);
  const active = items.filter((item) => item.is_active).length;
  const featured = items.filter((item) => item.is_featured).length;
  const used = items.filter((item) => item.usage_count > 0).length;
  const selected = TYPES.find((item) => item.id === type)!;

  return <div className="pb-12">
    <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
      <div>
        <Link href="/admin/dashboard" className="text-sm font-semibold text-[var(--color-primary)]">← Super Admin</Link>
        <p className="mt-5 text-sm font-semibold text-[var(--color-primary)]">Platform Configuration</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Category & Type Management</h1>
        <p className="mt-2 max-w-3xl text-sm text-[var(--color-text-muted)]">Manage the master taxonomy used by business registration, product catalogues, services, offers and discovery.</p>
      </div>
      <form method="get" className="flex gap-2">
        <input type="hidden" name="type" value={type}/>
        <input name="q" defaultValue={search} placeholder="Search name, code or slug" className="w-full min-w-0 rounded-xl border border-[var(--color-border)] bg-white px-4 py-2.5 text-sm sm:w-72"/>
        <button className="rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-white">Search</button>
      </form>
    </div>

    <div className="mt-7 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
      {TYPES.map((item) => <Link key={item.id} href={`/admin/taxonomies?type=${item.id}`} className={`rounded-xl border p-4 transition ${type === item.id ? "border-teal-600 bg-teal-50 shadow-sm" : "border-[var(--color-border)] bg-white hover:border-teal-300"}`}>
        <p className="text-sm font-extrabold">{item.label}</p><p className="mt-1 text-xs text-[var(--color-text-muted)]">{item.detail}</p>
      </Link>)}
    </div>

    {error ? <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Unable to load this taxonomy: {error.message}</div> : <>
      <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Shown on this page" value={items.length}/>
        <Stat label="Active" value={active}/>
        <Stat label="Featured" value={featured}/>
        <Stat label="Currently used" value={used}/>
      </div>

      <section className="mt-7 rounded-2xl border border-[var(--color-border)] bg-white p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="text-lg font-extrabold">Add {selected.label.replace(/s$/, "")}</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">{selected.detail}. Parent selection creates nested categories.</p>
        </div>
        <form action={saveTaxonomy} className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <input type="hidden" name="type" value={type}/>
          <label className="text-xs font-bold text-slate-600">Name *<input name="name" required maxLength={120} placeholder="Category or type name" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"/></label>
          <label className="text-xs font-bold text-slate-600">Code {type === "product" ? "(optional)" : "*"}<input name="code" required={type !== "product"} maxLength={80} placeholder="UNIQUE_CODE" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"/></label>
          <label className="text-xs font-bold text-slate-600">Parent category<select name="parent_id" defaultValue="" disabled={type === "business_type"} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal"><option value="">Top level</option>{parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label className="text-xs font-bold text-slate-600">URL slug<input name="slug" placeholder="Auto-generated" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"/></label>
          <label className="text-xs font-bold text-slate-600">Icon name<input name="icon_name" placeholder="e.g. factory" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"/></label>
          <label className="text-xs font-bold text-slate-600">Sort order<input name="sort_order" type="number" min="0" step="1" defaultValue="0" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"/></label>
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"><input type="checkbox" name="is_active" defaultChecked/> Active</label>
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm" hidden={type === "business_type"}><input type="checkbox" name="is_featured"/> Featured</label>
          <label className="text-xs font-bold text-slate-600 md:col-span-2 xl:col-span-4">Description<textarea name="description" rows={2} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"/></label>
          <label className="text-xs font-bold text-slate-600">SEO title<input name="seo_title" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"/></label>
          <label className="text-xs font-bold text-slate-600">SEO description<input name="seo_description" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"/></label>
          <div className="flex items-end"><button className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-700">Add to {selected.label}</button></div>
        </form>
      </section>

      <section className="mt-7 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-white">
        <div className="flex flex-col gap-2 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="font-extrabold">{selected.label}</h2><p className="text-xs text-[var(--color-text-muted)]">Edit details, reorder, activate or deactivate. Deletion is blocked while records are assigned.</p></div>
          <span className="text-xs font-semibold text-slate-500">Page {page} · {items.length} records</span>
        </div>
        {items.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No records found. Add the first one above.</p> :
          <div className="divide-y divide-slate-100">{items.map((item) => <details key={item.id} className="group p-4 sm:p-5">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3">
              <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{item.name}</span><span className="mt-0.5 block text-xs text-slate-500">{item.code || item.slug || "No code"} · {item.usage_count.toLocaleString("en-IN")} assigned</span></span>
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${item.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{item.is_active ? "Active" : "Inactive"}</span>
              {item.is_featured && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">Featured</span>}
              <span className="text-xs text-slate-400 group-open:rotate-180">⌄</span>
            </summary>
            <form action={saveTaxonomy} className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 md:grid-cols-2 xl:grid-cols-4">
              <input type="hidden" name="type" value={type}/><input type="hidden" name="id" value={item.id}/>
              <label className="text-xs font-bold text-slate-600">Name *<input name="name" required defaultValue={item.name} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal"/></label>
              <label className="text-xs font-bold text-slate-600">Code<input name="code" required={type !== "product"} defaultValue={item.code ?? ""} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal"/></label>
              <label className="text-xs font-bold text-slate-600">Parent<select name="parent_id" defaultValue={item.parent_id ?? ""} disabled={type === "business_type"} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal"><option value="">Top level</option>{parents.filter((p) => p.id !== item.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
              <label className="text-xs font-bold text-slate-600">Slug<input name="slug" defaultValue={item.slug ?? ""} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal"/></label>
              <label className="text-xs font-bold text-slate-600">Icon name<input name="icon_name" defaultValue={item.icon_name ?? ""} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal"/></label>
              <label className="text-xs font-bold text-slate-600">Sort order<input name="sort_order" type="number" min="0" defaultValue={item.sort_order} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal"/></label>
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><input type="checkbox" name="is_active" defaultChecked={item.is_active}/> Active</label>
              <label hidden={type === "business_type"} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><input type="checkbox" name="is_featured" defaultChecked={item.is_featured}/> Featured</label>
              <label className="text-xs font-bold text-slate-600 md:col-span-2 xl:col-span-4">Description<textarea name="description" rows={2} defaultValue={item.description ?? ""} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal"/></label>
              <label className="text-xs font-bold text-slate-600">SEO title<input name="seo_title" defaultValue={item.seo_title ?? ""} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal"/></label>
              <label className="text-xs font-bold text-slate-600">SEO description<input name="seo_description" defaultValue={item.seo_description ?? ""} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal"/></label>
              <div className="flex flex-wrap items-end gap-2 xl:col-span-2"><button className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-bold text-white">Save changes</button><span className="self-center text-xs text-slate-500">Assigned to {item.usage_count.toLocaleString("en-IN")} records</span></div>
            </form>
            <form action={deleteTaxonomy} className="mt-2 flex justify-end"><input type="hidden" name="type" value={type}/><input type="hidden" name="id" value={item.id}/><button className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50">Delete (only when unused)</button></form>
          </details>)}</div>}
        <div className="flex justify-between border-t border-slate-100 p-4">
          {page > 1 ? <Link className="rounded-lg border px-3 py-2 text-sm font-semibold" href={`/admin/taxonomies?type=${type}&page=${page-1}&q=${encodeURIComponent(search)}`}>← Previous</Link> : <span/>}
          {hasNext ? <Link className="rounded-lg border px-3 py-2 text-sm font-semibold" href={`/admin/taxonomies?type=${type}&page=${page+1}&q=${encodeURIComponent(search)}`}>Next →</Link> : <span/>}
        </div>
      </section>
    </>}
  </div>;
}
