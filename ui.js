// Rendering: tabs, zone chips, lists, detail pane, menu, reports, feedback popup.
import * as api from './api.js';
import { S, setWantMaster, refreshMaster, subscribe, togglePicked, toggleDC, setPart, setNote, setMaster, markFull, setRacks, setSetting, logout, refreshNow, presence, myDup, setAyudante } from './store.js';
import { ZONES, zoneById, SORTS, dcFilter, isExpensive, qtyLeft, soList, soWeeks, soSort, soColor, isTrue, specialTomorrow } from './views.js';
import { fmtNum, norm, todayISO } from './format.js';
import { CONFIG } from './config.js';
import { t, getLang, setLang, tItems, tSignedIn, tGoogle, tPicked } from './i18n.js';

const $ = s => document.querySelector(s);
export function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith('aria-') && typeof v === 'boolean') { e.setAttribute(k, String(v)); continue; }
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = t(v);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : (k === 'aria-label' || k === 'title' || k === 'placeholder' ? t(v) : v));
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(typeof c === 'string' ? t(c) : c));
  return e;
}
const svg = (paths, cls) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', '0 0 24 24'); e.setAttribute('aria-hidden', 'true'); if (cls) e.setAttribute('class', cls); e.innerHTML = paths; return e; };
const ICON = {
  pick: '<path d="M4 7h16l-1.5 12h-13z"/><path d="M9 7V5a3 3 0 0 1 6 0v2"/><path d="M9 13l2 2 4-4"/>',
  dc: '<path d="M3 12l4 4 8-8"/><path d="M11 16l1 1 9-9"/>',
  so: '<path d="M12 3l2.6 5.6 6 .6-4.5 4 1.3 6-5.4-3.1-5.4 3.1 1.3-6-4.5-4 6-.6z"/>',
  racks: '<path d="M5 3v18M19 3v18M5 8h14M5 13h14M5 18h14"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19c3-5 6-8 10-10"/>',
  boxOff: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/>',
  tag: '<path d="M4 4h8l8 8-8 8-8-8z"/><circle cx="8.5" cy="8.5" r="1.3"/>',
  boxOn: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M8 12.3l2.8 2.8L16.2 9.4"/>'
};

// ---------------- state ----------------
const U = { tab: 'pick', zone: 'todos', sel: null, q: '', limit: 80, rows: [] };
try { const v = JSON.parse(localStorage.getItem('oa_ui') || '{}'); if (v.tab) U.tab = v.tab; if (v.zone) U.zone = v.zone; } catch (e) { /* ignore */ }
setWantMaster(U.tab === 'so');
const keepUI = () => { try { localStorage.setItem('oa_ui', JSON.stringify({ tab: U.tab, zone: U.zone })); } catch (e) { /* ignore */ } };
const wide = () => matchMedia('(min-width:900px)').matches;
const TABS = [{ id: 'pick', name: 'Picking', icon: ICON.pick }, { id: 'dc', name: 'Double Check', icon: ICON.dc }, { id: 'so', name: 'Special Order', icon: ICON.so }, { id: 'racks', name: 'Add Racks', icon: ICON.racks }];
const pickedOnly = () => !!S.settings['Double Check: Picked Only'];
const week = () => String(S.settings['Special Order pull week'] || '');
const searchHit = r => { const q = norm(U.q); return !q || norm([r.desc, r.code, r.pn, r.size, r.notes, r.name, r.order].join(' ')).includes(q); };
const pnOf = code => { const r = S.blanca.find(x => x.code && x.code === code); return r ? r.pn : ''; }; // MasterList "Picking Notes" = Blanca Picking Notes of the same item code

function compute() {
  if (U.tab === 'pick') { const z = zoneById(U.zone); return S.blanca.filter(z.f).filter(searchHit).sort(SORTS[z.sort || 'zone']); }
  if (U.tab === 'dc') return S.blanca.filter(r => dcFilter(r, pickedOnly())).filter(searchHit).sort(SORTS.dc);
  if (U.tab === 'so') return soList(S.master, week()).filter(searchHit).sort((a, b) => String(a.notesDate).localeCompare(String(b.notesDate)) || soSort(a, b));
  return [];
}
const counts = () => {
  const c = {}; const todo = S.blanca.filter(r => r.qty > 0);
  c.pick = [todo.filter(r => r.picked).length, todo.length];
  const dcs = S.blanca.filter(r => dcFilter(r, pickedOnly())); c.dc = [dcs.filter(r => r.dc).length, dcs.length];
  const so = soList(S.master, week()); c.so = [so.filter(r => isTrue(r['CTG Picked'])).length, so.length];
  return c;
};

// ---------------- tabs ----------------
function renderTabs() {
  const nav = $('#tabs'), c = counts(); nav.textContent = '';
  TABS.forEach(tb => nav.append(h('button', { class: 'tab', role: 'tab', 'aria-selected': tb.id === U.tab, 'aria-label': tb.name, title: tb.name, onclick: () => go(tb.id) },
    svg(tb.icon), h('span', { class: 'lb', text: tb.name }), c[tb.id] ? h('span', { class: 'n', text: fmtNum(c[tb.id][0]) + '/' + fmtNum(c[tb.id][1]) }) : null)));
}
function go(id) {
  if (id === 'so' && U.tab !== 'so') { setWantMaster(true); refreshMaster(); } else if (id !== 'so') setWantMaster(false);
  U.tab = id; U.sel = null; U.q = ''; U.limit = 80; $('#search').value = ''; $('#clearSearch').hidden = true; keepUI();
  $('#app').classList.remove('phone-detail'); renderAll(); $('#list').scrollTop = 0;
}

