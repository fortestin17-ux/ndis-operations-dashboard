// ndis-settings-extras — wires two ported skills into Settings:
//   1. setting-change-log: replaces the bare `openAuditLog()` dump (200 rows, no filters,
//      no selection, no diff) with a filtered/paged/exportable viewer.
//   2. setting-video-guide: adds a "Video user guide" card (URL only — this deployment
//      has no Supabase Storage bucket wired up, so the 200 MB upload path from the skill
//      stays unused; see setting-video-guide.js).
//
// Loaded as a module (deferred) after app.js, so the classic globals it reaches for
// (`settings`, `render`, `closeModal`, `modal`) are already defined — the same technique
// app.js itself uses at its `settingsWithoutProductCatalog` wrap.

import { createChangeLog } from './setting-change-log.js';
import { createVideoGuide } from './setting-video-guide.js';

const STORE_KEY = 'vs_ndis';
const VG_KEY = 'vs_ndis_video_guide';

const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isAdmin = () => { try { return sessionStorage.getItem('vs_role') === 'admin'; } catch { return false; } };
const curLang = () => { try { return (localStorage.getItem('vs_ndis:language') || 'en-AU').slice(0, 2); } catch { return 'en'; } };

const T = {
  en: {
    title: 'Change history', openBtn: 'Open', search: 'Search…', allActions: 'All actions', allModules: 'All modules', allActors: 'All users',
    from: 'From', to: 'To', exportJson: 'Export JSON', exportCsv: 'Export CSV', deleteSelected: 'Delete selected', clearAll: 'Clear all',
    selectPage: 'Select page', clearSel: 'Clear selection', none: 'No matching entries', when: 'When', user: 'User', module: 'Module', action: 'Action', summary: 'Summary',
    confirmClear: 'Delete all {n} entries? This cannot be undone.', confirmDelete: 'Delete {n} selected entries?', nothingSelected: 'Nothing selected', denied: 'Admin access required',
    vgTitle: 'Video user guide', vgHint: 'Paste a YouTube, Vimeo or Loom link to show an onboarding video on this screen.',
    vgEmpty: 'No guide set yet.', vgUrlLabel: 'Video URL', vgSave: 'Save', vgRemove: 'Remove', vgSaved: 'Saved', vgBadUrl: 'That link could not be read — check it and try again.',
  },
  vi: {
    title: 'Lịch sử thay đổi', openBtn: 'Mở', search: 'Tìm kiếm…', allActions: 'Tất cả hành động', allModules: 'Tất cả module', allActors: 'Tất cả người dùng',
    from: 'Từ', to: 'Đến', exportJson: 'Xuất JSON', exportCsv: 'Xuất CSV', deleteSelected: 'Xoá mục đã chọn', clearAll: 'Xoá tất cả',
    selectPage: 'Chọn trang này', clearSel: 'Bỏ chọn', none: 'Không có mục phù hợp', when: 'Thời gian', user: 'Người dùng', module: 'Module', action: 'Hành động', summary: 'Tóm tắt',
    confirmClear: 'Xoá toàn bộ {n} mục? Không thể hoàn tác.', confirmDelete: 'Xoá {n} mục đã chọn?', nothingSelected: 'Chưa chọn mục nào', denied: 'Cần quyền quản trị',
    vgTitle: 'Video hướng dẫn', vgHint: 'Dán liên kết YouTube, Vimeo hoặc Loom để hiển thị video hướng dẫn trên màn hình này.',
    vgEmpty: 'Chưa có video hướng dẫn.', vgUrlLabel: 'Liên kết video', vgSave: 'Lưu', vgRemove: 'Xoá', vgSaved: 'Đã lưu', vgBadUrl: 'Không đọc được liên kết này — kiểm tra lại.',
  },
};
const L = () => T[curLang()] || T.en;
const fmt = (s, vars) => Object.keys(vars || {}).reduce((acc, k) => acc.replaceAll(`{${k}}`, vars[k]), s);

// ---------- shared local store access (same key/shape as STORE.get()/set() in app.js) ----------
function readStore() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; }
}
function writeStore(s) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent('ndis:data-changed', { detail: { source: 'ndis' } }));
}
function appendAudit(module, action, detail) {
  const s = readStore();
  s.audit = s.audit || [];
  let user = '', role = '';
  try { user = sessionStorage.getItem('vs_user') || ''; role = sessionStorage.getItem('vs_role') || ''; } catch { /* ignore */ }
  s.audit.unshift({ at: new Date().toISOString(), user, role, module, action, detail: detail || '' });
  if (s.audit.length > 500) s.audit.length = 500;
  writeStore(s);
}

// ============================================================================
// 1. Change history viewer
// ============================================================================

const clFilters = { query: '', action: '', module: '', actor: '', from: '', to: '' };
let clPage = 0;

function clRawEntries() {
  const s = readStore();
  return (Array.isArray(s.audit) ? s.audit : []).map((e, i) => ({
    id: i, at: e.at, action: e.action, module: e.module, actorName: e.user, label: e.detail || '',
  }));
}

