// State, optimistic edits, persisted op queue, polling. Same pattern as the planting app.
// Every Blanca / MasterList edit carries the row number AND a fingerprint (fp) of what the user saw.
// The backend writes only when the row still shows exactly that, so an edit can never land on another row.
import { CONFIG } from './config.js';
import * as api from './api.js';
import { uid } from './format.js';

const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };

export const S = {
  user: LS.get('oa_user', null), blanca: [], master: [], racks: {}, settings: {}, names: LS.get('oa_names', []), today: '',
  ver: '', queue: LS.get('oa_q', []), status: 'saved', loaded: false, lastErr: '', masterErr: '', pres: { users: [] }
};
const subs = new Set();
export const subscribe = f => (subs.add(f), () => subs.delete(f));
export const emit = (what, x) => subs.forEach(f => { try { f(what, x); } catch (e) { console.error(e); } });
const setStatus = (s, err) => { if (S.status !== s || err) { S.status = s; S.lastErr = err || ''; emit('status'); } };
const saveQ = () => LS.set('oa_q', S.queue);

// ---------- loading ----------
function ingest(res) {
  S.blanca = res.blanca || []; S.racks = res.racks || {}; S.settings = res.settings || {};
  if (res.master || !('master' in res) && res.full) { S.master = res.master || []; S.masterErr = res.masterErr || ''; }
  if (res.images) { S.images = Object.assign(S.images || {}, res.images); S.imgBase = res.imgBase || S.imgBase || ''; S.imagesErr = res.imagesErr || ''; }
  S.today = res.today || ''; S.ver = res.ver || ''; S.loaded = true; S.fromCache = false;
  if (res.names && res.names.length) { S.names = res.names; LS.set('oa_names', res.names); }
  for (const op of S.queue) applyLocal(op); // not-yet-saved edits stay visible on top of fresh data
  saveCache(false);
}
export async function loadAll() {
  const res = await api.call('load', {}, S.user && S.user.token);
  if (res.error) throw new Error(res.error);
  res.full = true; ingest(res); emit('data');
}
// fast refresh: order lines (+ special orders only when that tab is open)
export let wantMaster = false;
export const setWantMaster = v => { wantMaster = !!v; };
async function loadLive() {
  const res = await api.call('live', { master: wantMaster }, S.user && S.user.token);
  if (res.error) throw new Error(res.error);
  ingest(res); emit('data');
}
const findRow = (t, r) => (t === 'ml' || t === 'mlFull' ? S.master : S.blanca).find(x => x.r === r);
function applyLocal(op) {
  const nm = S.user ? S.user.name : '';
  if (op.t === 'setting') { S.settings[op.k] = op.v; return; }
  if (op.t === 'racks') { Object.assign(S.racks, op.patch); return; }
  const row = findRow(op.t, op.r); if (!row || row.fp !== op.fp) return;
  if (op.t === 'pick') { row.picked = !!op.v; row.pBy = nm; }
  if (op.t === 'dc') { row.dc = !!op.v; row.dBy = nm; }
  if (op.t === 'part') row.part = op.v;
  if (op.t === 'note') row.notes = op.v;
  if (op.t === 'ml') Object.assign(row, op.patch);
  if (op.t === 'mlFull') Object.assign(row, { 'CTG Approval': true, 'CTG Tied Off': true, 'CTG Qty Picked': row.qtyOrd, 'CTG Picked': true });
}


