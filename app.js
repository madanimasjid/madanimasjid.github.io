(() => {
'use strict';
const $ = id => document.getElementById(id), stage = $('stage');
const Q = new URLSearchParams(location.search);
const BASE = new Map(window.TIMETABLE.map(r => [r[0], r])), TT = new Map(BASE);      // BASE is built in; the sheet's Timetable tab goes on top
const PR = [
  {k:'fajr',    en:'Fajr',    ar:'الفجر',  s:1, j:2},
  {k:'zuhr',    en:'Zuhr',    ar:'الظهر',  s:4, j:5},
  {k:'asr',     en:'Asr',     ar:'العصر',  s:6, j:7},
  {k:'maghrib', en:'Maghrib', ar:'المغرب', s:8, j:9},
  {k:'isha',    en:'Isha',    ar:'العشاء', s:10, j:11}];
const HM = ['Muharram','Safar',"Rabi' al-Awwal","Rabi' al-Thani",'Jumada al-Ula','Jumada al-Akhirah','Rajab',"Sha'ban",'Ramadan','Shawwal',"Dhul Qa'dah",'Dhul Hijjah'];
const pad = n => String(n).padStart(2, '0');
const key = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const at = (d, t) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), +t.slice(0, 2), +t.slice(3));

/* UK time, whatever time zone the TV box is set to. ?now=2026-12-25T13:00 previews another moment. */
const t0 = Date.now(), fake = Q.get('now') ? new Date(Q.get('now')).getTime() : 0;
const ukf = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/London', year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric', second:'numeric', hourCycle:'h23'});
function now() {
  if (fake) return new Date(fake + Date.now() - t0);
  const o = {}; for (const p of ukf.formatToParts(new Date())) o[p.type] = +p.value;
  return new Date(o.year, o.month - 1, o.day, o.hour, o.minute, o.second);
}

/* ---------- Reading what people type in the sheet ---------- */
const norm = s => String(s == null ? '' : s).trim().toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ');
function time(v, k) {                       // 1:30, 13:30, 1.30pm, 1:30 PM
  const m = norm(v).replace(/^(\d{1,2}) ?([ap]m)$/, '$1:00$2').match(/^(\d{1,2})[:. ](\d{2})(?::\d{2})?\s*([ap])?\.?m?\.?$/); if (!m) return '';
  let h = +m[1]; if (h > 23 || +m[2] > 59) return '';
  if (m[3] === 'p' && h < 12) h += 12; else if (m[3] === 'a' && h === 12) h = 0;
  else if (!m[3] && k !== 'fajr' && h > 0 && h < (k === 'zuhr' ? 10 : 12)) h += 12;
  return pad(h) + ':' + m[2];
}
function date(v) {                          // 25/12/2026, 25/12/26, 25 Dec 2026, 2026-12-25
  const s = norm(v); let m, y, mo, d;
  if (m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)) [, y, mo, d] = m;
  else if (m = s.match(/^(\d{1,2})[\/.\- ](\d{1,2})[\/.\- ](\d{2,4})$/)) [, d, mo, y] = m;
  else if (m = s.match(/^(?:[a-z]+,? )?(\d{1,2})(?:st|nd|rd|th)?[ \-]([a-z]{3})[a-z]*[ \-,]+(\d{2,4})$/)) { d = m[1]; y = m[3]; mo = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[2]) / 3 + 1; }
  else return '';
  y = +y < 100 ? 2000 + +y : +y; const x = new Date(y, mo - 1, d);
  return x.getMonth() === mo - 1 && x.getDate() === +d ? key(x) : '';
}
/* A row with an unreadable date is skipped rather than shown for ever */
function span(a, b) { const f = date(a), t = date(b); if ((norm(a) && !f) || (norm(b) && !t)) return null; return {f, t}; }
const within = (s, k) => s && (!s.f || s.f <= k) && (!s.t || s.t >= k);

/* one row of the sheet's Timetable tab, joined with | in the order of timetable.js. An empty or unreadable time keeps the built-in one,
   and a row whose times are out of order is left out, so a typing slip cannot put a wrong time on the screen */
const COLS = ['', 'fajr', 'fajr', 'fajr', 'zuhr', 'zuhr', 'asr', 'asr', 'maghrib', 'maghrib', 'isha', 'isha', 'asr'];
function ttRow(line, base) {
  const c = String(line || '').split('|'), k = date(c[0]); if (!k) return null;
  const b = base(k) || [], r = COLS.map((p, i) => i ? time(c[i], p) || b[i] || '' : k); if (!r[9]) r[9] = r[8]; if (!r[12]) r[12] = '';
  for (let i = 1; i < 12; i++) if (!r[i] || (i > 1 && r[i] < r[i - 1])) return null;
  return r;
}
let ttWas = '';
function setTT(rows) {
  const v = JSON.stringify(rows || []); if (v === ttWas) return; ttWas = v;
  const all = new Map(BASE); for (const x of rows || []) { const r = ttRow(x.all, k => all.get(k)); if (r) all.set(r[0], r); }
  TT.clear(); [...all.keys()].sort().forEach(k => TT.set(k, all.get(k)));
}

/* ---------- Google Sheet ---------- */
const TABS = {Announcements:'title', Settings:'setting', Screens:'screen', 'Flash messages':'flash message', 'Jamaat changes':'from', Slides:'title', Messages:'message', Options:'setting', Reminders:'type', 'After jamaat':'dua', '99 names':'name', Janazah:'name', Jumuah:'date', Appeal:'setting', Collections:'friday', Spending:'month', Eid:'eid', Timetable:'all', 'Logo and backgrounds':'background'};
if (window.PHONE) TABS.Phone = 'setting';       // only the phone page reads the Phone tab
const link = Q.get('sheet') || window.SHEET || '', sheet = (link.match(/\/d\/([\w-]{20,})/) || link.match(/^([\w-]{20,})$/) || [])[1];
const SK = 'mm-' + sheet;
let D = {}; try { D = sheet && JSON.parse(localStorage.getItem(SK)) || {}; } catch (e) {}
if (window.TEST_DATA) D = window.TEST_DATA;
/* One Announcements tab feeds the slides, the small box and the gold bar, by what is chosen in "Where it shows".
   The older separate tabs (and Options, now part of Settings) are only read while the new ones are not there. */
const old = tab => D.Announcements && /^(Messages|Slides|Flash messages)$/.test(tab) || tab === 'Options' && (D.Settings || []).some(r => norm(r.setting) === 'bottom bar');
function fold() {
  if (old('Options')) delete D.Options;
  if (!D.Announcements) return;
  const sl = [], ms = [], fl = [], ur = [], full = /full|slide|poster|urgent/, box = /box/, bar = /bar|urgent/;      // Urgent: a slide and the gold bar on the TVs, and a bar on every page of the phones
  for (const x of D.Announcements) {
    const w = norm(x['where it shows']), title = (x.title || '').trim(), text = (x.details || '').trim(), kind = (w.match(/collection this year|collection|spending|reminder|appeal|main page|99/) || [''])[0], slide = !kind && (full.test(w) || !(box.test(w) || bar.test(w)));
    if (window.PHONE && /urgent/.test(w)) { ur.push({...x, title:title || text, details:title ? text : ''}); continue; }
    if (kind) sl.push({...x, title:'', type:kind === '99' ? '99 names' : kind, announcement:''}); else if (slide) sl.push({...x, type:'', announcement:text});
    if (box.test(w)) ms.push({...x, message:title || text, 'small text':title ? text : '', also:slide});
    if (bar.test(w)) fl.push({...x, 'flash message':[title, text].filter(Boolean).join(/[.:!?]$/.test(title) ? ' ' : ': ').replace(/\s+/g, ' ')});
  }
  D.Slides = sl; D.Messages = ms; D.Urgent = ur; D['Flash messages'] = fl;
}
fold(); setTT(D.Timetable);

const cell = c => { if (!c || c.v == null) return '';
  const v = c.v; let m;
  if (typeof v === 'string' && (m = v.match(/^Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+))?/))) return +m[1] < 1901 ? pad(m[4] || 0) + ':' + pad(m[5] || 0) : key(new Date(+m[1], +m[2], +m[3]));
  if (Array.isArray(v)) return pad(v[0]) + ':' + pad(v[1]);
  const s = String(c.f && typeof v === 'number' ? c.f : v).trim();
  /* some Qur'an files store tanween in a private way that this font draws wrongly */
  return /\u06e1/.test(s) ? s.replace(/[\u0657\u065e\u0656\u06e1]/g, m => ({'\u0657':'\u064b', '\u065e':'\u064c', '\u0656':'\u064d', '\u06e1':'\u0652'})[m]) : s; };
let n = 0;
function pull(tab) {
  const cb = 'mm_cb' + (++n), s = document.createElement('script');
  const done = () => { clearTimeout(tm); s.remove(); setTimeout(() => delete window[cb], 30000); };
  const tm = setTimeout(done, 20000);
  window[cb] = r => { done(); if (old(tab)) return;
    if (!r || r.status === 'error' || !r.table) return;
    const h = r.table.cols.map(c => norm(c.label));
    if (h[0] !== TABS[tab]) return;           // tab renamed or missing: keep what we had
    D[tab] = r.table.rows.map(x => Object.fromEntries(h.map((l, i) => [l, cell(x.c[i])])));
    if (tab === 'Timetable') setTT(D[tab]); if (tab === 'Announcements' || tab === 'Settings') fold();
    try { localStorage.setItem(SK, JSON.stringify(D)); } catch (e) {}
    draw();
  };
  s.onerror = done;
  s.src = `https://docs.google.com/spreadsheets/d/${sheet}/gviz/tq?sheet=${encodeURIComponent(tab)}&headers=1${tab === 'Timetable' ? '&tq=' + encodeURIComponent('select O') : ''}&tqx=responseHandler:${cb}&_=${Date.now()}`;
  document.head.appendChild(s);
}
const pullAll = () => sheet && Object.keys(TABS).filter(t => !old(t)).forEach(pull);

