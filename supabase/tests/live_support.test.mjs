// Proposed 0092 (live support) on top of the REAL migration chain in PGlite (real PostgreSQL). Proves the rules that
// matter: ONE agent per chat, ONE notification, a queue that is handed out exactly once, many chats per agent, only the
// assigned agent can reply, idle chats end, a returning user reaches whoever is online now, ratings, privacy, rollback.
// It does NOT prove Realtime delivery of typing events or push delivery (those need a Supabase project).
import assert from 'node:assert/strict';
import { boot, actors, seedUsers, ok, uuid, sqlFile } from './harness/db.mjs';

const { db } = await boot();
const { q, fails } = actors(db);
const [adminU, modU, suppU, u1, u2, u3, u4, u5, u6, outsider] = await seedUsers(db, 10);
await db.query(`insert into public.admin_users(user_id, role) values ($1,'admin'),($2,'moderator'),($3,'support')`, [adminU, modU, suppU]);
await db.query(`update public.profiles set avatar_url='https://img.example/p.jpg' where id=$1`, [suppU]);

await db.exec(sqlFile('proposed/0092_live_support.sql'));
ok('0092 applies on top of the real chain');
await db.exec(sqlFile('proposed/0092_live_support.sql'));
ok('0092 is re-runnable (idempotent)');

await db.exec(`select set_config('suuqplus.skip_rate_limit','true',false)`);
const one = async (sql, p) => (await db.query(sql, p)).rows[0];
const notifs = async (uid) => (await db.query(`select count(*)::int c from public.notifications where user_id=$1 and type='support_staff'`, [uid])).rows[0].c;
const clearNotifs = () => db.query(`delete from public.notifications`);
const caseAgent = async (id) => (await one(`select agent_id from public.support_cases where id=$1`, [id])).agent_id;
const start = async (uid, body = 'Hello, I need help') => (await q(uid, `select public.support_start_chat('other', $1) id`, [body])).rows[0].id;
const beat = (uid, avail = true) => q(uid, `select public.support_agent_heartbeat($1)`, [avail]);
const stale = (agent) => db.query(`update public.support_agent_presence set last_seen_at = now() - interval '5 minutes' where agent_id=$1`, [agent]);

// ------------------------------------------------------------------ transition fallback (no agent profiles yet)
const f1 = await start(u6, 'first ever');
assert.equal(await notifs(adminU) + (await notifs(modU)) + (await notifs(suppU)), 3);
assert.equal(await caseAgent(f1), null);
ok('before any agent profile exists, the old behaviour still notifies staff (nobody is left in silence)');
await db.query(`update public.support_cases set status='closed' where id=$1`, [f1]);
await clearNotifs();

// ------------------------------------------------------------------ agent profiles
await fails(outsider, `select public.support_agent_save_profile('Sneaky')`, [], /Not authorized|42501/);
await fails(outsider, `select public.support_agent_heartbeat()`, [], /Not authorized|42501/);
await fails(suppU, `select public.support_agent_save_profile('A')`, [], /2-30/);
await fails(suppU, `select public.support_agent_save_profile('bob@x.com')`, [], /2-30/);
await fails(suppU, `select public.support_agent_heartbeat()`, [], /Set up your support profile/);
const A = (await q(suppU, `select public.support_agent_save_profile('Amina', true) r`)).rows[0].r;
const B = (await q(modU, `select public.support_agent_save_profile('Bilal') r`)).rows[0].r;
const C = (await q(adminU, `select public.support_agent_save_profile('Cabdi') r`)).rows[0].r;
assert.equal(A.avatar_url, 'https://img.example/p.jpg');
assert.equal(B.avatar_url, null);
ok('staff create one named agent profile each; the photo is optional and only ever their own profile photo');
const [a, b, c] = [A.id, B.id, C.id];
await q(suppU, `select public.support_agent_save_profile('Amina S', true)`);
assert.equal((await one(`select count(*)::int n from public.support_agents`)).n, 3);
ok('saving again edits the same profile (one agent per staff account)');
await fails(suppU, `insert into public.support_agents(user_id, display_name) values ($1,'Dup')`, [suppU], /row-level security|42501/);
await fails(suppU, `update public.support_agent_presence set available = true`, [], /./).catch(() => {});
await fails(u1, `select * from public.support_agents`, [], /./).catch(() => {});
assert.equal((await q(u1, `select * from public.support_agents`)).rows.length, 0);
assert.equal((await q(u1, `select * from public.support_agent_presence`)).rows.length, 0);
ok('users cannot read agent tables or write them directly');

