const DEMO_IMG = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#cfe3c8"/><circle cx="100" cy="90" r="48" fill="#3f8f4f"/><rect x="70" y="130" width="60" height="50" rx="8" fill="#b5651d"/></svg>');
// Demo mode (API_URL empty): synthetic order data so the app can be tried and tested without the sheets.
const PLANTS = ['Philodendron Brasil', 'Pothos Marble Queen', 'Calathea Medallion', 'Monstera deliciosa', 'Hoya carnosa', 'Peperomia obtusifolia', 'Aglaonema Silver Bay',
  'Alocasia Polly', 'Fern Boston', 'Syngonium Pink', 'Sansevieria Laurentii', 'Echeveria assorted', 'Haworthia assorted', 'Succulent assorted', 'Tradescantia zebrina - HB',
  'Pothos Golden - HB', 'Ficus elastica', 'Dracaena Janet Craig', 'Spathiphyllum Domino', 'Anthurium Red', 'Begonia Maculata', 'Maranta Lemon Lime', 'Chlorophytum Bonnie', 'Crassula ovata'];
const NOTES = ['H1', 'H1 Linea 2', 'H2 13', 'H2 piso', 'H3 194', 'H3-1', 'H3 piso', 'H4-1', 'H4', 'H5', 'Cont1', 'Cont 2 17', 'Container 2', 'Con1', '', ''];
const SIZES = ['2in', '2in', '4in', '4in', '4in', '6in', '8in', '10in'];
let seq = 1, rows = null, master = null, settings = { 'Double Check: Picked Only': false, 'Special Order pull week': '' };
let racks = { 'Additional Racks': 1, 'Total Order Qty': 2458, 'Calculated Racks (additional racks excluded)': 16.5, 'Actual Racks (additional racks excluded)': '', Horas: 5, 'Time completed': '12:52', Equipo: 5, Segundos: 12 };
const fp = r => [r.code, r.desc, r.size, String(r.qty)].join('|');
function make() {
  let s = 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  rows = [];
  for (let i = 0; i < 90; i++) {
    const p = PLANTS[i % PLANTS.length], size = SIZES[Math.floor(rnd() * SIZES.length)], desc = p + ' - ' + size;
    const qty = Math.round(rnd() * (size === '2in' ? 120 : size === '4in' ? 70 : 20)) + 1;
    const r = { r: i + 2, code: (size.replace('in', '') + p.replace(/[^a-z]/gi, '').slice(0, 7)).toLowerCase(), qty, desc, size, pn: NOTES[Math.floor(rnd() * NOTES.length)], bc: String(860000000000 + i * 137),
      notes: i % 17 === 0 ? 'Que no tenga manchas' : '', price: Math.round(rnd() * 3000) / 100, picked: i % 5 === 0, dc: i % 10 === 0, part: i % 13 === 3 ? Math.max(1, Math.floor(qty / 2)) : '', pBy: i % 5 === 0 ? 'Diana' : '', dBy: i % 10 === 0 ? 'Leticia' : '' };
    r.fp = fp(r); rows.push(r);
  }
  const d = new Date(), md = n => { const x = new Date(d.getTime() + n * 864e5); return (x.getMonth() + 1) + '/' + x.getDate() + '/' + x.getFullYear(); };
  const iso = n => new Date(d.getTime() + n * 864e5).toISOString().slice(0, 10);
  master = [];
  for (let i = 0; i < 14; i++) {
    const p = PLANTS[(i * 5) % PLANTS.length], size = i % 2 ? '4in' : '2in', day = i < 5 ? 1 : i < 10 ? 8 : 15;
    const m = { r: i + 2, code: size[0] + p.slice(0, 6).toLowerCase(), order: String(108000 + i), po: i === 13 ? 'OBA 22' : 'CT ' + (500 + i), notesDate: md(day), ship: iso(day + 2), name: size + ' - ' + p, qtyOrd: 10 + i * 3,
      'Quantity Picked (App)': '', Complete: false, 'Bad Quality/Missing': '', 'CTG Approval': i % 4 === 1, 'CTG Tied Off': i % 4 === 2, 'CTG Qty Picked': i % 4 === 3 ? 10 + i * 3 : '', 'CTG Picked': i % 4 === 3 };
    m.fp = [m.order, m.code, String(m.qtyOrd)].join('|'); master.push(m);
  }
}
const users = {};
export async function handle(action, body) {
  await new Promise(r => setTimeout(r, (typeof localStorage !== 'undefined' && Number(localStorage.getItem('oa_demo_delay'))) || 120));
  if (!rows) make();
  if (action === 'cfg') return { googleClientId: '', names: ['Ana', 'Blanca', 'Dago', 'Diana', 'Isis', 'Jessica', 'Jose', 'Karla', 'Leticia', 'Lucy', 'Maria', 'Rene'] };
  if (action === 'login') { if (!body.name) return { error: 'Please choose your name.' }; users[body.name] = !!body.ayudante; return { token: 'demo', name: body.name, email: 'tablet@example.com', ayudante: !!body.ayudante }; }
  if (action === 'checkin') return { token: 'demo', ayudante: !!body.ayudante };
  if (action === 'ping') return { ver: 'v' + seq };
  if (action === 'live') return JSON.parse(JSON.stringify({ ver: 'v' + seq, blanca: rows, settings, racks, today: new Date().toISOString().slice(0, 10), ...(body.master ? { master } : {}) }));
  if (action === 'load') return JSON.parse(JSON.stringify({ images: Object.fromEntries(rows.filter((x, i) => i % 2 === 0).map(x => [x.code, DEMO_IMG])), imgBase: '', ver: 'v' + seq, blanca: rows, master, settings, racks, names: [], today: new Date().toISOString().slice(0, 10) }));
  if (action === 'save') {
    const results = (body.ops || []).map(op => {
      if (op.t === 'setting') { settings[op.k] = op.v; return { id: op.id, ok: true }; }
      if (op.t === 'racks') { Object.assign(racks, op.patch); return { id: op.id, ok: true }; }
      const list = op.t === 'ml' || op.t === 'mlFull' ? master : rows, r = list.find(x => x.r === op.r);
      if (!r || r.fp !== op.fp) return { id: op.id, ok: false, err: 'changed', msg: 'This row changed in the sheet. Nothing was saved. Please tap again.' };
      if (op.t === 'pick') { r.picked = !!op.v; r.pBy = 'demo'; }
      if (op.t === 'dc') { r.dc = !!op.v; r.dBy = 'demo'; }
      if (op.t === 'part') { if (op.v !== '' && Number(op.v) >= r.qty) return { id: op.id, ok: false, err: 'Partially picked qty must be smaller than Order Qty (' + r.qty + ')' }; r.part = op.v; }
      if (op.t === 'note') r.notes = op.v;
      if (op.t === 'ml') Object.assign(r, op.patch);
      if (op.t === 'mlFull') Object.assign(r, { 'CTG Approval': true, 'CTG Tied Off': true, 'CTG Qty Picked': r.qtyOrd, 'CTG Picked': true });
      return { id: op.id, ok: true };
    });
    seq++; return { results, ver: 'v' + seq };
  }
  if (action === 'presence') return { users: [] };
  if (action === 'session') return { ok: true };
  if (action === 'printLabel') { (globalThis.__labels = globalThis.__labels || []).push({ r: body.r, code: body.code, qty: body.qty }); return { ok: true, qty: body.qty }; }
  if (action === 'sessionReport') return { today: new Date().toISOString().slice(0, 10), devices: [] };
  if (action === 'feedbackCfg') return { q: [{ id: 'q1', type: 'scale', text: 'The app is easy to use.' }, { id: 'q2', type: 'scale', text: 'The app helps me do my work.' }, { id: 'q3', type: 'text', max: 500, text: 'Anything we should change or add? (optional)' }], scale: ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree'] };
  if (action === 'feedback') return { ok: true };
  return { error: 'Unknown action' };
}