// ---------- same-day copy of the data (so reopening the app shows the list at once; replaced every night) ----------
const CACHE_KEY = 'oa_cache';
let cacheAt = 0;
export function saveCache(force) {
  if (!S.user || !S.loaded || S.fromCache) return;
  if (!force && Date.now() - cacheAt < 20000) return; // the list is saved at most every 20 s, and when the app is hidden
  cacheAt = Date.now();
  LS.set(CACHE_KEY, { day: pacificDay(), user: S.user.name, at: cacheAt, ver: S.ver, today: S.today, blanca: S.blanca, master: S.master, racks: S.racks, settings: S.settings, images: S.images || {}, imgBase: S.imgBase || '' });
}
export function clearCache() { try { localStorage.removeItem(CACHE_KEY); } catch (e) { /* ignore */ } }
// Shows today's saved copy straight away. Returns true if one was used (the fresh data replaces it a moment later).
export function restoreCache() {
  const c = LS.get(CACHE_KEY, null);
  if (!c || !S.user || c.day !== pacificDay() || c.user !== S.user.name || !Array.isArray(c.blanca)) { clearCache(); return false; }
  S.blanca = c.blanca; S.master = c.master || []; S.racks = c.racks || {}; S.settings = c.settings || {}; S.images = c.images || {}; S.imgBase = c.imgBase || '';
  S.today = c.today || ''; S.ver = ''; S.loaded = true; S.fromCache = true; S.cacheAt = c.at;
  for (const op of S.queue) applyLocal(op);
  emit('data'); return true;
}
addEventListener('pagehide', () => saveCache(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) saveCache(true); });

// ---------- auth ----------
export const pacificDay = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
export async function login(name, ayudante, idToken) {
  const res = await api.call('login', { name, ayudante: !!ayudante, idToken });
  if (res.error) throw new Error(res.error);
  S.user = { name: res.name, token: res.token, email: res.email || '', ayudante: !!res.ayudante, day: pacificDay() }; LS.set('oa_user', S.user);
  return S.user;
}
export async function setAyudante(on) {
  const res = await api.call('checkin', { ayudante: !!on }, S.user.token);
  if (res.error) throw new Error(res.error);
  S.user.ayudante = !!res.ayudante; if (res.token) S.user.token = res.token; LS.set('oa_user', S.user); emit('data');
}
export function dayExpired() {
  if (!S.user) return false;
  if (!S.user.day) { S.user.day = pacificDay(); LS.set('oa_user', S.user); return false; }
  return S.user.day !== pacificDay();
}
const DEV = (() => { let d = LS.get('oa_dev', ''); if (!d) { d = uid(); LS.set('oa_dev', d); } return d; })();
export async function presence(mode) {
  if (!S.user || api.isDemo()) return S.pres;
  try { const r = await api.call('presence', { dev: DEV, mode: mode || 'ping' }, S.user.token); if (r && r.users) { S.pres = r; emit('data'); } } catch (e) { if (e.auth) throw e; }
  return S.pres;
}
export const myDup = () => (S.pres.users || []).find(u => u.me && u.dup);
export function devType() {
  const ua = navigator.userAgent || '', touch = (navigator.maxTouchPoints || 0) > 1;
  if (/iPhone|iPod/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touch)) return 'iPad';
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'Android phone' : 'Android tablet';
  if (/Macintosh/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows';
  return 'Other';
}
export async function sessionStart(event) {
  if (!S.user || api.isDemo()) return;
  const sid = uid(), user = S.user;
  for (let i = 0; i < 4; i++) {
    try { await api.call('session', { dev: DEV, sid, ver: CONFIG.VERSION, dt: devType(), event: event || 'open' }, user.token); return; }
    catch (e) { if (e.auth || S.user !== user) return; await new Promise(r => setTimeout(r, 30000)); }
  }
}
export function logout() {
  if (S.user && !api.isDemo()) api.call('presence', { dev: DEV, mode: 'out' }, S.user.token).catch(() => {});
  S.user = null; LS.set('oa_user', null); clearCache(); S.blanca = []; S.master = []; S.loaded = false; S.fromCache = false; stop(); emit('auth');
}

