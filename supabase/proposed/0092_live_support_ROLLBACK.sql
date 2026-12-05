-- 0092 ROLLBACK — restores the 0040/0041 support functions and removes live support.
-- Open live chats keep their messages; they simply become ordinary cases again. Ratings and agent profiles are deleted.
begin;
do $$ begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists "support typing read" on realtime.messages';
    execute 'drop policy if exists "support typing write" on realtime.messages';
  end if;
end $$;

-- 1. Restore the functions that 0092 replaced (bodies copied from 0040 / 0041).
create or replace function public._notify_support_staff(p_title text, p_case uuid)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.notifications (user_id, title, body, type, data)
  select a.user_id, 'Support', p_title, 'support_staff', jsonb_build_object('caseId', p_case)
    from public.admin_users a where a.role in ('admin', 'moderator', 'support');
$$;
revoke execute on function public._notify_support_staff(text, uuid) from public, anon, authenticated;
create or replace function public.support_reply(p_case_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_c public.support_cases%rowtype;
  v_msg uuid;
begin
  select * into v_c from public.support_cases where id = p_case_id and user_id = auth.uid() for update;
  if not found then
    raise exception 'Case not found' using errcode = 'P0002';
  end if;
  if v_c.status = 'closed' or (v_c.status = 'resolved' and v_c.resolved_at < now() - interval '14 days') then
    raise exception 'This case is closed; please open a new one' using errcode = '23514';
  end if;
  if p_body is null or char_length(btrim(p_body)) < 1 or char_length(p_body) > 4000 then
    raise exception 'A message of 1-4000 characters is required' using errcode = '22023';
  end if;
  insert into public.support_messages (case_id, author_kind, body) values (p_case_id, 'user', btrim(p_body)) returning id into v_msg;
  update public.support_cases set status = 'awaiting_staff', resolved_at = null, updated_at = now(), last_message_at = now() where id = p_case_id;
  perform public._notify_support_staff('New reply on a support case', p_case_id);
  return v_msg;
end;
$$;
create or replace function public.staff_support_reply(p_case_id uuid, p_body text, p_internal boolean default false)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_c public.support_cases%rowtype;
  v_msg uuid;
begin
  if not public.staff_can('support') then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  select * into v_c from public.support_cases where id = p_case_id for update;
  if not found then
    raise exception 'Case not found' using errcode = 'P0002';
  end if;
  if v_c.status = 'closed' then
    raise exception 'Case is closed' using errcode = '23514';
  end if;
  if p_body is null or char_length(btrim(p_body)) < 1 or char_length(p_body) > 4000 then
    raise exception 'A message of 1-4000 characters is required' using errcode = '22023';
  end if;
  insert into public.support_messages (case_id, author_kind, body, internal) values (p_case_id, 'staff', btrim(p_body), coalesce(p_internal, false)) returning id into v_msg;
  insert into public.support_message_staff (message_id, staff_id) values (v_msg, auth.uid());
  insert into public.support_case_assignments (case_id, staff_id) values (p_case_id, auth.uid()) on conflict (case_id) do nothing;
  if not coalesce(p_internal, false) then
    update public.support_cases set status = 'awaiting_user', resolved_at = null, updated_at = now(), last_message_at = now() where id = p_case_id;
    insert into public.notifications (user_id, title, body, type, data)
    values (v_c.user_id, 'Suuqiye Support Team', 'Replied to your case', 'support_reply', jsonb_build_object('caseId', p_case_id));
  else
    update public.support_cases set updated_at = now() where id = p_case_id;
  end if;
  return v_msg;
end;
$$;
create or replace function public.staff_set_case_status(p_case_id uuid, p_status text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.staff_can('support') then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if p_status not in ('awaiting_staff', 'awaiting_user', 'resolved', 'closed') then
    raise exception 'Invalid case status' using errcode = '22023';
  end if;
  update public.support_cases
     set status = p_status, updated_at = now(), last_message_at = now(),
         resolved_at = case when p_status in ('resolved', 'closed') then now() else null end
   where id = p_case_id;
  if not found then
    raise exception 'Case not found' using errcode = 'P0002';
  end if;
  if p_status in ('resolved', 'closed') then
    insert into public.support_messages (case_id, author_kind, body)
    values (p_case_id, 'system', case p_status when 'resolved' then 'Suuqiye Support Team marked this case as resolved.' else 'This case was closed.' end);
  end if;
  insert into public.admin_audit_log (admin_id, action, target_type, target_id, reason)
  values (auth.uid(), 'support_case_' || p_status, 'support_case', p_case_id::text, p_note);
end;
$$;
create or replace function public.admin_case_detail(p_case_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_c public.support_cases%rowtype;
begin
  if not public.staff_can('support') then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  select * into v_c from public.support_cases where id = p_case_id;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'case', to_jsonb(v_c),
    'user', (select jsonb_build_object('id', p.id, 'full_name', p.full_name, 'email', p.email, 'account_status', public.account_effective_status(p.id),
                                       'suspended_until', p.suspended_until, 'verified_at', p.verified_at, 'created_at', p.created_at)
               from public.profiles p where p.id = v_c.user_id),
    'listing', (select jsonb_build_object('id', l.id, 'title', l.title, 'status', l.status, 'images', to_jsonb(l.images[1:3])) from public.listings l where l.id = v_c.listing_id),
    'messages', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'author_kind', m.author_kind, 'internal', m.internal, 'body', m.body, 'created_at', m.created_at,
                                                              'staff_name', (select coalesce(sp.full_name, sp.email) from public.support_message_staff ms join public.profiles sp on sp.id = ms.staff_id where ms.message_id = m.id))
                                         order by m.created_at)
                            from public.support_messages m where m.case_id = p_case_id), '[]'::jsonb),
    'appeal', (select to_jsonb(ap) from public.moderation_appeals ap where ap.case_id = p_case_id),
    'history', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'created_at', e.created_at, 'action', e.action, 'reason', e.reason, 'listing_id', e.listing_id) order by e.created_at desc)
                           from (select * from public.moderation_events where user_id = v_c.user_id order by created_at desc, id desc limit 20) e), '[]'::jsonb)
  );
end;
$$;

-- 2. Remove everything 0092 added.
drop function if exists public.support_rate_case(uuid, boolean, text);
drop function if exists public.support_start_chat(text, text, uuid);
drop function if exists public.support_case_agents(uuid);
drop function if exists public.support_online_agents();
drop function if exists public.support_expire_idle();
drop function if exists public.staff_support_take_over(uuid);
drop function if exists public.staff_support_inbox(text, int);
drop function if exists public.staff_support_agents_overview();
drop function if exists public.support_agent_me();
drop function if exists public.support_agent_stats(uuid);
drop function if exists public.support_agent_heartbeat(boolean);
drop function if exists public.support_agent_save_profile(text, boolean);
drop function if exists public._support_can_type(text);
drop function if exists public._support_drain();
drop function if exists public._support_route(uuid, boolean, text);
drop function if exists public._support_ping(uuid, text, text, uuid);
drop function if exists public._support_agent_load(uuid);
drop function if exists public._support_agent_online(uuid);
drop table if exists public.support_ratings;
drop index if exists public.support_cases_agent_idx;
drop index if exists public.support_cases_queue_idx;
alter table public.support_messages drop column if exists agent_id;
alter table public.support_cases drop column if exists agent_id, drop column if exists assigned_at, drop column if exists live;
drop table if exists public.support_agent_presence;
drop table if exists public.support_agents;
commit;
