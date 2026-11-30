-- SPACE Shop: private custom print requests and a member gallery of completed prints.
-- Run after the club shop migration.
begin;

create table if not exists public.space_print_works (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 100),
  material text not null default '' check (char_length(material) <= 80),
  description text not null default '' check (char_length(description) <= 1000),
  image_path text not null unique,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists space_print_works_recent on public.space_print_works (created_at desc,id);
create index if not exists space_print_works_published on public.space_print_works (created_at desc,id) where published;

create table if not exists public.space_print_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  client_token uuid not null,
  requester_name text not null,
  title text not null check (char_length(title) between 3 and 100),
  details text not null check (char_length(details) between 10 and 2000),
  quantity integer not null check (quantity between 1 and 99),
  model_url text,
  status text not null default 'requested' check (status in ('requested','quoted','accepted','printing','ready','completed','declined','cancelled')),
  quote_cents integer check (quote_cents between 1 and 100000000),
  quote_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(requester_id,client_token)
);
create index if not exists space_print_requests_owner on public.space_print_requests (requester_id,updated_at desc,id);
create index if not exists space_print_requests_queue on public.space_print_requests (updated_at desc,id);
create table if not exists public.space_print_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.space_print_requests(id) on delete cascade,
  status text not null,
  note text not null default '',
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists space_print_events_history on public.space_print_events (request_id,created_at,id);

alter table public.space_print_works enable row level security;
alter table public.space_print_requests enable row level security;
alter table public.space_print_events enable row level security;
revoke all on public.space_print_works,public.space_print_requests,public.space_print_events from public,anon,authenticated;
grant select on public.space_print_works,public.space_print_requests,public.space_print_events to authenticated;
drop policy if exists print_works_read on public.space_print_works;
create policy print_works_read on public.space_print_works for select to authenticated
  using ((select public.is_admin()) or (published and (select public.is_approved())));
drop policy if exists print_requests_read on public.space_print_requests;
create policy print_requests_read on public.space_print_requests for select to authenticated
  using ((select public.is_admin()) or (requester_id=(select auth.uid()) and (select public.is_approved())));