// ---------------- chips / view bar ----------------
function renderChips() {
  const el = $('#chips'); el.textContent = '';
  if (U.tab === 'pick') {
    for (const z of ZONES) {
      const rows = S.blanca.filter(z.f), done = z.id === 'falta' ? 0 : rows.filter(r => r.picked).length;
      el.append(h('button', { class: 'chip zchip', type: 'button', 'aria-pressed': U.zone === z.id, onclick: () => { U.zone = z.id; U.sel = null; U.limit = 80; keepUI(); $('#app').classList.remove('phone-detail'); renderAll(); $('#list').scrollTop = 0; } },
        h('span', { text: z.name }), h('span', { class: 'cn' + (rows.length && done === rows.length ? ' all' : ''), text: z.id === 'falta' ? fmtNum(rows.length) : fmtNum(done) + '/' + fmtNum(rows.length) })));
    }
  }
  el.hidden = !el.childElementCount;
}
function renderVbar() {
  const b = $('#vbar'); b.textContent = '';
  if (U.tab === 'dc') {
    const on = pickedOnly();
    b.append(h('button', { class: 'tile', role: 'switch', 'aria-checked': on, onclick: () => setSetting('Double Check: Picked Only', !on) },
      h('span', {}, h('b', { text: 'Picked Only' }), h('small', { text: 'Shared for everyone' })), h('span', { class: 'bigbox ' + (on ? 'on' : 'off') }, svg(on ? ICON.boxOn : ICON.boxOff))));
  } else if (U.tab === 'so') {
    const sel = h('select', { id: 'soWeek', 'aria-label': 'Select Pull Date', onchange: e => setSetting('Special Order pull week', e.target.value) });
    sel.append(h('option', { value: '', text: 'All dates' }));
    const ws = soWeeks(S.master); if (week() && !ws.includes(week())) ws.unshift(week());
    ws.forEach(w => sel.append(h('option', { value: w }, w)));
    sel.value = week();
    b.append(h('label', { class: 'fld inline' }, h('span', { text: 'Select Pull Date' }), sel), h('small', { class: 'hint2', text: 'Shared for everyone' }));
  }
  b.hidden = !b.childElementCount;
}