/* ---------- Settings ---------- */
const on = x => !/^(no|off|false|n)$/.test(norm(x.show));      // the Show column; empty means yes
const slug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const me = window.PHONE ? 'phone' : slug(decodeURIComponent(location.hash.slice(1))) || 'main-hall';
/* the Screen column: Everywhere (or empty), All TVs, Phones only, or one screen's name */
const mine = x => { const v = slug(x.screen); return !v || v === 'everywhere' || v === me || v === (window.PHONE ? 'phones-only' : 'all-tvs'); };
/* ---------- Eid ---------- */
/* rows of the Eid tab that have a date and a time, from some days before until an hour after the last Jamaat */
const EIDAR = 'عيد مبارك', NTH = ['First', 'Second', 'Third'];
/* Settings, "Number of Eid Jamaats": 1 unless changed, so second and third times are ignored until then */
const eidMany = () => { const x = (D.Settings || []).find(r => norm(r.setting) === 'number of eid jamaats'), n = parseInt(x && x.value); return n > 1 ? Math.min(n, 3) : 1; };
const eidRows = () => (D.Eid || []).filter(x => on(x) && x.eid && date(x.date)).map(x => ({name:x.eid, k:date(x.date), t:[x.jamaat || x['first jamaat'], x['second jamaat'], x['third jamaat']].slice(0, eidMany()).map(v => time(v, 'fajr')).filter(Boolean), note:x.notes || '', days:/\d/.test(x['days before']) ? parseInt(x['days before'].replace(/\D/g, '')) : 7})).filter(x => x.t.length);
const eidJ = d => eidRows().filter(x => x.k === key(d)).reduce((l, x) => l.concat(x.t.map((t, i) => ({p:{k:'eid', en:'Eid', ar:'العيد', eid:true, j:x.t}, t, i}))), []);
function eidNow(N, f) {
  return eidRows().filter(x => { const y = x.k.split('-').map(Number), d = new Date(y[0], y[1] - 1, y[2]); x.d = d; return N < +at(d, x.t[x.t.length - 1]) + 36e5 && key(N) >= key(plus(d, -x.days)); })
    .map(x => ({name:x.name, when:x.k === key(N) ? 'Today' : (x.k === key(plus(N, 1)) ? 'Tomorrow, ' : '') + longDay(x.d), times:x.t.length > 1 ? x.t.map((t, i) => NTH[i] + ' Jamaat ' + f(t)) : ['Jamaat ' + f(x.t[0])], note:x.note}));
}

/* ---------- Jumu'ah collections ---------- */
/* the switches sit beside the figures in the same tab; the month and year shown are the latest ones with an amount typed in */
const pounds = v => '£' + (v % 1 ? v.toFixed(2) : String(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
function collections(want) {
  const S = {}, sum = L => L.reduce((t, x) => [t[0] + x.c[0], t[1] + x.c[1]], [0, 0]).map(v => Math.round(v * 100) / 100); for (const r of D.Collections || []) if (r.switch) S[norm(r.switch)] = r.value;
  const num = v => parseFloat(String(v || '').replace(/[^\d.]/g, '')), off = l => norm(S[l]) === 'off';
  const all = (D.Collections || []).map(r => ({k:date(r.friday), a:num(r.cash), b:num(r.card)})).filter(r => r.k && (r.a >= 0 || r.b >= 0)).map(r => ({k:r.k, c:[r.a || 0, r.b || 0]})).sort((p, q) => p.k < q.k ? -1 : 1);
  const last = all.length ? all[all.length - 1].k : '', years = [...new Set(all.map(r => r.k.slice(0, 4)))].reverse(), year = years.includes(want) ? want : last.slice(0, 4), months = [];      // want: the year picked on a phone
  for (const r of all) if (r.k.slice(0, 4) === year) { const m = +r.k.slice(5, 7) - 1; let o = months[months.length - 1]; if (!o || o.m !== m) months.push(o = {m, name:MONTHS[m], weeks:[]}); o.weeks.push({name:'Friday ' + +r.k.slice(8) + ' ' + MONTHS[m], c:r.c}); }
  for (const o of months) o.c = sum(o.weeks);
  return {years, year, months, c:sum(months), title:S['slide title'] || "Jumu'ah collection", s:Math.min(300, Math.max(5, parseFloat(S.seconds) || 20)), m:!!last && !off('month on the tv'), y:!!last && !off('year on the tv'), phone:!!last && !off('on the phone page')};
}

/* ---------- Where the money is spent ---------- */
/* the Spending tab: a month, what it was for and the amount. Lines with the same name are added together; the year shown is the latest one with an amount */
function spending(want) {
  const S = {}; for (const r of D.Spending || []) if (r.switch) S[norm(r.switch)] = r.value;
  const off = l => norm(S[l]) === 'off', r2 = v => Math.round(v * 100) / 100;
  const mon = v => { const k = date(v); if (k) return k.slice(0, 7); const m = norm(v).match(/^([a-z]{3})[a-z]*[ ,.-]*(\d{4})$/), i = m ? MONTHS.findIndex(x => norm(x).startsWith(m[1])) : -1; return i < 0 ? '' : m[2] + '-' + pad(i + 1); };
  const all = (D.Spending || []).map(r => ({k:mon(r.month), n:String(r['spent on'] || '').trim().replace(/\s+/g, ' '), v:parseFloat(String(r.amount || r['amount (£)'] || '').replace(/[^\d.-]/g, ''))})).filter(r => r.k && r.n && r.v);
  const add = L => { const M = new Map(); for (const x of L) { const k = norm(x.n), o = M.get(k) || {name:x.n, v:0}; o.v = r2(o.v + x.v); M.set(k, o); } return [...M.values()].filter(x => x.v).sort((a, b) => b.v - a.v); }, tot = L => r2(L.reduce((t, x) => t + x.v, 0));
  const last = all.reduce((m, x) => x.k > m ? x.k : m, ''), years = [...new Set(all.map(x => x.k.slice(0, 4)))].sort().reverse(), year = years.includes(want) ? want : last.slice(0, 4), Y = all.filter(x => x.k.slice(0, 4) === year), rows = add(Y);
  const months = [...new Set(Y.map(x => x.k))].sort().map(k => { const L = add(Y.filter(x => x.k === k)); return {name:MONTHS[+k.slice(5) - 1], rows:L, t:tot(L)}; });
  return {years, year, rows, months, t:tot(rows), title:S.title || 'Where the money is spent', s:Math.min(300, Math.max(5, parseFloat(S.seconds) || 20)), tv:!!rows.length && !off('on the tv'), phone:!!rows.length && !off('on the phone page')};
}

function conf() {
  const S = {}; for (const r of [...D.Settings || [], ...D.Options || []]) S[norm(r.setting)] = r.value;
  const num = (l, def, lo, hi) => { const v = parseFloat(S[l]); return S[l] && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def; };
  const scr = (D.Screens || []).find(r => slug(r.screen) === me) || {};
  const show = norm(Q.get('show') || scr.show), des = norm(Q.get('design') || scr.design);
  const only = show.startsWith('announcement');
  /* the appeal has its own tab; the older rows in Options are used only while that tab is missing */
  const A = {}; for (const r of D.Appeal || []) A[norm(r.setting)] = r.value;
  const cash = v => parseFloat(String(v || '').replace(/[^\d.]/g, '')) || 0, web = v => /^https:\/\/\S+$/.test(String(v || '').trim()) ? v.trim() : '';
  const ap = D.Appeal ? {name:A['appeal name'] || '', text:A['words'] || '', pic:picUrl(A['picture link']), goal:cash(A['target (£)']), got:cash(A['raised so far (£)']), url:web(A['donation link']) || web(S['donation link']), own:!!web(A['donation link']), qr:A['words under the qr code'] || S['donation text'] || 'Scan to donate',
      s:Math.min(300, Math.max(5, parseFloat(A['seconds']) || 20)), box:norm(A['also in the small box']) !== 'off'}
    : {name:S['appeal name'] || '', text:'', pic:'', goal:cash(S['appeal target (£)']), got:cash(S['appeal raised so far (£)']), url:web(S['donation link']), qr:S['donation text'] || 'Scan to donate', s:20, box:true};
  ap.on = D.Appeal ? norm(A['show the appeal']) === 'on' && !!(ap.name || ap.goal) : norm(S['appeal bar']) !== 'off' && ap.goal > 0; ap.box = ap.box && ap.goal > 0;
  const col = collections();
  return {
    col, sp:spending(), only, onlyClock: norm(S['clock on announcement screens']) !== 'off',
    design: only ? 'arches' : (Object.entries({board:'board', next:'next', rolling:'rolling', mihrab:'mihrab', sun:'sunpath', round:'dial', day:'daynight'}).find(([k]) => des.startsWith(k)) || [, 'arches'])[1],
    turn: ((t) => /left/.test(t) ? -1 : /right/.test(t) ? 1 : 0)(norm(Q.get('turn') || scr['turn the picture'])),
    mode: show.startsWith('message') ? 'message' : show.includes('message') ? 'both' : 'times',
    bg: Q.get('bg') || scr.background || looks()['tv background'], bgHow: looks()['how strong'],
    msg: scr.message || '', pal: colours(Q.get('colours') || scr.colours, S), each: num('seconds for each message', 10, 5, 120), slide: num('seconds for each slide', 10, 3, 300), gap: num('prayer times between slides (seconds)', 60, 10, 3600),
    h24: norm(Q.get('clock') || S['clock style']).startsWith('24'),
    ju1: time(S["jumu'ah first jamaat"], 'zuhr'), ju2: time(S["jumu'ah second jamaat"], 'zuhr'),
    mins: num('phones-off screen (minutes)', 10, 0, 60), minsBy: ['fajr', 'zuhr', 'asr', 'maghrib', 'isha'].reduce((o, k) => { o[k] = num('phones-off screen at ' + k + ' (minutes)', num('phones-off screen (minutes)', 10, 0, 60), 0, 90); return o; }, {}), eidMins: num('phones-off screen at eid (minutes)', 30, 0, 90),
    athan: norm(S['dua after athan']) !== 'off', athBefore: num('athan before jamaat (minutes)', 10, 0, 60), athJu: num("athan before jumu'ah (minutes)", -1, 0, 60), athWait: num('dua shows after athan starts (minutes)', 3, 0, 15), athSecs: num('seconds for the dua after athan', 45, 10, 300), juMins: num("phones-off screen at jumu'ah (minutes)", 30, 0, 90),
    addr: norm(S['masjid address in the message panel']) !== 'off', juBox: norm(S["jumu'ah box"]) !== 'off', after: norm(S['duas after jamaat']) !== 'off',
    chg: norm(S['jamaat change notice']) !== 'off', chgDays: num('jamaat change notice (days before)', 2, 0, 14), jan: norm(S['janazah notices']) !== 'off', juInfo: norm(S["jumu'ah details"]) !== 'off',
    stop: norm(S['no salah notice']) === 'on', stopRise: num('no salah: minutes after sunrise', 15, 0, 60), stopZaw: num('no salah: minutes before zuhr begins', 10, 0, 60), stopSet: num('no salah: minutes before sunset', 15, 0, 60),
    night: norm(S['dark screen overnight']) !== 'off', nightOn: num('dark screen starts (minutes after isha jamaat)', 60, 0, 300), nightOff: num('dark screen ends (minutes before fajr begins)', 30, 0, 240),
    ap, remTimes: norm(S['prayer times under hadith slides']) !== 'off', juBar: norm(S["next jumu'ah in the bottom bar"]) !== 'off', bar: norm(S['bottom bar']) !== 'off',
    blank: norm(S['during jamaat']).startsWith('blank'), soon: num('countdown before jamaat (minutes)', 5, 0, 30),
    names: norm(S['99 names of allah'] == null ? 'message panel' : S['99 names of allah']), rem: norm(S['hadith, duas and reminders'] == null ? 'full-screen slide' : S['hadith, duas and reminders']), remSecs: num('seconds for each hadith, dua or name slide', 20, 5, 300),
    ram: date(S['ramadan first day']) && date(S['ramadan last day']) ? {f:date(S['ramadan first day']), t:date(S['ramadan last day'])} : null,
    sehri: num('sehri ends (minutes before fajr begins)', 10, 0, 60), tarMins: num('phones-off screen at isha in ramadan (minutes)', 60, 0, 180),
    iftarGap: num('maghrib jamaat in ramadan (minutes after iftar)', 10, 0, 60), charity: (S['charity number'] == null ? '1120516' : S['charity number']).trim(),
    hijri: num('hijri date adjustment (days)', 0, -3, 3),
    giveText: S['donation text'] || 'Scan to donate', giveUrl: /^https:\/\/\S+$/.test(S['donation link'] || '') ? S['donation link'] : ''
  };
}

/* ---------- Colours ---------- */
const THEMES = {'plum and gold':['#4d1240','#b07800','#fffaf0'], 'green and gold':['#0f4a35','#a87400','#fbfaf1'], 'navy and gold':['#14284f','#a87400','#fafaf5'], 'maroon and gold':['#651622','#a87400','#fff9f1'],
  'teal and gold':['#0b4650','#a87400','#f8fbf8'], 'purple and gold':['#3b1d69','#a87400','#fbf9fd'], 'brown and gold':['#4a2a14','#a87400','#fdf8ef'], 'charcoal and gold':['#2a2a30','#a87400','#faf9f6']};
/* dark themes: highlight, gold for words, background, raised background */
const DARK = {'black and gold':['#5e4209','#dfae49','#0c0b0a','#1f1c17'], 'dark plum and gold':['#7a1f5f','#e3b354','#250a20','#3a1431'], 'dark navy and gold':['#25498c','#e0b050','#081429','#132548'], 'dark green and gold':['#13614a','#e0b050','#05211a','#0d382b']};
const rgb = v => { const m = norm(v).match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/); if (!m) return null; const x = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]; return [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16)); };
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const lum = c => c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
function colours(name, S) {
  const dk = DARK[norm(name)]; if (dk) { const [m, g, b, b2] = dk.map(rgb), ink = rgb('fdf4e3'), deep = mix(b, [0, 0, 0], .35);
    return {'--plum':m, '--gold':g, '--ivory':b, '--ivory2':b2, '--deep':deep, '--goldlt':rgb('f2c869'), '--ink':ink, '--onband':ink, '--ongold':deep, dark:1,
      '--t1':mix(b2, m, .75), '--t2':mix(b2, m, .5), '--t3':mix(b2, m, .28), '--t4':b2, '--t5':mix(b, b2, .35), '--tl':ink, '--td':ink}; }
  const std = THEMES['plum and gold'].map(rgb); let c = (THEMES[norm(name)] || THEMES['plum and gold']).map(rgb);
  if (norm(name) === 'my own colours') {
    c = [S['my main colour'], S['my highlight colour'], S['my background colour']].map((v, i) => rgb(v) || std[i]);
    if (contrast(c[0], c[2]) < 5 || lum(c[2]) < lum(c[0])) { c = std; name = ''; }      // too hard to read from the back of the hall
  }
  const [m, g, b] = c, W = [255, 255, 255], K = [0, 0, 0]; let lt = norm(name) === 'my own colours' ? mix(g, W, .4) : rgb('f0c564'); while (contrast(lt, m) < 4.5 && lum(lt) < .95) lt = mix(lt, W, .2);
  let gd = g; while (contrast(gd, b) < 3.2 && lum(gd) > .01) gd = mix(gd, K, .12);
  const own = norm(name) !== 'my own colours' && !THEMES[norm(name)] || norm(name) === 'plum and gold';
  return {'--ink':m, '--onband':b, '--ongold':m, '--t1':mix(b, g, .1), '--t2':mix(b, g, .22), '--t3':mix(b, g, .38), '--t4':mix(m, b, .14), '--t5':mix(m, K, .25), '--tl':m, '--td':b, '--plum':m, '--gold':gd, '--ivory':b, '--ivory2':own ? rgb('f7ecd6') : mix(b, g, .13), '--deep':own ? rgb('2f0a28') : mix(m, K, .4), '--goldlt':own ? rgb('f0c564') : lt};
}

