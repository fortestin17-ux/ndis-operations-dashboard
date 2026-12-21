import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root=path.resolve(import.meta.dirname,'..');
const app=fs.readFileSync(path.join(root,'dist','app.js'),'utf8');
const checkout=fs.readFileSync(path.join(root,'dist','customer-checkout.js'),'utf8');
const critical=fs.readFileSync(path.join(root,'dist','critical-fixes.js'),'utf8');

test('demo logins exist only for local fallback mode; customer role is restricted to checkout',()=>{
  assert.doesNotMatch(app,/Customer1234/);
  assert.match(app,/login\(id,pw\)\{if\(window\.AppStore&&AppStore\.mode&&AppStore\.mode\(\)!=='fallback'\)return false;/);
  assert.match(app,/customer:\{overview:'·',participants:'·',schedule:'·',claims:'·',compliance:'·',reports:'·',usage:'·',settings:'·',checkout:'●','customer-dashboard':'○','customer-profile':'●'\}/);
  assert.match(app,/source\.filter\(m=>AUTH\.canModule\(m\[0\]\)\)/);
});

test('admin retains full operational access but not the customer-only modules',()=>{
  assert.match(app,/admin:\{overview:'●',participants:'●',schedule:'●',claims:'●',compliance:'●',reports:'●',usage:'●',settings:'●',checkout:'·','customer-dashboard':'·','customer-profile':'·'\}/);
  assert.match(app,/canAction\(mod\).*m\[mod\]==='●'/);
});

test('customer checkout state is scoped per signed-in user',()=>{
  assert.match(checkout,/function scopedKey\(base\)\{const id=activeUserId\(\);return id\?base\+':'\+id:base\}/);
  // the bare keys must never be read or written directly - always through scopedKey()
  assert.match(checkout,/localStorage\.getItem\(scopedKey\(STORAGE_KEY\)/);
  assert.match(checkout,/localStorage\.setItem\(scopedKey\(STORAGE_KEY\)/);
  assert.match(checkout,/localStorage\.getItem\(scopedKey\(PAYMENTS_KEY\)/);
  assert.match(checkout,/localStorage\.setItem\(scopedKey\(PAYMENTS_KEY\)/);
  assert.doesNotMatch(checkout,/localStorage\.(?:get|set)Item\((?:STORAGE_KEY|PAYMENTS_KEY)\)/);
});

test('checkout details are remembered so repeat bookings only need Continue',()=>{
  assert.match(checkout,/saveProfile\(s\.customer\)/);
  assert.match(checkout,/next\.customer=Object\.assign\(\{\},loadProfile\(\),next\.customer\|\|\{\}\)/);
});

test('first customer login requires a complete profile and NDIS budget',()=>{
  assert.match(checkout,/function customerProfileComplete\(\)/);
  assert.match(checkout,/Number\(p\.planBudget\)>0/);
  assert.match(checkout,/openCustomerProfile\(true\)/);
  assert.match(checkout,/name="planBudget" type="number" min="0\.01"/);
});

test('customer can review and edit My Profile and bookings reuse it',()=>{
  const cx=fs.readFileSync(path.join(root,'dist','customer-experience.js'),'utf8');
  assert.match(checkout,/function saveCustomerProfilePage\(event,required=false\)/);
  assert.match(checkout,/saveProfile\(profile\)/);
  assert.match(checkout,/checkout\.customer=profile/);
  assert.match(checkout,/function checkoutPageV3\(\).*state\.step===1&&customerProfileComplete\(\)/);
  assert.match(app,/\['customer-dashboard','My services','[^']+',true\],\['customer-profile','My profile','[^']+',true\]/);
  assert.match(app,/current==='customer-profile'\?customerProfilePage\(\)/);
  assert.doesNotMatch(cx,/onclick="openCustomerProfile\(false\)"/);
  assert.match(cx,/if\(window\.customerProfileComplete&&!customerProfileComplete\(\)\)return openCustomerProfile\(true\)/);
});

test('inline checkout Continue and Pay handlers are exported to window',()=>{
  assert.match(checkout,/Object\.assign\(window,\{[^}]*checkoutConfirmV2[^}]*checkoutPayV2/);
});

test('helpers the customer experience layer depends on are exported',()=>{
  const portal=fs.readFileSync(path.join(root,'dist','customer-portal.js'),'utf8');
  for(const name of ['currentCustomerId','customerRecords','portalBookingStatus']) assert.match(portal,new RegExp('Object\\.assign\\(window,\\{[^}]*\\b'+name+'\\b'),name+' must be on window');
  for(const name of ['loadCheckout','saveCheckout']) assert.match(checkout,new RegExp('Object\\.assign\\(window,\\{[^}]*\\b'+name+'\\b'),name+' must be on window');
});

test('customer-booked shifts are confirmed before they can start',()=>{
  const improvements=fs.readFileSync(path.join(root,'dist','improvements.js'),'utf8');
  for(const [label,src] of [['app.js',app],['improvements.js',improvements]]){
    assert.match(src,/x\.status==='pending'\)return `<button class="btn primary next-action-pill" onclick="setShiftStatus\('\$\{x\.id\}','scheduled'\)">/,label+' needs the confirm action');
    assert.match(src,/\['pending','scheduled','in_progress','completed','cancelled'\]/,label+' needs pending in the status filter');
  }
});

test('a pending customer booking cannot be confirmed until a worker is assigned',()=>{
  assert.match(app,/status==='scheduled'&&sh\.status==='pending'&&!assignedWorkerName\(sh\)/);
  assert.match(app,/toast\(t\('schedule\.workerRequired'\)\);return/);
  for(const message of ['Assign a worker before confirming this booking.','Phải chọn nhân viên trước khi xác nhận lịch này.','이 예약을 확인하기 전에 담당 직원을 배정하세요.']) assert.ok(app.includes(message));
});

test('a staff confirmation is visible to the customer as its own state',()=>{
  const portal=fs.readFileSync(path.join(root,'dist','customer-portal.js'),'utf8');
  const cx=fs.readFileSync(path.join(root,'dist','customer-experience.js'),'utf8');
  const css=fs.readFileSync(path.join(root,'dist','customer-experience.css'),'utf8');
  // a scheduled shift with no worker yet must read as confirmed, not pending
  assert.match(portal,/if\(raw==='scheduled'\|\|raw==='confirmed'\)return'confirmed'/);
  // ...and an assigned worker still wins over a bare confirmation
  assert.ok(portal.indexOf('resolveNDISAssignedWorker')<portal.indexOf("raw==='scheduled'"),'assigned must be checked before confirmed');
  assert.match(cx,/const order=\['pending','confirmed','assigned','in_progress','completed'\]/);
  assert.match(css,/\.customer-status-track\{display:grid;grid-template-columns:repeat\(5,1fr\)/);
  for(const l of ['Confirmed','Đã xác nhận','확인됨']) assert.ok(portal.includes(l),'missing confirmed label: '+l);
});

test('checkout details saved before namespacing are adopted, customer only',()=>{
  assert.match(checkout,/function migrateLegacyCheckout\(\)/);
  // guarded on the customer role so an admin cannot inherit the shared record
  assert.match(checkout,/!=='customer'\)return/);
  // the bare key is dropped once adopted, so it cannot be picked up twice
  assert.match(checkout,/localStorage\.removeItem\(base\)/);
  assert.match(checkout,/function loadCheckout\(\)\{migrateLegacyCheckout\(\)/);
  assert.match(checkout,/function paymentHistory\(\)\{migrateLegacyCheckout\(\)/);
});

test('role matrix uses readable labels and a full-width layout',()=>{
  const css=fs.readFileSync(path.join(root,'dist','styles.css'),'utf8');
  // option text is localised words; the stored value stays the compact glyph
  assert.match(app,/function rbacLevelLabel\(level\)/);
  assert.match(app,/>\$\{esc\(rbacLevelLabel\(l\)\)\}<\/option>/);
  assert.match(app,/settings\.roleLevelFull/);
  assert.match(app,/settings\.roleLevelRead/);
  assert.match(app,/settings\.roleLevelNone/);
  // no glyphs left in the legend, where '·' as both separator and value read as a broken character
  assert.doesNotMatch(app,/'settings\.roleLegend':'[^']*●/);
  assert.match(css,/\.settings-card\.role-manager\{grid-column:1\/-1\}/);
  assert.match(css,/\.role-manager \.rbac-table th,\.role-manager \.rbac-table td\{white-space:nowrap/);
});

test('plan budget is captured separately from the price of the booked service',()=>{
  const portal=fs.readFileSync(path.join(root,'dist','customer-portal.js'),'utf8');
  // the participant's plan budget comes from what the customer declared, never from the payment
  assert.match(portal,/budget:Number\(customer\.planBudget\)\|\|0,spent:Number\(payment\.amount\)\|\|0/);
  assert.doesNotMatch(portal,/budget:Number\(payment\.amount\)/);
  assert.match(checkout,/<input name="planBudget"/);
  assert.match(checkout,/planBudget=String\(f\.get\('planBudget'\)\|\|''\)\.trim\(\)/);
  // a customer may leave it blank, so every budget percentage must survive a zero divisor
  assert.doesNotMatch(app,/[^?]Math\.round\(p\.spent\/p\.budget\*100\)/);
  assert.match(app,/p\.budget\?Math\.round\(p\.spent\/p\.budget\*100\)/);
});

test('customer billing exposes the NDIS invoice document',()=>{
  const cx=fs.readFileSync(path.join(root,'dist','customer-experience.js'),'utf8');
  assert.match(cx,/window\.openCustomerInvoice=function\(bookingId\)/);
  assert.match(cx,/onclick="openCustomerInvoice\('\$\{safe\(r\.b\.id\)\}'\)"/);
  assert.match(cx,/class="invoice-paper"/);
  for(const k of ['invoiceDoc','ndisNo','unitRate','viewInvoice']) assert.ok(cx.includes(k+":'"),'missing invoice key: '+k);
  // duration has to reach the record, otherwise the invoice cannot show hours x rate
  const portal=fs.readFileSync(path.join(root,'dist','customer-portal.js'),'utf8');
  assert.match(portal,/duration:Number\(booking\.duration\)\|\|0/);
});

test('the roster live-sync block is gone',()=>{
  const cx=fs.readFileSync(path.join(root,'dist','customer-experience.js'),'utf8');
  const css=fs.readFileSync(path.join(root,'dist','customer-experience.css'),'utf8');
  assert.doesNotMatch(cx,/cx-roster-sync/);
  assert.doesNotMatch(css,/cx-roster-sync/);
  for(const dead of ["live:'","liveDetail:'","needsWorker:'"]) assert.ok(!cx.includes(dead),'dead copy left behind: '+dead);
  // the origin marker on customer-booked rows is a separate feature and stays
  assert.match(cx,/cx-origin/);
});

test('wide settings tables scroll inside their card instead of stretching the page',()=>{
  const css=fs.readFileSync(path.join(root,'dist','styles.css'),'utf8');
  // grid items default to min-width:auto, which lets a wide table push the whole page sideways
  assert.match(css,/\.settings-grid>\*\{min-width:0\}/);
  assert.match(css,/\.role-manager\{min-width:0\}/);
  assert.match(css,/\.role-manager \.table-wrap\{overflow-x:auto;max-width:100%\}/);
  // the read-only matrix needs the same scroller as every other wide table
  assert.match(app,/<div class="table-wrap"><table class="rbac-table"><thead><tr><th>\$\{t\('settings\.role'\)\}/);
});

test('admin can add roles and define each role permissions',()=>{
  assert.match(app,/const RBAC_MODULES=\[/);
  assert.match(app,/function addRole\(\)\{if\(!AUTH\.can\(\)\)/);
  assert.match(app,/function saveRoleConfig\(\)\{if\(!AUTH\.can\(\)\)/);
  assert.match(app,/function deleteRole\(role\)\{if\(!AUTH\.can\(\)\)/);
  assert.match(app,/function resetRoleConfig\(\)\{if\(!AUTH\.can\(\)\)/);
  // admin must never be able to revoke its own settings access
  assert.match(app,/RBAC_MATRIX\.admin\.settings='●'/);
  assert.match(app,/r==='admin'&&m==='settings'\?'disabled':''/);
});

test('account management is admin-only and includes customer assignment',()=>{
  assert.match(critical,/function admin\(\)\{return AUTH\.role==='admin'\}/);
  assert.match(critical,/<option value="customer">Customer<\/option>/);
});

test('customer selects an admin-priced product instead of typing a price',()=>{
  assert.match(checkout,/const DEFAULT_CATALOG=/);
  assert.match(checkout,/function productCatalogCard\(\)/);
  assert.match(checkout,/name="productId"/);
  assert.match(checkout,/selected\.price/);
  assert.doesNotMatch(checkout,/checkoutConfirmV2[\s\S]{0,300}f\.get\('amount'\)/);
});

test('checkout uses a self-contained local payment simulation',()=>{
  assert.match(checkout,/mockStripeCreatePaymentIntent\(payload\)/);
  assert.match(checkout,/mockStripeConfirmPayment\(intent,payload\)/);
  assert.match(checkout,/mockStripeWebhook\(confirmed\)/);
  assert.match(checkout,/onsubmit="checkoutPayMock\(event\)"/);
  assert.doesNotMatch(checkout,/https:\/\/js\.stripe\.com\/v3\//);
  assert.doesNotMatch(checkout,/fetch\('\/api\/create-payment-intent'/);
});

test('payment history shows service, price, and booking time',()=>{
  assert.match(checkout,/p\.service\|\|'NDIS service'/);
  assert.match(checkout,/p\.bookingTime\|\|p\.createdAt/);
  assert.match(checkout,/bookingTime:\[s\.order\.date,s\.order\.time\]/);
});
