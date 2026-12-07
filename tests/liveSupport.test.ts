import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { canReply, localizeSupportSystem, rowToCase, rowToMessage } from '../lib/moderationClient';


// __dirname is .test-build/tests when compiled; the repo root is two levels up (same trick as tests/pending.ts).
const root = path.join(__dirname, '..', '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
const so = JSON.parse(read('locales/so/translation.json'));
const en = JSON.parse(read('locales/en/translation.json'));
const tr = (dict: any) => (key: string, o?: Record<string, unknown>) =>
  String(key.split('.').reduce((a: any, k) => a?.[k], dict)).replace(/\{\{(\w+)\}\}/g, (_m, n) => String(o?.[n]));

test('a live chat that has ended is final; old-style cases keep their 14-day reopening window', () => {
  const now = new Date('2026-12-05T12:00:00Z');
  const recent = new Date(now.getTime() - 86_400_000).toISOString();
  assert.equal(canReply({ status: 'awaiting_user', live: true }, now), true);
  assert.equal(canReply({ status: 'resolved', resolvedAt: recent, live: true }, now), false);
  assert.equal(canReply({ status: 'closed', live: true }, now), false);
  assert.equal(canReply({ status: 'resolved', resolvedAt: recent }, now), true);
});

test('rows map to the live fields and never carry a staff account id', () => {
  const c = rowToCase({ id: 'c', subject: 's', category: 'general', status: 'awaiting_staff', listing_id: null, last_message_at: 'x', created_at: 'y', live: true, agent_id: 'agent-1', user_id: 'u' });
  assert.equal(c.live, true);
  assert.equal(c.agentId, 'agent-1');
  assert.equal(rowToCase({ id: 'c', subject: 's', category: 'general', status: 'closed', last_message_at: 'x', created_at: 'y' }).live, false);
  const m = rowToMessage({ id: 'm', author_kind: 'staff', body: 'hi', created_at: 'z', agent_id: 'agent-1' });
  assert.equal(m.agentId, 'agent-1');
  assert.deepEqual(Object.keys(m).sort(), ['agentId', 'authorKind', 'body', 'createdAt', 'id']);
});

test('the website carries identical copies of the shared support modules', () => {
  for (const f of ['moderationClient.ts', 'supportApi.ts', 'useSupportLive.ts']) {
    assert.equal(read(`lib/${f}`), read(`web/src/lib/${f}`), `${f} must match web/src/lib/${f}`);
  }
});

test('the typing channel is private and authorised in the database', () => {
  const hook = read('lib/useSupportLive.ts');
  assert.match(hook, /private: true/);
  const sql = read('supabase/proposed/0092_live_support.sql');
  assert.match(sql, /_support_can_type/);
  assert.match(sql, /realtime\.topic\(\) like 'support-typing:%'/);
});

test('routing internals are never granted to clients and only the assigned agent can reply', () => {
  const sql = read('supabase/proposed/0092_live_support.sql');
  assert.match(sql, /revoke execute on function public\._support_agent_online[\s\S]*?_support_route[\s\S]*?_support_drain[\s\S]*?from public, anon, authenticated/);
  assert.match(sql, /This chat is handled by another agent/);
  assert.match(sql, /pg_advisory_xact_lock\(920092\)/);
});

test('the three system lines the database writes are translated, with the agent name kept; other lines are untouched', () => {
  assert.equal(localizeSupportSystem('Amina from Suuqeeye Support joined the chat.', tr(so)), 'Amina oo ka tirsan Taageerada Suuqeeye ayaa ku soo biiray wadahadalka.');
  assert.equal(localizeSupportSystem('Amina from Suuqeeye Support joined the chat.', tr(en)), 'Amina from Suuqeeye Support joined the chat.');
  assert.match(localizeSupportSystem('This chat has ended. Thanks for contacting Suuqeeye Support.', tr(so)), /^Wadahadalkan wuu dhammaaday/);
  assert.match(localizeSupportSystem('This chat ended because there was no reply for 30 minutes. You can start a new chat any time.', tr(so)), /30 daqiiqo/);
  // lines stored before the rename are still recognised
  assert.match(localizeSupportSystem('Amina from Suuqiye Support joined the chat.', tr(so)), /Taageerada Suuqeeye/);
  assert.match(localizeSupportSystem('This chat has ended. Thanks for contacting Suuqiye Support.', tr(so)), /^Wadahadalkan wuu dhammaaday/);
  assert.equal(localizeSupportSystem('Your appeal was approved.', tr(so)), 'Your appeal was approved.');
});

test('the database wording the app matches on has not drifted', () => {
  // 0094 renames the brand inside whatever the database already has, so compare against the renamed wording.
  const sql = fs.readFileSync(path.join(root, 'supabase/proposed/0092_live_support.sql'), 'utf8').replace(/Suuqiye/g, 'Suuqeeye');
  for (const line of [' from Suuqeeye Support joined the chat.', 'This chat has ended. Thanks for contacting Suuqeeye Support.', 'This chat ended because there was no reply for 30 minutes. You can start a new chat any time.']) assert.ok(sql.includes(line), line);
});
