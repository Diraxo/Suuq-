-- 0093 — "Take this chat": an agent claims a chat that is waiting in the queue.
-- PROPOSED, not applied. Requires 0092. Rollback: 0093_support_claim_ROLLBACK.sql.
--
-- The claim is atomic (same advisory lock as routing): the first agent to claim a queued chat becomes its only holder;
-- anyone else who tries afterwards gets "already taken". Once claimed it leaves every other agent's Queue, and only the
-- holder can reply. No notification is sent to anyone (the agent is acting on it right now).
create or replace function public.staff_support_claim(p_case_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  a public.support_agents%rowtype;
  c public.support_cases%rowtype;
begin
  if auth.uid() is null or not public.staff_can('support') then
    raise exception 'Not authorized' using errcode = '42501';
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
  if c.agent_id is not null then
    if c.agent_id = a.id then
      return;
    end if;
    raise exception 'This chat was already taken by another agent' using errcode = '42501';
  end if;
  update public.support_cases set agent_id = a.id, assigned_at = now() where id = p_case_id;
  update public.support_agents set last_assigned_at = now() where id = a.id;
  if c.live then
    insert into public.support_messages (case_id, author_kind, body) values (p_case_id, 'system', a.display_name || ' from Suuqiye Support joined the chat.');
  end if;
end;
$$;
grant execute on function public.staff_support_claim(uuid) to authenticated;
revoke execute on function public.staff_support_claim(uuid) from anon, public;
