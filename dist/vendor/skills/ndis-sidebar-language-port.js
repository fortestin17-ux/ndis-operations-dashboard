// ndis-sidebar-language-port — wires two more ported skills into Settings:
//   1. setting-sidebar-menu: replaces the reorder-only "Sidebar control" card with the
//      real editor (reorder + rename + hide, draft/commit, 'settings' locked as adminOnly
//      so there is always a route back to this screen).
//   2. setting-language-overrides: adds an admin-editable per-string override table under
//      the existing "Language" picker, for whichever language is currently selected.
//
// Loaded as a module (deferred) after app.js and after ndis-settings-extras.js, so
// `window.settings`/`window.modules`/`window.t` are already the latest wrapped versions —
// same technique those files use.
//
// Known limitation: `allKeys()` for the override editor is built by watching
// `[data-i18n]`/`[data-i18n-placeholder]` elements as they render, not by reading app.js's
// internal EN/OV/EXTRA_I18N tables directly — those are block-scoped consts in a classic
// script and never reach `window`. In practice the catalogue fills in after a normal
// session of clicking through the app. Admins can also type any key directly via "Add key".

import { createSidebarMenuEditor } from './setting-sidebar-menu.js';
import { createLanguageOverrides } from './setting-language-overrides.js';

const SIDEBAR_KEY = 'vs_ndis_sidebar_menu';
const I18N_OV_KEY = 'vs_ndis_i18n_overrides';
const STORE_KEY = 'vs_ndis';

const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isAdmin = () => { try { return sessionStorage.getItem('vs_role') === 'admin'; } catch { return false; } };
const curLang = () => { try { return localStorage.getItem('vs_ndis:language') || 'en-AU'; } catch { return 'en-AU'; } };

function appendAudit(module, action, detail) {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY)) || {};
    s.audit = s.audit || [];
    let user = '', role = '';
    try { user = sessionStorage.getItem('vs_user') || ''; role = sessionStorage.getItem('vs_role') || ''; } catch { /* ignore */ }
    s.audit.unshift({ at: new Date().toISOString(), user, role, module, action, detail: detail || '' });
    if (s.audit.length > 500) s.audit.length = 500;
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent('ndis:data-changed', { detail: { source: 'ndis' } }));
}

// ============================================================================
// 1. Sidebar menu editor
// ============================================================================

const baseModulesFn = window.modules;

function readSidebarConfig() {
  try { return JSON.parse(localStorage.getItem(SIDEBAR_KEY)) || {}; } catch { return {}; }
}
function writeSidebarConfig(patch) {
  const cur = readSidebarConfig();
  Object.assign(cur, patch);
  try { localStorage.setItem(SIDEBAR_KEY, JSON.stringify(cur)); } catch { /* ignore */ }
}

function sbmRegistry() {
  const out = {};
  baseModulesFn().forEach(([id, label, icon]) => { out[id] = { icon, adminOnly: id === 'settings' }; });
  return out;
}
function sbmBaseLabel(id) {
  const m = baseModulesFn().find((x) => x[0] === id);
  if (!m) return id;
  return m[3] ? m[1] : (window.t ? window.t(m[1]) : m[1]);
}

// Built lazily, not at module-eval time: at page load the viewer isn't signed in yet, so
// `modules()` (role-filtered) would hand back an incomplete registry. Settings is
// admin-only, so by the time this is first needed, the full set is available.
let _sidebarMenu = null;
function sidebarMenu() {
  if (!_sidebarMenu) {
    _sidebarMenu = createSidebarMenuEditor({
      modules: sbmRegistry(),
      config: readSidebarConfig,
      baseLabel: sbmBaseLabel,
      canEdit: isAdmin,
      async save(patch) { writeSidebarConfig(patch); },
      audit: (e) => appendAudit('settings', e.action, `sidebar: ${e.after}`),
    });
  }
  return _sidebarMenu;
}

// `window.modules` wrap — applies the committed order/hide/rename to the real nav,
// not just the settings-page preview.
if (!baseModulesFn.__ndisSidebarMenuWrapped) {
  function wrappedModules() {
    const base = baseModulesFn();
    const cfg = readSidebarConfig();
    if (!cfg.MENU_ORDER || !cfg.MENU_ORDER.length) return base;
    const byId = Object.fromEntries(base.map((m) => [m[0], m]));
    const order = cfg.MENU_ORDER.filter((id) => byId[id])
      .concat(base.map((m) => m[0]).filter((id) => !cfg.MENU_ORDER.includes(id)));
    return order.map((id) => {
      const b = byId[id];
      if (id !== 'settings' && cfg.MENUS && cfg.MENUS[id] === false) return null;
      const label = (cfg.MENU_LABELS && cfg.MENU_LABELS[id]) || sbmBaseLabel(id);
      return [id, label, b[2], true]; // custom=true: label is already-resolved literal text
    }).filter(Boolean);
  }
  wrappedModules.__ndisSidebarMenuWrapped = true;
  window.modules = wrappedModules;
}

