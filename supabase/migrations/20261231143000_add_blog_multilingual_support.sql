-- Add explicit language and translation-group metadata to editorial articles.
alter table public.blog_posts
  add column if not exists language_code text not null default 'en',
  add column if not exists translation_group_id uuid;

-- Existing articles are English originals and each starts its own translation group.
update public.blog_posts
set translation_group_id = id
where translation_group_id is null;

-- Preserve the existing Hindi and Punjabi articles that were previously inferred from their slugs.
update public.blog_posts
set language_code = 'hi'
where slug like 'hi-%';

update public.blog_posts
set language_code = 'pa'
where slug like 'pa-%';

alter table public.blog_posts
  alter column translation_group_id set not null;

alter table public.blog_posts
  add constraint blog_posts_language_code_check
  check (language_code ~ '^[a-z]{2}(-[A-Z]{2})?$');

create unique index if not exists blog_posts_translation_language_uidx
  on public.blog_posts (translation_group_id, language_code);

create index if not exists blog_posts_published_language_idx
  on public.blog_posts (language_code, published_at desc)
  where status = 'published';

comment on column public.blog_posts.language_code is
  'BCP 47 language tag for the article, for example en, de-DE, fr-FR, ja-JP, or zh-CN.';
comment on column public.blog_posts.translation_group_id is
  'Shared UUID linking equivalent localized versions of one editorial article.';
