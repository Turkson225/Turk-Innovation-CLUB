-- Run after 20261130000000_shop_3d_printing.sql. Existing link-only requests are preserved.
begin;

alter table public.space_print_requests
  add column if not exists model_file_path text,
  add column if not exists model_file_name text;
create unique index if not exists space_print_requests_model_path on public.space_print_requests(model_file_path) where model_file_path is not null;

-- An upload slot lets a member send one file to one path without opening up the bucket.
create table if not exists public.space_print_upload_slots (
  requester_id uuid not null references public.profiles(id) on delete cascade,
  token uuid not null,
  file_name text not null,
  byte_size integer not null check (byte_size between 1 and 20971520),
  object_path text not null unique,
  created_at timestamptz not null default now(),
  primary key (requester_id,token)
);
create index if not exists space_print_upload_slots_recent on public.space_print_upload_slots(requester_id,created_at);
alter table public.space_print_upload_slots enable row level security;
revoke all on public.space_print_upload_slots from public,anon,authenticated;
grant select on public.space_print_upload_slots to authenticated;
drop policy if exists print_upload_slot_owner on public.space_print_upload_slots;
create policy print_upload_slot_owner on public.space_print_upload_slots for select to authenticated using (
  requester_id=(select auth.uid()) and (select public.is_approved())
);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('club-print-models','club-print-models',false,20971520,array['application/octet-stream'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists print_model_upload on storage.objects;
create policy print_model_upload on storage.objects for insert to authenticated with check (
  bucket_id='club-print-models' and (select public.is_approved())
  and exists(select 1 from public.space_print_upload_slots s where s.object_path=name and s.requester_id=(select auth.uid())
    and s.created_at>now()-interval '1 hour')
  and exists(select 1 from public.space_shop_settings where singleton and is_open)
);
drop policy if exists print_model_read on storage.objects;
create policy print_model_read on storage.objects for select to authenticated using (
  bucket_id='club-print-models' and (select public.is_approved())
  and exists(select 1 from public.space_print_requests r where r.model_file_path=name
    and ((select public.is_admin()) or r.requester_id=(select auth.uid())))
);

create or replace function public.space_print_prepare_upload(p_token uuid,p_file_name text,p_size integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_slot public.space_print_upload_slots%rowtype; v_name text:=btrim(p_file_name); v_ext text; v_path text;
  v_user uuid:=auth.uid();
begin
  perform 1 from public.profiles where id=v_user and membership_status='approved' and role in ('member','teacher','founder','admin') for update;
  if not found then raise exception 'Approved member access required'; end if;
  v_ext:=lower(substring(v_name from '\.[a-zA-Z0-9]+$'));
  if p_token is null or v_name is null or char_length(v_name) not between 5 and 120 or v_ext is null
    or v_ext not in ('.stl','.3mf','.obj','.step','.stp') or v_name~'[[:cntrl:]/]' or strpos(v_name,chr(92))>0
    or p_size is null or p_size not between 1 and 20971520
    then raise exception 'Choose an STL, 3MF, OBJ, STEP or STP file up to 20 MB'; end if;
  select * into v_slot from public.space_print_upload_slots where requester_id=v_user and token=p_token;
  if found then
    if (v_slot.file_name,v_slot.byte_size) is distinct from (v_name,p_size)
      then raise exception 'A different model is already staged for this request. Reopen the request form to select a different file'; end if;
    if exists(select 1 from storage.objects where bucket_id='club-print-models' and name=v_slot.object_path)
      then return jsonb_build_object('path',v_slot.object_path,'uploaded',true); end if;
    if v_slot.created_at<=now()-interval '1 hour' then raise exception 'This upload expired. Reopen the request form to try again'; end if;
    return jsonb_build_object('path',v_slot.object_path,'uploaded',false);
  end if;
  if exists(select 1 from public.space_print_requests where requester_id=v_user and client_token=p_token)
    then raise exception 'This request was already sent. Check My print requests'; end if;
  if not exists(select 1 from public.space_shop_settings where singleton and is_open)
    then raise exception 'The shop is closed for new print requests'; end if;
  if (select count(*) from public.space_print_upload_slots where requester_id=v_user and created_at>=now()-interval '24 hours')>=10
    then raise exception 'You have reached the daily upload limit. Share a model link instead'; end if;
  v_path:=v_user::text||'/'||p_token::text||v_ext;
  insert into public.space_print_upload_slots(requester_id,token,file_name,byte_size,object_path)
    values(v_user,p_token,v_name,p_size,v_path);
  return jsonb_build_object('path',v_path,'uploaded',false);
end $$;

create or replace function public.space_print_request_with_file(p_token uuid,p_title text,p_details text,p_quantity integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_slot public.space_print_upload_slots%rowtype; v_existing public.space_print_requests%rowtype;
  v_user uuid:=auth.uid();
begin
  -- Serialize with both the regular link-based submit and the upload-slot allocator.
  perform 1 from public.profiles where id=v_user and membership_status='approved' and role in ('member','teacher','founder','admin') for update;
  if not found then raise exception 'Approved member access required'; end if;
  select * into v_slot from public.space_print_upload_slots where requester_id=v_user and token=p_token;
  if not found then raise exception 'Choose and upload your model file first'; end if;
  select * into v_existing from public.space_print_requests where requester_id=v_user and client_token=p_token;
  if found and v_existing.model_file_path is distinct from v_slot.object_path
    then raise exception 'This request was already sent without this file. Check My print requests'; end if;
  if not exists(select 1 from storage.objects where bucket_id='club-print-models' and name=v_slot.object_path)
    then raise exception 'The upload is incomplete. Try sending your request again'; end if;
  -- Reuse the existing validation, daily limit, history and admin alert in the same transaction.
  v_id:=public.space_print_request(p_token,p_title,p_details,p_quantity,null);
  if v_existing.id is null then
    update public.space_print_requests set model_file_path=v_slot.object_path,model_file_name=v_slot.file_name where id=v_id;
  end if;
  return v_id;
end $$;

revoke all on function public.space_print_prepare_upload(uuid,text,integer),
  public.space_print_request_with_file(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.space_print_prepare_upload(uuid,text,integer),
  public.space_print_request_with_file(uuid,text,text,integer) to authenticated;
commit;