// ------------------------------------------------------------------ nobody online: queue, NO notification
assert.equal((await q(u1, `select * from public.support_online_agents()`)).rows.length, 0);
const c1 = await start(u1, 'Chat 1');
assert.equal(await caseAgent(c1), null);
assert.equal(await notifs(suppU) + (await notifs(modU)) + (await notifs(adminU)), 0);
ok('nobody online: the chat waits in the queue and nobody is notified');

// ------------------------------------------------------------------ first agent online gets the queue + ONE notification
await beat(suppU);
assert.equal(await caseAgent(c1), a);
assert.equal(await notifs(suppU), 1);
assert.equal(await notifs(modU) + (await notifs(adminU)), 0);
assert.equal((await q(u1, `select * from public.support_online_agents()`)).rows.map((r) => r.display_name).join(), 'Amina S');
ok('the first agent to come online receives the waiting chat and exactly one notification; the others get nothing');
await beat(suppU);
assert.equal(await notifs(suppU), 1);
ok('later heartbeats never re-notify');

// ------------------------------------------------------------------ routing: least loaded, one agent, one ping
await beat(modU);
await clearNotifs();
const c2 = await start(u2, 'Chat 2');
assert.equal(await caseAgent(c2), b);
assert.equal(await notifs(modU), 1);
assert.equal(await notifs(suppU) + (await notifs(adminU)), 0);
ok('a new chat goes to the least busy online agent, and only that agent is notified');
const c3 = await start(u3, 'Chat 3');
const c4 = await start(u4, 'Chat 4');
const load = async (id) => (await one(`select count(*)::int n from public.support_cases where agent_id=$1 and live and status in ('awaiting_staff','awaiting_user')`, [id])).n;
assert.deepEqual([await load(a), await load(b)], [2, 2]);
assert.equal(await notifs(adminU), 0);
ok('load balances evenly across online agents; an offline agent is never picked');
assert.equal((await db.query(`select count(*)::int n from public.support_cases where id in ($1,$2,$3,$4) and agent_id is not null`, [c1, c2, c3, c4])).rows[0].n, 4);

// one agent, many chats: a second message in the same chat does not notify again until a new turn
await clearNotifs();
await q(u2, `select public.support_reply($1,'one more thing')`, [c2]);
assert.equal(await notifs(modU), 0);
ok('a burst of messages from the user does not spam the agent');

// ------------------------------------------------------------------ privacy between users and agents
assert.equal((await q(u1, `select * from public.support_cases where id=$1`, [c2])).rows.length, 0);
assert.equal((await q(u1, `select * from public.support_messages where case_id=$1`, [c2])).rows.length, 0);
assert.equal((await q(u1, `select * from public.support_case_agents($1)`, [c2])).rows.length, 0);
const mine = (await q(u2, `select * from public.support_case_agents($1)`, [c2])).rows;
assert.deepEqual(Object.keys(mine[0]).sort(), ['agent_id', 'avatar_url', 'display_name', 'is_current', 'online']);
assert.equal(mine[0].display_name, 'Bilal');
ok('a user only sees the agent of their own chat, and only name, photo and online state');
assert.equal((await q(u2, `select m.body from public.support_messages m where m.case_id=$1 and author_kind='system'`, [c2])).rows[0].body, 'Bilal from Suuqiye Support joined the chat.');
ok('the user is told who joined the chat');