const changeLog = createChangeLog({
  entries: clRawEntries,
  canDelete: isAdmin,
  async remove(ids) {
    const idSet = new Set(ids);
    const s = readStore();
    s.audit = (s.audit || []).filter((_, i) => !idSet.has(i));
    writeStore(s);
  },
  async clear() {
    const s = readStore();
    s.audit = [];
    writeStore(s);
  },
});

function clRenderModal() {
  const t = L();
  const facets = changeLog.facets();
  const p = changeLog.page(clFilters, { page: clPage });
  if (clPage >= p.pages) clPage = Math.max(0, p.pages - 1);
  const opt = (val, label, cur) => `<option value="${escHtml(val)}" ${val === cur ? 'selected' : ''}>${escHtml(label)}</option>`;
  const rows = p.rows.map((r) => `<tr class="${r.notable ? 'notable' : ''}">
      <td><input type="checkbox" ${r.selected ? 'checked' : ''} onchange="window.__clToggle(${r.id})"></td>
      <td>${escHtml(r.at || '')}</td>
      <td>${escHtml(r.actor)}</td>
      <td>${escHtml(r.module)}</td>
      <td>${escHtml(r.action)}</td>
      <td>${escHtml(r.summary)}</td>
    </tr>`).join('') || `<tr><td colspan="6" class="empty">${escHtml(t.none)}</td></tr>`;

  const adminButtons = isAdmin() ? `
      <button class="btn soft" onclick="window.__clSelectPage()">${escHtml(t.selectPage)}</button>
      <button class="btn ghost" onclick="window.__clClearSel()">${escHtml(t.clearSel)}</button>
      <button class="btn danger" onclick="window.__clDeleteSelected()">${escHtml(t.deleteSelected)} (${changeLog.selectedCount})</button>
      <button class="btn danger" onclick="window.__clClearAll()">${escHtml(t.clearAll)}</button>` : '';

  document.getElementById('modal').innerHTML = `<div class="modal-card detail-modal">
    <div class="modal-head"><h2>${escHtml(t.title)} <small class="muted">(${p.total})</small></h2><button class="btn ghost" onclick="closeModal()">×</button></div>
    <div class="toolbar" style="flex-wrap:wrap;gap:8px">
      <input type="text" placeholder="${escHtml(t.search)}" value="${escHtml(clFilters.query)}" oninput="window.__clFilter('query', this.value)" style="flex:1 1 160px">
      <select onchange="window.__clFilter('action', this.value)" style="flex:0 1 140px">
        <option value="">${escHtml(t.allActions)}</option>${facets.action.map((a) => opt(a, a, clFilters.action)).join('')}
      </select>
      <select onchange="window.__clFilter('module', this.value)" style="flex:0 1 140px">
        <option value="">${escHtml(t.allModules)}</option>${facets.module.map((m) => opt(m, m, clFilters.module)).join('')}
      </select>
      <select onchange="window.__clFilter('actor', this.value)" style="flex:0 1 140px">
        <option value="">${escHtml(t.allActors)}</option>${facets.actor.map((a) => opt(a, a, clFilters.actor)).join('')}
      </select>
      <label class="muted" style="font-size:12px">${escHtml(t.from)} <input type="date" value="${escHtml(clFilters.from)}" onchange="window.__clFilter('from', this.value)"></label>
      <label class="muted" style="font-size:12px">${escHtml(t.to)} <input type="date" value="${escHtml(clFilters.to)}" onchange="window.__clFilter('to', this.value)"></label>
      <button class="btn soft" onclick="window.__clExport('json')">${escHtml(t.exportJson)}</button>
      <button class="btn soft" onclick="window.__clExport('csv')">${escHtml(t.exportCsv)}</button>
      ${adminButtons}
    </div>
    <div class="table-wrap"><table><thead><tr><th></th><th>${escHtml(t.when)}</th><th>${escHtml(t.user)}</th><th>${escHtml(t.module)}</th><th>${escHtml(t.action)}</th><th>${escHtml(t.summary)}</th></tr></thead><tbody>${rows}</tbody></table></div>
    ${p.pages > 1 ? `<div class="pager"><button class="btn ghost" ${clPage <= 0 ? 'disabled' : ''} onclick="window.__clPageTo(${clPage - 1})">‹</button><span class="muted">${clPage + 1}/${p.pages}</span><button class="btn ghost" ${clPage >= p.pages - 1 ? 'disabled' : ''} onclick="window.__clPageTo(${clPage + 1})">›</button></div>` : ''}
  </div>`;
  document.getElementById('modal').classList.remove('hidden');
}

