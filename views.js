// Views and filters, copied from the AppSheet slices (see the brief, section 2.7 B).
// AppSheet text tests (CONTAINS, =) ignore upper/lower case, so these do too.
const low = s => String(s == null ? '' : s).toLowerCase();
const has = (r, z) => low(r.pn).includes(low(z));
const sizeIs = (r, s) => low(r.size).trim() === s;
// AppSheet: NUMBER(LEFT([Size], LEN([Size]) - 2)) >= 6   ("6in" -> 6, "10in" -> 10, "50" -> 0)
const sizeNum = r => { const s = String(r.size || ''); const n = parseFloat(s.slice(0, Math.max(0, s.length - 2))); return isNaN(n) ? 0 : n; };
export const isSixHB = r => (sizeNum(r) >= 6 && r.qty > 0) || (low(r.desc).includes('hb') && sizeIs(r, '4in') && r.qty > 0);
export const isMucho = r => (sizeIs(r, '4in') && r.qty > 50) || (sizeIs(r, '2in') && r.qty > 80);
const zone = (r, ...zs) => zs.some(z => has(r, z)) && r.qty > 0 && !isSixHB(r) && !isMucho(r);
const num = v => (v === '' || v == null ? -1 : Number(v));

// Picking tab: the AppSheet views become chips (same names, same order, same filters).
export const ZONES = [
  { id: 'todos', name: 'Todos', f: r => r.qty > 0 },
  { id: 'falta', name: 'Falta', f: r => num(r.part) > 0 && !r.picked, sort: 'falta' },
  { id: 'h1', name: 'H1', f: r => zone(r, 'H1') },
  { id: 'h23', name: 'H2 & H3', f: r => zone(r, 'H2', 'H3') },
  { id: 'h45', name: 'H4 & H5', f: r => zone(r, 'H4', 'H5') },
  { id: 'cont', name: 'Container', f: r => zone(r, 'Con') }, // AppSheet: "Container" or "Cont"; G 2026-12-01: also "Con" (covers both)
  { id: 'muchos', name: 'Muchos', f: r => isMucho(r) && r.qty > 0 && !isSixHB(r) },
  { id: 'six', name: '6in+ & HBs', f: r => isSixHB(r) },
  { id: 'assorted', name: 'Assorted', f: r => low(r.desc).includes('assorted') && r.qty > 0 },
  { id: 'noloc', name: 'No Location', f: r => String(r.pn || '').trim() === '' && r.qty > 0 }
];
export const zoneById = id => ZONES.find(z => z.id === id) || ZONES[0];
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const txt = (a, b) => low(a).localeCompare(low(b));
// AppSheet sorts: zones = Picked, Partially picked qty, Picking Notes, ITEM DESCRIPTION; Falta = Picked, Picking Notes, ITEM DESCRIPTION
export const SORTS = {
  zone: (a, b) => cmp(a.picked, b.picked) || cmp(num(a.part), num(b.part)) || txt(a.pn, b.pn) || txt(a.desc, b.desc),
  falta: (a, b) => cmp(a.picked, b.picked) || txt(a.pn, b.pn) || txt(a.desc, b.desc),
  dc: (a, b) => cmp(a.dc, b.dc) || txt(a.desc, b.desc)
};
// Double Check: shared "Picked Only" switch (Order App settings tab)
export const dcFilter = (r, pickedOnly) => (pickedOnly ? r.picked : r.qty > 0);
// AppSheet "Expensive Items": 2in > $10, 4in > $20, 6in > $30
export const isExpensive = r => (sizeIs(r, '2in') && r.price > 10) || (sizeIs(r, '4in') && r.price > 20) || (sizeIs(r, '6in') && r.price > 30);
export const qtyLeft = r => Number(r.qty || 0) - Number(r.part || 0);

// ---------- CT Special Order (MasterList) ----------
// List: Order Item Notes has "CTG" (server), PO # without "OBA", Picking Status Incomplete (server), and the chosen pull date (or all).
export const soList = (rows, week) => rows.filter(r => !low(r.po).includes('oba') && (!week || r.notesDate === week));
// Dropdown: dates with CTG, PO # without "CTG sell before", Incomplete; sorted like AppSheet SORT() (text).
export const soWeeks = rows => [...new Set(rows.filter(r => !low(r.po).includes('ctg sell before') && r.notesDate).map(r => r.notesDate))].sort();
const b = v => v === true || String(v).toUpperCase() === 'TRUE';
export const soSort = (a, c) => cmp(a.ship || '', c.ship || '') || cmp(b(a['CTG Approval']), b(c['CTG Approval'])) || cmp(b(a['CTG Tied Off']), b(c['CTG Tied Off'])) || cmp(b(a['CTG Picked']), b(c['CTG Picked']));
// Format rules: yellow = ships next week and nothing done, blue = tied off not picked, green = picked
export function soColor(r, todayISO) {
  if (b(r['CTG Picked'])) return 'green';
  if (b(r['CTG Tied Off'])) return 'blue';
  if (r.ship && todayISO) {
    const d = new Date(todayISO + 'T12:00:00'), wd = d.getDay() + 1; // AppSheet WEEKDAY: Sunday = 1
    const from = new Date(d.getTime() + (7 - wd + 1) * 864e5).toISOString().slice(0, 10), to = new Date(d.getTime() + (7 - wd + 8) * 864e5).toISOString().slice(0, 10);
    if (r.ship >= from && r.ship < to && !b(r['CTG Approval'])) return 'yellow';
  }
  return '';
}
export const isTrue = b;
// "Tienes un pedido especial!": a CTG special order (not OBA, Incomplete) with item notes Date = tomorrow
export function specialTomorrow(rows, todayISO) {
  const d = new Date(todayISO + 'T12:00:00'); d.setDate(d.getDate() + 1);
  const t = (d.getMonth() + 1) + '/' + d.getDate() + '/' + d.getFullYear();
  const norm = s => { const m = /^(\d+)\/(\d+)\/(\d+)$/.exec(String(s).trim()); return m ? Number(m[1]) + '/' + Number(m[2]) + '/' + m[3] : ''; };
  return rows.some(r => !low(r.po).includes('oba') && norm(r.notesDate) === t);
}
