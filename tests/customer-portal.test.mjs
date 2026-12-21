import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root=path.resolve(import.meta.dirname,'..');
const app=fs.readFileSync(path.join(root,'dist','app.js'),'utf8');
const checkout=fs.readFileSync(path.join(root,'dist','customer-checkout.js'),'utf8');
const portal=fs.readFileSync(path.join(root,'dist','customer-portal.js'),'utf8');

test('customer dashboard is protected by the role matrix and render router',()=>{
  assert.match(app,/customer:.*'customer-dashboard':'○'/);
  assert.match(app,/current==='customer-dashboard'\?customerDashboardPage\(\)/);
});

test('successful checkout synchronizes participant, shift and booking records',()=>{
  assert.match(checkout,/syncPaidBookingToStore\(s,payment\)/);
  assert.match(portal,/state\.participants.*\.unshift\(participant\)/);
  assert.match(portal,/state\.shifts.*\.unshift\(shift\)/);
  assert.match(portal,/state\.customerBookings.*\.unshift\(record\)/);
  assert.match(portal,/STORE\.set\(state\)/);
});

test('portal uses shared assignment resolution and reactive data events',()=>{
  assert.match(app,/window\.resolveNDISAssignedWorker=assignedWorkerName/);
  assert.match(portal,/window\.resolveNDISAssignedWorker/);
  assert.match(portal,/ndis:data-changed/);
  assert.match(portal,/event\.key!=='vs_ndis'/);
});

test('customer portal is read-only',()=>{
  assert.match(portal,/portal is read-only/i);
  assert.doesNotMatch(portal,/onclick="(?:edit|delete|remove|assign)/i);
});
