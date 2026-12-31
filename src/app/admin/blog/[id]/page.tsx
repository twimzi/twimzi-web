import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import BlogCoverUpload from "@/components/blog/blog-cover-upload";
import { EditorialLocationFields } from "@/components/admin/editorial-location-fields";
import { getEditorialLocationFields } from "@/lib/content/editorial-location.mjs";

async function requireSuperAdmin() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data, error } = await supabase.rpc("is_super_admin");
  if (error || data !== true) redirect("/");
  return supabase;
}

async function updateBlogPost(formData: FormData) {
  "use server";
  const id = String(formData.get("id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const excerpt = String(formData.get("excerpt") ?? "").trim();
  const content = String(formData.get("content") ?? "").trim();
  const image = String(formData.get("featured_image_url") ?? "").trim();
  const metaTitle = String(formData.get("meta_title") ?? "").trim();
  const metaDescription = String(formData.get("meta_description") ?? "").trim();
  const status = String(formData.get("status") ?? "draft");
  const languageCode = String(formData.get("language_code") ?? "en");
  const translationGroupId = String(formData.get("translation_group_id") ?? "").trim();

  if (!id || title.length < 5 || title.length > 180 || !slug || excerpt.length < 20 || excerpt.length > 500 || content.length < 50) {
    throw new Error("Please complete all required fields with valid lengths.");
  }
  if (image && !(/^https:\/\//i.test(image) || (image.startsWith("/") && !image.startsWith("//")))) throw new Error("Featured image must be an HTTPS URL or a local site path.");
  if (status !== "draft" && status !== "published") throw new Error("Invalid publication status.");
  if (!/^(en|de-DE|fr-FR|ja-JP|zh-CN|ar|hi|pa)$/.test(languageCode)) throw new Error("Invalid article language.");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(translationGroupId)) throw new Error("Translation group must be a valid UUID.");

  const supabase = await requireSuperAdmin();
  const locationFields = await getEditorialLocationFields(supabase, formData);
  const { data: existingPost, error: lookupError } = await supabase
    .from("blog_posts")
    .select("status, published_at, slug")
    .eq("id", id)
    .maybeSingle();

  if (lookupError) throw new Error(lookupError.message);
  if (!existingPost) notFound();

  const publishedAt = status !== "published"
    ? null
    : existingPost.status === "published" && existingPost.published_at
      ? existingPost.published_at
      : new Date().toISOString();

  const { error } = await supabase.from("blog_posts").update({
    title,
    slug,
    excerpt,
    content,
    featured_image_url: image || null,
    meta_title: metaTitle || null,
    meta_description: metaDescription || null,
    language_code: languageCode,
    translation_group_id: translationGroupId,
    status,
    published_at: publishedAt,
    ...locationFields,
  }).eq("id", id);

  if (error) throw new Error(error.code === "23505" ? "That slug is already used by another article." : error.message);

  revalidatePath("/blog");
  revalidatePath(`/blog/${existingPost.slug}`);
  revalidatePath(`/blog/${slug}`);
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin/blog");
  redirect("/admin/blog?saved=1");
}

export default async function EditBlogPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await requireSuperAdmin();
  const { data: post, error } = await supabase.from("blog_posts").select("*").eq("id", id).maybeSingle();

  if (error) {
    return <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">Could not load this article. Confirm the blog migration has been applied.</div>;
  }
  if (!post) notFound();

  return (
    <div className="mx-auto max-w-4xl pb-12">
      <Link href="/admin/blog" className="text-sm font-bold text-[var(--color-primary)] hover:underline">← Back to Blog Manager</Link>
      <div className="mt-5">
        <p className="text-sm font-semibold text-[var(--color-primary)]">Content & SEO</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Edit blog post</h1>
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">Changes are saved directly to the blog database.</p>
      </div>
      <form action={updateBlogPost} className="mt-8 space-y-5 rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-[var(--shadow-sm)] sm:p-8">
        <input type="hidden" name="id" value={post.id} />
        <div><label htmlFor="title" className="text-sm font-bold">Title *</label><input id="title" name="title" required minLength={5} maxLength={180} defaultValue={post.title} className="mt-2 w-full rounded-xl border border-[var(--color-border)] px-4 py-3 text-sm" /></div>
        <div><label htmlFor="slug" className="text-sm font-bold">Slug *</label><input id="slug" name="slug" required defaultValue={post.slug} className="mt-2 w-full rounded-xl border border-[var(--color-border)] px-4 py-3 text-sm" /></div>
        <div><label htmlFor="excerpt" className="text-sm font-bold">Summary *</label><textarea id="excerpt" name="excerpt" required minLength={20} maxLength={500} rows={3} defaultValue={post.excerpt} className="mt-2 w-full rounded-xl border border-[var(--color-border)] px-4 py-3 text-sm" /></div>
        <div><label htmlFor="content" className="text-sm font-bold">Article content *</label><textarea id="content" name="content" required minLength={50} rows={16} defaultValue={post.content} className="mt-2 w-full rounded-xl border border-[var(--color-border)] px-4 py-3 text-sm leading-6" /><p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">Separate paragraphs with blank lines. Use ## and ### for headings. Add clickable links with [link text](https://example.com), paste a full https:// URL, or use a simple HTML anchor. Unsafe link protocols are disabled.</p></div>
        <div><label className="text-sm font-bold">Cover photo</label><BlogCoverUpload initialValue={post.featured_image_url ?? ""} /></div>
        <div className="grid gap-5 sm:grid-cols-2"><div><label htmlFor="meta_title" className="text-sm font-bold">SEO title</label><input id="meta_title" name="meta_title" maxLength={180} defaultValue={post.meta_title ?? ""} className="mt-2 w-full rounded-xl border border-[var(--color-border)] px-4 py-3 text-sm" /></div><div><label htmlFor="meta_description" className="text-sm font-bold">SEO description</label><textarea id="meta_description" name="meta_description" maxLength={320} rows={3} defaultValue={post.meta_description ?? ""} className="mt-2 w-full rounded-xl border border-[var(--color-border)] px-4 py-3 text-sm" /></div></div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div><label htmlFor="language_code" className="text-sm font-bold">Article language</label><select id="language_code" name="language_code" defaultValue={post.language_code ?? "en"} className="mt-2 w-full rounded-xl border border-[var(--color-border)] bg-white px-4 py-3 text-sm"><option value="en">English</option><option value="de-DE">German</option><option value="fr-FR">French</option><option value="ja-JP">Japanese</option><option value="zh-CN">Chinese (Simplified)</option><option value="ar">Arabic</option><option value="hi">Hindi</option><option value="pa">Punjabi</option></select></div>
          <div><label htmlFor="translation_group_id" className="text-sm font-bold">Translation group UUID</label><input id="translation_group_id" name="translation_group_id" required defaultValue={post.translation_group_id ?? post.id} className="mt-2 w-full rounded-xl border border-[var(--color-border)] px-4 py-3 text-sm" /></div>
        </div>
        <EditorialLocationFields initialCity={post.location_city} initialState={post.location_state} initialCountry={post.location_country} initialCountryCode={post.location_country_code} initialAdmin1Id={post.location_admin1_id} initialCityGeonameId={post.location_city_geoname_id} />
        <div><label htmlFor="status" className="text-sm font-bold">Status</label><select id="status" name="status" defaultValue={post.status} className="mt-2 w-full rounded-xl border border-[var(--color-border)] bg-white px-4 py-3 text-sm"><option value="draft">Draft</option><option value="published">Published</option></select></div>
        <div className="flex flex-wrap gap-3"><button type="submit" className="rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-bold text-white">Save changes</button><Link href="/admin/blog" className="rounded-xl border border-[var(--color-border)] px-5 py-3 text-sm font-bold">Cancel</Link></div>
      </form>
    </div>
  );
}
