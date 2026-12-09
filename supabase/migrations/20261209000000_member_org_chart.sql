-- Add an optional club directory hierarchy. This does not assign roles or permissions.
begin;

create table if not exists public.space_org_chart (
  member_id uuid primary key references public.profiles(id) on delete cascade,
  lead_id uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  check (member_id <> lead_id)
);
create index if not exists space_org_chart_lead_idx on public.space_org_chart(lead_id);
alter table public.space_org_chart enable row level security;
revoke all on public.space_org_chart from public, anon, authenticated;

create or replace function public.space_org_visible_profiles()
returns table(id uuid,full_name text,headline text,role text,avatar_path text,sort_name text)
language sql stable security invoker set search_path='' as $$
  select p.id,left(coalesce(nullif(btrim(p.full_name),''),'SPACE member'),120),
    left(coalesce(p.headline,''),160),p.role,p.avatar_path,
    public.space_directory_text(p.full_name)
  from public.profiles p
  where p.membership_status='approved' and p.profile_visibility='club'
    and p.role in ('member','teacher','founder','admin');
$$;

create or replace function public.space_org_chart_branch(
  p_focus uuid default null, p_peer_offset integer default 0, p_report_offset integer default 0
) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_result jsonb;
begin
  if not public.is_approved() or not exists(
    select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('member','teacher','founder','admin')
  ) then raise exception using errcode='42501',message='Approved club access required'; end if;
  if p_peer_offset is null or p_report_offset is null or p_peer_offset not between 0 and 1000000
    or p_report_offset not between 0 and 1000000 then raise exception 'Invalid chart page'; end if;
  with nodes as materialized (
    select v.*,leader.id lead_id from public.space_org_visible_profiles() v
    join public.space_org_chart a on a.member_id=v.id
    left join public.space_org_visible_profiles() leader on leader.id=a.lead_id
  ), focus as (select n.* from nodes n where n.id=p_focus),
  peers as materialized (
    select n.* from nodes n
    where (p_focus is null and n.lead_id is null)
       or (p_focus is not null and n.id<>p_focus and exists(
         select 1 from focus f where n.lead_id is not distinct from f.lead_id))
  ), reports as materialized (
    select n.* from nodes n where exists (select 1 from focus f where n.lead_id=f.id)
  ), peer_page as (
    select * from peers order by sort_name,id limit 16 offset p_peer_offset
  ), report_page as (
    select * from reports order by sort_name,id limit 16 offset p_report_offset
  )
  select jsonb_build_object(
    'focus',(select to_jsonb(f)-'sort_name' from focus f),
    'lead',(select to_jsonb(n)-'sort_name'-'lead_id' from nodes n join focus f on n.id=f.lead_id),
    'peers',coalesce((select jsonb_agg(to_jsonb(x)-'sort_name'-'lead_id' order by x.sort_name,x.id) from peer_page x),'[]'::jsonb),
    'reports',coalesce((select jsonb_agg(to_jsonb(x)-'sort_name'-'lead_id' order by x.sort_name,x.id) from report_page x),'[]'::jsonb),
    'peer_total',(select count(*) from peers),'report_total',(select count(*) from reports)
  ) into v_result;
  return v_result;
end;
$$;

create or replace function public.space_org_chart_search(
  p_query text, p_offset integer default 0, p_manage boolean default false
) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_query text; v_result jsonb;
begin
  if not public.is_approved() or not exists(
    select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('member','teacher','founder','admin')
  ) or (p_manage is distinct from false and not public.is_admin()) then
    raise exception using errcode='42501',message='Chart search access required';
  end if;
  v_query:=public.space_directory_text(btrim(p_query));
  if length(v_query) not between 2 and 80 or p_offset is null or p_offset not between 0 and 1000000
    then raise exception 'Enter two to eighty characters to search'; end if;
  with matches as materialized (
    select v.id,v.full_name,v.headline,v.role,a.member_id is not null placed,v.sort_name
    from public.space_org_visible_profiles() v left join public.space_org_chart a on a.member_id=v.id
    where (p_manage or a.member_id is not null) and (
      strpos(v.sort_name,v_query)>0 or strpos(public.space_directory_text(v.headline),v_query)>0)
  ), items as (
    select * from matches order by sort_name,id limit 16 offset p_offset
  )
  select jsonb_build_object(
    'rows',coalesce((select jsonb_agg(to_jsonb(i)-'sort_name' order by i.sort_name,i.id) from items i),'[]'::jsonb),
    'total',(select count(*) from matches)
  ) into v_result;
  return v_result;
end;
$$;

create or replace function public.space_save_org_chart_link(p_member uuid, p_lead uuid, p_remove boolean default false)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.is_admin() then raise exception using errcode='42501',message='Administrator access required'; end if;
  perform public.space_require_recent_admin_mfa();
  if p_member is null or p_member=p_lead or p_remove is null or (p_remove and p_lead is not null)
    then raise exception 'Choose a different lead'; end if;
  -- Serialize hierarchy changes so two concurrent edits cannot form a cycle.
  lock table public.space_org_chart in share row exclusive mode;
  if p_remove then
    if exists(select 1 from public.space_org_chart c where c.lead_id=p_member) then
      raise exception 'Move this person’s direct reports before removing them from the chart';
    end if;
    delete from public.space_org_chart where member_id=p_member;
    return;
  end if;
  if not exists(select 1 from public.space_org_visible_profiles() p where p.id=p_member)
    or (p_lead is not null and not exists(select 1 from public.space_org_visible_profiles() p where p.id=p_lead))
    then raise exception 'Choose approved members with club-visible profiles'; end if;
  if p_lead is not null then
    if exists(
      with recursive ancestry(id) as (
        select p_lead union select a.lead_id from ancestry x
        join public.space_org_chart a on a.member_id=x.id where a.lead_id is not null
      ) select 1 from ancestry where id=p_member
    ) then raise exception 'That reporting line would create a loop'; end if;
    insert into public.space_org_chart(member_id,updated_by) values(p_lead,auth.uid()) on conflict do nothing;
  end if;
  insert into public.space_org_chart(member_id,lead_id,updated_by) values(p_member,p_lead,auth.uid())
  on conflict (member_id) do update set lead_id=excluded.lead_id,updated_by=excluded.updated_by,updated_at=now();
end;
$$;

revoke all on function public.space_org_visible_profiles() from public, anon, authenticated;
revoke all on function public.space_org_chart_branch(uuid,integer,integer),
  public.space_org_chart_search(text,integer,boolean), public.space_save_org_chart_link(uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.space_org_chart_branch(uuid,integer,integer),
  public.space_org_chart_search(text,integer,boolean), public.space_save_org_chart_link(uuid,uuid,boolean) to authenticated;

notify pgrst,'reload schema';
commit;
