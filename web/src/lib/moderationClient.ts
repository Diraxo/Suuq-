// Pure helpers shared by the seller-facing moderation UI and the realtime sync — no React or platform imports,
// so the identical file lives at web/src/lib/moderationClient.ts (keep the copies in sync;
// tests/moderation.test.ts fails if they drift).

export type AccountStatus = 'active' | 'suspended' | 'banned';
export type AccountState = { status: AccountStatus; until: string | null };
export const ACTIVE_ACCOUNT: AccountState = { status: 'active', until: null };

/**
 * What the account can do RIGHT NOW. A suspension whose end date has passed is already over — the database
 * applies the same rule (account_effective_status), so the client never shows a stale restriction.
 */
export function effectiveAccountState(
  raw: { account_status?: string | null; suspended_until?: string | null } | null | undefined,
  now: Date = new Date()
): AccountState {
  const status = raw?.account_status;
  if (status === 'banned') return { status: 'banned', until: null };
  if (status === 'suspended') {
    const until = raw?.suspended_until ?? null;
    if (until && new Date(until).getTime() <= now.getTime()) return ACTIVE_ACCOUNT;
    return { status: 'suspended', until };
  }
  return ACTIVE_ACCOUNT;
}

export function isRestricted(s: AccountState): boolean {
  return s.status !== 'active';
}

// ---- listing visibility (real-time) -----------------------------------------------------------------------
export const VISIBILITY_TOPIC = 'listings:visibility';
export const VISIBILITY_EVENT = 'listing_visibility';

export type VisibilityEvent = { id: string; visible: boolean; at: number };

/** Validates a broadcast payload; anything malformed is ignored rather than trusted. */
export function parseVisibilityPayload(p: unknown): VisibilityEvent | null {
  if (!p || typeof p !== 'object') return null;
  const o = p as Record<string, unknown>;
  if (typeof o.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(o.id)) return null;
  if (typeof o.visible !== 'boolean') return null;
  const at = typeof o.at === 'number' && Number.isFinite(o.at) ? o.at : 0;
  return { id: o.id, visible: o.visible, at };
}

/**
 * Newest-wins per listing id: a duplicate (same timestamp) or out-of-order (older) event is rejected, so a
 * reconnect that replays events, or two events arriving swapped, can never flip a listing back to a stale state.
 */
export function createVisibilityGate() {
  const last = new Map<string, number>();
  return {
    accept(e: VisibilityEvent): boolean {
      const prev = last.get(e.id);
      if (prev !== undefined && e.at <= prev) return false;
      last.set(e.id, e.at);
      return true;
    },
  };
}

/** Chunks ids for hidden_listing_ids(), which caps its input (server side) at 200. */
export function chunkIds(ids: string[], size = 200): string[][] {
  const out: string[][] = [];
  const unique = Array.from(new Set(ids));
  for (let i = 0; i < unique.length; i += size) out.push(unique.slice(i, i + size));
  return out;
}

// ---- notices / support -------------------------------------------------------------------------------------
export type NoticeKind =
  | 'listing_removed' | 'listing_deactivated' | 'listing_restored' | 'warning' | 'suspension' | 'suspension_lifted'
  | 'suspension_expired' | 'ban' | 'unban' | 'appeal_approved' | 'appeal_rejected';

export type ModerationNotice = {
  id: string;
  kind: NoticeKind | string;
  title: string;
  body: string;
  fromLabel: string;
  listingId: string | null;
  appealable: boolean;
  expiresAt: string | null;
  readAt: string | null;
  createdAt: string;
};

export type SupportCaseStatus = 'awaiting_staff' | 'awaiting_user' | 'resolved' | 'closed';
export type SupportCase = {
  id: string;
  subject: string;
  category: string;
  status: SupportCaseStatus;
  listingId: string | null;
  lastMessageAt: string;
  createdAt: string;
  /** A live chat (routed to one named agent) rather than an old-style case or an appeal. */
  live: boolean;
  /** The opaque support-agent id holding the chat (never a staff account id); null while it waits in the queue. */
  agentId: string | null;
};
export type SupportMessage = { id: string; authorKind: 'user' | 'staff' | 'system'; body: string; createdAt: string; agentId: string | null };