// ---------------- list ----------------
const pickedText = r => r.pBy ? tPicked(r.pBy) : '';
function bigBox(on, label, onclick) {
  return h('button', { class: 'bigbox ' + (on ? 'on' : 'off'), type: 'button', role: 'checkbox', 'aria-checked': on, 'aria-label': label, title: label, onclick: e => { e.stopPropagation(); onclick(); } }, svg(on ? ICON.boxOn : ICON.boxOff));
}
function blancaRow(r, mode) {
  const partOpen = num(r.part) > 0 && !r.picked, isDc = mode === 'dc';
  const done = isDc ? r.dc : r.picked;
  const who = isDc ? (r.dc && r.dBy ? r.dBy : '') : (r.picked ? pickedText(r) : '');
  const first = isDc ? h('span', { class: 'c c-ic' }, h('button', { class: 'tagic', type: 'button', title: 'Print label', 'aria-label': 'Print label', onclick: e => { e.stopPropagation(); askLabels(r); } }, svg(ICON.tag)))
    : h('span', { class: 'c c-ic' }, !r.picked ? h('button', { class: 'partbtn', type: 'button', 'aria-label': 'Pick partial qty', title: 'Pick partial qty', onclick: e => { e.stopPropagation(); select(r.r); } }, svg(ICON.dc)) : null);
  const box = h('span', { class: 'c c-box' }, bigBox(done, isDc ? 'Double Check' : 'Picked', () => (isDc ? toggleDC(r) : togglePicked(r))));
  const qtyTxt = fmtNum(r.qty) + (partOpen ? ' (' + t('Left') + ' ' + fmtNum(qtyLeft(r)) + ')' : '');
  return h('div', { class: 'row orow trow' + (done ? ' done' : '') + (isDc && r.dc ? ' grey' : '') + (isDc ? ' dcrow' : ''), role: 'listitem', 'data-k': String(r.r), 'data-by': who, title: who, 'aria-selected': U.sel === r.r,
    onclick: () => select(r.r) },
    first,
    h('span', { class: 'c c-desc' + (isExpensive(r) ? ' exp' : '') + (partOpen ? ' partial' : ''), text: r.desc }),
    h('span', { class: 'c c-size', text: r.size || '' }),
    box,
    h('span', { class: 'c c-qty', text: qtyTxt }),
    h('span', { class: 'c c-note', text: (isDc ? r.notes : r.pn) || '' }),
    h('span', { class: 'c c-code', text: r.code || '' }),
    h('span', { class: 'c c-go', 'aria-hidden': 'true', text: '›' }));
}
function tableHead(isDc) {
  const c = (cls, txt) => { const e = h('span', { class: 'c ' + cls }); e.textContent = /^(Picked|Double Check)/.test(txt) ? txt : t(txt); return e; }; // Picked / Double Check stay English
  return h('div', { class: 'thead', role: 'presentation' }, c('c-ic', isDc ? 'Label' : 'Partial'), c('c-desc', 'ITEM DESCRIPTION'), c('c-size', 'SIZE'), c('c-box', isDc ? 'Double Check' : 'Picked ↑'), c('c-qty', 'QTY'), c('c-note', isDc ? 'NOTES' : 'Picking Notes'), c('c-code', 'ITEM CODE'), c('c-go', ''));
}
const num = v => (v === '' || v == null ? 0 : Number(v));
function soRow(r) {
  const col = soColor(r, S.today || todayISO()), picked = isTrue(r['CTG Picked']);
  const yes = v => (isTrue(v) ? '✓' : '');
  const box = h('span', { class: 'c c-box' }, picked ? svg2(true) : h('button', { class: 'bigbox off fullbtn', type: 'button', role: 'checkbox', 'aria-checked': 'false', title: 'Mark as fully picked', onclick: e => { e.stopPropagation(); markFull(r); } }, svg(ICON.boxOff)));
  return h('div', { class: 'row orow trow sorow' + (picked ? ' done' : ''), role: 'listitem', 'data-k': String(r.r), 'aria-selected': U.sel === r.r, onclick: () => select(r.r) },
    box,
    h('span', { class: 'c c-desc so-' + (col || 'none'), text: r.name }),
    h('span', { class: 'c c-note', text: pnOf(r.code) || '' }),
    h('span', { class: 'c c-qty', text: fmtNum(r.qtyOrd) }),
    h('span', { class: 'c c-chk', text: yes(r['CTG Approval']) }),
    h('span', { class: 'c c-chk', text: yes(r['CTG Tied Off']) }),
    h('span', { class: 'c c-qty', text: r['CTG Qty Picked'] !== '' && r['CTG Qty Picked'] != null ? fmtNum(r['CTG Qty Picked']) : '' }),
    h('span', { class: 'c c-go', 'aria-hidden': 'true', text: '›' }));
}
const svg2 = on => h('span', { class: 'bigbox on' }, svg(on ? ICON.boxOn : ICON.boxOff));
function soHead() {
  const c = (cls, txt) => { const e = h('span', { class: 'c ' + cls }); e.textContent = t(txt); return e; };
  return h('div', { class: 'thead sohead', role: 'presentation' }, c('c-box', 'CTG Picked'), c('c-desc', 'Size - Sales Name'), c('c-note', 'Picking Notes'), c('c-qty', 'Quantity ordered'), c('c-chk', 'CTG Approval'), c('c-chk', 'CTG Tied Off'), c('c-qty', 'CTG Qty Picked'), c('c-go', ''));
}
// ---------------- print labels (Double Check) ----------------
// Same label as AppSheet's blue tag button: the server adds the row to "CTG order labels" and the existing label script writes the file for the printer.
let labelBusy = false;
function askLabels(r) {
  let n = 1;
  const inp = h('input', { type: 'number', inputmode: 'numeric', min: '1', max: '200', step: '1', value: '1', 'aria-label': 'How many labels?' });
  const read = () => { const v = Math.floor(Number(inp.value)); return v >= 1 && v <= 200 ? v : 0; };
  const bump = d => { n = Math.min(200, Math.max(1, (read() || n) + d)); inp.value = String(n); };
  let close = () => {};
  const go = h('button', { class: 'btn primary big', type: 'button', onclick: async () => {
    const q = read(); if (!q) { inp.focus(); toast('Choose 1 to 200 labels.'); return; }
    if (labelBusy) return; labelBusy = true; go.disabled = true; go.textContent = t('Sending…');
    try {
      const res = await api.call('printLabel', { r: r.r, code: r.code, qty: q }, S.user.token);
      if (res && res.ok) { close(); toast(fmtNum(q) + ' ' + t('labels sent') + ': ' + r.desc); }
      else { go.disabled = false; go.textContent = t('Print'); toast(res && res.error === 'changed' ? 'This row changed in the sheet. Nothing was printed. Please try again.' : (res && res.error) || 'Could not print. Try again.'); }
    } catch (e) { go.disabled = false; go.textContent = t('Print'); toast(e.auth ? 'Please sign in again.' : e.net ? 'No connection. Nothing was printed. Try again.' : e.message); }
    finally { labelBusy = false; }
  } }, t('Print'));
  const body = h('div', { class: 'body labelask' },
    h('p', { class: 'hint', text: r.desc }),
    h('div', { class: 'fld' }, h('span', { text: 'How many labels?' }), h('div', { class: 'stepper' }, h('button', { class: 'btn', type: 'button', 'aria-label': 'Less', onclick: () => bump(-1) }, '−'), inp, h('button', { class: 'btn', type: 'button', 'aria-label': 'More', onclick: () => bump(1) }, '+'))),
    go);
  close = sheetOpen('Print label', body);
  setTimeout(() => { inp.focus(); inp.select(); }, 50);
}
let io = null;
function renderList() {
  const list = $('#list'); list.textContent = ''; if (io) io.disconnect();
  $('#viewhead').textContent = ''; renderVbar();
  $('#searchbar').hidden = U.tab === 'racks';
  if (U.tab === 'racks') { renderRacks(list); return; }
  U.rows = compute();
  const title = U.tab === 'pick' ? zoneById(U.zone).name : U.tab === 'dc' ? 'Double Check' : 'CT Special Orders';
  const doneN = U.rows.filter(r => (U.tab === 'pick' ? r.picked : U.tab === 'dc' ? r.dc : isTrue(r['CTG Picked']))).length;
  $('#viewhead').append(h('span', { text: title }), h('span', { text: U.tab === 'pick' && U.zone === 'falta' ? fmtNum(U.rows.length) + ' ' + tItems(U.rows.length) : fmtNum(doneN) + ' / ' + fmtNum(U.rows.length) + ' ' + t(U.tab === 'dc' ? 'checked' : 'picked') }));
  if (!S.loaded) { list.append(waitBox(t('Loading data…'))); return; }
  if (U.tab === 'so' && S.masterErr) list.append(h('p', { class: 'errl', text: S.masterErr }));
  if (!U.rows.length) { list.append(h('div', { class: 'empty' }, h('b', { text: 'Nothing here' }), h('p', { text: U.q ? 'No items match your search.' : 'No items in this view right now.' }))); return; }
  list.append(U.tab === 'so' ? soHead() : tableHead(U.tab === 'dc'));
  appendRows();
}
function appendRows() {
  const list = $('#list'); list.querySelector('.sentinel')?.remove();
  const start = list.querySelectorAll('.row').length, end = Math.min(U.rows.length, U.limit), frag = document.createDocumentFragment();
  let lastG = start > 0 && U.tab === 'so' ? U.rows[start - 1].notesDate : null;
  for (let i = start; i < end; i++) {
    const r = U.rows[i];
    if (U.tab === 'so' && r.notesDate !== lastG) { lastG = r.notesDate; frag.append(h('div', { class: 'grp', role: 'presentation', text: r.notesDate || t('No date') })); }
    frag.append(U.tab === 'so' ? soRow(r) : blancaRow(r, U.tab));
  }
  list.append(frag);
  if (end < U.rows.length) {
    const s = h('div', { class: 'sentinel' }); list.append(s);
    io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); U.limit += 120; appendRows(); } }, { root: list, rootMargin: '400px' });
    io.observe(s);
  }
}
function select(r) {
  U.sel = r; document.querySelectorAll('.row[aria-selected=true]').forEach(e => e.setAttribute('aria-selected', 'false'));
  document.querySelector('.row[data-k="' + r + '"]')?.setAttribute('aria-selected', 'true');
  if (!wide()) $('#app').classList.add('phone-detail');
  renderDetail();
}
function back() { U.sel = null; $('#app').classList.remove('phone-detail'); renderList(); renderDetail(); }

