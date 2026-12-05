'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { AgentAvatar } from '@/components/support/AgentAvatar';
import { AdminList, AdminListRow, AdminPageHeader, AdminPager, FilterChips, FilterSelect, ListSkeleton } from '@/components/AdminUI';
import { MessageSquare } from '@/lib/icons';
import { AdminCaseRow, listAdminCases, listSupportAgentsOverview, listSupportInbox, saveSupportAgentProfile, SupportAgentOverview, SupportInboxRow } from '@/services/admin';
import { useSupportAgent } from '@/lib/supportAgent';
import { useStaffRole } from '@/lib/staffRole';
import { supabase } from '@/lib/supabase';
import { formatWhen } from '@/lib/adminDate';
import { resultLine, sentenceCase } from '@/lib/adminText';
import { createLatestGuard } from '@/lib/refreshController';

const PAGE_SIZE = 25;
const FILTERS = [
  { value: '', label: 'All cases' },
  { value: 'open', label: 'Open' },
  { value: 'awaiting_staff', label: 'Awaiting us' },
  { value: 'awaiting_user', label: 'Awaiting seller' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

const TONE: Record<string, 'warning' | 'accent' | 'success' | 'neutral'> = {
  awaiting_staff: 'warning',
  awaiting_user: 'accent',
  resolved: 'success',
  closed: 'neutral',
};
const LABEL: Record<string, string> = { open: 'Open', awaiting_staff: 'Awaiting us', awaiting_user: 'Awaiting seller', resolved: 'Resolved', closed: 'Closed' };

type Scope = 'mine' | 'queue' | 'all';

// ── Your support profile: the name and photo users see, your availability, your thumbs ─────────────────────────
function AgentPanel() {
  const { me, loaded, available, setAvailable, refresh, queued } = useSupportAgent();
  const role = useStaffRole();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [usePhoto, setUsePhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [team, setTeam] = useState<SupportAgentOverview[] | null>(null);

  const agent = me?.agent ?? null;
  useEffect(() => {
    if (role !== 'admin') return;
    let alive = true;
    const run = () => void listSupportAgentsOverview().then((t) => alive && setTeam(t));
    run();
    const timer = setInterval(run, 20_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [role]);

  if (!loaded) return <div className="mb-5 h-28 animate-pulse rounded-xl bg-surface" />;

  const startEdit = () => {
    setName(agent?.display_name ?? me?.default_name ?? '');
    setUsePhoto(!!agent?.avatar_url);
    setError(null);
    setEditing(true);
  };
  const save = async () => {
    setSaving(true);
    setError(null);
    const r = await saveSupportAgentProfile(name, usePhoto);
    setSaving(false);
    if (r.error) return setError(r.error);
    setEditing(false);
    await refresh();
  };

  const form = (
    <div className="mt-3 max-w-md">
      <label className="block text-sm font-medium text-textPrimary">
        Name users will see
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="e.g. Amina" className="mt-1 w-full rounded-md border border-border bg-inputBackground p-2.5 text-base outline-none focus:border-primary md:text-sm" />
      </label>
      {me?.has_profile_photo && (
        <label className="mt-3 flex items-center gap-2 text-sm text-textSecondary">
          <input type="checkbox" checked={usePhoto} onChange={(e) => setUsePhoto(e.target.checked)} />
          Show my profile photo (otherwise users see the first letter of your name)
        </label>
      )}
      <p className="mt-2 text-xs text-textMuted">Users never see your email or account name. Only this name and photo.</p>
      {error && (
        <p className="mt-2 text-sm text-error" role="alert">
          {error}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <Button size="sm" loading={saving} disabled={name.trim().length < 2} onClick={save}>
          Save
        </Button>
        {agent && (
          <Button size="sm" variant="outline" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="mb-5 rounded-xl border border-border bg-surface p-4 shadow-sm">
      {!agent ? (
        <>
          <p className="text-base font-semibold text-textPrimary">Set up your support name</p>
          <p className="mt-1 text-sm text-textSecondary">Before you can chat with users, choose the name (and optionally the photo) they will see. You can change it any time.</p>
          {editing && form}
          {!editing && (
            <div className="mt-3">
              <Button size="sm" onClick={startEdit}>
                Choose my name
              </Button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <AgentAvatar name={agent.display_name} url={agent.avatar_url} size={48} online={available} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-semibold text-textPrimary">{agent.display_name}</p>
              <p className="text-sm text-textSecondary">
                {available ? 'Online. New chats can be sent to you.' : 'Away. You will not be given new chats.'}
                {available && queued > 0 && ` ${queued} waiting in the queue.`}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={available}
              aria-label="Available for chats"
              onClick={() => setAvailable(!available)}
              className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${available ? 'bg-success' : 'bg-border'}`}
            >
              <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${available ? 'left-7' : 'left-1'}`} />
            </button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-textSecondary">
            <span className="inline-flex items-center gap-1.5">
              <ThumbsUp size={16} className="text-success" aria-hidden="true" /> {me?.stats?.up ?? 0}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ThumbsDown size={16} className="text-error" aria-hidden="true" /> {me?.stats?.down ?? 0}
            </span>
            <span>{me?.stats?.handled ?? 0} chats handled</span>
            <span>{me?.stats?.open ?? 0} open now</span>
            {!editing && (
              <button type="button" onClick={startEdit} className="ml-auto text-primary underline">
                Edit name and photo
              </button>
            )}
          </div>
          {editing && form}
        </>
      )}

      {role === 'admin' && team && team.length > 0 && (
        <div className="mt-4 border-t border-border pt-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-textMuted">Team</p>
          <div className="divide-y divide-border text-sm">
            {team.map((a) => (
              <div key={a.agent_id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                <span className="flex min-w-[8rem] items-center gap-2 font-medium text-textPrimary">
                  <span className={`h-2 w-2 rounded-full ${a.online ? 'bg-success' : 'bg-textMuted'}`} aria-hidden="true" />
                  {a.display_name}
                </span>
                <span className="text-textSecondary">{a.online ? 'Online' : 'Away'}</span>
                <span className="text-textSecondary">{a.open_chats} open</span>
                <span className="inline-flex items-center gap-1 text-textSecondary">
                  <ThumbsUp size={14} aria-hidden="true" /> {a.up}
                </span>
                <span className="inline-flex items-center gap-1 text-textSecondary">
                  <ThumbsDown size={14} aria-hidden="true" /> {a.down}
                </span>
                <span className="text-textMuted">{a.handled} handled</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── My chats / Queue ─────────────────────────────────────────────────────────────────────────────────────────
function InboxList({ scope }: { scope: 'mine' | 'queue' }) {
  const [rows, setRows] = useState<SupportInboxRow[] | null>(null);
  const guard = useRef(createLatestGuard()).current;
  const load = useCallback(() => {
    const ticket = guard.next();
    listSupportInbox(scope).then((r) => guard.isLatest(ticket) && setRows(r));
  }, [scope, guard]);

  useEffect(() => {
    setRows(null);
    load();
    const timer = setInterval(load, 15_000);
    // Staff may read every case, so changes arrive instantly; the timer is the safety net.
    const ch = supabase.channel(`admin-support-inbox-${scope}`).on('postgres_changes', { event: '*', schema: 'public', table: 'support_cases' }, load).subscribe();
    return () => {
      clearInterval(timer);
      void supabase.removeChannel(ch);
    };
  }, [scope, load]);

  if (!rows) return <ListSkeleton label="Loading chats" />;
  if (rows.length === 0) {
    return <EmptyState icon={MessageSquare} title={scope === 'mine' ? 'No chats assigned to you' : 'The queue is empty'} message={scope === 'mine' ? 'When you are available, new chats are given to you one at a time.' : 'Nobody is waiting for an agent.'} />;
  }
  return (
    <AdminList>
      {rows.map((c) => (
        <AdminListRow
          key={c.id}
          href={`/admin/support/${c.id}`}
          title={c.subject}
          badges={
            <>
              <Badge label={LABEL[c.status] ?? sentenceCase(c.status)} tone={TONE[c.status] ?? 'neutral'} />
              {c.live && <Badge label="Live chat" tone="accent" />}
            </>
          }
          meta={
            <>
              <span className="font-medium text-textSecondary">{c.user_name}</span>
              <span>Last message {formatWhen(c.last_message_at)}</span>
            </>
          }
          snippet={c.last_snippet}
        />
      ))}
    </AdminList>
  );
}

// ── Everything (the original case list, with status filter and paging) ───────────────────────────────────────
function AllCases() {
  const params = useSearchParams();
  const [status, setStatus] = useState(params.get('status') ?? '');
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<AdminCaseRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const guard = useRef(createLatestGuard()).current;

  useEffect(() => setPage(0), [status]);
  useEffect(() => {
    const ticket = guard.next();
    setError(null);
    setRows(null);
    listAdminCases(status || null, page, PAGE_SIZE).then((r) => {
      if (!guard.isLatest(ticket)) return;
      if (r.error) setError(r.error);
      setRows(r.rows);
      setTotal(r.total);
    });
  }, [status, page]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <div className="mb-4 rounded-xl border border-border bg-surface p-3 shadow-sm">
        <FilterSelect label="Show" options={FILTERS} value={status} onChange={setStatus} />
      </div>
      {error && (
        <p className="mb-3 text-sm text-error" role="alert">
          {error}
        </p>
      )}
      {!rows ? (
        <ListSkeleton label="Loading cases" />
      ) : rows.length === 0 ? (
        <EmptyState icon={MessageSquare} title="No cases" message="Nothing matches this filter." />
      ) : (
        <>
          <AdminList>
            {rows.map((c) => (
              <AdminListRow
                key={c.id}
                href={`/admin/support/${c.id}`}
                title={c.subject}
                badges={
                  <>
                    <Badge label={LABEL[c.status] ?? sentenceCase(c.status)} tone={TONE[c.status] ?? 'neutral'} />
                    {c.appeal_id && <Badge label={`Appeal · ${sentenceCase(c.appeal_status ?? '')}`} tone={c.appeal_status === 'pending' ? 'warning' : 'neutral'} />}
                  </>
                }
                meta={
                  <>
                    <span className="font-medium text-textSecondary">{c.user_name}</span>
                    <span>Last message {formatWhen(c.last_message_at)}</span>
                  </>
                }
                snippet={c.last_snippet}
              />
            ))}
          </AdminList>
          <AdminPager summary={resultLine(total, 'case', page, pages)} page={page} pages={pages} onPage={setPage} />
        </>
      )}
    </>
  );
}

function SupportInner() {
  const { me } = useSupportAgent();
  const [scope, setScope] = useState<Scope>(me?.agent ? 'mine' : 'all');
  const [touched, setTouched] = useState(false);
  // Default to "My chats" once we know this staff member is an agent (unless they already picked a tab).
  useEffect(() => {
    if (!touched && me?.agent) setScope('mine');
  }, [me?.agent, touched]);

  return (
    <div>
      <AdminPageHeader title="Support" description="Live chats are given to one agent at a time. Only that agent is notified, and only that agent can reply." />
      <AgentPanel />
      <div className="mb-4">
        <FilterChips
          label="Chats"
          value={scope}
          onChange={(v) => {
            setTouched(true);
            setScope(v);
          }}
          options={[
            { value: 'mine', label: 'My chats' },
            { value: 'queue', label: 'Queue' },
            { value: 'all', label: 'All cases' },
          ]}
        />
      </div>
      {scope === 'all' ? <AllCases /> : <InboxList scope={scope} />}
    </div>
  );
}

export default function AdminSupportPage() {
  return (
    <Suspense>
      <SupportInner />
    </Suspense>
  );
}
