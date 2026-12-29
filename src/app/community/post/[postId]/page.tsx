import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import BusinessPostCard from "@/components/business/business-post-card";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type CommunityPost = {
  id: string;
  business_id: string;
  category_id: string | null;
  category_name?: string | null;
  category_slug?: string | null;
  post_type: string | null;
  title: string | null;
  slug: string | null;
  short_description: string | null;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  is_featured: boolean;
  is_pinned: boolean;
  published_at: string | null;
  created_at: string;
  like_count: number;
  comment_count: number;
  share_count: number;
  save_count: number;
  location_city?: string | null;
  location_state?: string | null;
  location_country?: string | null;
  business_name: string;
  business_slug: string | null;
  imageUrl?: string | null;
  imageUrls?: string[];
};

type PostComment = {
  id: string;
  comment: string;
  created_at: string;
  is_pinned: boolean;
  like_count: number;
  reply_count: number;
};

type PageProps = { params: Promise<{ postId: string }> };

async function getPost(postId: string): Promise<CommunityPost | null> {
  const supabase = await createSupabaseServerClient();
  let post: CommunityPost | undefined;
  let offset = 0;
  while (!post) {
    const { data, error } = await supabase.rpc("get_public_community_posts_with_location", {
      p_search: null,
      p_limit: 100,
      p_offset: offset,
    });
    if (error || !data) return null;
    const posts = data as CommunityPost[];
    post = posts.find((item) => item.id === postId);
    if (post || posts.length < 100) break;
    offset += 100;
  }
  if (!post) return null;

  const { data: links } = await supabase
    .from("business_post_media")
    .select("media_id, sort_order")
    .eq("post_id", postId)
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  const mediaIds = [...new Set((links ?? []).map((item) => item.media_id).filter((id): id is string => Boolean(id)))];
  const { data: media } = mediaIds.length
    ? await supabase.from("media").select("id, object_path, mime_type, is_public").in("id", mediaIds).eq("is_public", true)
    : { data: [] };
  const mediaById = new Map((media ?? []).map((item) => [item.id, item]));
  const imageUrls = (links ?? []).flatMap((link) => {
    const item = mediaById.get(link.media_id);
    return item?.object_path && item.mime_type?.startsWith("image/")
      ? [`https://twimzi-media.twimziofficial.workers.dev/media/${item.object_path}`]
      : [];
  });

  return { ...post, imageUrl: imageUrls[0] ?? null, imageUrls };
}

async function getComments(postId: string): Promise<PostComment[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_public_business_post_comments", {
    p_post_id: postId,
    p_limit: 100,
    p_offset: 0,
  });
  return error || !data ? [] : data as PostComment[];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { postId } = await params;
  const post = await getPost(postId);
  if (!post) return { title: "Post not found | Twimzi", robots: { index: false, follow: false } };
  const title = post.title?.trim() || `Update from ${post.business_name}`;
  const description = (post.short_description || post.description || `A public update from ${post.business_name} on Twimzi.`).slice(0, 160);
  return {
    title: `${title} | Twimzi Community`,
    description,
    alternates: { canonical: `/community/post/${post.id}` },
    openGraph: { type: "article", title, description, images: post.imageUrls?.[0] ? [post.imageUrls[0]] : [] },
  };
}

export default async function CommunityPostDetailPage({ params }: PageProps) {
  const { postId } = await params;
  const post = await getPost(postId);
  if (!post) notFound();
  const comments = await getComments(post.id);
  const businessHref = post.business_slug ? `/businesses/${post.business_slug}` : `/businesses/${post.business_id}`;
  const location = [post.location_city, post.location_state, post.location_country].filter(Boolean).join(", ");

  return (
    <main className="min-h-screen bg-[#F7F8FC] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <Link href={`/community#community-post-${post.id}`} className="mb-6 inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-teal-200 hover:text-teal-700">
          <span aria-hidden="true">←</span> Back to community
        </Link>
        <article className="twimzi-unified-card overflow-hidden bg-white">
          <header className="twimzi-unified-card-body border-b border-slate-100">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700">Community post</p>
            <h1 className="mt-2 text-[clamp(1.75rem,3vw,2rem)] font-bold leading-tight tracking-tight text-[#020D3A]">{post.title || "Business update"}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
              <Link href={businessHref} className="font-semibold text-teal-700 hover:underline">{post.business_name}</Link>
              <time dateTime={post.published_at || post.created_at}>{new Date(post.published_at || post.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</time>
              {location ? <span>{location}</span> : null}
              {post.category_name ? <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold">{post.category_name}</span> : post.category_id ? <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold">Category</span> : null}
              {post.post_type ? <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize">{post.post_type}</span> : null}
              {post.is_pinned ? <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700">Pinned</span> : null}
              {post.is_featured ? <span className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700">Featured</span> : null}
            </div>
          </header>
          <div className="twimzi-unified-card-body">
            <BusinessPostCard post={post} isDetail />
          </div>
        </article>
        <section id="comments" className="twimzi-unified-card mt-6 bg-white p-5 sm:p-6">
          <h2 className="text-xl font-bold text-[#020D3A]">Comments ({comments.length})</h2>
          {comments.length ? (
            <div className="mt-4 divide-y divide-slate-100">
              {comments.map((comment) => (
                <article key={comment.id} className="py-4 first:pt-0 last:pb-0">
                  <p className="whitespace-pre-line text-[15px] leading-7 text-slate-700">{comment.comment}</p>
                  <time className="mt-2 block text-xs text-slate-400" dateTime={comment.created_at}>{new Date(comment.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</time>
                </article>
              ))}
            </div>
          ) : <p className="mt-3 text-sm text-slate-500">No comments yet.</p>}
        </section>
      </div>
    </main>
  );
}
