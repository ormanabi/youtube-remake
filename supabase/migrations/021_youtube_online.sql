-- 021_youtube_online.sql
-- Serverless cloud mode (Supabase Storage buckets + direct video ready RPC),
-- channel Community posts & polls, Live streaming & Live Chat, and switching
-- every feature flag (except maintenance) on for everyone out of the box.
-- Safe to run more than once.

-- 0. Verified channel badge (set by the platform owner)
alter table public.channels add column if not exists verified boolean not null default false;

-- 1. Supabase Storage buckets (videos + thumbnails) ------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'videos',
  'videos',
  false,
  null,
  array['video/mp4', 'video/quicktime', 'video/webm', 'video/x-matroska']
)
on conflict (id) do update
  set public = excluded.public,
      allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'thumbnails',
  'thumbnails',
  true,
  4194304,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Policies for the private `videos` bucket:
--   Folder layout: <owner_id>/<video_id>/source.<ext>
drop policy if exists "videos: playable or owned files can be read" on storage.objects;
create policy "videos: playable or owned files can be read"
  on storage.objects
  for select
  to anon, authenticated
  using (
    bucket_id = 'videos'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1
          from public.videos v
         where v.id::text = (storage.foldername(name))[2]
           and v.status = 'ready'
           and v.visibility in ('public', 'unlisted')
      )
    )
  );

drop policy if exists "videos: owners can upload" on storage.objects;
create policy "videos: owners can upload"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'videos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "videos: owners can replace" on storage.objects;
create policy "videos: owners can replace"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'videos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'videos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "videos: owners can delete" on storage.objects;
create policy "videos: owners can delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'videos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Policies for the public `thumbnails` bucket (video stills, custom thumbnails, community images):
drop policy if exists "thumbnails: owners can list" on storage.objects;
create policy "thumbnails: owners can list"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'thumbnails'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "thumbnails: owners can upload" on storage.objects;
create policy "thumbnails: owners can upload"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'thumbnails'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "thumbnails: owners can replace" on storage.objects;
create policy "thumbnails: owners can replace"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'thumbnails'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'thumbnails'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "thumbnails: owners can delete" on storage.objects;
create policy "thumbnails: owners can delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'thumbnails'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- 2. Direct Supabase Storage upload completion RPC -------------------------------------

create or replace function public.complete_direct_upload(
  video_id uuid,
  title text,
  description text,
  visibility text,
  duration_s numeric default null,
  width int default null,
  height int default null,
  thumbnail_url text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v public.videos;
  clean_title text := trim(both from coalesce(complete_direct_upload.title, ''));
  clean_desc text := coalesce(complete_direct_upload.description, '');
  ext text;
  direct_key text;
  rend jsonb;
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = 'P0001';
  end if;
  if not public.upload_flag_on(me) then
    raise exception 'upload_off' using errcode = 'P0001';
  end if;

  select * into v
    from public.videos
   where id = complete_direct_upload.video_id
     and owner_id = me
   for update;

  if v.id is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if v.status = 'ready' then
    return 'ready';
  end if;
  if v.status not in ('uploading', 'uploaded') then
    raise exception 'not_uploading' using errcode = 'P0001';
  end if;

  if char_length(clean_title) not between 1 and 100 then
    raise exception 'title_invalid' using errcode = 'P0001';
  end if;
  if char_length(clean_desc) > 5000 then
    raise exception 'description_too_long' using errcode = 'P0001';
  end if;
  if complete_direct_upload.visibility not in ('private', 'unlisted', 'public') then
    raise exception 'bad_visibility' using errcode = 'P0001';
  end if;

  ext := coalesce(public.video_extension_for(v.source_mime), 'mp4');
  direct_key := 'direct/' || me::text || '/' || v.id::text || '/source.' || ext;

  if complete_direct_upload.width is not null and complete_direct_upload.height is not null and complete_direct_upload.height > 0 then
    rend := jsonb_build_array(
      jsonb_build_object(
        'name', complete_direct_upload.height::text || 'p',
        'width', complete_direct_upload.width,
        'height', complete_direct_upload.height
      )
    );
  else
    rend := '[]'::jsonb;
  end if;

  update public.videos
     set title = clean_title,
         description = clean_desc,
         visibility = complete_direct_upload.visibility,
         hls_key = direct_key,
         duration_s = case when complete_direct_upload.duration_s > 0 then complete_direct_upload.duration_s else v.duration_s end,
         width = case when complete_direct_upload.width > 0 then complete_direct_upload.width else v.width end,
         height = case when complete_direct_upload.height > 0 then complete_direct_upload.height else v.height end,
         thumbnail_url = coalesce(complete_direct_upload.thumbnail_url, v.thumbnail_url),
         renditions = rend,
         status = 'ready',
         error = null
   where id = v.id;

  return 'ready';
end;
$$;

revoke execute on function public.complete_direct_upload(uuid, text, text, text, numeric, int, int, text) from public;
grant execute on function public.complete_direct_upload(uuid, text, text, text, numeric, int, int, text) to authenticated;

-- 3. Channel Community posts, likes & polls --------------------------------------------

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  body text not null default '',
  image_url text,
  poll_options jsonb not null default '[]'::jsonb,
  like_count int not null default 0,
  created_at timestamptz not null default now(),
  constraint community_posts_body_len check (char_length(body) <= 3000),
  constraint community_posts_image_https check (image_url is null or image_url ~ '^https://'),
  constraint community_posts_poll_array check (jsonb_typeof(poll_options) = 'array' and jsonb_array_length(poll_options) <= 4),
  constraint community_posts_like_nonneg check (like_count >= 0)
);

