-- 0092 — Live support: named agents, real presence, one-agent routing, idle end, thumbs rating.
--
-- PROPOSED. Not applied to any real database. Tested on PGlite (real PostgreSQL) by supabase/tests/live_support.test.mjs.
-- Rollback: supabase/proposed/0092_live_support_ROLLBACK.sql. Requires 0040 and 0041 (support cases, admin_case_detail).
--
-- What this changes, in plain words
--  * A staff member (admin / moderator / support) can create ONE support-agent profile: a display name and, optionally,
--    their profile photo. That name + photo is all a user ever learns about an agent (no email, no account name, no
--    account id: users only see an opaque support_agents.id).
--  * "Online" is the server's truth: an agent is online only while their admin page keeps sending a heartbeat
--    (every ~30 s) and has not switched itself to "away". 75 s without a heartbeat = offline.
--  * ONE agent per chat, always. A new chat goes to the online agent with the fewest open chats (ties: the one who was
--    given a chat longest ago). Only that agent is notified. One agent can hold many chats (cap 6 live chats at a time).
--  * No agent online (or all at capacity): the chat waits in a queue and NOBODY is notified. When agents come online,
--    the queue is handed out by the same rule, one chat at a time, so each waiting chat goes to exactly one agent, and
--    each agent gets ONE summary notification ("3 chats are waiting for you"). Everything is serialised by an advisory
--    lock, so two agents coming online in the same instant can never both be given the same chat.
--  * Only the assigned agent can reply to (or close) a chat. Other staff can read it; an administrator can take it over.
--  * A live chat the user abandons (agent replied, user silent for 30 min) ends by itself. A returning user starts a
--    new chat, which is routed to whoever is online NOW (not stuck with an agent who has gone home).
--  * After a chat ends the user can give one thumbs-up / thumbs-down (+ optional note), attributed to the agent who
--    answered. Agents see their own numbers; administrators see everyone's.
--  * Typing indicators are Realtime broadcast only (nothing is stored). The helper that authorises the private
--    channel is here; the Realtime policy is added only when realtime.messages exists (Supabase).
--
-- Deliberate reversal of 0040's rule "staff identity never reaches the seller": users now see the agent's CHOSEN
-- display name and photo. Real identities (profile id, email, full name) stay staff-only.
--
-- Transition safety: while NO agent profile exists yet, routing falls back to the old behaviour (notify the staff) so
-- support is never silent between applying this migration and the agents setting up their names. Once one agent
-- exists the fallback is off for good.

-- ============================================================================
-- 1. Tables
-- ============================================================================
create table if not exists public.support_agents (
  id uuid primary key default gen_random_uuid(),                       -- the only id a user ever sees
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 2 and 30 and display_name !~ '[@<>]'),
  avatar_url text,
  active boolean not null default true,
  last_assigned_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.support_agent_presence (
  agent_id uuid primary key references public.support_agents (id) on delete cascade,
  available boolean not null default false,
  last_seen_at timestamptz not null default 'epoch'
);

alter table public.support_cases
  add column if not exists live boolean not null default false,
  add column if not exists agent_id uuid references public.support_agents (id) on delete set null,
  add column if not exists assigned_at timestamptz;
alter table public.support_messages
  add column if not exists agent_id uuid references public.support_agents (id) on delete set null;

create index if not exists support_cases_agent_idx on public.support_cases (agent_id, status) where agent_id is not null;
create index if not exists support_cases_queue_idx on public.support_cases (last_message_at) where status = 'awaiting_staff' and agent_id is null;