/* ---------- Picture slides ---------- */
const pics = {};
function picUrl(v) { const s = String(v || '').trim(), m = s.match(/^https:\/\/(?:drive|docs)\.google\.com\/.*?(?:\/d\/|[?&]id=)([\w-]{20,})/);
  return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1920` : /^https:\/\/\S+$/.test(s) && !/^https:\/\/(drive|docs)\.google\.com/.test(s) ? s : ''; }
function loaded(u) {
  const p = pics[u];
  if (!p || (p.bad && Date.now() - p.bad > 300000)) { const i = new Image(), o = pics[u] = {i}; i.referrerPolicy = 'no-referrer'; i.onload = () => o.ok = true; i.onerror = () => o.bad = Date.now(); i.src = u; }
  return pics[u].ok;
}
/* a slide has words, a picture or both; a picture that will not load is left out */
function slides(k, C, order) {
  return (D.Slides || []).filter(x => on(x) && !(window.PHONE && /^(no|n|off)$/.test(norm(x['on phone']))) && mine(x) && within(span(x.from, x.until), k)).map(x => {
    const y = norm(x.type), kind = /^remind/.test(y) ? 'rem' : /^appeal/.test(y) ? 'ap' : /^collection/.test(y) ? /year/.test(y) ? 'coly' : 'colm' : /^spend/.test(y) ? 'sp' : /^99|^name/.test(y) ? 'name' : /^main|^prayer/.test(y) ? 'main' : '', secs = parseFloat(x.seconds), lim = d => Math.min(kind === 'main' ? 3600 : 300, Math.max(3, secs || d)), tm = !/^(no|off|false|n)$/.test(norm(x['prayer times']));
    if (kind) return order ? {kind, s:lim(kind === 'main' ? C.gap : kind === 'ap' ? C.ap.s : /^col/.test(kind) ? C.col.s : kind === 'sp' ? C.sp.s : C.remSecs), tm} : {};
    const u = picUrl(x['picture link']);
    return {u:u && loaded(u) ? u : '', h:x.title || '', t:x.announcement || '', s:lim(C.slide), tm}; }).filter(x => x.kind || x.u || x.h || x.t);
}

const hm = t => { const x = new Date(t); return pad(x.getHours()) + ':' + pad(x.getMinutes()); };

/* ---------- One day's times ---------- */
function day(d, C) {
  const k = key(d), r = TT.get(k); if (!r) return null;
  const ch = (D['Jamaat changes'] || []).filter(x => (norm(x.from) || norm(x.until)) && within(span(x.from, x.until || x.from), k));
  return PR.map(p => {
    let j = r[p.j];
    /* in Ramadan the Maghrib Jamaat is some minutes after Iftar, unless the timetable or a Jamaat change already gives its own time */
    if (p.k === 'maghrib' && C.ram && within(C.ram, k) && j === r[p.s]) j = hm(+at(d, j) + C.iftarGap * 6e4);
    for (const x of ch) j = time(x[p.k], p.k) || j;
    const o = {k:p.k, en:p.en, ar:p.ar, st:r[p.s], j:[j]};
    if (C.ram && within(C.ram, k)) { o.ram = true; if (p.k === 'fajr') o.sehri = hm(at(d, r[p.s]) - C.sehri * 6e4); if (p.k === 'maghrib') o.iftar = r[p.s]; }
    if (p.k === 'zuhr' && d.getDay() === 5) {
      let own = ''; for (const x of ch) own = time(x.zuhr, 'zuhr') || own;
      o.en = "Jumu'ah"; o.ar = 'الجمعة'; o.ju = true; o.j = [own || C.ju1 || j]; if (C.ju2 > o.j[0]) o.j.push(C.ju2);
    }
    return o;
  });
}

/* ---------- Notices worked out by the screen ---------- */
/* names written out here, because some TV browsers do not know them */
const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'], MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const longDay = d => DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
/* a jamaat time that is about to change, or changed today */
function changes(N, C, f) {
  const out = [], inRam = d => C.ram && within(C.ram, key(d)), get = (d, k) => (day(d, C) || []).find(p => p.k === k);
  for (let i = 0; i <= C.chgDays; i++) { const d = plus(N, i), list = [];
    for (const k of ['fajr', 'zuhr', 'asr', 'isha']) { const p = get(d, k); if (!p) continue;
      let b = plus(d, p.ju ? -7 : -1); if (k === 'zuhr' && !p.ju && b.getDay() === 5) b = plus(b, -1);
      const q = get(b, k); if (!q || q.j.join() === p.j.join() || (k === 'fajr' && inRam(d) && inRam(b)) || (!i && at(d, p.j[p.j.length - 1]) <= N)) continue;      // in Ramadan Fajr moves every day
      list.push({en:p.en, now:p.j.map(f).join(' and '), was:q.j.map(f).join(' and ')}); }
    if (list.length) out.push({when:!i ? 'today' : i === 1 ? 'tomorrow' : longDay(d), list}); }
  return out;
}
const INNA = 'إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ';
/* a janazah stays up until an hour after its time, or to the end of its day */
function janazah(N, C, f) {
  return (D.Janazah || []).filter(x => on(x) && x.name).map(x => { const k = date(x.date), t = time(x.time, 'zuhr'), w = norm(x.time);
    let end = Infinity; if (k) { const [y, m, dd] = k.split('-').map(Number), d = new Date(y, m - 1, dd), p = (day(d, C) || []).find(p => w.includes(p.k) || (p.ju && w.includes('jumu')));
      end = t ? +at(d, t) + 36e5 : p ? +at(d, p.j[p.j.length - 1]) + 45e5 : +plus(d, 1); }
    const when = [k ? k === key(N) ? 'Today' : k === key(plus(N, 1)) ? 'Tomorrow' : longDay(new Date(k + 'T12:00')) : x.date, t ? f(t) : String(x.time || '').replace(/^After /, 'after ')].filter(Boolean).join(', ');
    return {end, name:x.name, when:when.charAt(0).toUpperCase() + when.slice(1), place:x.place || '', note:x.notes || ''}; }).filter(x => N < x.end);
}
/* khatib, topic and times for the coming Jumu'ah; a row without a date is for every week */
function juDetails(JF, C, f) {
  const k = key(JF), rows = (D.Jumuah || []).filter(on), out = [];
  for (const w of ['first', 'second']) { const o = {}; for (const pass of [0, 1]) for (const x of rows) { if (pass ? date(x.date) !== k : norm(x.date)) continue; if ((norm(x.jamaat).startsWith('second') ? 'second' : 'first') !== w) continue; for (const [a, b] of Object.entries(x)) if (b && a !== 'show' && a !== 'date') o[a] = b; }
    const t = v => { const q = time(v, 'zuhr'); return q ? f(q) : v; }, times = [o['bayan starts'] && 'Bayan ' + t(o['bayan starts']), o['khutbah starts'] && 'Khutbah ' + t(o['khutbah starts'])].filter(Boolean);
    const top = o.khatib || o.topic || '', rest = [o.khatib ? o.topic : '', o.language].filter(Boolean);
    if (top || times.length) out.push({h:"Jumu'ah" + (w === 'second' ? ', second Jamaat' : ''), t:top || times.join('\n'), s:[...rest, ...(top ? [times.join(', ')] : [])].filter(Boolean).join('\n'), p:(top ? times : rest).join('\n')}); }
  return out;
}

const sg = b => `<svg viewBox="0 0 100 100" aria-hidden="true">${b}</svg>`, ray = (n, a0, a1, r0, r1, cy = 50) => Array.from({length:n}, (_, i) => { const t = (a0 + (a1 - a0) * i / (n - 1)) * Math.PI / 180, c = Math.cos(t), s = Math.sin(t); return `M${(50 + c * r0).toFixed(1)} ${(cy + s * r0).toFixed(1)}L${(50 + c * r1).toFixed(1)} ${(cy + s * r1).toFixed(1)}`; }).join('');
const SKY = {
  fajr: sg(`<path class="f" d="M30 70a20 20 0 0 1 40 0z"/><path d="M8 70h84M24 84h52${ray(5, 200, 340, 30, 40, 70)}"/>`),
  zuhr: sg(`<circle class="f" cx="50" cy="50" r="20"/><path d="${ray(9, 0, 360, 31, 44)}"/>`),
  asr: sg(`<circle class="f" cx="50" cy="42" r="18"/><path d="M8 84h84${ray(7, 180, 360, 27, 38, 42)}"/>`),
  maghrib: sg(`<path class="f" d="M26 62a24 24 0 0 1 48 0z"/><path d="M8 62h84M22 75h56M36 88h28"/>`),
  isha: sg(`<path class="f" d="M58 14a37 37 0 1 0 28 54a31 31 0 0 1-28-54z"/><path class="f" d="M77 22l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/>`)};

/* the round clock, with a mark at the next Jamaat */
const DIAL = `<svg viewBox="-100 -100 200 200" aria-hidden="true"><circle class="rim" r="96"/><circle class="face" r="89"/>${Array.from({length:60}, (_, i) => `<path class="${i % 5 ? 'tk' : 'tk h'}" d="M0 -${i % 5 ? 82 : 78}V-86" transform="rotate(${i * 6})"/>`).join('')}${Array.from({length:12}, (_, i) => { const t = (i + 1) * Math.PI / 6; return `<text x="${(Math.sin(t) * 64).toFixed(1)}" y="${(-Math.cos(t) * 64 + 7.400).toFixed(1)}">${i + 1}</text>`; }).join('')}<path id="hNext" class="nx" d="M0 -88L-5.500 -98H5.500Z"/><path id="hH" class="hd1" d="M0 12V-36"/><path id="hM" class="hd2" d="M0 14V-54"/><path id="hS" class="hd3" d="M0 20V-74"/><circle class="pin" r="4.500"/></svg>`;
function hands(N, next) { const s = N.getSeconds(), m = N.getMinutes() + s / 60, h = N.getHours() % 12 + m / 60; for (const [i, d] of [['hS', s * 6], ['hM', m * 6], ['hH', h * 30]]) $(i).setAttribute('transform', `rotate(${d})`);
    $('hNext').style.display = next ? '' : 'none'; if (next) { const t = new Date(next.at); $('hNext').setAttribute('transform', `rotate(${(t.getHours() % 12) * 30 + t.getMinutes() / 2})`); } }

/* ---------- Logo and backgrounds ---------- */
/* the "Logo and backgrounds" tab: his own pictures on the left (Background, Picture link, Show), the choices on the right (Switch, Value) */
const looks = () => { const o = {}; for (const r of D['Logo and backgrounds'] || []) if (r.switch) o[norm(r.switch)] = r.value; return o; };
const ownPics = () => (D['Logo and backgrounds'] || []).filter(r => on(r) && r.background && picUrl(r['picture link'])).map(r => ({name:r.background.trim(), u:picUrl(r['picture link'])}));
const logoUrl = () => picUrl(looks()['logo picture link']);
/* built-in textures, drawn in the screen's own colours. c is the colour, a how strong */
const TEX = (() => {
  const tile = (w, h, b) => (c, a) => { let g = ''; for (const x of [-w, 0, w]) for (const y of [-h, 0, h]) g += `<g transform="translate(${x} ${y})">${b}</g>`; return {w, h, b:`<g fill="none" stroke="${c}" stroke-opacity="${a}" stroke-width="1.6" stroke-linejoin="round">${g}</g>`}; };
  const star = (R, x) => { let d = ''; for (let i = 0; i < 16; i++) { const r = i % 2 ? R * .76537 : R, t = i * Math.PI / 8; d += (i ? 'L' : 'M') + (x + r * Math.cos(t)).toFixed(2) + ' ' + (x + r * Math.sin(t)).toFixed(2); } return d + 'Z'; };
  const grain = (w, h, f, m) => (c, a) => { const k = c.match(/\d+/g).map(v => (v / 255).toFixed(3)); return {w, h, b:`<filter id="n" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">${f(`0 0 0 0 ${k[0]} 0 0 0 0 ${k[1]} 0 0 0 0 ${k[2]}`, a)}</filter><rect width="${w}" height="${h}" filter="url(#n)"/>`}; };
  const turb = (type, f, o, seed, r) => `<feTurbulence type="${type}" baseFrequency="${f}" numOctaves="${o}" seed="${seed}" stitchTiles="stitch"${r ? ` result="${r}"` : ''}/>`;
  const dome = (x, w, y) => `M${x - w} 1080V${y}C${x - w * 1.12} ${y - w * .75} ${x - w * .3} ${y - w * 1.1} ${x} ${y - w * 1.75}C${x + w * .3} ${y - w * 1.1} ${x + w * 1.12} ${y - w * .75} ${x + w} ${y}V1080Z`, tower = (x, w, y) => `M${x - w} 1080V${y}H${x - w * 1.6}V${y - w}H${x - w}V${y - w * 6}C${x - w} ${y - w * 7.4} ${x - w * .2} ${y - w * 7.8} ${x} ${y - w * 9.5}C${x + w * .2} ${y - w * 7.8} ${x + w} ${y - w * 7.4} ${x + w} ${y - w * 6}V${y - w}H${x + w * 1.6}V${y}H${x + w}V1080Z`;
  return {
    'star and cross': tile(120, 120, `<path d="${star(60, 60)}"/><path d="${star(38, 60)}"/>`),
    'lattice': tile(96, 96, '<path d="M28.100 0H67.900L96 28.100V67.900L67.900 96H28.100L0 67.900V28.100Z"/><path d="M28.100 0L48 19.900L67.900 0M96 28.100L76.100 48L96 67.900M67.900 96L48 76.100L28.100 96M0 67.900L19.900 48L0 28.100"/><circle cx="48" cy="48" r="13"/>'),
    'six-point stars': tile(100, 173.2, '<path d="M0 43.300H100M0 129.900H100M-25 0L75 173.200M75 0L25 86.600L-25 173.200M75 0L125 86.600M25 86.600"/>'),
    'little arches': tile(110, 132, '<path d="M0 66C0 33 44 28 55 0C66 28 110 33 110 66M-55 132C-55 99 -11 94 0 66C11 94 55 99 55 132C55 99 99 94 110 66"/><path d="M14 66C16 44 45 40 55 20C65 40 94 44 96 66M-41 132C-39 110 -10 106 0 86C10 106 39 110 41 132M69 132C71 110 100 106 110 86" stroke-opacity=".5"/>'),
    'linen': grain(300, 300, (k, a) => turb('fractalNoise', '.9 .012', 2, 3, 'v') + turb('fractalNoise', '.012 .9', 2, 8, 'h') + `<feComposite in="v" in2="h" operator="arithmetic" k2=".5" k3=".5"/><feColorMatrix values="${k} ${2.8 * a} 0 0 0 ${-1.17 * a}"/>`),
    'paper': grain(500, 500, (k, a) => turb('fractalNoise', '.22', 4, 4) + `<feColorMatrix values="${k} ${2 * a} 0 0 0 ${-.8 * a}"/>`),
    'marble': grain(960, 960, (k, a) => turb('turbulence', '.0042 .0073', 5, 11) + `<feColorMatrix values="${k} ${-7 * a} 0 0 0 ${1.35 * a}"/>`),
    'masjid skyline': (c, a) => ({w:1920, h:1080, full:1, b:`<g fill="${c}" fill-opacity="${a * .5}"><path d="${dome(300, 120, 860)}"/><path d="${dome(1620, 120, 860)}"/><path d="${tower(90, 22, 800)}"/><path d="${tower(1830, 22, 800)}"/></g><g fill="${c}" fill-opacity="${a * .75}"><path d="M430 1080V880H1490V1080Z"/><path d="${dome(960, 250, 880)}"/><path d="${dome(600, 95, 880)}"/><path d="${dome(1320, 95, 880)}"/><path d="${tower(460, 26, 700)}"/><path d="${tower(1460, 26, 700)}"/></g>`})};
})();
const texture = (n, c, a) => { const t = TEX[n](c, a); return {css:`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${t.w}" height="${t.h}" viewBox="0 0 ${t.w} ${t.h}"${t.full ? ' preserveAspectRatio="xMidYMax slice"' : ''}>${t.b}</svg>`)}")`, w:t.w, h:t.h, full:t.full}; };
/* what a screen or phone is asked to show: nothing, a texture, one of his pictures, a picture's own link, or a new picture each day */
function findBg(v, N) {
  const n = norm(v), P = ownPics(); if (!n || /^(plain|none|off)$/.test(n)) return null; if (TEX[n]) return {tex:n};
  if (/each day|every day|daily/.test(n)) return P.length ? P[Math.floor(Date.UTC(N.getFullYear(), N.getMonth(), N.getDate()) / 864e5) % P.length] : null;
  const p = P.find(x => norm(x.name) === n); return p || (picUrl(v) ? {u:picUrl(v)} : null);
}
/* puts it on the page. Behind a picture goes a veil of the background colour, and the gold is made deeper where it needs it, so the words stay easy to read */
function backdrop(b, c, strong, size) {
  const R = document.documentElement, s = norm(strong), lv = s.startsWith('faint') ? 0 : s.startsWith('strong') ? 2 : 1, set = (k, v) => R.style.setProperty(k, v), rgba = (x, a) => `rgba(${x},${a})`;
  const u = b && b.u, show = !!b && (!u || !!loaded(u)), dark = !!c.dark; R.classList.toggle('bg', show); if (!show) return [c['--gold'], c['--ivory']];
  let gold = c['--gold'], base = c['--ivory'];
  if (u) { const v = [.88, .77, .68][lv], end = dark ? [255, 255, 255] : [0, 0, 0]; base = mix(end, c['--ivory'], v + (dark ? .06 : 0));
    set('--bgi', `linear-gradient(${rgba(c['--ivory'], v)},${rgba(c['--ivory'], v)}),url("${u}")`); set('--bgs', 'auto,cover'); set('--bgp', 'center');
    for (let i = 0; i < 12 && contrast(gold, base) < 3; i++) gold = mix(gold, dark ? [255, 255, 255] : [0, 0, 0], .1); }
  else { const t = texture(b.tex, `rgb(${c['--gold']})`, (dark ? [.16, .28, .45] : [.18, .32, .52])[lv]); set('--bgi', t.css); set('--bgs', t.full ? size < 1 ? '190% auto' : 'cover' : `${t.w * size}px ${t.h * size}px`); set('--bgp', t.full ? 'center bottom' : 'center top'); }
  set('--gold', `rgb(${gold})`); set('--ivory2', rgba(c['--ivory2'], u ? .8 : .86)); return [gold, u ? base : mix(base, c['--gold'], .12)];
}

if (window.PHONE) {
  Object.assign(window.PHONE, {collections, spending, SKY, DIAL, hands, TEX, texture, looks, ownPics, logoUrl, findBg, backdrop, picUrl, loaded, THEMES, DARK, mine, now, conf, day, key, plus, at, hm, pad, norm, slug, on, within, span, slides, pounds, eidNow, eidJ, changes, janazah, juDetails, hijri, longDay, DAYS, MONTHS, TT, me, sheet:() => D, pull:pullAll, colours, contrast, mix});
  return;
}

/* ---------- The appeal slide ---------- */
function drawAppeal(box, pic, money) {
  const A = pic.ap, pc = A.goal ? Math.min(1, A.got / A.goal) : 0; box.textContent = ''; $('sBody').className = 'ap';
  if (A.goal) {
    const top = 40, foot = 470, y = foot - (foot - top) * pc, t = el('div', 'thermo');
    t.innerHTML = '<svg viewBox="0 0 170 600" aria-hidden="true"><path class="glass" d="M50 45a35 35 0 0 1 70 0V452a68 68 0 1 1-70 0Z"/><circle class="fill" cx="85" cy="510" r="52"/><rect class="fill tube" x="66" width="38" rx="' + (pc > .97 ? 19 : 6) + '"/>' + [.25, .5, .75, 1].map(v => '<path class="tick" d="M126 ' + (foot - (foot - top) * v) + 'h' + (v % .5 ? 16 : 28) + '"/>').join('') + '</svg>';
    const r = t.querySelector('.tube'); r.setAttribute('y', y); r.setAttribute('height', 520 - y); if (r.animate) { r.style.transformOrigin = '0 520px'; r.animate([{transform:'scaleY(0)'}, {transform:'none'}], {duration:1600, easing:'ease-out'}); }
    t.append(el('b', '', Math.round(100 * A.got / A.goal) + '%')); box.append(t);
  }
  const m = el('div', 'apText'); m.append(el('h2', '', A.name || 'Appeal')); if (A.text) m.append(el('p', '', A.text));
  if (A.goal) { const p = el('p', 'sum'); p.append(el('b', '', money(A.got)), el('span', '', 'raised of ' + money(A.goal))); m.append(p); } box.append(m);
  if (pic.u) { const i = el('img', 'apPic'); i.referrerPolicy = 'no-referrer'; i.src = pic.u; box.append(i); }
  if (A.url) { const q = qrcode(0, 'M'), c = el('div', 'apQr'), g = el('div'); q.addData(A.url); q.make(); g.innerHTML = q.createSvgTag({cellSize:4, margin:0, scalable:true}); c.append(g, el('p', '', A.qr), el('small', '', $('sChar').textContent)); box.append(c); }
  let z = 120; do { m.style.fontSize = z + 'px'; z -= 4; } while (z > 30 && (m.scrollHeight > m.clientHeight || m.scrollWidth > m.clientWidth));
}

function drawCollection(box, d) {
  box.textContent = ''; $('sBody').className = 'ap coll'; const w = el('div', 'colBox'), h = el('h2', '', d.title), t = el('table');
  h.append(el('span', '', d.sub)); const row = (n, a, tag, cls) => { const r = el('tr', cls); r.append(el(tag, '', n)); a.forEach(x => r.append(el(tag, '', x))); t.append(r); };
  const three = c => [pounds(c[0]), pounds(c[1]), pounds(Math.round((c[0] + c[1]) * 100) / 100)];
  row(d.head, d.heads || ['Cash', 'Card', 'Total'], 'th'); d.rows.forEach(r => row(r.name, r.v || three(r.c), 'td')); row(d.end, d.v || three(d.c), 'td', 'tot');
  w.append(h, t); box.append(w); let z = 84; do { w.style.fontSize = z + 'px'; z -= 2; } while (z > 22 && (w.scrollHeight > w.clientHeight || t.scrollWidth > w.clientWidth));
}

/* ---------- Drawing ---------- */
const memo = {};
const put = (id, v, f) => { if (memo[id] !== v) { memo[id] = v; f ? f(v) : $(id).textContent = v; } };
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const ARCH = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M1 100V34C1 22 9 17 24 12.500C37 8.500 47 6 50 0C53 6 63 8.500 76 12.500C91 17 99 22 99 34V100Z"/></svg>';

function hijri(d) { try {
  const o = {}; for (const p of new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {day:'numeric', month:'numeric', year:'numeric'}).formatToParts(d)) o[p.type] = p.value;
  return `${+o.day} ${HM[o.month - 1]} ${parseInt(o.year)}`; } catch (e) { return ''; } }

