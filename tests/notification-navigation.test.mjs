import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../dist/styles.css', import.meta.url), 'utf8');

test('all generated notification categories use the standard navigation payload', () => {
  for (const expected of [
    "type:'claim',route:'claims',targetId:c.id",
    "type:'worker-check',route:'compliance',targetId:w.id",
    "type:'participant',route:'participants',targetId:p.id",
  ]) assert.ok(app.includes(expected), `missing payload: ${expected}`);
});

test('target resolver covers every notification category', () => {
  for (const type of ['claim', 'participant', 'worker-check']) {
    assert.match(app, new RegExp(`item\\.type==='${type}'`));
  }
});

test('focus utility retries, scrolls smoothly, focuses, and replays its highlight', () => {
  assert.match(app, /function focusNotificationTarget/);
  assert.match(app, /requestAnimationFrame\(find\)/);
  assert.match(app, /scrollIntoView\(\{behavior:'smooth'/);
  assert.match(app, /focus\(\{preventScroll:true\}\)/);
  assert.match(app, /void el\.offsetWidth/);
  assert.match(css, /@keyframes notification-focus-pulse/);
  assert.match(css, /prefers-reduced-motion/);
});
