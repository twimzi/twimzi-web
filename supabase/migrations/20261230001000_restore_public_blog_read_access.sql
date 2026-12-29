-- Restore anonymous access to the complete public editorial projection.
--
-- The public blog listing, article route and sitemap all read blog_posts.
-- Earlier security hardening intentionally narrowed anonymous access to
-- selected columns, but editorial geography was added afterwards. The
-- public pages now select those columns too, causing PostgREST to reject
-- their entire select statement when the new columns are not granted.
--
-- Keep the existing RLS policy ("Public can read published blog posts")
-- as the row-level boundary. Grant SELECT at table level so newly added
-- public editorial columns do not silently break the shared source of truth.
-- This grants no write capability and does not expose drafts because RLS
-- continues to require published_at <= now() and status = 'published'.

GRANT SELECT ON TABLE public.blog_posts TO anon, authenticated;