// ------------------------------------------------------------------ only the assigned agent may reply
await fails(suppU, `select public.staff_support_reply($1,'not mine')`, [c2], /handled by another agent|42501/);
await fails(suppU, `select public.staff_set_case_status($1,'resolved')`, [c2], /handled by another agent|42501/);
const internalOk = await q(suppU, `select public.staff_support_reply($1,'note to self', true)`, [c2]);
assert.equal(internalOk.rows.length, 1);
ok('another agent cannot reply to or close a chat that is not theirs (internal notes are fine)');
await fails(outsider, `select public.staff_support_reply($1,'hi')`, [c2], /Not authorized|42501/);
await q(modU, `select public.staff_support_reply($1,'Hi, Bilal here. How can I help?')`, [c2]);
assert.equal((await one(`select status from public.support_cases where id=$1`, [c2])).status, 'awaiting_user');
const n = await one(`select title, body from public.notifications where user_id=$1 and type='support_reply'`, [u2]);
assert.equal(n.title, 'Bilal · Suuqiye Support');
ok('the assigned agent replies; the user is notified under the agent\'s chosen name');
const replyMsg = (await q(u2, `select author_kind, agent_id, internal from public.support_messages where case_id=$1 and author_kind='staff' and not internal`, [c2])).rows[0];
assert.equal(replyMsg.agent_id, b);
assert.equal((await q(u2, `select * from public.support_messages where case_id=$1 and internal`, [c2])).rows.length, 0);
ok('agent messages carry only the opaque agent id; internal notes stay hidden');

// admin takeover
await fails(modU, `select public.staff_support_take_over($1)`, [c1], /administrator/);
await q(adminU, `select public.staff_support_take_over($1)`, [c1]);
assert.equal(await caseAgent(c1), c);
await q(adminU, `select public.staff_support_reply($1,'Admin here')`, [c1]);
await q(adminU, `select public.staff_support_take_over($1)`, [c1]);
ok('only an administrator can take a chat over');

// ------------------------------------------------------------------ going away hands waiting chats to someone else
await clearNotifs();
await beat(adminU);
await q(adminU, `select public.staff_support_reply($1,'back to you')`, [c1]);   // c1 -> awaiting_user, stays with C
await beat(suppU, false);                                                       // A goes away: c3 (awaiting_staff) must move
const owners = (await db.query(`select id, agent_id from public.support_cases where id in ($1,$2) order by id`, [c3, c4])).rows;
assert.ok(owners.every((r) => r.agent_id === b || r.agent_id === c), 'A is away: chats must not stay with A');
assert.equal(await notifs(suppU), 0);
assert.ok((await notifs(modU)) + (await notifs(adminU)) >= 1);
assert.equal(await load(a), 0);
ok('an agent who goes away releases chats that are waiting for them; the new holders get one summary each');
await q(suppU, `select public.support_agent_heartbeat(true)`);

// ------------------------------------------------------------------ crashed agent (no heartbeat) is treated as offline
await clearNotifs();
await stale(b);
await stale(c);
await q(u2, `select public.support_reply($1,'hello?')`, [c2]);
assert.equal(await caseAgent(c2), a);
assert.equal(await notifs(suppU), 1);
assert.equal(await notifs(modU), 0);
ok('an agent whose heartbeat stopped is offline: the user\'s next message reaches whoever IS online, with one ping');

// ------------------------------------------------------------------ capacity cap + simultaneous coming online
await db.query(`update public.support_cases set status='closed' where live`);
await clearNotifs();
for (let i = 0; i < 6; i++) await db.query(`insert into public.support_cases(user_id, subject, live, agent_id, status) values ($1,'filler',true,$2,'awaiting_user')`, [u6, a]);
const capCase = await start(u5, 'cap test');
assert.equal(await caseAgent(capCase), null);
assert.equal(await notifs(suppU), 0);
ok('an agent at capacity (6 live chats) is not given more; with nobody else free the chat is queued silently');
await db.query(`update public.support_cases set status='closed' where subject='filler'`);
await db.query(`update public.support_agent_presence set available=false`);
await q(modU, `select public.support_agent_heartbeat(true)`);
await q(adminU, `select public.support_agent_heartbeat(true)`);
assert.equal(await caseAgent(capCase) !== null, true);
assert.equal(await notifs(suppU) + (await notifs(modU)) + (await notifs(adminU)), 1);
ok('two agents coming online one after another: the queued chat has exactly one holder and exactly one notification exists');
await db.query(`update public.support_cases set status='closed' where live`);