// ---------------- detail ----------------
function stepper(value, { step = 1, dec = 0, min = 0, onSet, label }) {
  const inp = h('input', { type: 'number', inputmode: dec ? 'decimal' : 'numeric', step: String(dec ? 0.1 : 1), min: String(min), 'aria-label': label });
  inp.value = value === '' || value == null ? '' : String(value);
  const fix = v => (v === '' ? '' : Math.round(Number(v) * (dec ? 10 : 1)) / (dec ? 10 : 1));
  const commit = () => { const v = inp.value.trim() === '' ? '' : fix(inp.value); if (v !== '' && (isNaN(v) || v < min)) { inp.value = value; return; } onSet(v); };
  const bump = d => { const cur = inp.value === '' ? 0 : Number(inp.value); inp.value = String(fix(Math.max(min, cur + d))); commit(); };
  inp.addEventListener('change', commit);
  return h('div', { class: 'stepper' }, h('button', { class: 'btn', type: 'button', 'aria-label': 'Less', onclick: () => bump(-step) }, '−'), inp, h('button', { class: 'btn', type: 'button', 'aria-label': 'More', onclick: () => bump(step) }, '+'));
}
const kv = (k, v) => (v === '' || v == null ? null : h('div', { class: 'kv' }, h('span', { text: k }), h('span', {}, String(v))));
function toggleTile(label, on, onclick) {
  return h('button', { class: 'tile', type: 'button', role: 'switch', 'aria-checked': on, onclick }, h('span', { text: label }), h('span', { class: 'bigbox ' + (on ? 'on' : 'off') }, svg(on ? ICON.boxOn : ICON.boxOff)));
}
function plantPhoto(r) {
  const f = S.images && S.images[r.code], url = f ? (/^(https:|data:)/.test(f) ? f : (S.imgBase || '') + f) : '';
  const box = h('div', { class: 'photo' });
  const none = () => { box.textContent = ''; box.classList.add('none'); box.append(svg(ICON.leaf), h('small', { text: t('No photo yet') })); };
  if (!url) { none(); return box; }
  const img = h('img', { alt: r.desc, loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
  img.onerror = none; img.src = url; box.append(img);
  return box;
}
function renderDetail() {
  const d = $('#detailpane'); d.textContent = '';
  const r = U.sel == null ? null : (U.tab === 'so' ? S.master : S.blanca).find(x => x.r === U.sel);
  if (!r || U.tab === 'racks') { d.append(h('div', { class: 'empty' }, h('b', { text: U.tab === 'so' ? 'Select a special order' : 'Tap ½ to pick a partial qty' }), h('p', { text: U.tab === 'so' ? 'Details and edits appear here.' : 'Tap a row to see its photo and details.' }))); return; }
  if (U.tab === 'so') return soDetail(d, r);
  d.append(h('div', { class: 'dhead' }, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Back', onclick: back }, '←'),
    h('div', { class: 'ttl' }, r.desc, h('small', { text: [r.size, r.pn].filter(Boolean).join(' · ') }))));
  const body = h('div', { class: 'dbody' });
  body.append(plantPhoto(r));
  const err = h('p', { class: 'err', role: 'alert' });
  const qty = h('div', { class: 'sect' }, h('h3', { text: 'Pick partial qty' }),
    h('div', { class: 'kv big' }, h('span', { text: 'Order qty' }), h('b', { text: fmtNum(r.qty) })),
    h('div', { class: 'fld' }, h('span', { text: 'qty selectionada' }), stepper(r.part, { label: 'qty selectionada', onSet: v => {
      if (v !== '' && v >= r.qty) { err.textContent = t('Partially picked qty must be smaller than Order Qty') + ' (' + fmtNum(r.qty) + ')'; return; }
      err.textContent = ''; setPart(r, v);
    } }), err),
    h('div', { class: 'kv' }, h('span', { text: 'Qty left' }), h('b', { text: fmtNum(qtyLeft(r)) })));
  body.append(qty,
    h('div', { class: 'sect pad' }, toggleTile(t('Picked'), r.picked, () => togglePicked(r)), toggleTile(t('Double Check'), r.dc, () => toggleDC(r))));
  const ta = h('textarea', { rows: '3', maxlength: '2000', 'aria-label': 'NOTES', onchange: e => setNote(r, e.target.value) }); ta.value = r.notes || '';
  body.append(h('div', { class: 'sect' }, h('h3', { text: 'NOTES' }), h('div', { class: 'fld' }, ta)));
  body.append(h('div', { class: 'sect' }, h('h3', { text: 'Details' }), kv('QTY', fmtNum(r.qty)), kv('Picking Notes', r.pn), kv('Barcode', r.bc), kv('ITEM CODE', r.code), kv('SIZE', r.size), r.pBy ? kv(t('Picked by'), r.pBy) : null, r.dBy ? kv(t('Double checked by'), r.dBy) : null));
  d.append(body);
}
function soDetail(d, r) {
  d.append(h('div', { class: 'dhead' }, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Back', onclick: back }, '←'),
    h('div', { class: 'ttl' }, r.name, h('small', { text: '#' + r.order + ' · ' + (r.notesDate || '') }))));
  const body = h('div', { class: 'dbody' });
  if (!isTrue(r['CTG Picked'])) body.append(h('div', { class: 'actions main' }, h('button', { class: 'btn primary big', type: 'button', onclick: () => markFull(r) }, 'Mark as fully picked')));
  body.append(h('div', { class: 'sect pad' },
    toggleTile('CTG Approval', isTrue(r['CTG Approval']), () => setMaster(r, { 'CTG Approval': !isTrue(r['CTG Approval']) })),
    toggleTile('CTG Tied Off', isTrue(r['CTG Tied Off']), () => setMaster(r, { 'CTG Tied Off': !isTrue(r['CTG Tied Off']) })),
    toggleTile('CTG Picked', isTrue(r['CTG Picked']), () => setMaster(r, { 'CTG Picked': !isTrue(r['CTG Picked']) })),
    toggleTile('Complete', isTrue(r.Complete), () => setMaster(r, { Complete: !isTrue(r.Complete) }))));
  const bad = h('textarea', { rows: '2', maxlength: '500', 'aria-label': 'Bad Quality/Missing', onchange: e => setMaster(r, { 'Bad Quality/Missing': e.target.value }) }); bad.value = r['Bad Quality/Missing'] || '';
  body.append(h('div', { class: 'sect' }, h('h3', { text: 'Quantities' }),
    h('div', { class: 'kv big' }, h('span', { text: 'Quantity ordered' }), h('b', { text: fmtNum(r.qtyOrd) })),
    h('div', { class: 'fld' }, h('span', { text: 'CTG Qty Picked' }), stepper(r['CTG Qty Picked'], { label: 'CTG Qty Picked', onSet: v => setMaster(r, { 'CTG Qty Picked': v }) })),
    h('div', { class: 'fld' }, h('span', { text: 'Quantity Picked (App)' }), stepper(r['Quantity Picked (App)'], { label: 'Quantity Picked (App)', onSet: v => setMaster(r, { 'Quantity Picked (App)': v }) })),
    h('div', { class: 'fld' }, h('span', { text: 'Bad Quality/Missing' }), bad)));
  body.append(h('div', { class: 'sect' }, h('h3', { text: 'Details' }), kv('Picking Notes', pnOf(r.code)), kv('item notes Date', r.notesDate), kv('Ship Date', r.ship), kv('Order #', r.order), kv('Item Code', r.code), kv('PO #', r.po)));
  d.append(body);
}

// ---------------- Add Racks ----------------
function renderRacks(list) {
  const R = S.racks, me = S.user || {};
  const box = h('div', { class: 'dbody racks' });
  box.append(h('div', { class: 'sect' }, kv('Checked in as', me.name || ''), kv(t('Has a helper (ayudante)'), me.ayudante ? t('Yes') : t('No'))));
  const notes = h('div', { class: 'sect pad' });
  if (specialTomorrow(S.master, S.today || todayISO())) notes.append(h('p', { class: 'rednote', text: 'Tienes un pedido especial!' }));
  notes.append(h('p', { class: 'rednote', text: 'Pon cantidad hasta las 8am' }));
  box.append(notes);
  const ed = (k, label, dec) => h('div', { class: 'fld' }, h('span', { text: label }), stepper(R[k], { dec, label, onSet: v => setRacks({ [k]: v }) }));
  const show = v => (v === '' || v == null ? '' : typeof v === 'number' ? fmtNum(Math.round(v * 10) / 10) : String(v));
  box.append(h('div', { class: 'sect' },
    ed('Additional Racks', 'Additional Racks / racks adicionales', true),
    kv('Total Order Qty / cantidad de Orden', show(R['Total Order Qty'])),
    kv('Calculated Racks / calculacion de racks (sin contar racks adicionales)', show(R['Calculated Racks (additional racks excluded)'])),
    ed('Actual Racks (additional racks excluded)', 'Actual Racks / Rackas actuales (sin contar racks adicionales)', true),
    kv('Horas', show(R.Horas)), kv('Time completed', show(R['Time completed'])),
    ed('Equipo', 'Equipo', false), ed('Segundos', 'Segundos', false)));
  list.append(box);
}

// ---------------- dialogs ----------------
export function choose(title, hint, opts) {
  const ov = $('#overlay'), close = () => { ov.hidden = true; ov.textContent = ''; document.body.style.overflow = ''; };
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' },
    h('header', {}, h('h2', { text: title }), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: close }, '✕')),
    h('div', { class: 'body choices' }, hint ? h('p', { class: 'hint', text: hint }) : null, opts.map(o => h('button', { class: 'btn ' + (o.plain ? '' : 'primary ') + 'big choice', type: 'button', onclick: () => { close(); o.run(); } }, o.label))));
  ov.textContent = ''; ov.append(sheet); ov.hidden = false; document.body.style.overflow = 'hidden'; ov.onclick = e => { if (e.target === ov) close(); };
}
export function toast(msg) {
  let el = document.querySelector('#toast'); if (!el) { el = h('div', { id: 'toast', role: 'status' }); document.body.append(el); }
  el.textContent = t(msg); el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 5000);
}
export const waitBox = (text, sm) => h('div', { class: 'plantload' + (sm ? ' sm' : ''), role: 'status' }, h('span', { text }));
export function askIsYou() {
  const n = (S.user && S.user.name) || '';
  choose(t('Is this you?'), t('Signed in as') + ' ' + n + '.', [{ label: t('Yes, I am') + ' ' + n, run: () => {} }, { label: t('No, switch user'), plain: true, run: () => logout() }]);
}

