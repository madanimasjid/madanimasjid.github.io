(() => {
'use strict';
const $ = id => document.getElementById(id), stage = $('stage');
const Q = new URLSearchParams(location.search);
const TT = new Map(window.TIMETABLE.map(r => [r[0], r]));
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
const norm = s => String(s ?? '').trim().toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ');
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

/* ---------- Google Sheet ---------- */
const TABS = {Settings:'setting', Screens:'screen', 'Flash messages':'flash message', 'Jamaat changes':'from', Slides:'title', Messages:'message'};
const link = Q.get('sheet') || window.SHEET || '', sheet = (link.match(/\/d\/([\w-]{20,})/) || link.match(/^([\w-]{20,})$/) || [])[1];
const SK = 'mm-' + sheet;
let D = {}; try { D = sheet && JSON.parse(localStorage.getItem(SK)) || {}; } catch (e) {}
if (window.TEST_DATA) D = window.TEST_DATA;

const cell = c => { if (!c || c.v == null) return '';
  const v = c.v; let m;
  if (typeof v === 'string' && (m = v.match(/^Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+))?/))) return +m[1] < 1901 ? pad(m[4] || 0) + ':' + pad(m[5] || 0) : key(new Date(+m[1], +m[2], +m[3]));
  if (Array.isArray(v)) return pad(v[0]) + ':' + pad(v[1]);
  return String(c.f && typeof v === 'number' ? c.f : v).trim(); };
let n = 0;
function pull(tab) {
  const cb = 'mm_cb' + (++n), s = document.createElement('script');
  const done = () => { clearTimeout(tm); s.remove(); setTimeout(() => delete window[cb], 30000); };
  const tm = setTimeout(done, 20000);
  window[cb] = r => { done();
    if (!r || r.status === 'error' || !r.table) return;
    const h = r.table.cols.map(c => norm(c.label));
    if (h[0] !== TABS[tab]) return;           // tab renamed or missing: keep what we had
    D[tab] = r.table.rows.map(x => Object.fromEntries(h.map((l, i) => [l, cell(x.c[i])])));
    try { localStorage.setItem(SK, JSON.stringify(D)); } catch (e) {}
    draw();
  };
  s.onerror = done;
  s.src = `https://docs.google.com/spreadsheets/d/${sheet}/gviz/tq?sheet=${encodeURIComponent(tab)}&headers=1&tqx=responseHandler:${cb}&_=${Date.now()}`;
  document.head.appendChild(s);
}
const pullAll = () => sheet && Object.keys(TABS).forEach(pull);

/* ---------- Settings ---------- */
const slug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const me = slug(decodeURIComponent(location.hash.slice(1))) || 'main-hall';
function conf() {
  const S = {}; for (const r of D.Settings || []) S[norm(r.setting)] = r.value;
  const num = (l, def, lo, hi) => { const v = parseFloat(S[l]); return S[l] && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def; };
  const scr = (D.Screens || []).find(r => slug(r.screen) === me) || {};
  const show = norm(Q.get('show') || scr.show), des = norm(Q.get('design') || scr.design);
  return {
    design: des.startsWith('board') ? 'board' : des.startsWith('next') ? 'next' : des.startsWith('rolling') ? 'rolling' : 'arches',
    mode: show.startsWith('message') ? 'message' : show.includes('message') ? 'both' : 'times',
    msg: scr.message || '', pal: colours(Q.get('colours') || scr.colours, S), each: num('seconds for each message', 10, 5, 120), slide: num('seconds for each slide', 10, 3, 300), gap: num('prayer times between slides (seconds)', 60, 10, 3600),
    h24: norm(Q.get('clock') || S['clock style']).startsWith('24'),
    ju1: time(S["jumu'ah first jamaat"], 'zuhr'), ju2: time(S["jumu'ah second jamaat"], 'zuhr'),
    mins: num('phones-off screen (minutes)', 10, 0, 60), juMins: num("phones-off screen at jumu'ah (minutes)", 30, 0, 90),
    hijri: num('hijri date adjustment (days)', 0, -3, 3),
    giveText: S['donation text'] || 'Scan to donate', giveUrl: /^https:\/\/\S+$/.test(S['donation link'] || '') ? S['donation link'] : ''
  };
}