function sidebarCardHtml() {
  const rows = sidebarMenu().rows();
  const last = rows.length - 1;
  const body = rows.map((r) => `<div class="nav-order-row" data-id="${escHtml(r.key)}">
      <span>${escHtml(r.icon)}</span>
      <input value="${escHtml(r.label)}" onchange="window.__sbmRename('${escHtml(r.key)}', this.value)">
      <span style="display:flex;align-items:center;gap:6px">
        <input type="checkbox" title="${r.adminOnly ? 'Always visible' : 'Visible in sidebar'}" ${r.visible ? 'checked' : ''} ${r.adminOnly ? 'disabled' : ''} onchange="window.__sbmToggle('${escHtml(r.key)}')">
        <button class="mini-btn" ${r.canMoveUp ? '' : 'disabled'} onclick="window.__sbmMove(${r.index},-1)">↑</button>
        <button class="mini-btn" ${r.canMoveDown ? '' : 'disabled'} onclick="window.__sbmMove(${r.index},1)">↓</button>
      </span>
    </div>`).join('');
  return `<article class="card settings-card"><h2>Sidebar control</h2><p class="helper">Reorder, rename or hide a module. Checkbox = visible in the sidebar.</p><div id="navOrder">${body}</div>
    <p><button class="btn primary" onclick="window.__sbmCommit()">Save changes</button> <button class="btn ghost" onclick="window.__sbmReset()">Restore defaults</button></p></article>`;
}

window.__sbmMove = (i, d) => { sidebarMenu().move(i, d); window.render && window.render(); };
window.__sbmToggle = (key) => { sidebarMenu().toggle(key); window.render && window.render(); };
window.__sbmRename = (key, value) => { sidebarMenu().rename(key, value); };
window.__sbmCommit = async () => {
  const r = await sidebarMenu().commit();
  if (!r.ok) { window.toast && window.toast('Could not save sidebar settings'); return; }
  window.toast && window.toast('Settings saved');
  window.render && window.render();
};
window.__sbmReset = () => { sidebarMenu().resetToDefaults(); window.render && window.render(); };

// ============================================================================
// 2. Language overrides editor
// ============================================================================

const originalT = window.t;
const seenKeys = new Set();

function i18nOverridesAll() {
  try { return JSON.parse(localStorage.getItem(I18N_OV_KEY)) || {}; } catch { return {}; }
}
function i18nOverridesWrite(all) {
  try { localStorage.setItem(I18N_OV_KEY, JSON.stringify(all)); } catch { /* ignore */ }
}

const languageOverrides = createLanguageOverrides({
  config: () => ({ I18N_OVERRIDES: i18nOverridesAll() }),
  shipped: (_lang, key) => originalT(key),
  languages: () => [curLang()],
  keys: () => [...seenKeys].sort(),
  canEdit: isAdmin,
  async save(patch) { i18nOverridesWrite(patch.I18N_OVERRIDES); },
  audit: (e) => appendAudit('settings', e.action, `i18n overrides: ${e.after}`),
});

if (!window.t.__ndisOverrideWrapped) {
  function wrappedT(k, v = {}) {
    const row = i18nOverridesAll()[curLang()];
    let s = row && row[k] !== undefined ? row[k] : undefined;
    if (s === undefined) return originalT(k, v);
    Object.keys(v || {}).forEach((x) => { s = s.replaceAll('{' + x + '}', v[x]); });
    return s;
  }
  wrappedT.__ndisOverrideWrapped = true;
  window.t = wrappedT;
}

// Track every key actually rendered with data-i18n(-placeholder), so the editor has a
// catalogue to search even though it cannot read app.js's own dictionary objects.
if (!window.applyI18n.__ndisKeyScanWrapped) {
  const beforeApplyI18n = window.applyI18n;
  function wrappedApplyI18n() {
    const r = beforeApplyI18n();
    document.querySelectorAll('[data-i18n]').forEach((e) => seenKeys.add(e.dataset.i18n));
    document.querySelectorAll('[data-i18n-placeholder]').forEach((e) => seenKeys.add(e.dataset.i18nPlaceholder));
    return r;
  }
  wrappedApplyI18n.__ndisKeyScanWrapped = true;
  window.applyI18n = wrappedApplyI18n;
}