// ---------------- chrome ----------------
const PILL = { saved: 'Saved', saving: 'Saving…', offline: 'Offline – will send later', err: 'Problem – tap to retry' };
function renderPill() {
  const p = $('#pill'); p.className = 'pill ' + (S.status === 'saved' ? '' : S.status);
  $('#pillText').textContent = S.fromCache && S.status !== 'saving' && S.status !== 'err' ? (S.status === 'offline' ? t('Saved copy') + ' ' + hmPT(S.cacheAt) : t('Updating…')) : t(PILL[S.status]) + (S.status === 'offline' && S.queue.length ? ' (' + S.queue.length + ')' : '');
  p.title = S.lastErr || '';
}
const hmPT = ms => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
export function askDuplicate(others, mine, signOut) {
  const who = others.map(u => u.name + ' (' + t('since') + ' ' + hmPT(u.since) + ')').join(', ');
  choose(t('This account is already logged in'), (mine.email ? mine.email + ' – ' : '') + t('already logged in on another device today') + ': ' + who + '. ' + t('Continue anyway?'),
    [{ label: t('Yes, continue'), run: () => {} }, { label: t('No, sign out'), plain: true, run: () => signOut() }]);
}
function sheetOpen(title, body) {
  const ov = $('#overlay'), close = () => { ov.hidden = true; ov.textContent = ''; document.body.style.overflow = ''; };
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' }, h('header', {}, h('h2', { text: title }), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: close }, '✕')), body);
  ov.textContent = ''; ov.append(sheet); ov.hidden = false; document.body.style.overflow = 'hidden'; ov.onclick = e => { if (e.target === ov) close(); };
  return close;
}
export function showUsers() {
  const body = h('div', { class: 'body' }); sheetOpen(t('Current users'), body);
  const draw = () => {
    const us = (S.pres && S.pres.users) || []; body.textContent = '';
    if (!us.length) body.append(h('p', { class: 'hint', text: 'No one logged in yet today.' }));
    us.forEach(u => body.append(h('div', { class: 'urow' + (u.dup ? ' dup' : '') }, h('b', {}, u.name + (u.me ? ' (' + t('you') + ')' : '')), h('span', {}, u.email || ''),
      h('span', {}, t('Logged in') + ' ' + hmPT(u.since) + ' · ' + t('last seen') + ' ' + hmPT(u.last)), u.dup ? h('span', { class: 'dtag', text: '⚠ ' + t('Same account logged in on more than one device') }) : null)));
  };
  draw(); presence('ping').then(draw);
}
function renderDup() {
  const b = $('#dupbar'); const d = myDup(); b.hidden = !d; b.textContent = '';
  $('#userBtn').classList.toggle('alert', !!d);
  if (d) { const o = (S.pres.users || []).filter(u => !u.me && (d.with || []).includes(u.dev)); b.append(t('⚠ This account is logged in on more than one device'), h('small', {}, o.map(u => u.name + ' · ' + hmPT(u.since)).join(', ') + ' – ' + t('tap to see'))); b.onclick = showUsers; }
}
export async function showDevices() {
  const body = h('div', { class: 'body audit' }); sheetOpen(t('Devices and names'), body);
  const hm = ts => { const m = /(\d\d):(\d\d)/.exec(String(ts).slice(11)); return m ? (+m[1] % 12 || 12) + ':' + m[2] + (+m[1] < 12 ? ' am' : ' pm') : ''; };
  async function load() {
    body.textContent = ''; body.append(waitBox(t('Checking…')));
    let r; try { r = await api.call('sessionReport', {}, S.user.token); } catch (e) { r = { error: 'net' }; }
    body.textContent = '';
    if (!r || r.error) { body.append(h('p', { class: 'hint', text: r && r.error && r.error !== 'net' ? r.error : 'The report needs a connection.' }), h('button', { class: 'btn', type: 'button', onclick: load }, t('Rescan'))); return; }
    body.append(h('div', { class: 'ahead' }, h('small', { text: 'Last 14 days. Each app open or sign-in is one session. Times are Pacific.' }), h('button', { class: 'btn', type: 'button', onclick: load }, '↻ ' + t('Rescan'))));
    const ymd = ts => String(ts).slice(0, 10);
    const dayLbl = ts => { const d = ymd(ts); if (d === r.today) return t('Today'); const m = /^(\d+)-(\d+)-(\d+)$/.exec(d); return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString(getLang() === 'en' ? 'en-US' : 'es', { weekday: 'short', month: 'short', day: 'numeric' }) : ''; };
    const full = ts => (ts ? dayLbl(ts) + ' · ' + hm(ts) : '—');
    const card = d => h('div', { class: 'dev' + (d.flag ? ' flag' : '') },
      h('div', { class: 'devhead' }, h('div', { class: 'devtype' }, d.type || t('Device'), d.flag ? h('span', { class: 'devbadge' }, fmtNum(d.today.length) + ' ' + t('names today')) : null),
        h('code', { class: 'devid' }, d.dev), h('div', { class: 'devsub' }, fmtNum(d.sessions) + ' ' + t(d.sessions === 1 ? 'session' : 'sessions') + ' · ' + t('last') + ': ' + full(d.last))),
      d.names.map(p => h('div', { class: 'dper' }, h('div', { class: 'dpl' }, h('b', {}, p.name), p.email ? h('span', {}, p.email) : null), h('div', { class: 'dpr' }, h('span', {}, t('last') + ': ' + full(p.last)), h('span', {}, fmtNum(p.n) + '×')))));
    const flagged = r.devices.filter(d => d.flag), rest = r.devices.filter(d => !d.flag);
    body.append(h('h3', {}, t('More than one name today') + ' (' + fmtNum(flagged.length) + ')'));
    if (!flagged.length) body.append(h('p', { class: 'hint', text: 'No device had more than one name today.' }));
    flagged.forEach(d => body.append(card(d)));
    body.append(h('h3', {}, t('Other devices') + ' (' + fmtNum(rest.length) + ')'));
    rest.forEach(d => body.append(card(d)));
  }
  load();
}
export function openMenu() {
  const m = $('#menu'); m.textContent = '';
  m.append(h('div', { class: 'info' }, tSignedIn(S.user ? S.user.name : '')));
  if (S.user && S.user.email) m.append(h('div', { class: 'info' }, tGoogle(S.user.email)));
  if (S.lastErr) m.append(h('div', { class: 'errl' }, S.lastErr));
  const ay = !!(S.user && S.user.ayudante);
  m.append(h('button', { type: 'button', onclick: () => { m.hidden = true; setAyudante(!ay).then(() => toast(ay ? 'Helper: No' : 'Helper: Yes')).catch(e => toast(e.net ? 'No connection. Try again.' : e.message)); } }, t('Helper (ayudante)') + ': ' + t(ay ? 'Yes' : 'No') + ' → ' + t(ay ? 'No' : 'Yes')),
    h('button', { type: 'button', onclick: () => { m.hidden = true; setTheme(nextTheme()); } }, t('Theme') + ': ' + t(THEME_NAME[getTheme()]) + ' → ' + t(THEME_NAME[nextTheme()])),
    h('button', { type: 'button', onclick: () => { m.hidden = true; applyLang(getLang() === 'es' ? 'en' : 'es'); } }, t('Language') + ': ' + (getLang() === 'es' ? 'Español → English' : 'English → Español')),
    h('button', { type: 'button', onclick: () => { m.hidden = true; showUsers(); } }, t('Current users')),
    h('button', { type: 'button', onclick: () => { m.hidden = true; showFeedback(false); } }, t('Give feedback')),
    h('button', { type: 'button', onclick: () => { m.hidden = true; showDevices(); } }, t('Devices and names')),
    h('a', { class: 'menulink', href: 'https://cascadetropicals.github.io/ctg-dash-app/' }, t('Open CTG Dash')),
    h('button', { type: 'button', onclick: () => { m.hidden = true; refreshNow(); } }, t('Refresh now')),
    h('button', { type: 'button', onclick: () => { m.hidden = true; logout(); } }, t('Switch user')));
  m.hidden = false;
  setTimeout(() => document.addEventListener('click', function f(e) { if (!m.contains(e.target)) m.hidden = true; document.removeEventListener('click', f); }, { once: true }), 0);
}
function renderWho() {
  const w = $('#whoami'); w.textContent = ''; w.hidden = !S.user;
  if (S.user) w.append(h('b', {}, S.user.name + (S.user.ayudante ? ' · ' + t('with helper') : '')), S.user.email ? h('span', {}, S.user.email) : null);
}
let raf = 0;
function renderAll() { renderWho(); renderDup(); renderTabs(); renderChips(); renderList(); renderDetail(); renderPill(); const u = S.user && S.user.name; $('#userInit').textContent = u ? u[0].toUpperCase() : '?'; }
export function mount() {
  $('#search').addEventListener('input', e => { U.q = e.target.value; U.limit = 80; $('#clearSearch').hidden = !U.q; renderList(); });
  $('#clearSearch').addEventListener('click', () => { U.q = ''; $('#search').value = ''; $('#clearSearch').hidden = true; renderList(); });
  $('#syncBtn').addEventListener('click', () => { $('#syncBtn').classList.add('spin'); refreshNow().finally(() => $('#syncBtn').classList.remove('spin')); });
  $('#pill').addEventListener('click', () => refreshNow());
  $('#userBtn').addEventListener('click', e => { e.stopPropagation(); openMenu(); });
  addEventListener('resize', () => { if (wide()) $('#app').classList.remove('phone-detail'); });
  subscribe((what, x) => {
    if (what === 'status') return renderPill();
    if (what === 'rejected') toast(x === 'changed' ? 'This row changed in the sheet. Nothing was saved. Please tap again.' : x);
    cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
      const top = $('#list').scrollTop; renderWho(); renderDup(); renderTabs(); renderChips();
      const keep = document.activeElement && document.activeElement.closest && document.activeElement.closest('#detailpane'); // do not wipe a field while typing
      renderList(); $('#list').scrollTop = top; if (!keep) renderDetail(); renderPill();
    });
  });
  renderAll();
  fbNoteDay(); setInterval(fbTick, FB.CHECK_MS);
}
export const refreshUI = () => renderAll();
// ---------------- theme (menu): Automatic follows the device, Light / Dark force it; saved per device ----------------
const THEME_NAME = { auto: 'Automatic', light: 'Light', dark: 'Dark' };
const getTheme = () => { try { const v = localStorage.getItem('oa_theme'); return v === 'light' || v === 'dark' ? v : 'auto'; } catch (e) { return 'auto'; } };
const nextTheme = () => ({ auto: 'light', light: 'dark', dark: 'auto' }[getTheme()]);
function setTheme(v) {
  try { if (v === 'auto') localStorage.removeItem('oa_theme'); else localStorage.setItem('oa_theme', v); } catch (e) { /* ignore */ }
  if (v === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = v;
  toast(t('Theme') + ': ' + t(THEME_NAME[v]));
}
export function translateStatic() {
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll('[data-tp]').forEach(e => { e.setAttribute('placeholder', t(e.dataset.tp)); });
  document.querySelectorAll('[data-ta]').forEach(e => { e.setAttribute('aria-label', t(e.dataset.ta)); });
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === getLang())));
}
export function applyLang(l) { setLang(l); translateStatic(); if (S.user && !$('#app').hidden) renderAll(); }