function draw() {
  if (window.PHONE) return window.PHONE.draw && window.PHONE.draw();          // phone.html draws its own page from the same times and sheet
  const N = now(), C = conf(), today = day(N, C);
  const bare = t => C.h24 ? t : (+t.slice(0, 2) % 12 || 12) + t.slice(2), ap = t => C.h24 ? '' : +t.slice(0, 2) < 12 ? 'am' : 'pm';
  const f = t => bare(t) + ap(t);                       // 1:15pm, for use in words
  const big = (e, t) => { e.textContent = bare(t); if (!C.h24) e.append(el('small', '', ap(t))); return e; };
  /* countdowns are in whole minutes, rounded up */
  const left = ms => { const m = Math.max(1, Math.ceil(ms / 6e4)); return m < 60 ? m + ' min' : Math.floor(m / 60) + 'h ' + m % 60 + 'm'; };
  const hh = N.getHours();
  const hhmm = f(pad(hh) + ':' + pad(N.getMinutes()));
  put('clock', hhmm + ' ' + pad(N.getSeconds()), v => {
    const m = v.match(/^([\d:]+)(\w*) (\d+)$/), t = el('span', 'tail'); t.append(el('i', '', m[3])); if (m[2]) t.append(el('small', '', m[2]));
    $('clock').textContent = m[1]; $('clock').append(t); });
  put('greg', longDay(N));
  put('hijri', hijri(plus(N, C.hijri)));

  /* events: every jamaat today and tomorrow */
  const ev = []; for (const o of [0, 1]) { const d = plus(N, o); for (const p of day(d, C) || []) p.j.forEach((t, i) => ev.push({p, t, i, o, at:at(d, t), end:+at(d, t) + (p.ju ? C.juMins : p.ram && p.k === 'isha' ? C.tarMins : C.minsBy[p.k]) * 6e4})); for (const e of C.eidMins ? eidJ(d) : []) ev.push({...e, o, at:at(d, e.t), end:+at(d, e.t) + C.eidMins * 6e4}); }
  ev.sort((a, b) => a.at - b.at);
  const next = ev.find(e => e.at > N); let busy = C.only ? undefined : ev.filter(e => e.at <= N && N < e.end).pop();
  /* the dua after the Athan: the Athan is some minutes before the Jamaat, but at Maghrib it is given as the time begins */
  let dua = null, called = false;
  if (C.athan && !C.only) for (const p of today || []) {
    const wait = p.ju ? C.athJu : C.athBefore; if (wait < 0) continue;
    const a = p.k === 'maghrib' ? +at(N, p.st) : Math.max(+at(N, p.st), +at(N, p.j[0]) - wait * 6e4), s = a + C.athWait * 6e4;      // never before the time begins
    if (p.k !== 'maghrib' && s >= +at(N, p.j[0])) continue;
    if (N >= s && N < s + C.athSecs * 1e3) dua = p; if (p.k === 'maghrib' && N >= a && N < s) called = true; }
  if (dua) busy = undefined;
  /* in Ramadan the countdown also runs to the end of Sehri and to Iftar */
  const fast = []; for (const o of [0, 1]) { const d = plus(N, o); for (const p of day(d, C) || []) { if (p.sehri) fast.push({n:'Sehri ends', t:p.sehri, o, at:at(d, p.sehri)}); if (p.iftar) fast.push({n:'Iftar', t:p.iftar, o, at:at(d, p.iftar)}); } }
  const meal = fast.find(e => e.at > N), tgt = meal && next && meal.at <= next.at ? meal : null;
  const iftar = !!tgt && tgt.n !== 'Sehri ends', soonAt = iftar ? tgt : next;
  const soon = !C.only && !dua && !busy && next && C.soon && soonAt.at - N <= C.soon * 6e4 && !(tgt && !iftar) ? {...next, at:soonAt.at} : null;
  const isha = ev.filter(e => !e.o && !e.p.eid).pop();
  const tom = isha && N >= isha.end && day(plus(N, 1), C), list = tom || today;

  let sayLong = '';
  /* extra line: sunrise, or the coming Jumu'ah */
  if (!['board', 'next'].includes(C.design) && C.mode === 'message') C.design = 'arches';
  const roll = C.design === 'rolling';
  const rl = list && list[0].sehri ? `Sehri ends ${f(list[0].sehri)}, Iftar ${f(list[3].iftar)}` : '';
  /* sunrise and sunset always show: in the bar on Arches, under the date on the other designs */
  let extra = ''; const r = TT.get(key(tom ? plus(N, 1) : N)), turn8 = Math.floor(N.getSeconds() / 10) % 2;
  const bar = ['arches', 'sunpath'].includes(C.design) || C.mode === 'message', gapTxt = C.design === 'board' && C.mode !== 'both' ? ', ' : '\n';
  const sun = r ? [...(roll ? [] : ['Sunrise ' + f(r[3])]), ...(r[12] ? ['Sunset ' + f(r[12])] : [])] : [], meals = rl ? rl.split(', ') : [];
  const F = day(plus(N, (5 - N.getDay() + 7) % 7), C), ju = F ? "Jumu'ah " + F[1].j.map(f).join(' and ') : '';
  /* the Jumu'ah box above the message panel: this Friday until its last jamaat is over, then next Friday */
  const box = C.juBox && (C.mode === 'both' || roll); let JF = plus(N, (5 - N.getDay() + 7) % 7), jd = day(JF, C);
  if (jd && N.getDay() === 5 && N > +at(JF, jd[1].j[jd[1].j.length - 1]) + C.juMins * 6e4) { JF = plus(N, 7); jd = day(JF, C); }
  if (box && jd) { const js = jd[1].j;
    put('jumT', js.map(f).join('|'), () => { $('jumT').textContent = ''; $('jumT').className = js.length > 1 ? 'two' : ''; js.forEach(t => $('jumT').append(big(el('em'), t))); });
    put('jumD', key(JF) === key(N) ? 'Today' : longDay(JF)); }
  if (bar) extra = rl ? sun.join('\n') : tom && turn8 ? "Tomorrow's times" : box ? '' : ju;
  else { /* no room for a bar: these take turns under the date */
    const one = t => gapTxt === ', ' || roll ? t : t + '\n\u00a0', turns = [sun.join(gapTxt)];
    if (rl) turns.push(meals.join(roll ? '\n' : gapTxt)); if (tom) turns.push(one("Tomorrow's times")); if (!box && ju) turns.push(one(ju));
    extra = turns[Math.floor(N / 1e4) % turns.length]; }
  const char = C.charity ? 'Registered charity ' + C.charity : ''; for (const i of ['char', 'sChar', 'gChar']) put(i, char);
  put('extra', extra); $('extra').classList.toggle('fast', !bar && /Sehri|Tomorrow/.test(extra));
  put('ram', bar ? (rl ? meals : sun).join('      ') : ''); $('ram').classList.toggle('off', !bar || !(rl || sun.length));

  /* notices the screen adds by itself */
  const chg = C.chg ? changes(N, C, f) : [], jz = C.jan ? janazah(N, C, f) : [], from = c => 'From ' + c.when;
  const T0 = TT.get(key(N)); let stop = null;
  if (C.stop && T0) for (const [a, b] of [[+at(N, T0[3]), +at(N, T0[3]) + C.stopRise * 6e4], [+at(N, T0[4]) - C.stopZaw * 6e4, +at(N, T0[4])], [+at(N, T0[12] || T0[8]) - C.stopSet * 6e4, +at(N, T0[8])]]) if (N >= a && N < b) stop = f(hm(b));
  const inf = C.juInfo && jd && (JF - N) / 864e5 < 2.5 ? juDetails(JF, C, f) : [];
  const urgent = [...jz.map(x => ({h:'Janazah', t:x.name, s:[x.when, x.place].filter(Boolean).join('\n'), info:1})),
    ...chg.map(c => ({h:c.list.length > 1 ? 'New Jamaat times' : 'New Jamaat time', t:c.list.map(x => x.en + ' ' + x.now).join('\n'), s:from(c) + (c.list.length === 1 ? '\nWas ' + c.list[0].was : ''), info:1}))];
  const money = v => '£' + Math.round(v).toLocaleString('en-GB');

  const donate = !!C.giveUrl, eid = eidNow(N, f);
  /* everything the message panel takes turns showing */
  const msgs = (D.Messages || []).filter(x => on(x) && (x.message || x.arabic) && mine(x) && within(span(x.from, x.until), key(N))).map(x => ({t:x.message, a:x.arabic, s:x['small text'], also:x.also}));
  const recs = (D.Reminders || []).filter(x => (x.arabic || x.english) && !/a(d|t)han|donat/i.test(x.type || '') && on(x) && !/phone/i.test(x.show || '') && (!norm(x.when).startsWith('ramadan') || !!rl)).map(x => ({a:x.arabic, t:x.english, s:x.reference, h:x.type}));
  const inSheet = (D['99 names'] || []).filter(x => x.name || x.arabic);   // the sheet's list, or the built-in one if that tab is missing
  const NM = inSheet.length ? inSheet.filter(on).map(x => ({a:x.arabic, t:x.name, s:x.meaning, name:1})) : (window.NAMES || []).map(x => ({a:x[0], t:x[1], s:x[2], name:1}));
  if (C.msg) msgs.unshift({t:C.msg});
  const plain = msgs.filter(x => !x.also);      // on a screen of announcements only, one that is a slide as well is not shown twice
  if (C.addr && (C.mode === 'both' || (roll && C.mode !== 'message'))) msgs.unshift({hello:1, t:'Madani Masjid', s:'Madina House, Walsall Street\nWednesbury, WS10 9EL'});
  if (C.mode === 'both' || roll) {
    /* Sehri and Iftar are not put in the box: they already show in the bar or under the date */
    if (C.names.includes('panel') && NM.length) msgs.push({pool:NM}); if (C.rem.includes('panel') && recs.length) msgs.push({pool:recs});
  }
  if (C.mode !== 'times' || roll) {
    msgs.push(...eid.map(x => ({h:x.name, t:x.when.replace('Tomorrow, ', ''), s:x.times.join('\n'), info:1}))); msgs.push(...inf.map(x => ({...x, s:x.p, info:1}))); if (C.ap.on && C.ap.box) msgs.push({h:C.ap.name || 'Appeal', t:money(C.ap.got) + ' raised', s:'Target ' + money(C.ap.goal), info:1, pc:Math.min(1, C.ap.got / C.ap.goal)});
    if (urgent.length) { const L = msgs.splice(0); if (!L.length) msgs.push(...urgent); else L.concat(urgent.length > L.length ? L.slice(0, urgent.length - L.length) : []).forEach((x, i) => msgs.push(urgent[i % urgent.length], x)); }
    if (stop) msgs.splice(0, msgs.length, {t:'No salah now', s:'Until ' + stop, stop:1});
  }
  const mode = roll && C.mode !== 'message' && (msgs.length || donate) ? 'both' : !msgs.length && !donate ? 'times' : C.mode;
  const notes = (D['Flash messages'] || []).filter(x => on(x) && x['flash message'] && mine(x) && within(span(x.from, x.until), key(N))).map(x => x['flash message']);
  { const g = (12 - N.getDay()) % 7, over = !g && (day(N, C) || []).some(p => p.ju && at(N, p.j[p.j.length - 1]) < N), F = plus(N, over ? 7 : g), q = day(F, C);
    if (q && C.juBar) notes.push(`Jumu'ah on ${longDay(F)}: ${q[1].j.map(f).join(' and ')}`); }
  notes.push(...eid.map(x => `${x.name}, ${x.when}: ${x.times.join(', ')}`));
  notes.unshift(...(stop ? ['No salah now, until ' + stop] : []), ...jz.map(x => ['Janazah: ' + x.name, x.when, x.place].filter(Boolean).join(', ')), ...chg.map(c => `${c.list.length > 1 ? 'New Jamaat times' : 'New Jamaat time'} from ${c.when}: ${c.list.map(x => x.en + ' ' + x.now).join(', ')}`));
  if (!C.bar) notes.length = 0;
  put('pal', JSON.stringify(C.pal), () => { document.documentElement.classList.toggle('dark', !!C.pal.dark); for (const [n, c] of Object.entries(C.pal)) if (n !== 'dark') document.documentElement.style.setProperty(n, `rgb(${c})`); document.documentElement.style.setProperty('--rule', `rgba(${C.pal['--gold']},.33)`); });
  const bgd = findBg(C.bg, N); put('bg', JSON.stringify([bgd, C.pal, C.bgHow, !!(bgd && bgd.u && loaded(bgd.u))]), () => { for (const n of ['--gold', '--ivory2']) document.documentElement.style.setProperty(n, `rgb(${C.pal[n]})`); backdrop(bgd, C.pal, C.bgHow, 1.5); });
  const lg = logoUrl(); put('logo', lg && loaded(lg) ? lg : 'logo.png', v => { for (const i of ['logo', 'mLogo']) { $(i).referrerPolicy = 'no-referrer'; $(i).src = v; } });
  /* slides take turns with the prayer times, but never in the 5 minutes before a jamaat */
  const janSlide = x => ({u:'', h:'Janazah', a:INNA, t:[x.name, x.when, x.place, x.note].filter(Boolean).join('\n'), ref:'', s:Math.max(15, C.slide), tm:true});
  const own0 = slides(key(N), C), own = own0.slice(), lib = [...(C.rem.includes('slide') ? recs.map(x => ({u:'', ...x, s:C.remSecs, ref:x.s, tm:C.remTimes})) : [])];
  if (C.names.includes('slide')) { const nm = NM.map(x => ({u:'', a:x.a, h:x.t, t:x.s, ref:'99 Names of Allah', s:C.remSecs, name:1, tm:C.remTimes})); if (lib.length) { const m = []; nm.forEach((x, i) => m.push(x, lib[i % lib.length])); lib.splice(0, lib.length, ...m); } else lib.push(...nm); }
  if (inf.length && N.getDay() === 5 && key(JF) === key(N)) own.push(...inf.map(x => ({u:'', h:x.h, t:x.t + (x.s ? '\n' + x.s : ''), s:C.slide, tm:true})));
  const appeal = C.ap.on ? {ap:C.ap, u:C.ap.pic && loaded(C.ap.pic) ? C.ap.pic : '', h:'', t:'', s:C.ap.s, tm:true} : null; if (appeal) own.push(appeal);
  const CO = C.col, lastM = CO.months[CO.months.length - 1], colm = CO.m ? {col:{title:CO.title, sub:lastM.name + ' ' + CO.year, head:'Week', rows:lastM.weeks, end:lastM.name + ' total', c:lastM.c}, k:'colm', u:'', h:'', t:'', s:CO.s, tm:true} : null,
    coly = CO.y ? {col:{title:CO.title, sub:CO.year + ' so far', head:'Month', rows:CO.months, end:CO.year + ' total', c:CO.c}, k:'coly', u:'', h:'', t:'', s:CO.s, tm:CO.months.length < 6} : null, SP = C.sp, spM = SP.months[SP.months.length - 1], spOne = SP.months.length < 2, spL = SP.rows.length > 8 ? [...SP.rows.slice(0, 7), {name:'Everything else', v:Math.round(SP.rows.slice(7).reduce((t, x) => t + x.v, 0) * 100) / 100, rest:SP.rows.slice(7).map(x => x.name)}] : SP.rows,
    spIn = x => { const L = x.rest || [x.name]; return Math.round(spM.rows.filter(r => L.some(n => norm(n) === norm(r.name))).reduce((t, r) => t + r.v, 0) * 100) / 100; },      // the latest month beside the year so far; one column while there is only one month
    sp = SP.tv ? {col:{title:SP.title, sub:spOne ? spM.name + ' ' + SP.year : SP.year + ' so far', head:'Spent on', heads:spOne ? ['Amount'] : [spM.name, 'This year'], rows:spL.map(x => ({name:x.name, v:(spOne ? [x.v] : [spIn(x), x.v]).map(v => v ? pounds(v) : '–')})), end:'Total', v:(spOne ? [SP.t] : [spM.t, SP.t]).map(pounds)}, k:'sp', u:'', h:'', t:'', s:SP.s, tm:spL.length < 6} : null,
    cols2 = [colm, coly, sp].filter(Boolean); own.push(...cols2);
  const eidS = eid.map(x => ({u:'', h:x.name, a:EIDAR, t:[x.when, ...x.times].join('\n'), ref:x.note, s:Math.max(15, C.slide), tm:true})); own.push(...eidS);
  let seq = lib.length ? lib.flatMap((x, i) => own.length ? [x, own[i % own.length]] : [x]) : own;
  /* his own running order: used as soon as one row in Slides is a Reminder, 99 names or Main page */
  let run = slides(key(N), C, true); if (run.some(x => x.kind)) {
    const turn = {ap:appeal ? [appeal] : [], colm:colm ? [colm] : [], coly:coly ? [coly] : [], sp:sp ? [sp] : [], rem:recs.map(x => ({u:'', ...x, ref:x.s})), name:NM.map(x => ({u:'', a:x.a, h:x.t, t:x.s, ref:'99 Names of Allah', name:1}))}; run = run.filter(x => !turn[x.kind] || turn[x.kind].length);
    run.push(...own.slice(own0.length).filter(x => !(x.ap || x.k) || !run.some(y => y.kind === (x.k || 'ap'))));
    if (!run.some(x => x.kind === 'main')) run.unshift({kind:'main', s:C.gap});
    if (jz.length) run = run.flatMap((x, i) => x.kind === 'main' ? [x, ...jz.map(janSlide)] : [x]);
    /* each time round, the reminders carry on from where they had got to */
    const T = run.reduce((t, x) => t + x.s, 0), round = Math.floor(N / 1000 / T), at0 = {};
    run = run.map(x => { const L = turn[x.kind]; if (!L) return x; const each = run.filter(y => y.kind === x.kind).length, i = at0[x.kind] = (at0[x.kind] || 0) + 1; return {...L[(round * each + i - 1) % L.length], s:x.s, tm:x.tm && (/^(ap|col|sp)/.test(x.kind) ? L[0].tm : C.remTimes)}; });
  } else run = null;
  if (jz.length) { const J = jz.map(janSlide); seq = seq.length ? seq.flatMap((x, i) => i % 2 ? [x] : [J[i / 2 % J.length], x]) : J; }
  /* overnight: from after Isha until just before Fajr */
  const is0 = ev.filter(e => !e.o && e.p.k === 'isha').pop(), ram0 = C.ram && within(C.ram, key(N));
  const asleep = !C.only && C.night && !busy && !soon && ((is0 && N >= Math.max(is0.end + 36e4, +is0.at + C.nightOn * 6e4)) || (T0 && N < +at(N, T0[1]) - Math.max(C.nightOff, ram0 ? 90 : 0) * 6e4));
  if (asleep) { put('nClock', hhmm); put('nNext', next ? next.p.en + ' Jamaat ' + f(next.t) : ''); put('nMove', String(N.getMinutes()), m => { $('nBox').style.transform = `translate(${(m * 37) % 100 - 50}%,${(m * 23) % 180 - 90}%)`; }); }
  const sl = asleep || dua || busy || (next && next.at - N < Math.max(5, C.soon) * 6e4) || (tgt && tgt.at - N < 3e5) ? [] : run || seq; let pic = null;
  if (sl.length && run) { let q = Math.floor(N / 1000) % sl.reduce((t, x) => t + x.s, 0); for (const x of sl) { if (q < x.s) { pic = x.kind ? null : x; break; } q -= x.s; } }
  else if (sl.length) { let q = Math.floor(N / 1000) % sl.reduce((t, x) => t + x.s + C.gap, 0); for (const x of sl) { if (q < C.gap) break; q -= C.gap; if (q < x.s) { pic = x; break; } q -= x.s; } }
  /* duas after jamaat: once each, straight after the phones-off screen */
  /* a screen with nothing but announcements and posters, one after another */
  if (C.only) { const J = jz.map(x => ({u:'', h:'Janazah', a:INNA, t:[x.name, x.when, x.place, x.note].filter(Boolean).join('\n'), ref:'', s:Math.max(15, C.slide)}));
    const all = [...J, ...own0.map(x => ({...x, tm:false})), ...(appeal ? [{...appeal, tm:false}] : []), ...cols2.map(x => ({...x, tm:false})), ...eidS.map(x => ({...x, tm:false})), ...plain.map(x => ({u:'', h:'', a:x.a || '', t:x.t || '', ref:x.s || '', s:C.each}))];
    if (!all.length) all.push({u:'', h:'', a:'', t:'Welcome to Madani Masjid', ref:'', s:60});
    let q = Math.floor(N / 1000) % all.reduce((t, x) => t + x.s, 0); for (const x of all) { if (q < x.s) { pic = x; break; } q -= x.s; }
    notes.length = 0; put('oClock', hhmm); $('oClock').classList.toggle('off', !C.onlyClock || !!(pic.u && !pic.h && !pic.t)); }
  if (!C.only && C.after && !dua && !busy && !soon) { const e = ev.filter(x => x.end <= N).pop(); if (e && !e.p.eid) {
    const who = x => { const w = norm(x.prayers); return !w || w.startsWith('all') || w.includes(e.p.k) || (e.p.ju && w.includes('jumu')); };
    let q = (N - e.end) / 1000; for (const x of (D['After jamaat'] || []).filter(x => on(x) && (x.arabic || x.english) && who(x))) { const s = Math.min(600, Math.max(5, parseFloat(x.seconds) || 20)); if (q < s) { pic = {u:'', h:x.dua || '', a:x.arabic, t:x.english || '', ref:x.reference || '', s}; break; } q -= s; } } }
  if (box && mode !== 'both' && bar && !rl) put('extra', ju);
  if (dua) { const own = (D.Reminders || []).find(x => on(x) && /a(d|t)han/i.test(x.type || '') && (x.arabic || x.english)) || {type:'Dua after Athan', arabic:'اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ وَالصَّلاَةِ الْقَائِمَةِ آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ', english:'O Allah, Lord of this perfect call and of the prayer about to begin, grant Muhammad the place of nearness and honour, and raise him to the praised station You promised him.', reference:'Sahih al-Bukhari 614'};
    pic = {u:'', h:own.type, a:own.arabic, t:own.english || '', ref:own.reference || '', s:C.athSecs}; }
  if (turn !== C.turn) { turn = C.turn; fit(); }
  put('cls', ['ready', C.design, mode, busy ? C.blank ? 'blank' : 'inprayer' : '', soon ? 'soon' : '', pic ? 'sliding' : '', notes.length ? 'noted' : '', box && jd && mode === 'both' ? 'jbox' : '', asleep ? 'asleep' : '', C.only ? 'only' : '', port ? 'port' : ''].join(' '), v => stage.className = v);
  $('panel').classList.toggle('off', mode === 'times');

  if (!list) {
    put('times', 'none', () => $('times').textContent = '');
    put('cLab', 'The timetable for this date has not been added yet'); put('cNum', '');
    put('hero', 'none', () => { $('heroName').textContent = 'No timetable for today'; $('heroTime').textContent = ''; });
  } else {
    const hi = next && (tom ? next.o === 1 : next.o === 0) ? next.p.k : '';
    const board = C.design === 'board';
    /* width of a time in digits, so the numerals are always as big as they can be */
    const len = t => (bare(t).length - 1) * .535 + .27 + (C.h24 ? 0 : C.design === 'arches' || C.design === 'sunpath' ? .56 : .42);
    const cells = roll ? [list[0], {k:'sun', en:'Sunrise', ar:'الشروق', j:[r[3]]}, ...list.slice(1)] : list;
    put('times', JSON.stringify([C.design, C.h24, hi, cells, !!tom]), () => {
      const T = $('times'); T.textContent = ''; T.style.setProperty('--len', Math.max(...list.flatMap(p => p.j.map(len))));
      if (board) { const h = el('div', 'hd'); h.append(el('span', '', tom ? 'Tomorrow' : ''), el('span', '', 'Begins'), el('span', '', 'Jamaat')); T.append(h); }
      for (const p of cells) {
        const c = el('div', 'p' + (p.k === hi ? ' on' : '') + (p.j[1] ? ' two' : '') + (p.k === 'sun' ? ' sun' : ''));
        const ar = el('div', 'ar', p.ar), en = el('div', 'en', p.en), jm = el('div', 'jm'), st = el('div', 'st', p.k === 'sun' ? '' : board ? '' : 'Begins ' + f(p.st)); if (board) big(st, p.st);
        ar.lang = 'ar'; if (p.ju) ar.innerHTML = $('jumAr').innerHTML;   // drawn, so that it matches the other names
        p.j.forEach(t => jm.append(big(el('em'), t)));
        if (C.design === 'arches') { c.innerHTML = ARCH; c.append(ar, en, jm, st); }
        else if (board) { const nm = el('div', 'nm'); nm.append(en, ar); c.append(nm, st, jm); }
        else if (C.design === 'daynight') { const ic = el('div', 'ic'); ic.innerHTML = SKY[p.k] || SKY.zuhr; c.append(ic, ar, en, jm, st); }
        else c.append(en, ar, jm, st);
        T.append(c);
      }
    });
    if (next) {
      const cd = left((tgt || next).at - N);
      const nm = tgt ? tgt.n : next.p.en + (next.p.ram && next.p.k === 'isha' ? ' and Taraweeh' : '') + ['', ' second', ' third'][next.i] + ' Jamaat', G = tgt || next;
      sayLong = nm + (G.o ? ' tomorrow' : '') + ' at ' + f(G.t) + ', in ' + cd; put('cLab', mode === 'message' ? nm + (G.o ? ' tomorrow' : '') + ' at ' + f(G.t) + ', in' : nm + ' in'); put('cNum', cd);
      put('hero', nm + G.t + G.o + C.h24, () => {
        $('heroLab').textContent = (tgt ? 'Ramadan' : next.i ? NTH[next.i] + ' Jamaat' : 'Next Jamaat') + (G.o ? ', tomorrow' : '');
        $('heroName').textContent = tgt ? tgt.n : next.p.en; big($('heroTime'), G.t); stage.style.setProperty('--hl', len(G.t)); stage.classList.toggle('longname', !!tgt);
        if (!$('heroIn')) { const i = el('span'); i.id = 'heroIn'; $('heroName').after(i); } });
      put('heroIn', 'in ' + cd);
    } else { put('cLab', 'The timetable ends today'); put('cNum', ''); }
  }
  art(C, N, next);
  if (soon) { put('soonLab', tgt ? 'Iftar in' : soon.p.en + ['', ' second', ' third'][soon.i] + ' Jamaat in'); put('soonNum', left(soon.at - N)); }
  if (busy) put('quiet', busy.p.en + (called ? ' Athan' : ' Jamaat in progress'), v => stage.querySelector('#quiet h1').textContent = v);

  /* prayer times under a slide, unless switched off for it */
  const strip = !!(pic && pic.tm && list);
  if (pic) { $('slide').classList.toggle('strip', strip); }
  if (strip) put('sTimes', JSON.stringify([list.map(p => [p.en, p.j]), next && next.p.k, next && next.o, !!tom, C.h24]), () => {
    $('sTimes').textContent = ''; list.forEach(p => { const c = el('div', next && next.p.k === p.k && !!next.o === !!tom ? 'on' : ''), t = el('b', p.j.length > 1 ? 'two' : '');
      p.j.forEach(x => t.append(big(el('em'), x))); c.append(el('span', '', p.en), t); $('sTimes').append(c); }); });
  /* several short lines with matching meanings, such as the tasbeeh, sit side by side */
  const trio = pic && pic.a ? [pic.a.split('\n').filter(Boolean), (pic.t || '').split('\n').filter(Boolean)] : [[], []], cols = trio[0].length > 1 && trio[0].length < 5 && trio[0].length === trio[1].length;
  if (pic) put('pic', JSON.stringify([C.only, pic, !!notes.length, document.fonts && document.fonts.status]), () => {
    $('sBody').classList.toggle('ap', !!pic.ap); if (pic.ap) return drawAppeal($('sAp'), pic, money); if (pic.col) return drawCollection($('sAp'), pic.col);
    const B = $('sBody'), o = B.querySelector('img'), W = $('sText'), hasT = !!(pic.h || pic.t || pic.a);
    B.className = (pic.u ? 'pic' : '') + (hasT ? ' txt' : ''); if (pic.u) { o.referrerPolicy = 'no-referrer'; o.src = pic.u; } else o.removeAttribute('src');
    $('sTitle').textContent = pic.h; $('sTitle').classList.toggle('off', !pic.h); $('sPara').textContent = pic.t; $('sPara').classList.toggle('off', !pic.t);
    $('sAr').textContent = pic.a || ''; $('sAr').classList.toggle('off', !pic.a); $('sRef').textContent = pic.ref || ''; $('sRef').classList.toggle('off', !pic.ref); $('sCols').textContent = ''; if (cols) { trio[0].forEach((x, i) => { const c = el('div'), y = el('b', '', x); y.lang = 'ar'; y.dir = 'rtl'; const m = trio[1][i].match(/^(.*?),\s*(\d+.*)$/); c.append(y, el('span', '', m ? m[1] : trio[1][i])); if (m) c.append(el('i', '', m[2])); $('sCols').append(c); }); $('sAr').classList.add('off'); $('sPara').classList.add('off'); }
    $('sCols').classList.toggle('off', !cols); W.className = pic.name ? 'name' : pic.a ? 'text' : 'ref' in pic ? 'text plain' : '';
    let z = C.only && !pic.u && !pic.a ? 210 : pic.name ? strip ? 126 : 150 : cols || (pic.a && !pic.u && (pic.a + pic.t).length < 75) ? 150 : pic.u || pic.a ? 96 : 130; do { W.style.fontSize = z + 'px'; z -= 3; } while (z > 24 && (W.scrollHeight > W.clientHeight || W.scrollWidth > W.clientWidth)); if (C.only && B.animate) B.animate([{opacity:0}, {opacity:1}], 700); });
  put('sClock', hhmm); if (next) put('sNext', sayLong || $('cLab').textContent + ' ' + $('cNum').textContent);

  /* message and donation, with the text sized to fill its space */
  if (mode !== 'times') {
    const items = mode === 'both' && donate ? [...msgs, {qr:1}] : msgs.length ? msgs : [{qr:1}];
    const nth = Math.floor(N.getTime() / 1000 / C.each); let it = items[nth % items.length]; if (it.pool) it = it.pool[Math.floor(nth / items.length) % it.pool.length];
    const showQr = donate && (it.qr || mode === 'message');
    put('give', C.giveUrl + '|' + C.giveText + showQr, () => { $('give').classList.toggle('off', !showQr); $('giveText').textContent = C.giveText; $('qr').textContent = '';
      if (showQr) { const q = qrcode(0, 'M'); q.addData(C.giveUrl); q.make(); $('qr').innerHTML = q.createSvgTag({cellSize:4, margin:0, scalable:true}); } });
    put('msg', [C.design, mode, showQr, notes.length, C.giveText, JSON.stringify(it), !!document.fonts && document.fonts.status].join('|'), () => {
      const P = $('panel'), I = $('pin'); P.classList.toggle('hello', !!it.hello); I.classList.toggle('off', !!it.qr);
      P.classList.toggle('name', !!it.name); P.classList.toggle('stop', !!it.stop); P.classList.toggle('info', !!it.info); $('mBar').classList.toggle('off', it.pc == null); if (it.pc != null) $('mBar').firstElementChild.style.width = it.pc * 100 + '%'; $('mPic').classList.toggle('off', !/\bphones?\b/i.test(it.t || ''));
      for (const [id, v] of [['mHead', it.h], ['mAr', it.a], ['msg', it.t], ['mSmall', it.s]]) { $(id).textContent = v || ''; $(id).classList.toggle('off', !v); }
      let z = mode === 'message' ? 150 : 96; do { I.style.fontSize = z + 'px'; z -= 3; } while (z > 24 && (P.scrollHeight > P.clientHeight || I.scrollHeight + (showQr && mode === 'both' ? 0 : 40) > P.clientHeight || I.scrollWidth > I.clientWidth));
      if (items.length > 1 && memo.it !== JSON.stringify(it) && P.animate) for (const e of P.children) e.animate([{opacity:0}, {opacity:1}], 700);
      memo.it = JSON.stringify(it); });
  }
  /* flash messages: one endless strip, a diamond between each */
  put('ticker', JSON.stringify([notes, !!document.fonts && document.fonts.status]), () => {
    const T = $('ticker'), S = T.firstElementChild; T.classList.toggle('off', !notes.length); S.textContent = ''; if (!notes.length) return;
    const unit = () => { const u = el('b'); for (const t of notes) u.append(el('u', '', t), el('i', '', '\u25C6')); return u; };
    S.append(unit()); const w = S.firstElementChild.offsetWidth || 1920;
    for (let k = Math.ceil(1920 / w); k > 0; k--) S.append(unit());
    S.style.setProperty('--w', -w + 'px'); S.style.setProperty('--d', w / 130 + 's'); });
}

