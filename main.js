import { CONFIG } from './config.js';
import { S, login, loadAll, start, subscribe, presence, logout, sessionStart, dayExpired, restoreCache } from './store.js';
import { mount, refreshUI, translateStatic, applyLang, askDuplicate, askIsYou } from './ui.js';
import { t } from './i18n.js';
import { isDemo, call } from './api.js';

const $ = s => document.querySelector(s);
let mounted = false, ay = false;

// New day (Pacific): sign out so the next person signs in with their own name. Waits while changes are still queued.
function newDayCheck() {
  if (!S.user || !dayExpired() || S.queue.length) return false;
  const ov = $('#overlay'); if (ov && !ov.hidden) return false;
  logout(); showLogin(t('New day: please sign in again.')); return true;
}
async function enter(fresh) {
  if (newDayCheck()) return;
  $('#login').hidden = true; $('#app').hidden = false;
  if (!mounted) { mount(); mounted = true; }
  const cached = restoreCache(); // today's saved copy shows at once, fresh data replaces it
  refreshUI();
  const ld = loadAll().then(() => false, e => !!e.auth);
  if (cached) ld.then(auth => { if (auth) showLogin(); else refreshUI(); });
  else if (await ld) return showLogin();
  refreshUI(); start(); sessionStart(fresh ? 'login' : 'open');
  if (!fresh) askIsYou(); // shared tablets: the person holding it confirms the name on every open
  const p = await presence(fresh ? 'login' : 'ping');
  const mine = (p.users || []).find(u => u.me);
  if (fresh && mine && mine.dup) askDuplicate((p.users || []).filter(u => !u.me && (mine.with || []).includes(u.dev)), mine, logout);
}
function showLogin(msg) {
  $('#app').hidden = true; $('#login').hidden = false; $('#loginErr').textContent = msg || '';
}
const nameVal = () => $('#loginName').value.trim();
$('#loginForm').addEventListener('submit', async e => { // used when Google sign-in is not set up (demo mode)
  e.preventDefault(); const go = $('#loginGo'); go.disabled = true; $('#loginErr').textContent = '';
  try { if (!nameVal()) throw new Error(t('Please choose your name.')); await login(nameVal(), ay); await enter(true); }
  catch (er) { $('#loginErr').textContent = er.net ? t('No connection. Try again.') : (t(er.message) || t('Could not sign in')); }
  go.disabled = false;
});
document.querySelectorAll('[data-ay]').forEach(b => b.addEventListener('click', () => {
  ay = b.dataset.ay === '1'; document.querySelectorAll('[data-ay]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
}));
// Step 1: tap your name (list from DD Table "Requesters name", kept for offline). Step 2: Google button.
function nameStep(list) {
  const KEY = 'oa_names'; try { if (list.length) localStorage.setItem(KEY, JSON.stringify(list)); else list = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { /* ignore */ }
  if (!list.length) return;
  const sel = $('#nameSel'), inp = $('#loginName'); sel.textContent = '';
  const add = (v, txt) => { const o = document.createElement('option'); o.value = v; o.textContent = txt; sel.append(o); };
  add('', t('Choose your name…')); list.forEach(n => add(n, n)); add('__other', t('Other name…'));
  const sync = () => { if (!$('#loginGo').hidden) return; $('#gbox').hidden = !nameVal(); $('#loginErr').textContent = ''; };
  sel.onchange = () => {
    if (sel.value === '__other') { inp.value = ''; $('#nameRow').hidden = false; inp.focus(); }
    else { inp.value = sel.value; $('#nameRow').hidden = true; }
    sync();
  };
  inp.addEventListener('input', sync);
  $('#nameRow').hidden = true; $('#nameStep').hidden = false;
}
async function setup() {
  let cfg = null;
  try { cfg = await call('cfg'); } catch (e) { /* offline: name-only form with the remembered list */ }
  nameStep((cfg && cfg.names) || []);
  if (isDemo() || !cfg || !cfg.googleClientId) return;
  try {
    await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok; s.onerror = no; document.head.append(s); });
    window.google.accounts.id.initialize({ client_id: cfg.googleClientId, auto_select: false, cancel_on_tap_outside: false, callback: async r => {
      if (!nameVal()) { $('#loginErr').textContent = t('Please choose your name first, then sign in with Google.'); return; }
      $('#loginErr').textContent = '';
      try { await login(nameVal(), ay, r.credential); await enter(true); }
      catch (er) { $('#loginErr').textContent = er.net ? t('No connection. Try again.') : (t(er.message) || t('Could not sign in')); }
    } });
    const th = document.documentElement.dataset.theme, dark = th ? th === 'dark' : (matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    const gw = Math.max(220, Math.min(380, ($('#loginForm').clientWidth || 340) - 44));
    window.google.accounts.id.renderButton($('#gbtn'), { theme: dark ? 'filled_black' : 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', logo_alignment: 'left', width: gw });
    $('#loginGo').hidden = true; $('#gbox').hidden = !nameVal();
  } catch (e) { /* Google script blocked: keep the Continue button */ }
}
subscribe(w => { if (w === 'auth') showLogin(); });
document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => applyLang(b.dataset.lang)));
translateStatic();
setup();
document.title = CONFIG.APP_NAME + (isDemo() ? ' (demo)' : '');
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    const check = () => { try { reg.update(); } catch (e) { /* ignore */ } };
    check(); document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); }); setInterval(check, 10 * 60 * 1000);
  }).catch(() => {});
  let had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had) { had = true; return; }
    const go = () => { if (!$('#overlay').hidden || S.queue.length) return setTimeout(go, 3000); location.reload(); };
    go();
  });
}
setInterval(newDayCheck, 30000); document.addEventListener('visibilitychange', () => { if (!document.hidden) newDayCheck(); });
if (S.user) enter(); else showLogin();