// ---------- edits ----------
function enqueue(op) {
  op.id = uid();
  // the same field on the same row again (tapping twice) replaces the waiting change
  const same = S.queue.find(o => !o.sending && o.t === op.t && o.r === op.r && o.k === op.k && (op.t === 'pick' || op.t === 'dc' || op.t === 'part' || op.t === 'note' || op.t === 'setting'));
  if (same) S.queue.splice(S.queue.indexOf(same), 1);
  S.queue.push(op); saveQ(); applyLocal(op); emit('data'); setStatus('saving'); kick();
}
export const togglePicked = row => enqueue({ t: 'pick', r: row.r, fp: row.fp, v: !row.picked });
export const toggleDC = row => enqueue({ t: 'dc', r: row.r, fp: row.fp, v: !row.dc });
export const setPart = (row, v) => enqueue({ t: 'part', r: row.r, fp: row.fp, v });
export const setNote = (row, v) => enqueue({ t: 'note', r: row.r, fp: row.fp, v });
export const setMaster = (row, patch) => enqueue({ t: 'ml', r: row.r, fp: row.fp, patch });
export const markFull = row => enqueue({ t: 'mlFull', r: row.r, fp: row.fp });
export const setRacks = patch => enqueue({ t: 'racks', patch });
export const setSetting = (k, v) => enqueue({ t: 'setting', k, v });

// ---------- queue flush ----------
let flushing = false, backoff = 0, timer = null, pollT = null, fullT = null, polling = false;
export function kick() { if (flushing) return; clearTimeout(timer); timer = setTimeout(flush, backoff); }
async function flush() {
  if (flushing || !S.queue.length || !S.user) { if (!S.queue.length) setStatus(navigator.onLine === false ? 'offline' : 'saved'); return; }
  flushing = true; setStatus('saving');
  const batch = S.queue.slice(0, 20); batch.forEach(o => { o.sending = true; });
  try {
    const res = await api.call('save', { ops: batch.map(({ sending, ...o }) => o) }, S.user.token);
    if (res.error) throw new Error(res.error);
    const done = new Set(batch.map(o => o.id));
    S.queue = S.queue.filter(o => !done.has(o.id)); saveQ(); backoff = 0;
    const bad = (res.results || []).filter(r => !r.ok);
    if (bad.length) {
      const changed = bad.find(b => b.err === 'changed');
      setStatus('err', changed ? changed.msg : (bad[0].err || 'Some changes were not saved'));
      emit('rejected', changed ? 'changed' : bad[0].err);
      await loadAll().catch(() => {});
    } else { if (res.ver) S.ver = res.ver; setStatus('saved'); }
  } catch (e) {
    batch.forEach(o => { delete o.sending; });
    if (e.auth) { logout(); flushing = false; return; }
    backoff = Math.min(backoff ? backoff * 2 : 2000, 60000); setStatus(e.net ? 'offline' : 'err', e.message);
  }
  flushing = false;
  if (S.queue.length) kick(); else if (S.status === 'saving') setStatus('saved');
}

// ---------- polling ----------
let presT = 0;
async function poll() {
  if (polling || document.hidden || flushing || S.queue.length || !S.user) return;
  polling = true;
  try {
    const r = await api.call('ping', {}, S.user.token);
    if (r.ver && r.ver !== S.ver && !S.queue.length) await loadLive();
    if (Date.now() - presT > 25000) { presT = Date.now(); await presence('ping'); } // who is signed in: every 25 s is enough
    if (S.status === 'offline') setStatus('saved');
  } catch (e) { if (e.auth) logout(); else setStatus('offline'); }
  polling = false;
}
export function start() {
  stop();
  pollT = setInterval(poll, CONFIG.POLL_SECONDS * 1000);
  fullT = setInterval(() => { if (!document.hidden && !S.queue.length) loadAll().catch(() => {}); }, CONFIG.FULL_RELOAD_SECONDS * 1000);
  document.addEventListener('visibilitychange', onVis); addEventListener('online', onOnline); addEventListener('offline', () => setStatus('offline'));
  kick();
}
const onVis = () => { if (!document.hidden && S.user) { poll(); kick(); } };
export const refreshMaster = () => { if (S.user && !S.queue.length) loadLive().catch(() => {}); };
const onOnline = () => { backoff = 0; kick(); poll(); };
export function stop() { clearInterval(pollT); clearInterval(fullT); }
export const refreshNow = async () => { try { await flush(); await loadAll(); setStatus('saved'); } catch (e) { setStatus(e.net ? 'offline' : 'err', e.message); } };