function languageOverridesCardHtml(query) {
  const q = query || '';
  const rows = languageOverrides.rows(curLang(), { query: q });
  const body = rows.map((r) => `<div class="setting-row" data-key="${escHtml(r.key)}" style="flex-direction:column;align-items:stretch;gap:4px">
      <label style="font-size:12px" class="muted">${escHtml(r.key)} ${r.overridden ? '<i class="pill amber">overridden</i>' : ''}</label>
      <div style="display:flex;gap:6px">
        <input value="${escHtml(r.value)}" placeholder="${escHtml(r.shipped)}" onchange="window.__langSet('${escHtml(r.key)}', this.value)" style="flex:1">
        ${r.overridden ? `<button class="mini-btn" title="Revert to shipped text" onclick="window.__langSet('${escHtml(r.key)}','')">↺</button>` : ''}
      </div>
    </div>`).join('') || '<p class="muted">No matching keys yet — browse the app to populate the list, or add one below.</p>';
  return `<div id="langOverridesPane">
    <p class="helper">Editing overrides for <b>${escHtml(curLang())}</b> — switch language above first if needed.</p>
    <input type="text" placeholder="Search keys or text…" value="${escHtml(q)}" oninput="window.__langFilter(this.value)" style="width:100%;margin-bottom:8px">
    <div style="max-height:260px;overflow:auto;display:flex;flex-direction:column;gap:10px">${body}</div>
    <div class="toolbar" style="margin-top:10px">
      <input id="langNewKey" placeholder="data-i18n key" style="flex:0 1 160px">
      <input id="langNewValue" placeholder="override text" style="flex:1 1 160px">
      <button class="btn soft" onclick="window.__langAdd()">+ Add key</button>
      <button class="btn primary" onclick="window.__langCommit()">Save changes</button>
    </div>
  </div>`;
}

let langQuery = '';
window.__langFilter = (v) => {
  langQuery = v;
  const pane = document.getElementById('langOverridesPane');
  if (pane) pane.outerHTML = languageOverridesCardHtml(langQuery);
};
window.__langSet = (key, value) => { languageOverrides.set(curLang(), key, value); window.__langFilter(langQuery); };
window.__langAdd = () => {
  const k = document.getElementById('langNewKey');
  const v = document.getElementById('langNewValue');
  if (!k || !k.value.trim()) return;
  seenKeys.add(k.value.trim());
  languageOverrides.set(curLang(), k.value.trim(), v ? v.value : '');
  k.value = ''; if (v) v.value = '';
  window.__langFilter(langQuery);
};
window.__langCommit = async () => {
  const r = await languageOverrides.commit();
  if (!r.ok) { window.toast && window.toast('Could not save language overrides'); return; }
  window.toast && window.toast('Settings saved');
  window.applyI18n && window.applyI18n();
  window.render && window.render();
};

// ============================================================================
// Wrap `settings()` once more, after ndis-settings-extras' wrap, swapping in the two
// real editors in place of the hand-rolled sidebar reorder list and the bare language
// picker's missing override UI.
// ============================================================================

function injectAfterH2(html, h2Text, newBodyHtml) {
  const marker = `<h2>${h2Text}</h2>`;
  const i = html.indexOf(marker);
  if (i < 0) return html;
  const cardStart = html.lastIndexOf('<article', i);
  const cardEnd = html.indexOf('</article>', i);
  if (cardStart < 0 || cardEnd < 0) return html;
  return html.slice(0, cardStart) + newBodyHtml + html.slice(cardEnd + '</article>'.length);
}

function replaceSidebarCard(html) { return injectAfterH2(html, window.t('settings.sidebar'), sidebarCardHtml()); }
function appendLanguageOverrides(html) {
  const marker = `<h2>${window.t('settings.language')}</h2>`;
  const i = html.indexOf(marker);
  if (i < 0) return html;
  const closeIdx = html.indexOf('</article>', i);
  if (closeIdx < 0) return html;
  const insertAt = closeIdx + '</article>'.length;
  return html.slice(0, insertAt) + `<article class="card settings-card" style="grid-column:1/-1"><h2>Language overrides</h2>${languageOverridesCardHtml(langQuery)}</article>` + html.slice(insertAt);
}

if (typeof window.settings === 'function' && !window.settings.__ndisSidebarLangWrapped) {
  const before = window.settings;
  const wrapped = function settingsWithSidebarAndLang() {
    let html = before();
    if (!isAdmin()) return html;
    html = replaceSidebarCard(html);
    html = appendLanguageOverrides(html);
    return html;
  };
  wrapped.__ndisSidebarLangWrapped = true;
  window.settings = wrapped;
}