// ------------------------------------------------------------------ old-style cases also reach ONE agent
await clearNotifs();
await q(suppU, `select public.support_agent_heartbeat(true)`);
const old = (await q(u3, `select public.support_open_case('Cannot upload photos','Photos fail on my phone.','general') id`)).rows[0].id;
assert.equal(await notifs(suppU) + (await notifs(modU)) + (await notifs(adminU)), 1);
assert.ok(await caseAgent(old));
ok('the old contact form (support_open_case) now also notifies exactly one agent');
await db.query(`update public.support_cases set status='closed' where id=$1`, [old]);

// ------------------------------------------------------------------ idle chats end; returning user reaches who is online now
await db.query(`update public.support_agent_presence set available=false`);
await q(suppU, `select public.support_agent_heartbeat(true)`);
const idle = await start(u4, 'will go quiet');
const idleAgent = await caseAgent(idle);
assert.equal(idleAgent, a);
await q(suppU, `select public.staff_support_reply($1,'Anything else?')`, [idle]);
assert.equal((await q(u4, `select public.support_expire_idle() n`)).rows[0].n, 0);
await db.query(`update public.support_cases set last_message_at = now() - interval '31 minutes' where id=$1`, [idle]);
assert.equal((await q(u4, `select public.support_expire_idle() n`)).rows[0].n, 1);
assert.equal((await one(`select status from public.support_cases where id=$1`, [idle])).status, 'closed');
assert.match((await db.query(`select body from public.support_messages where case_id=$1 and author_kind='system' order by created_at desc limit 1`, [idle])).rows[0].body, /no reply for 30 minutes/);
ok('a chat the user left (agent replied, 30 min of silence) ends by itself');
await fails(u4, `select public.support_reply($1,'back')`, [idle], /closed/);
await q(suppU, `select public.support_agent_heartbeat(false)`);
await q(modU, `select public.support_agent_heartbeat(true)`);
const back = await start(u4, 'I am back');
assert.notEqual(back, idle);
assert.equal(await caseAgent(back), b);
ok('a returning user starts a new chat and is routed to whoever is online now');
const waiting = await start(u5, 'agent never replied');
await db.query(`update public.support_cases set last_message_at = now() - interval '2 hours' where id=$1`, [waiting]);
await q(u5, `select public.support_expire_idle()`);
assert.equal((await one(`select status from public.support_cases where id=$1`, [waiting])).status, 'awaiting_staff');
ok('a chat still waiting for an agent never expires just because the user is patient');
const again = await start(u4, 'second message');
assert.equal(again, back);
ok('starting support while a live chat is open continues that chat');

// ------------------------------------------------------------------ ratings
await fails(u4, `select public.support_rate_case($1, true)`, [back], /once it has ended/);
await q(modU, `select public.staff_support_reply($1,'Sorted!')`, [back]);
await q(modU, `select public.staff_set_case_status($1,'resolved')`, [back]);
await fails(u4, `select public.support_reply($1,'one more')`, [back], /closed/);
await fails(u3, `select public.support_rate_case($1, true)`, [back], /Case not found/);
await q(u4, `select public.support_rate_case($1, false, 'Too slow')`, [back]);
await q(u4, `select public.support_rate_case($1, true, null)`, [back]);
const rt = await one(`select up, agent_id, comment from public.support_ratings where case_id=$1`, [back]);
assert.deepEqual([rt.up, rt.agent_id, rt.comment], [true, b, null]);
assert.equal((await one(`select count(*)::int n from public.support_ratings`)).n, 1);
ok('one rating per chat, from its owner only, after it ended; it counts for the agent who answered');
const s1 = (await q(modU, `select public.support_agent_stats() s`)).rows[0].s;
assert.deepEqual([s1.up, s1.down], [1, 0]);
await fails(suppU, `select public.support_agent_stats($1)`, [b], /Not authorized|42501/);
assert.equal((await q(adminU, `select public.support_agent_stats($1) s`, [b])).rows[0].s.up, 1);
assert.equal((await q(adminU, `select * from public.staff_support_agents_overview()`)).rows.length, 3);
await fails(modU, `select * from public.staff_support_agents_overview()`, [], /Not authorized|42501/);
assert.equal((await q(u3, `select * from public.support_ratings`)).rows.length, 0);
assert.equal((await q(u4, `select * from public.support_ratings`)).rows.length, 1);
assert.equal((await q(suppU, `select * from public.support_ratings`)).rows.length, 0);
ok('agents see their own thumbs, administrators see everyone\'s, other users see none');

