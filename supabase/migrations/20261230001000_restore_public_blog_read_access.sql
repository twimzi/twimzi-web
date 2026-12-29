-- Restore public access to the full published blog projection.
--
-- Blog listing, article routes and sitemap use public.blog_posts.
-- Editorial location columns were added after the original anonymous
-- column-level grants. Keep the public surface synchronized as new
-- editorial metadata columns are introduced by granting SELECT at table
-- level. The existing RLS policy remains the row-level publication gate.

GRANT SELECT ON TABLE public.blog_posts TO anon, authenticated;