create index if not exists community_posts_channel_created_idx
  on public.community_posts (channel_id, created_at desc);

alter table public.community_posts enable row level security;

drop policy if exists "community_posts: readable by everyone" on public.community_posts;
create policy "community_posts: readable by everyone"
  on public.community_posts
  for select
  to anon, authenticated
  using (true);

drop policy if exists "community_posts: owners insert" on public.community_posts;
create policy "community_posts: owners insert"
  on public.community_posts
  for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.channels c
       where c.id = community_posts.channel_id
         and c.owner_id = (select auth.uid())
    )
  );

drop policy if exists "community_posts: owners or admins delete" on public.community_posts;
create policy "community_posts: owners or admins delete"
  on public.community_posts
  for delete
  to authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.profiles p
       where p.id = (select auth.uid())
         and p.role = 'admin'
    )
  );

grant select on public.community_posts to anon, authenticated;
grant insert, delete on public.community_posts to authenticated;

create table if not exists public.community_post_likes (
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

alter table public.community_post_likes enable row level security;

drop policy if exists "community_post_likes: users read own" on public.community_post_likes;
create policy "community_post_likes: users read own"
  on public.community_post_likes
  for select
  to authenticated
  using (user_id = (select auth.uid()));

grant select on public.community_post_likes to authenticated;

create or replace function public.toggle_community_like(p_post_id uuid)
returns table (liked boolean, like_count int)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  now_liked boolean;
  new_count int;
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.community_post_likes l where l.post_id = p_post_id and l.user_id = me) then
    delete from public.community_post_likes l where l.post_id = p_post_id and l.user_id = me;
    update public.community_posts p
       set like_count = greatest(p.like_count - 1, 0)
     where p.id = p_post_id
    returning p.like_count into new_count;
    now_liked := false;
  else
    insert into public.community_post_likes (post_id, user_id)
    values (p_post_id, me)
    on conflict do nothing;
    update public.community_posts p
       set like_count = p.like_count + 1
     where p.id = p_post_id
    returning p.like_count into new_count;
    now_liked := true;
  end if;

  return query select now_liked, coalesce(new_count, 0);
end;
$$;

revoke execute on function public.toggle_community_like(uuid) from public;
grant execute on function public.toggle_community_like(uuid) to authenticated;