create table if not exists public.support_ratings (
  case_id uuid primary key references public.support_cases (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  agent_id uuid references public.support_agents (id) on delete set null,
  up boolean not null,
  comment text check (comment is null or char_length(comment) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists support_ratings_agent_idx on public.support_ratings (agent_id);

alter table public.support_agents enable row level security;
alter table public.support_agent_presence enable row level security;
alter table public.support_ratings enable row level security;

drop policy if exists "staff read agents" on public.support_agents;
create policy "staff read agents" on public.support_agents for select using (public.staff_can('support'));
drop policy if exists "staff read presence" on public.support_agent_presence;
create policy "staff read presence" on public.support_agent_presence for select using (public.staff_can('support'));
drop policy if exists "users read own rating, agents their own, admins all" on public.support_ratings;
create policy "users read own rating, agents their own, admins all" on public.support_ratings for select using (
  auth.uid() = user_id
  or public.is_admin()
  or agent_id in (select a.id from public.support_agents a where a.user_id = auth.uid())
);
-- No insert/update/delete policies: the RPCs below are the only write path.

-- ============================================================================
-- 2. Internal helpers (not callable by clients)
-- ============================================================================
create or replace function public._support_agent_online(p_agent uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.support_agents a join public.support_agent_presence p on p.agent_id = a.id
     where a.id = p_agent and a.active and p.available and p.last_seen_at > now() - interval '75 seconds'
  )
$$;

create or replace function public._support_agent_load(p_agent uuid)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int from public.support_cases where agent_id = p_agent and live and status in ('awaiting_staff', 'awaiting_user')
$$;

create or replace function public._support_ping(p_agent uuid, p_title text, p_body text, p_case uuid)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.notifications (user_id, title, body, type, data)
  select a.user_id, p_title, p_body, 'support_staff', case when p_case is null then '{}'::jsonb else jsonb_build_object('caseId', p_case) end
    from public.support_agents a where a.id = p_agent and a.active
$$;

-- Hands ONE case to ONE agent. Returns the agent now holding it (null = queued). Serialised by an advisory lock so
-- concurrent callers can never give the same case to two agents. p_ping = notify the agent holding the case.
create or replace function public._support_route(p_case uuid, p_ping boolean default true, p_title text default 'New support chat')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.support_cases%rowtype;
  v_old uuid;
  v_pick uuid;
  v_name text;
begin
  perform pg_advisory_xact_lock(920092);
  select * into c from public.support_cases where id = p_case for update;
  if not found or c.status in ('resolved', 'closed') then
    return null;
  end if;
  v_old := c.agent_id;

  -- Keep the current agent when they are still the right one: always for old-style cases, and for live chats while
  -- they are online.
  if v_old is not null and (not c.live or public._support_agent_online(v_old)) then
    if p_ping then
      perform public._support_ping(v_old, p_title, 'A user is waiting for you', p_case);
    end if;
    return v_old;
  end if;

  -- Transition fallback: no agent profile exists at all yet -> old behaviour (notify staff).
  if not exists (select 1 from public.support_agents where active) then
    if p_ping then
      insert into public.notifications (user_id, title, body, type, data)
      select a.user_id, 'Support', p_title, 'support_staff', jsonb_build_object('caseId', p_case)
        from public.admin_users a where a.role in ('admin', 'moderator', 'support');
    end if;
    return null;
  end if;

  select a.id, a.display_name into v_pick, v_name
    from public.support_agents a
    join public.support_agent_presence p on p.agent_id = a.id
   where a.active and p.available and p.last_seen_at > now() - interval '75 seconds'
     and public._support_agent_load(a.id) < 6
   order by public._support_agent_load(a.id), a.last_assigned_at nulls first, a.id
   limit 1;

  if v_pick is null then
    -- Nobody can take it: it waits in the queue. NOBODY is notified.
    if v_old is not null then
      update public.support_cases set agent_id = null, assigned_at = null where id = p_case;
    end if;
    return null;
  end if;

  update public.support_cases set agent_id = v_pick, assigned_at = now() where id = p_case;
  update public.support_agents set last_assigned_at = now() where id = v_pick;
  if c.live then
    insert into public.support_messages (case_id, author_kind, body) values (p_case, 'system', v_name || ' from Suuqiye Support joined the chat.');
  end if;
  if p_ping then
    perform public._support_ping(v_pick, p_title, 'A user is waiting for you', p_case);
  end if;
  return v_pick;
end;
$$;

-- Hands out the waiting queue (and live chats whose agent has gone away) using the same rule, one case at a time.
-- Every agent that received something gets exactly ONE summary notification.
create or replace function public._support_drain()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_agent uuid;
  v_counts jsonb := '{}'::jsonb;
  v_total int := 0;
  k text;
  n int;
begin
  perform pg_advisory_xact_lock(920092);
  for r in
    select id from public.support_cases
     where status = 'awaiting_staff' and (agent_id is null or (live and not public._support_agent_online(agent_id)))
     order by last_message_at, id
     limit 30
  loop
    v_agent := public._support_route(r.id, false);
    if v_agent is not null then
      v_counts := jsonb_set(v_counts, array[v_agent::text], to_jsonb(coalesce((v_counts ->> v_agent::text)::int, 0) + 1));
      v_total := v_total + 1;
    end if;
  end loop;
  for k in select jsonb_object_keys(v_counts) loop
    n := (v_counts ->> k)::int;
    perform public._support_ping(k::uuid, 'Support', case when n = 1 then 'A chat is waiting for you' else n || ' chats are waiting for you' end, null);
  end loop;
  return v_total;
end;
$$;

-- Old call sites (support_open_case, support_open_appeal) keep calling this; it now routes to ONE agent.
create or replace function public._notify_support_staff(p_title text, p_case uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public._support_route(p_case, true, p_title);
end;
$$;

-- Authorises the private typing channel "support-typing:<case id>".
create or replace function public._support_can_type(p_case text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  begin
    v_id := p_case::uuid;
  exception when others then
    return false;
  end;
  return exists (
    select 1 from public.support_cases c
     where c.id = v_id
       and (c.user_id = auth.uid()
            or public.staff_role() = 'admin'
            or c.agent_id in (select a.id from public.support_agents a where a.user_id = auth.uid()))
  );
end;
$$;

revoke execute on function public._support_agent_online(uuid), public._support_agent_load(uuid), public._support_ping(uuid, text, text, uuid),
  public._support_route(uuid, boolean, text), public._support_drain(), public._notify_support_staff(text, uuid)
  from public, anon, authenticated;
grant execute on function public._support_can_type(text) to authenticated;
revoke execute on function public._support_can_type(text) from anon, public;

-- ============================================================================
-- 3. Agent RPCs (staff)
-- ============================================================================
create or replace function public.support_agent_save_profile(p_display_name text, p_use_profile_photo boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_display_name, ''));
  v_avatar text;
  v_row public.support_agents%rowtype;
begin
  if v_uid is null or not public.staff_can('support') then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 30 or v_name ~ '[@<>]' then
    raise exception 'Choose a name of 2-30 characters (no @, < or >)' using errcode = '22023';
  end if;
  select case when p_use_profile_photo then avatar_url end into v_avatar from public.profiles where id = v_uid;
  insert into public.support_agents (user_id, display_name, avatar_url)
  values (v_uid, v_name, v_avatar)
  on conflict (user_id) do update set display_name = excluded.display_name, avatar_url = excluded.avatar_url, active = true, updated_at = now()
  returning * into v_row;
  return jsonb_build_object('id', v_row.id, 'display_name', v_row.display_name, 'avatar_url', v_row.avatar_url);
end;
$$;

create or replace function public.support_agent_heartbeat(p_available boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  a public.support_agents%rowtype;
  v_avail boolean := coalesce(p_available, true);
begin
  if auth.uid() is null or not public.staff_can('support') then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  select * into a from public.support_agents where user_id = auth.uid() and active;
  if not found then
    raise exception 'Set up your support profile first' using errcode = 'P0001';
  end if;
  insert into public.support_agent_presence (agent_id, available, last_seen_at) values (a.id, v_avail, now())
  on conflict (agent_id) do update set available = excluded.available, last_seen_at = excluded.last_seen_at;
  if not v_avail then
    -- Going away: chats still waiting for me go back to the queue so another agent can take them.
    update public.support_cases set agent_id = null, assigned_at = null where agent_id = a.id and live and status = 'awaiting_staff';
  end if;
  perform public._support_drain();
  return jsonb_build_object('agent_id', a.id, 'available', v_avail, 'open_chats', public._support_agent_load(a.id),
                            'queued', (select count(*) from public.support_cases where status = 'awaiting_staff' and agent_id is null));
end;
$$;

create or replace function public.support_agent_stats(p_agent uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_agent uuid := p_agent;
  v_mine uuid;
begin
  if auth.uid() is null or not public.staff_can('support') then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  select id into v_mine from public.support_agents where user_id = auth.uid();
  if v_agent is null then
    v_agent := v_mine;
  elsif v_agent is distinct from v_mine and public.staff_role() <> 'admin' then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'agent_id', v_agent,
    'up', (select count(*) from public.support_ratings where agent_id = v_agent and up),
    'down', (select count(*) from public.support_ratings where agent_id = v_agent and not up),
    'handled', (select count(distinct case_id) from public.support_messages where agent_id = v_agent and author_kind = 'staff'),
    'open', coalesce(public._support_agent_load(v_agent), 0)
  );
end;
$$;

create or replace function public.support_agent_me()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  a public.support_agents%rowtype;
begin
  if auth.uid() is null or not public.staff_can('support') then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  select * into a from public.support_agents where user_id = auth.uid();
  if not found then
    return jsonb_build_object('agent', null, 'default_name', (select split_part(coalesce(nullif(btrim(full_name), ''), 'Support'), ' ', 1) from public.profiles where id = auth.uid()));
  end if;
  return jsonb_build_object(
    'agent', jsonb_build_object('id', a.id, 'display_name', a.display_name, 'avatar_url', a.avatar_url, 'active', a.active),
    'online', public._support_agent_online(a.id),
    'stats', public.support_agent_stats(a.id),
    'has_profile_photo', (select avatar_url is not null from public.profiles where id = auth.uid())
  );
end;
$$;

-- Administrators: every agent, whether online, their load and thumbs.
create or replace function public.staff_support_agents_overview()
returns table (agent_id uuid, display_name text, online boolean, open_chats int, up bigint, down bigint, handled bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if public.staff_role() <> 'admin' then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  return query
  select a.id, a.display_name, public._support_agent_online(a.id), public._support_agent_load(a.id),
         (select count(*) from public.support_ratings r where r.agent_id = a.id and r.up),
         (select count(*) from public.support_ratings r where r.agent_id = a.id and not r.up),
         (select count(distinct m.case_id) from public.support_messages m where m.agent_id = a.id and m.author_kind = 'staff')
    from public.support_agents a where a.active order by a.display_name;
end;
$$;

-- Staff inbox: 'mine' (assigned to me), 'queue' (waiting, nobody assigned) or 'all'.
create or replace function public.staff_support_inbox(p_scope text default 'mine', p_limit int default 50)
returns table (id uuid, subject text, category text, status text, live boolean, user_name text, agent_id uuid, agent_name text, mine boolean,
               last_message_at timestamptz, last_snippet text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_mine uuid;
begin
  if auth.uid() is null or not public.staff_can('support') then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if p_scope not in ('mine', 'queue', 'all') then
    raise exception 'Unknown scope' using errcode = '22023';
  end if;
  select a.id into v_mine from public.support_agents a where a.user_id = auth.uid();
  return query
  select c.id, c.subject, c.category, c.status, c.live, coalesce(p.full_name, 'SUUQIYE user'), c.agent_id, ag.display_name, (c.agent_id is not null and c.agent_id = v_mine),
         c.last_message_at, (select left(m.body, 140) from public.support_messages m where m.case_id = c.id and not m.internal order by m.created_at desc limit 1)
    from public.support_cases c
    join public.profiles p on p.id = c.user_id
    left join public.support_agents ag on ag.id = c.agent_id
   where case p_scope
           when 'mine' then c.agent_id = v_mine and c.status in ('awaiting_staff', 'awaiting_user')
           when 'queue' then c.agent_id is null and c.status = 'awaiting_staff'
           else true
         end
   order by (c.status = 'awaiting_staff') desc, c.last_message_at desc, c.id desc
   limit least(greatest(coalesce(p_limit, 50), 1), 100);
end;
$$;

-- Administrator-only takeover of a chat held by someone else (or by nobody).
create or replace function public.staff_support_take_over(p_case_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  a public.support_agents%rowtype;
  c public.support_cases%rowtype;
begin
  if public.staff_role() <> 'admin' then
    raise exception 'Only an administrator can take over a chat' using errcode = '42501';
  end if;
  select * into a from public.support_agents where user_id = auth.uid() and active;
  if not found then
    raise exception 'Set up your support profile first' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(920092);
  select * into c from public.support_cases where id = p_case_id for update;
  if not found or c.status in ('resolved', 'closed') then
    raise exception 'Case not found or already ended' using errcode = 'P0002';
  end if;
  update public.support_cases set agent_id = a.id, assigned_at = now() where id = p_case_id;
  if c.live then
    insert into public.support_messages (case_id, author_kind, body) values (p_case_id, 'system', a.display_name || ' from Suuqiye Support joined the chat.');
  end if;
end;
$$;

-- ============================================================================
-- 4. Staff replies / status: only the assigned agent
-- ============================================================================
create or replace function public.staff_support_reply(p_case_id uuid, p_body text, p_internal boolean default false)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_c public.support_cases%rowtype;
  v_a public.support_agents%rowtype;
  v_msg uuid;
  v_internal boolean := coalesce(p_internal, false);
begin
  if not public.staff_can('support') then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if p_body is null or char_length(btrim(p_body)) < 1 or char_length(p_body) > 4000 then
    raise exception 'A message of 1-4000 characters is required' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(920092);
  select * into v_c from public.support_cases where id = p_case_id for update;
  if not found then
    raise exception 'Case not found' using errcode = 'P0002';
  end if;
  if v_c.status = 'closed' then
    raise exception 'Case is closed' using errcode = '23514';
  end if;
  select * into v_a from public.support_agents where user_id = auth.uid() and active;

  if not v_internal then
    if not found then
      raise exception 'Set up your support profile first' using errcode = 'P0001';
    end if;
    if v_c.agent_id is null then
      update public.support_cases set agent_id = v_a.id, assigned_at = now() where id = p_case_id;       -- claim it
      update public.support_agents set last_assigned_at = now() where id = v_a.id;
      if v_c.live then
        insert into public.support_messages (case_id, author_kind, body) values (p_case_id, 'system', v_a.display_name || ' from Suuqiye Support joined the chat.');
      end if;
    elsif v_c.agent_id <> v_a.id then
      raise exception 'This chat is handled by another agent' using errcode = '42501';
    end if;
  end if;

  insert into public.support_messages (case_id, author_kind, body, internal, agent_id)
  values (p_case_id, 'staff', btrim(p_body), v_internal, case when v_internal then null else v_a.id end) returning id into v_msg;
  insert into public.support_message_staff (message_id, staff_id) values (v_msg, auth.uid());
  insert into public.support_case_assignments (case_id, staff_id) values (p_case_id, auth.uid()) on conflict (case_id) do nothing;
  if not v_internal then
    update public.support_cases set status = 'awaiting_user', resolved_at = null, updated_at = now(), last_message_at = now() where id = p_case_id;
    insert into public.notifications (user_id, title, body, type, data)
    values (v_c.user_id, v_a.display_name || ' · Suuqiye Support', left(btrim(p_body), 120), 'support_reply', jsonb_build_object('caseId', p_case_id));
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
declare
  v_c public.support_cases%rowtype;
  v_mine uuid;
begin
  if not public.staff_can('support') then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if p_status not in ('awaiting_staff', 'awaiting_user', 'resolved', 'closed') then
    raise exception 'Invalid case status' using errcode = '22023';
  end if;
  select * into v_c from public.support_cases where id = p_case_id for update;
  if not found then
    raise exception 'Case not found' using errcode = 'P0002';
  end if;
  select id into v_mine from public.support_agents where user_id = auth.uid();
  if v_c.agent_id is not null and v_c.agent_id is distinct from v_mine and public.staff_role() <> 'admin' then
    raise exception 'This chat is handled by another agent' using errcode = '42501';
  end if;
  update public.support_cases
     set status = p_status, updated_at = now(), last_message_at = now(),
         resolved_at = case when p_status in ('resolved', 'closed') then now() else null end
   where id = p_case_id;
  if p_status in ('resolved', 'closed') then
    insert into public.support_messages (case_id, author_kind, body)
    values (p_case_id, 'system', case when v_c.live then 'This chat has ended. Thanks for contacting Suuqiye Support.'
                                       when p_status = 'resolved' then 'Suuqiye Support Team marked this case as resolved.' else 'This case was closed.' end);
  end if;
  insert into public.admin_audit_log (admin_id, action, target_type, target_id, reason)
  values (auth.uid(), 'support_case_' || p_status, 'support_case', p_case_id::text, p_note);
end;
$$;

-- ============================================================================
-- 5. User RPCs
-- ============================================================================
-- Ends live chats the user abandoned: the agent replied and the user was silent for 30 minutes. Idempotent, harmless
-- for anyone to call (it only ever closes chats that are already idle).
create or replace function public.support_expire_idle()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ids uuid[];
begin
  with e as (
    update public.support_cases set status = 'closed', resolved_at = now(), updated_at = now()
     where live and status = 'awaiting_user' and last_message_at < now() - interval '30 minutes'
    returning id
  )
  select coalesce(array_agg(id), '{}') into v_ids from e;
  insert into public.support_messages (case_id, author_kind, body)
  select x, 'system', 'This chat ended because there was no reply for 30 minutes. You can start a new chat any time.' from unnest(v_ids) x;
  return coalesce(array_length(v_ids, 1), 0);
end;
$$;

create or replace function public.support_online_agents()
returns table (agent_id uuid, display_name text, avatar_url text)
language sql
stable
security definer
set search_path = public
as $$
  select a.id, a.display_name, a.avatar_url
    from public.support_agents a
   where auth.uid() is not null and public._support_agent_online(a.id)
   order by public._support_agent_load(a.id), a.display_name
   limit 6
$$;

-- The agents visible in one chat: the one holding it now + any who wrote in it. Only the chat's owner (or staff).
create or replace function public.support_case_agents(p_case_id uuid)
returns table (agent_id uuid, display_name text, avatar_url text, online boolean, is_current boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_c public.support_cases%rowtype;
begin
  select * into v_c from public.support_cases where id = p_case_id;
  if not found or (v_c.user_id <> auth.uid() and not public.staff_can('support')) then
    return;
  end if;
  return query
  select a.id, a.display_name, a.avatar_url, public._support_agent_online(a.id), a.id = v_c.agent_id
    from public.support_agents a
   where a.id = v_c.agent_id or a.id in (select m.agent_id from public.support_messages m where m.case_id = p_case_id and m.agent_id is not null);
end;
$$;

create or replace function public.support_start_chat(p_topic text, p_body text, p_listing_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_existing uuid;
  v_id uuid;
  v_subject text;
  v_category text;
begin
  if v_uid is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  if p_body is null or char_length(btrim(p_body)) < 1 or char_length(p_body) > 4000 then
    raise exception 'A message of 1-4000 characters is required' using errcode = '22023';
  end if;
  select case p_topic when 'account' then 'Account help' when 'listing' then 'Listing problem' when 'payment' then 'Boost or payment'
                      when 'report' then 'Report someone' when 'other' then 'Something else' end,
         case p_topic when 'account' then 'account' when 'listing' then 'listing' else 'general' end
    into v_subject, v_category;
  if v_subject is null then
    raise exception 'Invalid topic' using errcode = '22023';
  end if;
  if p_listing_id is not null and not exists (select 1 from public.listings where id = p_listing_id and user_id = v_uid) then
    raise exception 'That listing is not yours' using errcode = '42501';
  end if;

  perform public.support_expire_idle();
  select id into v_existing from public.support_cases where user_id = v_uid and live and status in ('awaiting_staff', 'awaiting_user') limit 1;
  if v_existing is not null then
    perform public.support_reply(v_existing, p_body);   -- already chatting: it is just another message in that chat
    return v_existing;
  end if;

  insert into public.support_cases (user_id, subject, category, live, listing_id) values (v_uid, v_subject, v_category, true, p_listing_id) returning id into v_id;
  insert into public.support_messages (case_id, author_kind, body) values (v_id, 'user', btrim(p_body));
  perform public._support_route(v_id, true, 'New support chat');
  return v_id;
end;
$$;

create or replace function public.support_reply(p_case_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_c public.support_cases%rowtype;
  v_msg uuid;
  v_prev text;
begin
  select * into v_c from public.support_cases where id = p_case_id and user_id = auth.uid() for update;
  if not found then
    raise exception 'Case not found' using errcode = 'P0002';
  end if;
  v_prev := v_c.status;
  if v_c.status = 'closed' or (v_c.live and v_c.status = 'resolved')
     or (v_c.status = 'resolved' and v_c.resolved_at < now() - interval '14 days') then
    raise exception 'This case is closed; please open a new one' using errcode = '23514';
  end if;
  if p_body is null or char_length(btrim(p_body)) < 1 or char_length(p_body) > 4000 then
    raise exception 'A message of 1-4000 characters is required' using errcode = '22023';
  end if;
  insert into public.support_messages (case_id, author_kind, body) values (p_case_id, 'user', btrim(p_body)) returning id into v_msg;
  update public.support_cases set status = 'awaiting_staff', resolved_at = null, updated_at = now(), last_message_at = now() where id = p_case_id;
  -- Re-checks that the agent is still around (live chats), and pings ONE agent - only when this message starts a new
  -- turn (not for every line of a burst).
  perform public._support_route(p_case_id, v_prev <> 'awaiting_staff', 'New reply on a support chat');
  return v_msg;
end;
$$;

create or replace function public.support_rate_case(p_case_id uuid, p_up boolean, p_comment text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_c public.support_cases%rowtype;
  v_agent uuid;
begin
  select * into v_c from public.support_cases where id = p_case_id and user_id = auth.uid();
  if not found then
    raise exception 'Case not found' using errcode = 'P0002';
  end if;
  if v_c.status not in ('resolved', 'closed') then
    raise exception 'You can rate a chat once it has ended' using errcode = '23514';
  end if;
  select m.agent_id into v_agent from public.support_messages m
   where m.case_id = p_case_id and m.agent_id is not null and m.author_kind = 'staff' order by m.created_at desc limit 1;
  if v_agent is null then
    raise exception 'There is nothing to rate yet' using errcode = '23514';
  end if;
  if p_up is null then
    raise exception 'Choose thumbs up or thumbs down' using errcode = '22023';
  end if;
  if p_comment is not null and char_length(p_comment) > 500 then
    raise exception 'The note is too long' using errcode = '22023';
  end if;
  insert into public.support_ratings (case_id, user_id, agent_id, up, comment)
  values (p_case_id, auth.uid(), v_agent, p_up, nullif(btrim(coalesce(p_comment, '')), ''))
  on conflict (case_id) do update set up = excluded.up, comment = excluded.comment, updated_at = now();
end;
$$;

-- ============================================================================
-- 6. admin_case_detail: add the agent (staff-only identity stays staff-only)
-- ============================================================================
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
                                                              'staff_name', (select coalesce(sp.full_name, sp.email) from public.support_message_staff ms join public.profiles sp on sp.id = ms.staff_id where ms.message_id = m.id),
                                                              'agent_name', (select ag.display_name from public.support_agents ag where ag.id = m.agent_id))
                                         order by m.created_at)
                            from public.support_messages m where m.case_id = p_case_id), '[]'::jsonb),
    'agent', (select jsonb_build_object('id', ag.id, 'display_name', ag.display_name, 'online', public._support_agent_online(ag.id),
                                        'mine', ag.user_id = auth.uid())
                from public.support_agents ag where ag.id = v_c.agent_id),
    'rating', (select jsonb_build_object('up', r.up, 'comment', r.comment) from public.support_ratings r where r.case_id = p_case_id),
    'appeal', (select to_jsonb(ap) from public.moderation_appeals ap where ap.case_id = p_case_id),
    'history', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'created_at', e.created_at, 'action', e.action, 'reason', e.reason, 'listing_id', e.listing_id) order by e.created_at desc)
                           from (select * from public.moderation_events where user_id = v_c.user_id order by created_at desc, id desc limit 20) e), '[]'::jsonb)
  );
end;
$$;

-- ============================================================================
-- 7. Grants
-- ============================================================================
grant execute on function
  public.support_agent_save_profile(text, boolean), public.support_agent_heartbeat(boolean), public.support_agent_stats(uuid), public.support_agent_me(),
  public.staff_support_agents_overview(), public.staff_support_inbox(text, int), public.staff_support_take_over(uuid),
  public.staff_support_reply(uuid, text, boolean), public.staff_set_case_status(uuid, text, text),
  public.support_expire_idle(), public.support_online_agents(), public.support_case_agents(uuid), public.support_start_chat(text, text, uuid),
  public.support_reply(uuid, text), public.support_rate_case(uuid, boolean, text), public.admin_case_detail(uuid)
to authenticated;
revoke execute on function
  public.support_agent_save_profile(text, boolean), public.support_agent_heartbeat(boolean), public.support_agent_stats(uuid), public.support_agent_me(),
  public.staff_support_agents_overview(), public.staff_support_inbox(text, int), public.staff_support_take_over(uuid),
  public.staff_support_reply(uuid, text, boolean), public.staff_set_case_status(uuid, text, text),
  public.support_expire_idle(), public.support_online_agents(), public.support_case_agents(uuid), public.support_start_chat(text, text, uuid),
  public.support_reply(uuid, text), public.support_rate_case(uuid, boolean, text), public.admin_case_detail(uuid)
from anon, public;

-- ============================================================================
-- 8. Realtime: typing indicator channel (Supabase only; skipped where realtime.messages does not exist)
-- ============================================================================
do $$
begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists "support typing read" on realtime.messages';
    execute $p$create policy "support typing read" on realtime.messages for select to authenticated
      using (realtime.messages.extension = 'broadcast' and realtime.topic() like 'support-typing:%' and public._support_can_type(split_part(realtime.topic(), ':', 2)))$p$;
    execute 'drop policy if exists "support typing write" on realtime.messages';
    execute $p$create policy "support typing write" on realtime.messages for insert to authenticated
      with check (realtime.messages.extension = 'broadcast' and realtime.topic() like 'support-typing:%' and public._support_can_type(split_part(realtime.topic(), ':', 2)))$p$;
  end if;
end $$;
