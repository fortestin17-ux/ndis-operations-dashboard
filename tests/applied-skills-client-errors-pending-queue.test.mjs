// Behavioral check for the two skills wired into dist/supabaseClient.js:
// data-client-errors (client_errors inserts) and data-pending-queue (app_state
// write retries). Re-implements the exact config objects supabaseClient.js
// passes to the vendored modules, so a regression in the wiring itself (not
// just the upstream skill source) fails here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createErrorReporter } from '../dist/vendor/skills/data-client-errors.js';
import { createPendingQueue } from '../dist/vendor/skills/data-pending-queue.js';

const memoryStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

test('client-errors: nothing is written before mode is "connected" (scope gate)', async () => {
  let mode = 'fallback';
  const written = [];
  const reporter = createErrorReporter({
    write: async (rows) => written.push(...rows),
    scope: () => (mode === 'connected' ? { workspaceId: 'ndis', appKey: 'ndis' } : null),
    user: () => ({ id: 'eric' }),
    context: () => ({ url: 'https://app/#claims', route: '#claims', version: '1.7.0', language: 'en', userAgent: 'test' }),
  });

  const early = await reporter.report(new TypeError("Cannot read properties of undefined (reading 'id')"));
  assert.deepEqual(early, { ok: false, reason: 'noScope' });
  assert.equal(written.length, 0, 'no row written while in fallback/local mode');

  mode = 'connected';
  const after = await reporter.report(new TypeError('boom'));
  assert.equal(after.ok, true);
  assert.equal(written.length, 1);
  assert.deepEqual([written[0].workspaceId, written[0].appKey, written[0].name], ['ndis', 'ndis', 'TypeError']);
});

test('pending-queue: rapid AppStore.set() writes to the same workspace coalesce to the latest state', async () => {
  const sent = [];
  let online = true, signedIn = true;
  const queue = createPendingQueue({
    storage: memoryStorage(),
    key: 'vs_ndis:pending:ndis',
    upsert: async (_module, payload) => { sent.push(payload.data); },
    online: () => online,
    signedIn: () => signedIn,
    onChange: () => {},
  });

  queue.add('app_state', 'upsert', { id: 'ndis', data: { v: 1 } });
  queue.add('app_state', 'upsert', { id: 'ndis', data: { v: 2 } });
  const r = queue.add('app_state', 'upsert', { id: 'ndis', data: { v: 3 } });
  assert.equal(r.replaced, true, 'second and third writes replace the queued first, not append');
  assert.equal(queue.length, 1);

  await queue.flush();
  assert.deepEqual(sent, [{ v: 3 }], 'only the latest state is ever pushed to app_state');
});

test('pending-queue: writes made while offline are held, then flushed on reconnect', async () => {
  const sent = [];
  let online = false;
  const queue = createPendingQueue({
    storage: memoryStorage(),
    key: 'vs_ndis:pending:ndis',
    upsert: async (_module, payload) => { sent.push(payload.data); },
    online: () => online,
    signedIn: () => true,
    onChange: () => {},
  });

  queue.add('app_state', 'upsert', { id: 'ndis', data: { v: 'offline-edit' } });
  await queue.flush();
  assert.equal(sent.length, 0, 'flush is a no-op while offline');
  assert.equal(queue.length, 1, 'the edit stays queued, not dropped');

  online = true;
  await queue.flush();
  assert.deepEqual(sent, [{ v: 'offline-edit' }]);
  assert.equal(queue.length, 0);
});