drop policy if exists print_events_read on public.space_print_events;
create policy print_events_read on public.space_print_events for select to authenticated
  using (exists(select 1 from public.space_print_requests r where r.id=request_id));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('club-print-gallery','club-print-gallery',false,8388608,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists print_photos_read on storage.objects;
create policy print_photos_read on storage.objects for select to authenticated using(
  bucket_id='club-print-gallery' and ((select public.is_admin()) or
    ((select public.is_approved()) and exists(select 1 from public.space_print_works w where w.image_path=name and w.published)))
);
drop policy if exists print_photos_insert on storage.objects;
create policy print_photos_insert on storage.objects for insert to authenticated with check (
  bucket_id='club-print-gallery' and (select public.is_admin()) and split_part(name,'/',1)=(select auth.uid())::text
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'
);
drop policy if exists print_photos_remove_unlinked on storage.objects;
create policy print_photos_remove_unlinked on storage.objects for delete to authenticated using (
  bucket_id='club-print-gallery' and (select public.is_admin())
  and not exists(select 1 from public.space_print_works w where w.image_path=name)
);

create or replace function public.space_print_save_work(p_id uuid,p_title text,p_material text,p_description text,p_image text,p_published boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_previous text;
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if p_id is not null then
    select image_path into v_previous from public.space_print_works where id=p_id for update;
    if not found then raise exception 'Gallery post unavailable'; end if;
  end if;
  if p_published is null or p_title is null or char_length(btrim(p_title)) not between 2 and 100
    or char_length(coalesce(p_material,''))>80 or char_length(coalesce(p_description,''))>1000
    then raise exception 'Check the title, material and description'; end if;
  if p_image is null or (p_image is distinct from v_previous and
      (split_part(p_image,'/',1)<>auth.uid()::text or not exists(
        select 1 from storage.objects where bucket_id='club-print-gallery' and name=p_image)))
    then raise exception 'Upload a gallery photo first'; end if;
  if p_id is null then
    insert into public.space_print_works(title,material,description,image_path,published)
      values(btrim(p_title),btrim(coalesce(p_material,'')),btrim(coalesce(p_description,'')),p_image,p_published)
      on conflict(image_path) do nothing returning id into v_id;
    if v_id is null then
      select id into v_id from public.space_print_works where image_path=p_image and title=btrim(p_title)
        and material=btrim(coalesce(p_material,'')) and description=btrim(coalesce(p_description,'')) and published=p_published;
      if v_id is null then raise exception 'This photo is already posted. Open its gallery entry to edit it'; end if;
    end if;
  else
    update public.space_print_works set title=btrim(p_title),material=btrim(coalesce(p_material,'')),
      description=btrim(coalesce(p_description,'')),image_path=p_image,published=p_published,updated_at=now() where id=p_id;
    v_id:=p_id;
  end if;
  return v_id;
end $$;

create or replace function public.space_print_request(p_token uuid,p_title text,p_details text,p_quantity integer,p_model_url text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_name text; v_existing public.space_print_requests%rowtype;
  v_title text:=btrim(p_title); v_details text:=btrim(p_details); v_url text:=nullif(btrim(p_model_url),'');
begin
  -- Serialize submissions from one member to enforce both idempotency and the daily limit.
  select full_name into v_name from public.profiles where id=auth.uid()
    and membership_status='approved' and role in ('member','teacher','founder','admin') for update;
  if not found then raise exception 'Approved member access required'; end if;
  if p_token is null or v_title is null or char_length(v_title) not between 3 and 100 or v_details is null
    or char_length(v_details) not between 10 and 2000 or p_quantity is null or p_quantity not between 1 and 99
    then raise exception 'Enter a title, print details and a quantity from 1 to 99'; end if;
  if v_url is not null and (char_length(v_url)>1000 or v_url !~* '^https://[a-z0-9][a-z0-9.-]*\.[a-z]{2,}([/?#][^[:space:][:cntrl:]]*)?$'
      or strpos(v_url,chr(92))>0)
    then raise exception 'Enter an HTTPS model link without a username or password'; end if;
  select * into v_existing from public.space_print_requests where requester_id=auth.uid() and client_token=p_token;
  if found then
    if (v_existing.title,v_existing.details,v_existing.quantity,v_existing.model_url) is distinct from (v_title,v_details,p_quantity,v_url)
      then raise exception 'This request was already received. Check My print requests before submitting another'; end if;
    return v_existing.id;
  end if;
  if not exists(select 1 from public.space_shop_settings where singleton and is_open)
    then raise exception 'The shop is closed for new print requests'; end if;
  if (select count(*) from public.space_print_requests where requester_id=auth.uid() and created_at>=now()-interval '24 hours')>=10
    then raise exception 'You have sent ten print requests in the last 24 hours'; end if;
  insert into public.space_print_requests(requester_id,client_token,requester_name,title,details,quantity,model_url)
    values(auth.uid(),p_token,coalesce(nullif(v_name,''),'Club member'),v_title,v_details,p_quantity,v_url) returning id into v_id;
  insert into public.space_print_events(request_id,status) values(v_id,'requested');
  insert into public.notifications(user_id,kind,title,target_type,target_id)
    select id,'shop_order','New 3D print request','shop_print',v_id from public.profiles where role='admin' and membership_status='approved' and id<>auth.uid();
  return v_id;
end $$;

create or replace function public.space_print_update(p_id uuid,p_status text,p_note text default '',p_quote integer default null)
returns void language plpgsql security definer set search_path='' as $$
declare v_request public.space_print_requests%rowtype; v_admin boolean:=public.is_admin(); v_notice text;
  v_note text:=btrim(coalesce(p_note,''));
begin
  if not public.is_approved() then raise exception 'Approved member access required'; end if;
  select * into v_request from public.space_print_requests where id=p_id and (v_admin or requester_id=auth.uid()) for update;
  if not found then raise exception 'Print request unavailable'; end if;
  if p_status is null or char_length(v_note)>1000 or (p_status<>'quoted' and p_quote is not null)
    then raise exception 'Check the update details'; end if;
  if p_status='accepted' or p_status='declined' then
    if v_request.requester_id<>auth.uid() then raise exception 'Only the requester can respond to the quote'; end if;
    if v_request.status=p_status then return; end if;
    if v_request.status<>'quoted' then raise exception 'The quote is no longer available'; end if;
  elsif p_status='cancelled' and not v_admin then
    if v_request.status=p_status then return; end if;
    if v_request.status<>'requested' then raise exception 'Only a request waiting for a quote can be withdrawn'; end if;
  else
    if not v_admin then raise exception 'Administrator access required'; end if;
    if v_request.status=p_status then return; end if;
    if not (
      (p_status='quoted' and v_request.status='requested') or
      (p_status='printing' and v_request.status='accepted') or
      (p_status='ready' and v_request.status='printing') or
      (p_status='completed' and v_request.status='ready') or
      (p_status='cancelled' and v_request.status in ('requested','quoted','accepted','printing','ready'))
    ) then raise exception 'This request has already changed. Refresh to see the current status'; end if;
    if p_status='quoted' and (p_quote is null or p_quote not between 1 and 100000000 or char_length(v_note)<5)
      then raise exception 'Enter a total quote in GHS and a short note about timing or collection'; end if;
    if p_status='cancelled' and char_length(v_note)<5
      then raise exception 'Enter a short reason for cancelling'; end if;
  end if;
  update public.space_print_requests set status=p_status,updated_at=now(),
    quote_cents=case when p_status='quoted' then p_quote else quote_cents end,
    quote_note=case when p_status='quoted' then v_note else quote_note end where id=p_id;
  insert into public.space_print_events(request_id,status,note) values(p_id,p_status,v_note);
  v_notice:=case p_status when 'quoted' then 'Your 3D print quote is ready to review'
    when 'accepted' then 'A 3D print quote was accepted' when 'declined' then 'A 3D print quote was declined'
    when 'ready' then 'Your 3D print is ready for collection' when 'printing' then 'Your 3D print is in progress'
    when 'completed' then 'Your 3D print request is complete' else 'A 3D print request was cancelled' end;
  if p_status in ('accepted','declined') or not v_admin then
    insert into public.notifications(user_id,kind,title,target_type,target_id)
      select id,'shop_order',v_notice,'shop_print',p_id from public.profiles
      where role='admin' and membership_status='approved' and id<>auth.uid();
  elsif auth.uid()<>v_request.requester_id then
    insert into public.notifications(user_id,kind,title,target_type,target_id)
      values(v_request.requester_id,'shop_order',v_notice,'shop_print',p_id);
  end if;
end $$;

revoke all on function public.space_print_save_work(uuid,text,text,text,text,boolean),
  public.space_print_request(uuid,text,text,integer,text),public.space_print_update(uuid,text,text,integer)
from public,anon,authenticated;
grant execute on function public.space_print_save_work(uuid,text,text,text,text,boolean),
  public.space_print_request(uuid,text,text,integer,text),public.space_print_update(uuid,text,text,integer)
to authenticated;
commit;