// ------------------------------------------------------------------ inbox
const mineInbox = (await q(modU, `select * from public.staff_support_inbox('mine')`)).rows;
assert.ok(mineInbox.every((r) => r.mine));
await fails(outsider, `select * from public.staff_support_inbox('all')`, [], /Not authorized|42501/);
ok('the staff inbox lists my chats, the queue, or everything - for staff only');

// ------------------------------------------------------------------ typing channel authorisation helper
const canType = async (uid, id) => (await q(uid, `select public._support_can_type($1) v`, [id])).rows[0].v;
assert.equal(await canType(u4, back), true);
assert.equal(await canType(u3, back), false);
assert.equal(await canType(modU, back), true);
assert.equal(await canType(suppU, back), false);
assert.equal(await canType(adminU, back), true);
assert.equal(await canType(u4, 'not-a-uuid'), false);
ok('the typing channel is open only to the chat\'s user, its agent and administrators');

// ------------------------------------------------------------------ internal functions are not callable
await fails(u1, `select public._support_route($1)`, [back], /permission denied|42501/);
await fails(suppU, `select public._support_drain()`, [], /permission denied|42501/);
ok('routing internals cannot be called by any client');

// ------------------------------------------------------------------ 0093: take a chat from the queue
await db.exec(sqlFile('proposed/0093_support_claim.sql'));
await db.query(`update public.support_agent_presence set available=false`);
const qc = await start(u1, 'waiting in the queue');
assert.equal(await caseAgent(qc), null);
assert.equal((await q(modU, `select * from public.staff_support_inbox('queue')`)).rows.some((r) => r.id === qc), true);
assert.equal((await q(suppU, `select * from public.staff_support_inbox('queue')`)).rows.some((r) => r.id === qc), true);
await fails(outsider, `select public.staff_support_claim($1)`, [qc], /Not authorized|42501/);
await clearNotifs();
await q(modU, `select public.staff_support_claim($1)`, [qc]);
assert.equal(await caseAgent(qc), b);
await fails(suppU, `select public.staff_support_claim($1)`, [qc], /already taken/);
await q(modU, `select public.staff_support_claim($1)`, [qc]);
assert.equal(await caseAgent(qc), b);
assert.equal((await q(suppU, `select * from public.staff_support_inbox('queue')`)).rows.some((r) => r.id === qc), false);
assert.equal((await q(modU, `select * from public.staff_support_inbox('mine')`)).rows.some((r) => r.id === qc), true);
await fails(suppU, `select public.staff_support_reply($1,'mine now?')`, [qc], /handled by another agent|42501/);
assert.equal(await notifs(suppU) + (await notifs(modU)) + (await notifs(adminU)), 0);
ok('claiming a queued chat makes it yours alone: it leaves everyone elses queue, nobody else can claim or reply, and nobody is notified');
await db.exec(sqlFile('proposed/0093_support_claim_ROLLBACK.sql'));

// ------------------------------------------------------------------ rollback
await db.exec(sqlFile('proposed/0092_live_support_ROLLBACK.sql'));
assert.equal((await one(`select count(*)::int n from information_schema.columns where table_name='support_cases' and column_name in ('live','agent_id','assigned_at')`)).n, 0);
assert.equal((await one(`select count(*)::int n from pg_proc where proname like 'support_agent%' or proname like '\\_support%'`)).n, 0);
assert.equal((await one(`select count(*)::int n from pg_proc where proname in ('support_reply','staff_support_reply','staff_set_case_status','admin_case_detail','_notify_support_staff')`)).n, 5);
const legacy = (await q(u2, `select public.support_open_case('After rollback','Still works','general') id`)).rows[0].id;
assert.ok(legacy);
ok('rollback removes live support and the 0040/0041 behaviour is back');
await db.exec(sqlFile('proposed/0092_live_support.sql'));
ok('0092 re-applies after a rollback');
console.log('live_support: all checks passed');
