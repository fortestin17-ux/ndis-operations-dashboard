import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root=path.resolve(import.meta.dirname,'..');
const html=fs.readFileSync(path.join(root,'dist','index.html'),'utf8');
const app=fs.readFileSync(path.join(root,'dist','app.js'),'utf8');
const landing=fs.readFileSync(path.join(root,'dist','public-landing.js'),'utf8');

test('root ships a public landing page, booking form and client login',()=>{
  assert.match(html,/id="publicLanding"/);
  assert.match(html,/id="publicBookingForm"/);
  assert.match(html,/>Client Login</);
});

test('pending booking is handed to customer checkout after authentication',()=>{
  assert.match(landing,/vs_ndis_pending_booking/);
  assert.match(landing,/sessionStorage\.getItem\('vs_role'\)==='customer'/);
  assert.match(landing,/history\.replaceState\(null,'','#checkout'\)/);
});

test('unauthenticated operational hashes return to the public shell',()=>{
  assert.match(app,/if\(!AUTH\.user\)\{showPublicLanding\(\);return\}/);
  assert.match(landing,/if\(location\.hash&&!\['#home','#services','#booking'\]\.includes\(location\.hash\)&&!\/access_token\|refresh_token\|error=\|type=\/\.test\(location\.hash\)\)history\.replaceState/);
});