create table if not exists public.community_poll_votes (
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  option_index int not null check (option_index between 0 and 3),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create index if not exists community_poll_votes_post_idx
  on public.community_poll_votes (post_id);

alter table public.community_poll_votes enable row level security;

drop policy if exists "community_poll_votes: readable by everyone" on public.community_poll_votes;
create policy "community_poll_votes: readable by everyone"
  on public.community_poll_votes
  for select
  to anon, authenticated
  using (true);

drop policy if exists "community_poll_votes: users cast own vote" on public.community_poll_votes;
create policy "community_poll_votes: users cast own vote"
  on public.community_poll_votes
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "community_poll_votes: users change own vote" on public.community_poll_votes;
create policy "community_poll_votes: users change own vote"
  on public.community_poll_votes
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select on public.community_poll_votes to anon, authenticated;
grant insert, update on public.community_poll_votes to authenticated;

-- 4. Live streaming & Live Chat --------------------------------------------------------

create table if not exists public.live_streams (
  video_id uuid primary key references public.videos (id) on delete cascade,
  channel_id uuid not null references public.channels (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'live' check (status in ('live', 'ended')),
  stream_mode text not null default 'webrtc' check (stream_mode in ('webrtc', 'hls')),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create index if not exists live_streams_status_started_idx
  on public.live_streams (status, started_at desc);
create index if not exists live_streams_channel_started_idx
  on public.live_streams (channel_id, started_at desc);

alter table public.live_streams enable row level security;

drop policy if exists "live_streams: readable by everyone" on public.live_streams;
create policy "live_streams: readable by everyone"
  on public.live_streams
  for select
  to anon, authenticated
  using (true);

grant select on public.live_streams to anon, authenticated;

create table if not exists public.live_chat_messages (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  author_name text not null,
  author_avatar_url text,
  author_handle text,
  body text not null check (char_length(body) between 1 and 200),
  created_at timestamptz not null default now()
);

create index if not exists live_chat_messages_video_created_idx
  on public.live_chat_messages (video_id, created_at asc);

alter table public.live_chat_messages enable row level security;

drop policy if exists "live_chat_messages: readable by everyone" on public.live_chat_messages;
create policy "live_chat_messages: readable by everyone"
  on public.live_chat_messages
  for select
  to anon, authenticated
  using (true);

drop policy if exists "live_chat_messages: signed in users send" on public.live_chat_messages;
create policy "live_chat_messages: signed in users send"
  on public.live_chat_messages
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.live_streams s
       where s.video_id = live_chat_messages.video_id
         and s.status = 'live'
    )
  );

grant select on public.live_chat_messages to anon, authenticated;
grant insert on public.live_chat_messages to authenticated;

create or replace function public.start_live_stream(
  p_title text,
  p_description text default '',
  p_visibility text default 'public',
  p_mode text default 'webrtc',
  p_hls_url text default null,
  p_thumbnail_url text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  me_profile public.profiles;
  my_channel uuid;
  clean_title text := trim(both from coalesce(p_title, ''));
  new_id uuid := gen_random_uuid();
  stream_key text;
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = 'P0001';
  end if;

  select * into me_profile from public.profiles p where p.id = me;
  if me_profile.id is null or not me_profile.onboarded then
    raise exception 'not_onboarded' using errcode = 'P0001';
  end if;

  select c.id into my_channel from public.channels c where c.owner_id = me;
  if my_channel is null then
    raise exception 'no_channel' using errcode = 'P0001';
  end if;

  if char_length(clean_title) not between 1 and 100 then
    raise exception 'title_invalid' using errcode = 'P0001';
  end if;
  if p_visibility not in ('public', 'unlisted', 'private') then
    raise exception 'bad_visibility' using errcode = 'P0001';
  end if;
  if p_mode not in ('webrtc', 'hls') then
    raise exception 'bad_mode' using errcode = 'P0001';
  end if;

  if p_mode = 'hls' then
    if p_hls_url is null or p_hls_url !~ '^https://.+\.m3u8(\?.*)?$' then
      raise exception 'bad_hls_url' using errcode = 'P0001';
    end if;
    stream_key := p_hls_url;
  else
    stream_key := 'webrtc://' || new_id::text;
  end if;

  insert into public.videos (
    id, channel_id, owner_id, title, description, visibility, status,
    hls_key, thumbnail_url, renditions
  )
  values (
    new_id,
    my_channel,
    me,
    clean_title,
    coalesce(p_description, ''),
    p_visibility,
    'ready',
    stream_key,
    p_thumbnail_url,
    '[]'::jsonb
  );

  insert into public.live_streams (video_id, channel_id, owner_id, status, stream_mode)
  values (new_id, my_channel, me, 'live', p_mode);

  return new_id;
end;
$$;

revoke execute on function public.start_live_stream(text, text, text, text, text, text) from public;
grant execute on function public.start_live_stream(text, text, text, text, text, text) to authenticated;

create or replace function public.end_live_stream(
  p_video_id uuid,
  p_replay_path text default null,
  p_duration_s numeric default null,
  p_thumbnail_url text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  s public.live_streams;
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = 'P0001';
  end if;

  select * into s
    from public.live_streams
   where video_id = p_video_id
     and owner_id = me
   for update;

  if s.video_id is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  update public.live_streams
     set status = 'ended',
         ended_at = coalesce(ended_at, now())
   where video_id = p_video_id;

  if p_replay_path is not null and p_replay_path ~ '^direct/' then
    update public.videos
       set hls_key = p_replay_path,
           duration_s = coalesce(p_duration_s, duration_s),
           thumbnail_url = coalesce(p_thumbnail_url, thumbnail_url)
     where id = p_video_id;
  elsif s.stream_mode = 'webrtc' then
    -- Without a recorded replay, hide the finished WebRTC room from the public feed.
    update public.videos
       set visibility = 'private'
     where id = p_video_id;
  end if;

  return 'ended';
end;
$$;

revoke execute on function public.end_live_stream(uuid, text, numeric, text) from public;
grant execute on function public.end_live_stream(uuid, text, numeric, text) to authenticated;

-- 5. Enable all platform features out of the box (keep maintenance off) ----------------

update public.feature_flags
   set mode = 'everyone'
 where key <> 'maintenance';