// ---------------- feedback popup (sends the signed-in name, about once a month; same rules as the planting app) ----------------
const FB = { AUTO: true, MIN_DAYS: 3, COOLDOWN_DAYS: 30, SNOOZE_DAYS: 7, MAX_DISMISS: 2, DELAY_MS: 20000, QUIET_MS: 7000, CHECK_MS: 5000 };
const FBK = { last: 'oa_fbLast', snooze: 'oa_fbSnooze', dismiss: 'oa_fbDismiss', month: 'oa_fbMonth', days: 'oa_daysUsed' };
const fbGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const fbSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } };
const fbMonth = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const fbStart = Date.now(); let fbShown = false, lastAct = Date.now();
['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { lastAct = Date.now(); }, true));
function fbNoteDay() { const d = todayISO(), a = fbGet(FBK.days, []); if (!a.includes(d)) { a.push(d); fbSet(FBK.days, a.slice(-10)); } }
function fbDismissed() {
  if (fbGet(FBK.month, '') !== fbMonth()) { fbSet(FBK.month, fbMonth()); fbSet(FBK.dismiss, 0); }
  const n = fbGet(FBK.dismiss, 0) + 1; fbSet(FBK.dismiss, n);
  const d = new Date(); fbSet(FBK.snooze, n >= FB.MAX_DISMISS ? new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() : Date.now() + FB.SNOOZE_DAYS * 864e5);
}
function fbDue() {
  const ov = $('#overlay'), ae = document.activeElement;
  return FB.AUTO && !fbShown && S.user && S.loaded && !S.lastErr && S.status === 'saved' && !document.hidden && navigator.onLine !== false
    && Date.now() - fbStart > FB.DELAY_MS && Date.now() - lastAct > FB.QUIET_MS && !(ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName))
    && fbGet(FBK.days, []).length >= FB.MIN_DAYS && Date.now() - fbGet(FBK.last, 0) > FB.COOLDOWN_DAYS * 864e5 && Date.now() > fbGet(FBK.snooze, 0)
    && (fbGet(FBK.month, '') !== fbMonth() || fbGet(FBK.dismiss, 0) < FB.MAX_DISMISS) && ov && ov.hidden && U.sel == null && !document.querySelector('#toast.on');
}
window.__fbTest = { FB, fbDue: () => fbDue() };
function fbTick() { if (fbDue()) showFeedback(true); }
const FB_MAX_PHOTOS = 3, FB_EDGE = 1400, FB_QUALITY = 0.78;
// shrink a picture to a JPEG (longest side 1,400 px, white background) and return it as a data URL
function fbCompress(file) {
  return new Promise((resolve, reject) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      try {
        const k = Math.min(1, FB_EDGE / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * k)), hh = Math.max(1, Math.round(im.naturalHeight * k));
        const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, hh); x.drawImage(im, 0, 0, w, hh);
        URL.revokeObjectURL(u); resolve(c.toDataURL('image/jpeg', FB_QUALITY));
      } catch (e) { URL.revokeObjectURL(u); reject(e); }
    };
    im.onerror = () => { URL.revokeObjectURL(u); reject(new Error('img')); };
    im.src = u;
  });
}
export async function showFeedback(auto) {
  const ov = $('#overlay'); if (!ov.hidden) return;
  if (auto) fbShown = true;
  let cfg; try { cfg = await api.call('feedbackCfg', { lang: getLang() }); if (!cfg || !cfg.q) throw new Error('cfg'); } catch (e) { if (!auto) toast('Could not load. Try again.'); return; }
  let step = 0, busy = false, done = false, err = ''; const lang = getLang();
  const ans = {}; cfg.q.forEach(q => { ans[q.id] = q.type === 'text' ? '' : { s: null, n: '' }; });
  const photos = []; // { data: base64 JPEG without prefix, url: data URL for the thumbnail }
  const has = () => photos.length > 0 || cfg.q.some(q => (q.type === 'text' ? String(ans[q.id]).trim() : ans[q.id].s));
  const inp = h('input', { type: 'file', accept: 'image/*', multiple: 'multiple', hidden: 'hidden', 'aria-hidden': 'true', tabindex: '-1' });
  const addFiles = async files => {
    for (const f of Array.from(files || [])) {
      if (!/^image\//.test(f.type || 'image/')) continue;
      if (photos.length >= FB_MAX_PHOTOS) { err = t('Maximum 3 photos.'); break; }
      try { const url = await fbCompress(f); photos.push({ url, data: url.slice(url.indexOf(',') + 1) }); err = ''; } catch (e) { err = t('Could not read this image.'); }
    }
    step = cfg.q.length - 1; draw();
  };
  inp.onchange = () => { addFiles(inp.files); inp.value = ''; };
  document.body.append(inp);
  const onPaste = e => { const fs = Array.from((e.clipboardData && e.clipboardData.files) || []).filter(f => /^image\//.test(f.type)); if (fs.length) { e.preventDefault(); addFiles(fs); } };
  document.addEventListener('paste', onPaste);
  ov.ondragover = e => e.preventDefault(); ov.ondrop = e => { e.preventDefault(); addFiles(e.dataTransfer && e.dataTransfer.files); };
  const close = dismissed => { document.removeEventListener('keydown', key, true); document.removeEventListener('paste', onPaste); inp.remove(); ov.ondrop = ov.ondragover = null; ov.hidden = true; ov.textContent = ''; document.body.style.overflow = ''; if (dismissed && auto && !done) fbDismissed(); };
  const key = e => { if (e.key === 'Escape') { e.preventDefault(); close(true); } };
  const send = async skipText => {
    if (busy) return; if (skipText) { const q3 = cfg.q.find(q => q.type === 'text'); if (q3) ans[q3.id] = ''; }
    if (!has()) { close(true); return; }
    busy = true; err = ''; draw();
    try { const r = await api.call('feedback', { lang, ver: CONFIG.VERSION, name: (S.user && S.user.name) || '', a: ans, photos: photos.map(x => x.data) }, (S.user && S.user.token) || ''); if (!r || !r.ok) throw new Error('fail'); done = true; busy = false; fbSet(FBK.last, Date.now()); fbSet(FBK.dismiss, 0); fbSet(FBK.snooze, 0); draw(); setTimeout(() => { if (ov.querySelector('.fbthanks')) close(false); }, 3000); }
    catch (e) { busy = false; err = t('Could not send. Try again.'); draw(); }
  };
  const draw = () => {
    ov.textContent = '';
    const q = cfg.q[step], last = step === cfg.q.length - 1, body = h('div', { class: 'body' });
    if (done) body.append(h('p', { class: 'fbq fbthanks', role: 'status', text: 'Thank you. This helps us improve the app.' }));
    else if (busy) body.append(waitBox(t('Sending…'), true));
    else {
      body.append(h('p', { class: 'fbq', id: 'fbq' }, q.text));
      if (q.type === 'scale') {
        const a = ans[q.id];
        body.append(h('div', { class: 'fbs', role: 'group', 'aria-labelledby': 'fbq' }, cfg.scale.map((lab, i) => h('button', { type: 'button', class: a.s === i + 1 ? 'on' : '', 'aria-pressed': String(a.s === i + 1), 'aria-label': (i + 1) + ' – ' + lab, onclick: () => { a.s = a.s === i + 1 ? null : i + 1; draw(); } }, String(i + 1)))),
          h('div', { class: 'fbl' }, h('span', {}, cfg.scale[0]), h('span', {}, cfg.scale[cfg.scale.length - 1])), h('div', { class: 'fbsel', 'aria-live': 'polite' }, a.s ? cfg.scale[a.s - 1] : ''));
      } else {
        const max = q.max || 500, ta = h('textarea', { rows: '5', maxlength: String(max), 'aria-labelledby': 'fbq', class: 'fbta' }), cnt = h('div', { class: 'fbcnt' }, String(ans[q.id].length) + ' / ' + fmtNum(max));
        ta.value = ans[q.id]; ta.oninput = e => { ans[q.id] = e.target.value; cnt.textContent = e.target.value.length + ' / ' + fmtNum(max); const b = ov.querySelector('.fbsend'); if (b) b.disabled = !has(); };
        body.append(ta, cnt);
      }
      if (photos.length) body.append(h('div', { class: 'fbthumbs' }, photos.map((x, i) => h('div', { class: 'fbthumb' }, h('img', { src: x.url, alt: t('Photo') + ' ' + (i + 1) }), h('button', { type: 'button', class: 'fbrm', 'aria-label': t('Remove photo'), onclick: () => { photos.splice(i, 1); err = ''; draw(); } }, '✕')))));
      if (photos.length < FB_MAX_PHOTOS) body.append(h('button', { type: 'button', class: 'fbadd' + (last ? ' big' : ''), onclick: () => inp.click() }, '📷 ' + t('Add photo or screenshot')),
        last && matchMedia('(pointer:fine)').matches ? h('div', { class: 'fbhint', text: t('You can also paste or drop a screenshot here.') }) : null);
      body.append(h('div', { class: 'fbstep' }, t('Question') + ' ' + (step + 1) + ' ' + t('of') + ' ' + cfg.q.length));
      if (err) body.append(h('div', { class: 'errl', role: 'alert' }, err));
    }
    const foot = done || busy ? null : h('footer', {}, last && photos.length ? null : h('button', { class: 'btn', type: 'button', onclick: () => (last ? send(true) : close(true)) }, last ? t('Skip') : t('Not now')),
      h('button', { class: 'btn primary fbsend', type: 'button', disabled: last && !has(), onclick: () => (last ? send(false) : (step++, draw())) }, last ? t('Send') : t('Next')));
    ov.append(h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fbt' }, h('header', {}, h('h2', { id: 'fbt', text: 'Quick question' }), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: () => close(true) }, '✕')), body, foot));
  };
  ov.onclick = e => { if (e.target === ov) close(true); };
  document.addEventListener('keydown', key, true); ov.hidden = false; document.body.style.overflow = 'hidden'; draw();
}