/* ---------- Drawings for the newer designs ---------- */
/* height of the sun along the day: 0 is the horizon, 1 the top. x runs 0 to 100, with the prayers at 10, 30, 50, 70 and 90 */
const sky = x => Math.cos((x - 34) / (x < 34 ? 14 : 36) * Math.PI / 2), skyY = x => 43 - 35 * (x < 6 ? -1 : sky(x));
function art(C, N, next) {
  put('art', C.design, () => { const A = $('art'); A.innerHTML = '';
    if (C.design === 'mihrab') A.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="o" d="M0 100V36C0 18 14 15 30 9C42 5 48 3 50 0C52 3 58 5 70 9C86 15 100 18 100 36V100Z"/><path class="i" d="M4 100V37.500C4 20.500 17 18 32 12C42 8 48 6 50 3.500C52 6 58 8 68 12C83 18 96 20.500 96 37.500V100"/></svg>';
    if (C.design === 'dial') A.innerHTML = DIAL;
    if (C.design === 'sunpath') { const P = (a, b) => { let d = ''; for (let x = a; x <= b + .01; x += .5) d += (d ? 'L' : 'M') + x.toFixed(1) + ' ' + skyY(x).toFixed(2); return d; };
      A.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="day" d="${P(20, 70)}Z"/><path class="ln" d="${P(6, 100)}M0 78H6"/><path class="hz" d="M0 43H100"/></svg>` + [10, 30, 50, 70, 90].map(x => `<i class="dot" style="left:${x}%;top:${skyY(x)}%"></i>`).join('') + `<i id="orb"><span class="s">${SKY.zuhr}</span><span class="m">${SKY.isha}</span></i>`; } });
  if (C.design === 'dial') hands(N, next);
  if (C.design === 'sunpath') { const r = TT.get(key(N)); $('orb').classList.toggle('off', !r); if (r) { const v = t => +at(N, t), k = [[+new Date(N.getFullYear(), N.getMonth(), N.getDate()), 0], [v(r[1]), 10], [v(r[3]), 20], [v(r[4]), 30], [v(r[6]), 50], [v(r[8]), 70], [v(r[10]), 90], [+new Date(N.getFullYear(), N.getMonth(), N.getDate() + 1), 100]];
    let x = 0; for (let i = 1; i < k.length; i++) if (N >= k[i - 1][0]) x = k[i - 1][1] + (k[i][1] - k[i - 1][1]) * Math.min(1, (N - k[i - 1][0]) / Math.max(1, k[i][0] - k[i - 1][0]));
    x = Math.min(97, Math.max(3, x)); $('orb').style.left = x + '%'; $('orb').style.top = skyY(x) + '%'; $('orb').className = x > 20 && x < 70 ? '' : 'night'; } }
}

/* ---------- Run ---------- */
/* A tall screen gets the portrait layouts. A TV hung on its side, whose own picture still thinks it is wide, is turned here: Screens tab, "Turn the picture" */
let turn = 0, port = false;
function fit() {
  const t = turn, tall = t ? innerWidth > innerHeight : innerHeight > innerWidth, w = t ? innerHeight : innerWidth, h = t ? innerWidth : innerHeight;
  port = tall; stage.classList.toggle('port', port);
  stage.style.transform = `scale(${Math.min(w / (port ? 1080 : 1920), h / (port ? 1920 : 1080))}) rotate(${t * 90}deg) translate(-50%,-50%)`;
  if (memo.shape !== port + '|' + t) { const first = memo.shape == null; memo.shape = port + '|' + t; if (!first) for (const k of ['times', 'pic', 'msg', 'ticker', 'cls']) delete memo[k]; }      // sizes have to be worked out again
}
addEventListener('resize', fit); addEventListener('hashchange', () => location.reload());
fit(); draw(); (function beat() { setTimeout(() => { try { draw(); } catch (e) { console.error(e); } beat(); }, 1010 - Date.now() % 1000); })();
pullAll(); setInterval(pullAll, 60000);

/* Keep working without internet, and pick up a new version overnight */
const web = location.protocol === 'https:';
if (web && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (web) setInterval(() => { const N = now(); if (N.getHours() === 1 && N.getMinutes() === 10) fetch('index.html', {cache:'no-store'}).then(r => r.ok && location.reload()).catch(() => {}); }, 60000);
})();