/** The only name a seller ever sees for staff. */
export const SUPPORT_TEAM_LABEL = 'Suuqeeye Support Team';
/** Rows written before the rename (and by the database until 0094 is applied) still carry the old spelling. */
const LEGACY_SUPPORT_TEAM_LABEL = 'Suuqiye Support Team';

/** Which kinds of notice can start an appeal, and for what. */
export function appealKindFor(kind: string): 'listing' | 'suspension' | 'ban' | null {
  if (kind === 'listing_removed' || kind === 'listing_deactivated') return 'listing';
  if (kind === 'suspension') return 'suspension';
  if (kind === 'ban') return 'ban';
  return null;
}

/** Merges a pushed notice into a list: newest first, no duplicates. */
export function mergeNotice(list: ModerationNotice[], n: ModerationNotice): ModerationNotice[] {
  const rest = list.filter((x) => x.id !== n.id);
  return [n, ...rest].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function rowToNotice(r: Record<string, any>): ModerationNotice {
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    body: r.body,
    fromLabel: r.from_label ?? SUPPORT_TEAM_LABEL,
    listingId: r.listing_id ?? null,
    appealable: !!r.appealable,
    expiresAt: r.expires_at ?? null,
    readAt: r.read_at ?? null,
    createdAt: r.created_at,
  };
}

type Translate = (key: string, options?: Record<string, unknown>) => string;

/**
 * The server stores every notice in English (it is also what the push shows). The app shows it in the person's own
 * language instead: the title and the standard sentence come from the locale files by notice kind, the listing's name is
 * taken from the stored sentence, and anything a staff member typed (always appended after a blank line) is kept as
 * written. An unknown kind falls back to the stored English.
 */
export function localizeNotice(n: Pick<ModerationNotice, 'kind' | 'title' | 'body'>, t: Translate): { title: string; body: string } {
  const base = `support.notice.${n.kind}`;
  const cut = n.body.indexOf('\n\n');
  const standard = cut === -1 ? n.body : n.body.slice(0, cut);
  const staffText = cut === -1 ? '' : n.body.slice(cut);
  const item = /“([^”]*)”/.exec(standard)?.[1] ?? '';
  return {
    title: t(`${base}.title`, { defaultValue: n.title }),
    body: t(`${base}.body`, { item, defaultValue: standard }) + staffText,
  };
}

/** "Suuqeeye Support Team" in the person's language (any other sender name is shown as stored). */
export function localizeFromLabel(label: string, t: Translate): string {
  return label === SUPPORT_TEAM_LABEL || label === LEGACY_SUPPORT_TEAM_LABEL ? t('support.teamLabel', { defaultValue: SUPPORT_TEAM_LABEL }) : label;
}

export function rowToCase(r: Record<string, any>): SupportCase {
  return { id: r.id, subject: r.subject, category: r.category, status: r.status, listingId: r.listing_id ?? null, lastMessageAt: r.last_message_at, createdAt: r.created_at, live: r.live === true, agentId: r.agent_id ?? null };
}

export function rowToMessage(r: Record<string, any>): SupportMessage {
  return { id: r.id, authorKind: r.author_kind, body: r.body, createdAt: r.created_at, agentId: r.agent_id ?? null };
}

/** System lines in a chat are stored in English by the database; this shows them in the reader's language. Unknown lines stay as written. */
export function localizeSupportSystem(body: string, t: Translate): string {
  const joined = /^(.{1,60}) from (?:Suuqeeye|Suuqiye) Support joined the chat.$/.exec(body);
  if (joined) return t('support.live.sys.joined', { name: joined[1] });
  if (/^This chat has ended\. Thanks for contacting (?:Suuqeeye|Suuqiye) Support\.$/.test(body)) return t('support.live.sys.ended');
  if (body === 'This chat ended because there was no reply for 30 minutes. You can start a new chat any time.') return t('support.live.sys.idle');
  return body;
}

/** A reply can be added unless the case is closed, or resolved for more than 14 days (the server enforces it). A live chat that has ended is final: the user starts a new one. */
export function canReply(c: Pick<SupportCase, 'status'> & { resolvedAt?: string | null; live?: boolean }, now: Date = new Date()): boolean {
  if (c.status === 'closed') return false;
  if (c.live && c.status === 'resolved') return false;
  if (c.status === 'resolved' && c.resolvedAt) return now.getTime() - new Date(c.resolvedAt).getTime() <= 14 * 86_400_000;
  return true;
}