function clDownload(name, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

window.openAuditLog = function openAuditLog() {
  if (!isAdmin()) { if (window.toast) window.toast(L().denied); return; }
  clPage = 0;
  clRenderModal();
};
window.__clFilter = (key, value) => { clFilters[key] = value; clPage = 0; clRenderModal(); };
window.__clPageTo = (n) => { clPage = n; clRenderModal(); };
window.__clToggle = (id) => { changeLog.toggle(id); clRenderModal(); };
window.__clSelectPage = () => { changeLog.selectPage(clFilters, { page: clPage }, true); clRenderModal(); };
window.__clClearSel = () => { changeLog.clearSelection(); clRenderModal(); };
window.__clExport = (kind) => {
  const content = kind === 'csv' ? changeLog.exportCsv(clFilters) : changeLog.exportJson(clFilters);
  clDownload(`audit-log.${kind}`, content);
};
window.__clDeleteSelected = async () => {
  const t = L();
  if (!changeLog.selectedCount) { if (window.toast) window.toast(t.nothingSelected); return; }
  if (!confirm(fmt(t.confirmDelete, { n: changeLog.selectedCount }))) return;
  await changeLog.removeSelected();
  clRenderModal();
};
window.__clClearAll = async () => {
  const t = L();
  const probe = await changeLog.clearAll();
  if (!probe.ok && probe.reason === 'needConfirm') {
    if (!confirm(fmt(t.confirmClear, { n: probe.total }))) return;
    await changeLog.clearAll({ confirmed: true });
  }
  clRenderModal();
};

// ============================================================================
// 2. Video user guide card
// ============================================================================

function vgConfig() { try { return JSON.parse(localStorage.getItem(VG_KEY)) || {}; } catch { return {}; } }
function vgSave(patch) {
  const cur = vgConfig();
  Object.assign(cur, patch);
  try { localStorage.setItem(VG_KEY, JSON.stringify(cur)); } catch { /* ignore */ }
}

const videoGuide = createVideoGuide({
  config: vgConfig,
  files: {}, // no Storage bucket wired up for NDIS yet — URL path only (see module header)
  save: async (patch) => vgSave(patch),
  canEdit: isAdmin,
  audit: (e) => appendAudit('settings', e.action, `tutorial video: ${e.before || '—'} → ${e.after || '—'}`),
});

function videoGuideCardHtml() {
  const t = L();
  const src = videoGuide.source();
  const currentUrl = vgConfig().TUTORIAL_URL || '';
  let preview;
  if (src.kind === 'url') {
    preview = src.embedUrl
      ? `<div class="video-embed-wrap" style="margin:10px 0"><iframe src="${escHtml(src.embedUrl)}" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" style="width:100%;aspect-ratio:16/9;border:0;border-radius:8px"></iframe></div>`
      : `<p style="margin:10px 0"><a href="${escHtml(src.url)}" target="_blank" rel="noopener noreferrer">${escHtml(src.url)}</a></p>`;
  } else {
    preview = `<p class="muted">${escHtml(t.vgEmpty)}</p>`;
  }
  const editRow = isAdmin() ? `<div class="setting-row"><label>${escHtml(t.vgUrlLabel)}</label><input type="text" id="videoGuideUrlInput" value="${escHtml(currentUrl)}" placeholder="https://youtube.com/watch?v=…" style="width:100%"></div>
    <div class="setting-row"><button class="btn primary" onclick="window.__vgSave()">${escHtml(t.vgSave)}</button>${currentUrl ? `<button class="btn ghost" onclick="window.__vgClear()">${escHtml(t.vgRemove)}</button>` : ''}</div>` : '';
  return `<article class="card settings-card" id="videoGuideCard"><h2>${escHtml(t.vgTitle)}</h2><p class="muted">${escHtml(t.vgHint)}</p>${preview}${editRow}</article>`;
}

function injectVideoGuideCard(html) {
  const marker = 'onclick="openAuditLog()">';
  const i = html.indexOf(marker);
  if (i < 0) return html;
  const closeIdx = html.indexOf('</article>', i);
  if (closeIdx < 0) return html;
  const insertAt = closeIdx + '</article>'.length;
  return html.slice(0, insertAt) + videoGuideCardHtml() + html.slice(insertAt);
}

window.__vgSave = async function () {
  const t = L();
  const input = document.getElementById('videoGuideUrlInput');
  const r = await videoGuide.setUrl(input ? input.value : '');
  if (!r.ok) { if (window.toast) window.toast(t.vgBadUrl); return; }
  if (window.toast) window.toast(t.vgSaved);
  if (window.render) window.render();
};
window.__vgClear = async function () {
  const t = L();
  await videoGuide.setUrl('');
  if (window.toast) window.toast(t.vgSaved);
  if (window.render) window.render();
};

// Wrap `settings` once, after any earlier wraps (e.g. app.js's own product-catalog wrap)
// have already run — classic scripts finish before this deferred module executes.
if (typeof window.settings === 'function' && !window.settings.__ndisVideoGuideWrapped) {
  const before = window.settings;
  const wrapped = function settingsWithVideoGuide() {
    return injectVideoGuideCard(before());
  };
  wrapped.__ndisVideoGuideWrapped = true;
  window.settings = wrapped;
}