/* ---------- Colours ---------- */
const THEMES = {'plum and gold':['#4d1240','#b07800','#fffaf0'], 'green and gold':['#0f4a35','#a87400','#fbfaf1'], 'navy and gold':['#14284f','#a87400','#fafaf5'], 'maroon and gold':['#651622','#a87400','#fff9f1']};
const rgb = v => { const m = norm(v).match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/); if (!m) return null; const x = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]; return [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16)); };
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const lum = c => c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
function colours(name, S) {
  const std = THEMES['plum and gold'].map(rgb); let c = (THEMES[norm(name)] || THEMES['plum and gold']).map(rgb);
  if (norm(name) === 'my own colours') {
    c = [S['my main colour'], S['my highlight colour'], S['my background colour']].map((v, i) => rgb(v) || std[i]);
    if (contrast(c[0], c[2]) < 5 || lum(c[2]) < lum(c[0])) { c = std; name = ''; }      // too hard to read from the back of the hall
  }
  const [m, g, b] = c, W = [255, 255, 255], K = [0, 0, 0]; let lt = norm(name) === 'my own colours' ? mix(g, W, .4) : rgb('f0c564'); while (contrast(lt, m) < 4.5 && lum(lt) < .95) lt = mix(lt, W, .2);
  let gd = g; while (contrast(gd, b) < 3.2 && lum(gd) > .01) gd = mix(gd, K, .12);
  const own = norm(name) !== 'my own colours' && !THEMES[norm(name)] || norm(name) === 'plum and gold';
  return {'--plum':m, '--gold':gd, '--ivory':b, '--ivory2':own ? rgb('f7ecd6') : mix(b, g, .13), '--deep':own ? rgb('2f0a28') : mix(m, K, .4), '--goldlt':own ? rgb('f0c564') : lt};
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
function slides(k, C) {
  return (D.Slides || []).filter(x => (!norm(x.screen) || slug(x.screen) === me) && within(span(x.from, x.until), k)).map(x => { const u = picUrl(x['picture link']);
    return {u:u && loaded(u) ? u : '', h:x.title || '', t:x.announcement || '', s:Math.min(300, Math.max(3, parseFloat(x.seconds) || C.slide))}; }).filter(x => x.u || x.h || x.t);
}

/* ---------- One day's times ---------- */
function day(d, C) {
  const k = key(d), r = TT.get(k); if (!r) return null;
  const ch = (D['Jamaat changes'] || []).filter(x => (norm(x.from) || norm(x.until)) && within(span(x.from, x.until || x.from), k));
  return PR.map(p => {
    let j = r[p.j]; for (const x of ch) j = time(x[p.k], p.k) || j;
    const o = {k:p.k, en:p.en, ar:p.ar, st:r[p.s], j:[j]};
    if (p.k === 'zuhr' && d.getDay() === 5) {
      let own = ''; for (const x of ch) own = time(x.zuhr, 'zuhr') || own;
      o.en = "Jumu'ah"; o.ar = 'الجمعة'; o.ju = true; o.j = [own || C.ju1 || j]; if (C.ju2 > o.j[0]) o.j.push(C.ju2);
    }
    return o;
  });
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
  const N = now(), C = conf(), today = day(N, C);
  const f = t => C.h24 ? t : (+t.slice(0, 2) % 12 || 12) + t.slice(2);
  const hh = N.getHours();
  put('clock', f(pad(hh) + ':' + pad(N.getMinutes())) + (C.h24 ? '' : hh < 12 ? 'am' : 'pm'), v => {
    const m = v.match(/^([\d:]+)(\w*)$/); $('clock').textContent = m[1]; if (m[2]) $('clock').append(el('small', '', m[2])); });
  put('greg', N.toLocaleDateString('en-GB', {weekday:'long', day:'numeric', month:'long'}));
  put('hijri', hijri(plus(N, C.hijri)));

  /* events: every jamaat today and tomorrow */
  const ev = []; for (const o of [0, 1]) { const d = plus(N, o); for (const p of day(d, C) || []) p.j.forEach((t, i) => ev.push({p, t, i, o, at:at(d, t), end:+at(d, t) + (p.ju ? C.juMins : C.mins) * 6e4})); }
  const next = ev.find(e => e.at > N), busy = ev.filter(e => e.at <= N && N < e.end).pop();
  const isha = ev.filter(e => !e.o).pop();
  const tom = isha && N >= isha.end && day(plus(N, 1), C), list = tom || today;

  /* extra line: sunrise, or the coming Jumu'ah */
  if (C.design === 'rolling' && C.mode === 'message') C.design = 'arches';
  const roll = C.design === 'rolling';
  let extra = ''; const r = TT.get(key(tom ? plus(N, 1) : N));
  if (r && !roll) extra = 'Sunrise ' + f(r[3]);
  if (N.getDay() !== 5 && (roll || Math.floor(N.getSeconds() / 15) % 2)) { const F = day(plus(N, (5 - N.getDay() + 7) % 7), C); if (F) extra = "Jumu'ah " + F[1].j.map(f).join(' and '); }
  if (tom && Math.floor(N.getSeconds() / 5) % 2 === 0) extra = "Tomorrow's times";
  put('extra', extra);

  const donate = !!C.giveUrl;
  /* everything the message panel takes turns showing */
  const msgs = (D.Messages || []).filter(x => (x.message || x.arabic) && (!norm(x.screen) || slug(x.screen) === me) && within(span(x.from, x.until), key(N))).map(x => ({t:x.message, a:x.arabic, s:x['small text']}));
  if (C.msg) msgs.unshift({t:C.msg});
  if (C.mode === 'both' || (roll && C.mode !== 'message')) msgs.unshift({hello:1, a:'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ', s:'Assalamu alaikum wa rahmatullahi wa barakatuh', t:'Welcome to Madani Masjid'});
  const mode = roll && C.mode !== 'message' ? 'both' : !msgs.length && !donate ? 'times' : C.mode;
  const notes = (D['Flash messages'] || []).filter(x => x['flash message'] && (!norm(x.screen) || slug(x.screen) === me) && within(span(x.from, x.until), key(N))).map(x => x['flash message']);
  { const g = (12 - N.getDay()) % 7, over = !g && (day(N, C) || []).some(p => p.ju && at(N, p.j[p.j.length - 1]) < N), F = plus(N, over ? 7 : g), q = day(F, C);
    if (q) notes.push(`Jumu'ah on ${F.toLocaleDateString('en-GB', {weekday:'long', day:'numeric', month:'long'}).replace(',', '')}: ${q[1].j.map(f).join(' and ')}`); }
  put('pal', JSON.stringify(C.pal), () => { for (const [n, c] of Object.entries(C.pal)) document.documentElement.style.setProperty(n, `rgb(${c})`); document.documentElement.style.setProperty('--rule', `rgba(${C.pal['--gold']},.33)`); });
  /* slides take turns with the prayer times, but never in the 5 minutes before a jamaat */
  const sl = busy || (next && next.at - N < 3e5) ? [] : slides(key(N), C); let pic = null;
  if (sl.length) { let q = Math.floor(N / 1000) % sl.reduce((t, x) => t + x.s + C.gap, 0); for (const x of sl) { if (q < C.gap) break; q -= C.gap; if (q < x.s) { pic = x; break; } q -= x.s; } }
  put('cls', ['ready', C.design, mode, busy ? 'inprayer' : '', pic ? 'sliding' : '', notes.length ? 'noted' : ''].join(' '), v => stage.className = v);
  $('panel').classList.toggle('off', mode === 'times');

  if (!list) {
    put('times', 'none', () => $('times').textContent = '');
    put('cLab', 'The timetable for this date has not been added yet'); put('cNum', '');
    put('hero', 'none', () => { $('heroName').textContent = 'No timetable for today'; $('heroTime').textContent = ''; });
  } else {
    const hi = next && (tom ? next.o === 1 : next.o === 0) ? next.p.k : '';
    const board = C.design === 'board';
    /* width of a time in digits, so the numerals are always as big as they can be */
    const len = t => (f(t).length - 1) * .535 + .27;
    const cells = roll ? [list[0], {k:'sun', en:'Sunrise', ar:'الشروق', j:[r[3]]}, ...list.slice(1)] : list;
    put('times', JSON.stringify([C.design, C.h24, hi, cells, !!tom]), () => {
      const T = $('times'); T.textContent = ''; T.style.setProperty('--len', Math.max(...list.flatMap(p => p.j.map(len))));
      if (board) { const h = el('div', 'hd'); h.append(el('span', '', tom ? 'Tomorrow' : ''), el('span', '', 'Begins'), el('span', '', 'Jamaat')); T.append(h); }
      for (const p of cells) {
        const c = el('div', 'p' + (p.k === hi ? ' on' : '') + (p.j[1] ? ' two' : '') + (p.k === 'sun' ? ' sun' : ''));
        const ar = el('div', 'ar', p.ar), en = el('div', 'en', p.en), jm = el('div', 'jm'), st = el('div', 'st', p.k === 'sun' ? '' : board ? f(p.st) : 'Begins ' + f(p.st));
        ar.lang = 'ar'; p.j.forEach(t => jm.append(el('em', '', f(t))));
        if (C.design === 'arches') { c.innerHTML = ARCH; c.append(ar, en, jm, st); }
        else if (board) { const nm = el('div', 'nm'); nm.append(en, ar); c.append(nm, st, jm); }
        else c.append(en, ar, jm, st);
        T.append(c);
      }
    });
    if (next) {
      const s = Math.max(0, Math.round((next.at - N) / 1000)), H = Math.floor(s / 3600), M = Math.floor(s % 3600 / 60);
      const cd = (H ? H + ':' + pad(M) : M) + ':' + pad(s % 60);
      const nm = next.p.en + (next.i ? ' second jamaat' : ' jamaat');
      put('cLab', nm + ((board || roll) && mode !== 'message' ? (roll && next.o ? ' tomorrow in' : ' in') : (next.o ? ' tomorrow' : '') + ' at ' + f(next.t) + ', in')); put('cNum', cd);
      put('hero', next.p.en + next.t + next.i + next.o + C.h24, () => {
        $('heroLab').textContent = (next.i ? 'Second jamaat' : 'Next jamaat') + (next.o ? ', tomorrow' : '');
        $('heroName').textContent = next.p.en; $('heroTime').textContent = f(next.t); stage.style.setProperty('--hl', len(next.t));
        if (!$('heroIn')) { const i = el('span'); i.id = 'heroIn'; $('heroName').after(i); } });
      put('heroIn', 'in ' + cd);
    } else { put('cLab', 'The timetable ends today'); put('cNum', ''); }
  }
  if (busy) put('quiet', busy.p.en + ' jamaat in progress', v => stage.querySelector('#quiet h1').textContent = v);

  if (pic) put('pic', JSON.stringify([pic, !!notes.length, document.fonts && document.fonts.status]), () => {
    const B = $('sBody'), o = B.querySelector('img'), W = $('sText'), hasT = !!(pic.h || pic.t);
    B.className = (pic.u ? 'pic' : '') + (hasT ? ' txt' : ''); if (pic.u) { o.referrerPolicy = 'no-referrer'; o.src = pic.u; } else o.removeAttribute('src');
    $('sTitle').textContent = pic.h; $('sTitle').classList.toggle('off', !pic.h); $('sPara').textContent = pic.t; $('sPara').classList.toggle('off', !pic.t);
    let z = pic.u ? 90 : 130; do { W.style.fontSize = z + 'px'; z -= 3; } while (z > 24 && (W.scrollHeight > W.clientHeight || W.scrollWidth > W.clientWidth)); });
  put('sClock', $('clock').textContent); if (next) put('sNext', $('cLab').textContent + ' ' + $('cNum').textContent);

  /* message and donation, with the text sized to fill its space */
  if (mode !== 'times') {
    const items = mode === 'both' && donate ? [...msgs, {qr:1}] : msgs.length ? msgs : [{qr:1}];
    const it = items[Math.floor(N.getTime() / 1000 / C.each) % items.length], showQr = donate && (it.qr || mode === 'message');
    put('give', C.giveUrl + '|' + C.giveText + showQr, () => { $('give').classList.toggle('off', !showQr); $('giveText').textContent = C.giveText; $('qr').textContent = '';
      if (showQr) { const q = qrcode(0, 'M'); q.addData(C.giveUrl); q.make(); $('qr').innerHTML = q.createSvgTag({cellSize:4, margin:0, scalable:true}); } });
    put('msg', [C.design, mode, showQr, notes.length, C.giveText, JSON.stringify(it), !!document.fonts && document.fonts.status].join('|'), () => {
      const P = $('panel'), I = $('pin'); P.classList.toggle('hello', !!it.hello); I.classList.toggle('off', !!it.qr);
      for (const [id, v] of [['mAr', it.a], ['msg', it.t], ['mSmall', it.s]]) { $(id).textContent = v || ''; $(id).classList.toggle('off', !v); }
      $('msg').style.order = it.hello ? 9 : 0;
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

/* ---------- Run ---------- */
function fit() { const s = Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = `scale(${s}) translate(-50%,-50%)`; }
addEventListener('resize', fit); addEventListener('hashchange', () => location.reload());
fit(); draw(); setInterval(() => { try { draw(); } catch (e) { console.error(e); } }, 1000);
pullAll(); setInterval(pullAll, 60000);

/* Keep working without internet, and pick up a new version overnight */
const web = location.protocol === 'https:';
if (web && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (web) setInterval(() => { const N = now(); if (N.getHours() === 1 && N.getMinutes() === 10) fetch('index.html', {cache:'no-store'}).then(r => r.ok && location.reload()).catch(() => {}); }, 60000);
})();
