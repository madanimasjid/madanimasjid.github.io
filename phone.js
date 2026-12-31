/* The phone page. Times, sheet and settings all come from app.js, so a change there reaches the TVs and phones together. */
(() => {
'use strict';
const P = window.PHONE, $ = id => document.getElementById(id), {now, key, plus, at, norm, slug, on, within, span} = P;
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const memo = {}, put = (id, v, f) => { if (memo[id] !== v) { memo[id] = v; f ? f(v) : $(id).textContent = v; } };
/* the Phone tab: everything is on unless it says Off */
const set = l => { const r = (P.sheet().Phone || []).find(x => norm(x.setting) === l); return r ? norm(r.value) : ''; }, ph = l => set(l) !== 'off';
const here = x => on(x) && !/^(no|n|off)$/.test(norm(x['on phone']));      // the On phone column; empty means yes
let off = 0, mOff = 0, which = 'j', seen = '', page = 'times', strip = '', fitted = '';

/* ---------- The pages, opened from the buttons at the bottom. The phone's own Back button returns to the times ---------- */
function go(p, back) {
  if (p === page) { scrollTo(0, 0); return; } const was = page; page = p; memo.mRows = null; if (p === 'times') { off = 0; mOff = 0; }
  if (!back) { const n = history.state && history.state.n || 0, deeper = was === 'times' || p === 'duas'; if (p === 'times') { if (n) history.go(-n); } else history[deeper ? 'pushState' : 'replaceState']({mm:p, n:n + (deeper ? 1 : 0)}, ''); }      // n: how many steps back the times are
  show(); draw(); scrollTo(0, 0);
}
/* the title of the collections or the spending, with a list of years to choose from once there is more than one */
const yr = {}, titled = (t, O, k) => { const b = el('div', 'yr'); b.append(el('h2', '', O.years.length > 1 ? t : t + ' ' + O.year)); if (O.years.length > 1) { const s = el('select'); s.setAttribute('aria-label', 'Year'); O.years.forEach(y => { const o = el('option', '', y); o.value = y; o.selected = y === O.year; s.append(o); }); s.addEventListener('change', () => { yr[k] = s.value; draw(); }); b.append(s); } return b; };
/* pieces shared by the collections and the spending: a line, a line to tap open, and the whole year with bars and its total */
const line = (n, v) => { const p = el('p', 'ln'); p.append(el('span', '', n), el('b', '', P.pounds(v))); return p; };
const drop = (n, v, ...in_) => { const d = el('details'), h = el('summary'); h.append(el('span', '', n), el('b', '', P.pounds(v))); d.append(h, ...in_); return d; };
const whole = (y, rows, t, now) => { const top = Math.max(...rows.map(x => x.v), 1), p = el('p', 'year'); p.append(el('span', '', y + ' total'), el('b', '', P.pounds(t)));
  const d = drop(+y < now ? 'All of ' + y : y + ' so far', t, ...rows.map(x => { const e = el('div', 'it'), i = el('i'), b = el('b'); b.style.width = Math.max(1, Math.min(100, x.v / top * 100)) + '%'; i.append(b); e.append(line(x.name, x.v), i); return e; }), p); d.className = 'all'; return d; };
function show() { for (const e of document.querySelectorAll('.page')) e.hidden = e.id !== 'p-' + page; for (const b of $('nav').children) { const on = b.dataset.p === ({month:'times', duas:'more'}[page] || page); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); } }
addEventListener('popstate', e => { const p = e.state && e.state.mm || 'times'; if (p !== page) go(p, true); });
if (history.state && history.state.mm) history.replaceState(null, '');
/* swiping left or right goes to the next section along the bottom. Qibla is left out: it opens by itself and asks for the location. */
let sw = null;
const slide = d => { const e = $('p-' + page); if (!e.animate || matchMedia('(prefers-reduced-motion:reduce)').matches) return; e.animate([{transform:`translateX(${d * 28}%)`, opacity:0}, {transform:'none', opacity:1}], {duration:180, easing:'ease-out'}); };
function swipe(d) {
  if (page === 'duas' || page === 'month') { if (d < 0) { const p = page === 'duas' ? 'more' : 'times'; page === 'duas' ? history.back() : go(p); setTimeout(() => page === p && slide(d), 60); } return; }
  const L = [...$('nav').children].filter(b => !b.hidden && b.dataset.p !== 'qibla').map(b => b.dataset.p), p = L[L.indexOf(page) + d]; if (p) { go(p); slide(d); }
}
document.addEventListener('touchstart', e => { const t = e.touches[0]; sw = e.touches.length === 1 && ph('swipe between sections') && !document.querySelector('dialog[open]') && !(window.visualViewport && visualViewport.scale > 1.05) && t.clientX > 24 && t.clientX < innerWidth - 24 && !e.target.closest('input,select,textarea,#nav') ? {x:t.clientX, y:t.clientY, at:Date.now()} : null; }, {passive:true});      // the very edges belong to the phone's own Back
document.addEventListener('touchcancel', () => { sw = null; });
document.addEventListener('touchend', e => { if (!sw) return; const t = e.changedTouches[0], x = t.clientX - sw.x, y = t.clientY - sw.y, ok = Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y) && Date.now() - sw.at < 700; sw = null; if (ok) swipe(x < 0 ? 1 : -1); });
$('duOpen').addEventListener('click', () => go('duas')); $('duBack').addEventListener('click', () => history.back());
/* the times fit on one screen: on a shorter phone the parts at the top get smaller first, then everything a little */
function fit() {
  const R = document.documentElement, T = $('p-times'); if (page !== 'times') { R.classList.remove('t1', 't2', 't3'); fitted = ''; return; }      // measured again on coming back
  const k = JSON.stringify([innerWidth, innerHeight, R.className.replace(/ ?t[123]\b/g, ''), R.style.fontSize, ready, ...['alert', 'strip', 'jLine', 'fast', 'sun'].map(i => $(i).hidden + $(i).textContent), $('rows').textContent.length, $('nName').textContent, $('nLeft').textContent.length > 0, $('logo').naturalWidth]); if (k === fitted) return; fitted = k;
  const over = () => R.scrollHeight > innerHeight + 1; R.style.setProperty('--vh', innerHeight + 'px'); T.style.zoom = ''; R.classList.remove('t1', 't2', 't3');
  if (over()) R.classList.add('t1'); if (over()) R.classList.add('t2');
  if (R.classList.contains('large')) { if (over()) R.classList.add('t3'); } else for (let z = .96; over() && z > .75; z -= .04) T.style.zoom = z.toFixed(2);
}
let ready = false; if (document.fonts) document.fonts.ready.then(() => { ready = true; fit(); }); addEventListener('resize', () => fit());

/* ---------- How the page looks. The masjid's own look comes from the sheet; each person may change it on their own phone,
   unless "People can change the look" is Off in the Phone tab. Then every phone shows the masjid's look, whatever was chosen before. ---------- */
const LK = 'mm-look', Q = new URLSearchParams(location.search), SIZES = [['', 'Normal'], ['115', 'Large'], ['130', 'Larger']], DESIGNS = [['arch', 'Arch'], ['board', 'Board'], ['clock', 'Clock'], ['day', 'Day to night']];
let look = {}; try { look = JSON.parse(localStorage.getItem(LK)) || {}; } catch (e) {}
const free = () => ph('people can change the look'), pick = k => free() && look[k] || '';
const setOf = D => { const S = {}; for (const r of D.Settings || []) S[norm(r.setting)] = r.value; return S; };
/* the masjid's own look: the Main Hall's colours and background, unless the sheet gives phones their own */
function house(D) {
  const tv = (D.Screens || []).find(r => slug(r.screen) === 'main-hall') || (D.Screens || [])[0] || {}, L = P.looks(), own = norm(L['phone background']);
  return {colours:(ph('same colours as the main hall') ? tv.colours : '') || 'Plum and gold', bg:own && !own.startsWith('same') ? L['phone background'] : tv.background || L['tv background'] || '', how:L['how strong'], design:(DESIGNS.find(x => norm(set('phone design')).startsWith(x[0])) || DESIGNS[0])[0]};
}
let design = 'arch';
function paint(D, N) {
  const H = house(D), R = document.documentElement, rgb = v => 'rgb(' + v.join() + ')', c = P.colours(Q.get('colours') || pick('colours') || H.colours, setOf(D));
  const b = P.findBg(Q.get('bg') || pick('bg') || H.bg, N);
  design = pick('design') || Q.get('design') || H.design;
  put('pal', JSON.stringify([c, b, H.how, !!(b && b.u && P.loaded(b.u))]), () => {
    R.classList.toggle('dark', !!c.dark); for (const n of Object.keys(c)) if (n !== 'dark') R.style.setProperty(n, rgb(c[n]));
    let [g, base] = P.backdrop(b, c, H.how, .8); while (P.contrast(g, base) < 5 && P.contrast(g, c['--ivory2']) < 21) { const n = P.mix(g, c.dark ? [255, 255, 255] : [0, 0, 0], .08); if (n.join() === g.join()) break; g = n; }      // gold words have to be readable
    R.style.setProperty('--goldink', rgb(g)); R.style.setProperty('--rule', `rgba(${c['--gold']},.33)`); document.querySelector('meta[name=theme-color]').content = rgb(c['--plum']); });
  put('dsg', design, () => { for (const [k] of DESIGNS) R.classList.toggle('d-' + k, k === design); $('dial').innerHTML = design === 'clock' ? P.DIAL : ''; });
  put('size', String(pick('size')), v => { R.style.fontSize = v ? parseInt(v) + '%' : ''; R.classList.toggle('large', !!v); });
  const lg = P.logoUrl(); put('logo', lg && P.loaded(lg) ? lg : 'logo.png', v => { $('logo').referrerPolicy = 'no-referrer'; $('logo').src = v; });
  $('lkOpen').hidden = !free(); if (!free() && $('lkDlg').open) $('lkDlg').close();
}

function draw() {
  const N = now(), C = P.conf(), D = P.sheet(), days = [...P.TT.keys()], first = days[0], last = days[days.length - 1];
  /* "Phone page" set to Off leaves only the logo and a short line */
  paint(D, N); const shut = !ph('phone page');
  $('off').hidden = !shut; document.querySelector('main').hidden = $('nav').hidden = document.querySelector('header p').hidden = shut; document.querySelector('header').hidden = !shut && page !== 'times'; if (shut) return;
  if (seen !== key(N)) { seen = key(N); off = 0; mOff = 0; }
  const bare = t => C.h24 ? t : (+t.slice(0, 2) % 12 || 12) + t.slice(2), ap = t => C.h24 ? '' : +t.slice(0, 2) < 12 ? 'am' : 'pm', f = t => bare(t) + ap(t);
  const big = (e, t) => { e.textContent = bare(t); if (!C.h24) e.append(el('small', '', ap(t))); return e; };
  const left = ms => { const m = Math.max(1, Math.ceil(ms / 6e4)); return m < 60 ? m + ' min' : Math.floor(m / 60) + 'h ' + m % 60 + 'm'; };

  put('hijri', P.hijri(plus(N, C.hijri))); put('greg', P.longDay(N));

  /* flash messages: a still strip at the top */
  const fl = !ph('flash messages') ? [] :
    (D['Flash messages'] || []).filter(x => here(x) && x['flash message'] && P.mine(x) && within(span(x.from, x.until), key(N))).map(x => x['flash message']);
  $('flash').hidden = !fl.length; put('flash', JSON.stringify(fl), () => $('flash').replaceChildren(...fl.map(t => el('p', '', t))));

  const asks = notifyDraw();
  $('share').hidden = !ph('share button'); $('n-qibla').hidden = !ph('qibla compass');

  /* next Jamaat, or the one going on now */
  const ev = []; for (const o of [0, 1]) { const d = plus(N, o); for (const p of P.day(d, C) || []) p.j.forEach(t => ev.push({p, t, o, at:at(d, t)})); for (const x of P.eidJ(d)) ev.push({p:x.p, t:x.t, o, at:at(d, x.t)}); }
  ev.sort((a, b) => a.at - b.at);
  const next = ev.find(e => e.at > N), busy = ev.filter(e => e.at <= N && N - e.at < 5 * 6e4).pop(), e = busy || next;
  $('next').hidden = !e; if (design === 'clock') P.hands(N, next);
  if (e) { put('nLab', busy ? 'Jamaat has started' : e.o ? 'Next Jamaat, tomorrow' : 'Next Jamaat'); put('nName', e.p.en); put('nTime', e.t + C.h24, () => big($('nTime'), e.t));
    put('nAr', e.p.ar, () => { const a = $('nAr'); a.textContent = ''; if (e.p.ju) a.append($('juAr').content.cloneNode(true)); else a.textContent = e.p.ar; });
    put('nLeft', busy ? '' : 'in ' + left(e.at - N)); }

  /* one day's times */
  const d = plus(N, off), list = P.day(d, C), r = P.TT.get(key(d));
  put('dName', off === 0 ? 'Today' : off === 1 ? 'Tomorrow' : P.DAYS[d.getDay()].slice(0, 3) + ' ' + d.getDate() + ' ' + P.MONTHS[d.getMonth()].slice(0, 3));
  $('prev').disabled = key(d) <= first; $('fwd').disabled = key(d) >= last;
  put('rows', JSON.stringify([design, list, r, C.h24, !off && e && !e.o && e.p.k]), () => { const b = $('rows'); b.textContent = ''; if (!list) { const t = el('tr'), c = el('td', '', 'No timetable for this day yet.'); c.colSpan = 3; t.append(c); b.append(t); return; }
    list.forEach((p, i) => { const x = el('tr', !off && e && !e.o && e.p.k === p.k ? 'on' : ''), h = el('th', '', p.en), a = el('td'), c = el('td'); h.scope = 'row'; if (design === 'day') { const s = el('span', 'ic'); s.innerHTML = P.SKY[p.k]; h.prepend(s); x.classList.add('t' + (i + 1)); } a.append(big(el('span'), p.st)); p.j.forEach(t => c.append(big(el('em'), t))); x.append(h, a, c); b.append(x); }); });
  put('sun', JSON.stringify(r && [r[3], r[12], C.h24]), () => $('sun').replaceChildren(...(r ? [r[3] && 'Sunrise ' + f(r[3]), r[12] && 'Sunset ' + f(r[12])].filter(Boolean).map(t => el('span', '', t)) : []))); $('sun').hidden = !r;
  put('fast', list && list[0].sehri ? `Sehri ends ${f(list[0].sehri)}, Iftar ${f(list[3].iftar)}` : '');

  /* the month */
  if (page === 'month') { const m = new Date(N.getFullYear(), N.getMonth() + mOff, 1), ym = key(m).slice(0, 7), n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    put('mName', P.MONTHS[m.getMonth()] + ' ' + m.getFullYear()); $('mPrev').disabled = ym <= first.slice(0, 7); $('mFwd').disabled = ym >= last.slice(0, 7);
    const all = Array.from({length:n}, (_, i) => P.day(plus(m, i), C));
    put('mRows', JSON.stringify([ym, which, C.h24, key(N), all]), () => { const b = $('mRows'); b.textContent = ''; all.forEach((q, i) => { const g = plus(m, i); if (!q) return;
      const x = el('tr', key(g) === key(N) ? 'on' : g.getDay() === 5 ? 'fri' : ''), h = el('th', '', P.DAYS[g.getDay()].slice(0, 3) + ' ' + (i + 1)); h.scope = 'row'; x.append(h);
      q.forEach(p => { const c = el('td'); (which === 'j' ? p.j : [p.st]).forEach((t, z) => { if (z) c.append(el('br')); c.append(bare(t)); }); x.append(c); }); b.append(x); }); }); }

  /* Jumu'ah: this Friday until its last Jamaat is over */
  let F = plus(N, (5 - N.getDay() + 7) % 7), q = P.day(F, C);
  if (q && N.getDay() === 5 && N > +at(F, q[1].j[q[1].j.length - 1]) + C.juMins * 6e4) { F = plus(N, 7); q = P.day(F, C); }
  $('jum').hidden = !q || !ph("jumu'ah times"); $('jLine').hidden = $('jum').hidden || (F && key(F) === key(N));
  if (q) { put('jLine', key(F) + q[1].j.join() + C.h24, () => { $('jLine').firstChild.textContent = "Jumu'ah, " + P.longDay(F); $('jLine').lastChild.textContent = q[1].j.map(f).join(', '); }); put('jDay', key(F) === key(N) ? 'Today' : P.longDay(F)); put('jTime', q[1].j.join() + C.h24, () => { $('jTime').textContent = ''; q[1].j.forEach(t => $('jTime').append(big(el('em'), t))); });
    const inf = ph("jumu'ah details") ? P.juDetails(F, C, f) : []; put('jMore', inf.map(x => [inf.length > 1 ? x.h : '', x.t, x.s].filter(Boolean).join('\n')).join('\n\n')); }

  /* Janazah and changed times, then announcements and posters */
  const note = (h, t, u) => { const n = el('article', 'note'); if (u) { const i = el('img'); i.src = u; i.alt = h || 'Poster'; i.referrerPolicy = 'no-referrer'; n.append(i); } if (h) n.append(el('h3', '', h)); if (t) n.append(el('p', '', t)); return n; };
  const ur = (D.Urgent || []).filter(x => here(x) && x.title && P.mine(x) && within(span(x.from, x.until), key(N))).map(x => [x.title, x.details, P.picUrl(x['picture link'])]);
  const jan = ph('janazah notices') ? P.janazah(N, C, f).map(x => ['Janazah: ' + x.name, [x.when, x.place, x.note].filter(Boolean).join('\n')]) : [];
  const top = [...ur, ...jan, ...P.eidNow(N, f).map(x => [x.name, [x.when, ...x.times, x.note].filter(Boolean).join('\n')]), 
    ...(ph('jamaat change notice') ? P.changes(N, C, f).map(c => [(c.list.length > 1 ? 'New Jamaat times' : 'New Jamaat time') + ' from ' + c.when, c.list.map(x => `${x.en} ${x.now} (was ${x.was})`).join('\n')]) : [])];
  put('urgent', JSON.stringify(top), () => $('urgent').replaceChildren(...top.map(x => note(...x)))); $('urgent').hidden = !top.length;
  /* the bar on every page: urgent announcements and Janazahs, nothing else. It opens the notices */
  const al = ph('urgent bar') ? [...ur, ...jan] : []; $('alert').hidden = $('qAl').hidden = !al.length;
  put('alert', JSON.stringify(al), () => { if (!al.length) return; const s = $('alert').firstChild; s.textContent = ''; s.append(el('b', '', al[0][0])); if (al[0][1]) s.append(el('span', '', al[0][1].split('\n').slice(0, 2).join(', '))); $('alert').lastChild.textContent = al.length > 1 ? `+${al.length - 1}` : ''; $('qAl').textContent = al[0][0]; });
  const news = [...(ph('posters and events') ? P.slides(key(N), C) : []).map(x => [x.h, x.t, x.u]),
    ...(ph('announcements') ? D.Messages || [] : []).filter(x => here(x) && x.message && !(x.also && ph('posters and events')) && P.mine(x) && within(span(x.from, x.until), key(N))).map(x => [x.message, x['small text']])];
  /* short ones show in full; a longer one, or a poster, is a line to tap open. A single one is open already */
  const fold = ([h, t, u]) => { if (!u && (h + (t || '')).length < 140) return note(h, t); const d = el('details', 'note'), s = el('summary'), n = note('', t, u), i = n.querySelector('img'); d.open = news.length === 1; s.append(el('span', '', h || 'Poster')); if (i) i.alt = h || 'Poster'; d.append(s, ...n.childNodes); return d; };
  put('news', JSON.stringify([news, !top.length]), () => $('news').replaceChildren(...(news.length ? [el('h2', '', 'Announcements'), ...news.map(fold)] : top.length ? [] : [el('p', 'none', 'No announcements at the moment.')])));

  /* one line at the top of the times: what matters most today. It opens the notices */
  const lines = [...top.filter(x => !al.includes(x)).map(x => x[0]), ...fl], all = JSON.stringify([top, fl, news]); let seenN = ''; try { seenN = localStorage.getItem('mm-seen') || ''; } catch (e) {}
  const can = !home && ph('save as an app') && (apple || /Android/i.test(navigator.userAgent)); $('adOpen').hidden = !can;
  strip = lines.length ? 'notices' : can && !noApp ? 'app' : asks ? 'more' : ''; $('strip').hidden = !strip; put('strip', JSON.stringify([lines, strip]), () => { $('strip').firstChild.textContent = lines[0] || (strip === 'app') && 'Save this as an app on your phone' || 'Get Namaz and Jamaat notifications'; $('strip').lastChild.textContent = lines.length > 1 ? `+${lines.length - 1}` : ''; });
  if (page === 'notices' && seenN !== all) { try { localStorage.setItem('mm-seen', all); } catch (e) {} seenN = all; }
  $('n-notices').classList.toggle('dot', !!(top.length + fl.length + news.length) && seenN !== all);

  /* donations */
  $('gChar').hidden = !C.charity; put('gChar', C.charity ? 'Registered charity ' + C.charity : ''); $('char').hidden = !C.charity; put('char', C.charity ? 'Madina Education Trust, registered charity ' + C.charity : '');
  const Z = C.ap, ap1 = ph('appeal bar') && Z.on, give = C.giveUrl && ph('donate button'), m$ = v => '£' + Math.round(v).toLocaleString('en-GB');
  $('give').hidden = !give && !ap1; $('n-give').hidden = !give && !ap1 && !C.col.phone && !C.sp.phone; put('gHead', give || ap1 ? 'Donate' : C.col.phone ? 'Collections' : 'Spending'); $('gLink').hidden = !give; if (give) $('gLink').href = C.giveUrl;
  put('appeal', ap1 ? JSON.stringify(Z) : '', () => { const a = $('appeal'); a.textContent = ''; if (!ap1) return; a.append(el('h2', '', Z.name || 'Appeal')); if (Z.pic) { const m = el('img'); m.referrerPolicy = 'no-referrer'; m.alt = ''; m.onerror = () => m.remove(); m.src = Z.pic; a.append(m); } if (Z.text) a.append(el('p', '', Z.text));
    if (Z.goal) { const i = el('i'), b = el('b'); b.style.width = Math.min(100, Z.got / Z.goal * 100) + '%'; i.append(b); a.append(el('p', '', `${m$(Z.got)} raised of ${m$(Z.goal)}`), i); }
    if (Z.own) { const l = el('a', 'wide', 'Donate to this appeal'); l.href = Z.url; l.target = '_blank'; l.rel = 'noopener'; a.append(l); } });

  /* why to give, how to give every month, and what it is spent on. The hadith is the row of the Reminders tab with the type Donate page */
  const raw = l => String(((D.Phone || []).find(x => norm(x.setting) === l) || {}).value || '').trim(), hd = (D.Reminders || []).find(x => /donat/i.test(x.type || '') && on(x) && (x.arabic || x.english));
  $('gHad').hidden = !hd || !(give || ap1); if (hd) { put('gAr', hd.arabic || ''); put('gEn', hd.english || ''); put('gRef', hd.reference || ''); }
  const pp = give && /paypal/i.test(C.giveUrl); $('gHow').hidden = !pp; put('gHow', pp ? 'You can give once, or set it up for every month once you open the link.' : '');
  const use = raw('where your money goes').split(/\n|;/).map(x => x.trim()).filter(Boolean); $('gUse').hidden = C.sp.phone || !use.length || $('give').hidden; put('gList', JSON.stringify(use), () => $('gList').replaceChildren(...use.map(x => el('li', '', x))));

  /* Jumu'ah collections: months to tap open, newest first */
  const Q = C.col.phone ? P.collections(yr.coll) : C.col; $('coll').hidden = !Q.phone;
  put('coll', Q.phone ? JSON.stringify([Q.title, Q.year, Q.years, Q.months, N.getFullYear()]) : '', () => { const s = $('coll'); s.textContent = ''; if (!Q.phone) return; const tot = c => P.pounds(Math.round((c[0] + c[1]) * 100) / 100);
    s.append(titled(Q.title, Q, 'coll'));
    Q.months.slice().reverse().forEach(m => { const d = el('details'), h = el('summary'), t = el('table'), row = (n, c, cls) => { const r = el('tr', cls), a = el('th', '', n); a.scope = 'row'; r.append(a, el('td', '', P.pounds(c[0])), el('td', '', P.pounds(c[1])), el('td', '', tot(c))); return r; };
      h.append(el('span', '', m.name), el('b', '', tot(m.c))); const top = el('tr'); ['Week', 'Cash', 'Card', 'Total'].forEach(x => { const c = el('th', '', x); c.scope = 'col'; top.append(c); }); const hd = el('thead'), bd = el('tbody'); hd.append(top);
      bd.append(...m.weeks.map(w => row(w.name.replace('Friday ', '').replace(/(\d+ \w{3})\w*/, '$1'), w.c)), row('Total', m.c, 'tot')); t.append(hd, bd); d.append(h, t); s.append(d); });
    s.append(whole(Q.year, [{name:'Cash', v:Q.c[0]}, {name:'Card', v:Q.c[1]}].filter(x => x.v), Math.round((Q.c[0] + Q.c[1]) * 100) / 100, N.getFullYear())); });

  /* where the money is spent: each month to tap open, then the year so far, largest first. Once there are figures they take the place of the plain list */
  const W = C.sp.phone ? P.spending(yr.spend) : C.sp; $('spend').hidden = !W.phone;
  put('spend', W.phone ? JSON.stringify([W.title, W.year, W.years, W.months, W.rows, N.getFullYear()]) : '', () => { const s = $('spend'); s.textContent = ''; if (!W.phone) return;
    s.append(titled(W.title, W, 'spend'), ...W.months.slice().reverse().map(m => drop(m.name, m.t, ...m.rows.map(x => line(x.name, x.v)))), whole(W.year, W.rows, W.t, N.getFullYear())); });

  /* every dua in the sheet, each a line to tap open: the Reminders tab, then what is read after Namaz. The same dua is not listed twice */
  const seenD = new Set(), dl = (rows, t) => (rows || []).filter(x => (x.arabic || x.english) && on(x)).map(x => { const n = t(x).trim(); return [/^dua$/i.test(n) && x.reference ? 'Dua, ' + x.reference : n || 'Dua', x.arabic || '', x.english || '', x.reference || '']; }).filter(x => { const k = norm(x[1] || x[2]).replace(/[^\p{L}]/gu, ''); if (seenD.has(k)) return false; seenD.add(k); return true; });
  const duas = ph('duas') ? [['', dl((D.Reminders || []).filter(x => /\bdua\b/i.test(x.type || '')), x => x.type)], ['Read after Namaz', dl(D['After jamaat'], x => x.dua || '')]].filter(x => x[1].length) : [];
  $('duOpen').hidden = !duas.length; put('duList', JSON.stringify(duas), () => $('duList').replaceChildren(...duas.flatMap(([head, l]) => [...(head ? [el('h2', '', head)] : []), ...l.map(([n, a, e, r]) => { const d = el('details', 'row'), s = el('summary'), v = el('div', 'du'); s.append(el('span', '', n));
    if (a) { const x = el('p', 'ar', a); x.lang = 'ar'; x.dir = 'rtl'; v.append(x); } if (e) v.append(el('p', 'en', e)); if (r) v.append(el('p', 'rf', r)); d.append(s, v); return d; })])));
  if (page !== 'times' && (page === 'duas' ? !duas.length : $('n-' + (page === 'month' ? 'times' : page)).hidden)) go('times'); else fit();
}

/* ---------- Notifications (OneSignal). Nothing from OneSignal loads until someone asks for them. ---------- */
const NK = 'mm-notify', KINDS = ['begins', 'jamaat', 'news', 'janazah'], old = () => { try { return JSON.parse(localStorage.getItem(NK)); } catch (e) { return null; } }, save = v => { try { v ? localStorage.setItem(NK, JSON.stringify(v)) : localStorage.removeItem(NK); } catch (e) {} };
let noApp = false; try { noApp = !!localStorage.getItem('mm-add-no'); } catch (e) {}
let mine = old(), busyN = false, say = '', sdk, declined = false; try { declined = !!localStorage.getItem('mm-nt-no'); } catch (e) {}
$('ntNo').addEventListener('click', () => { declined = true; try { localStorage.setItem('mm-nt-no', '1'); } catch (e) {} go('times'); });
const offered = k => ph({begins:'notify when namaz begins', jamaat:'notify before jamaat', news:'notify new announcements', janazah:'notify janazah'}[k]);
const mins0 = v => { const n = parseInt(v); return isFinite(n) ? Math.min(60, Math.max(0, n)) : 15; };
const able = 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
const home = matchMedia('(display-mode: standalone)').matches || navigator.standalone, apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
function notifyDraw() {
  const on = (set('phone notifications') === 'on' || new URLSearchParams(location.search).has('notify')) && KINDS.some(offered) && (able || (apple && !home));
  if (!on) { $('notify').hidden = $('ntOpen').hidden = true; return false; }
  const mins = mins0(set('minutes before jamaat')), ready = able && !(apple && !home), blocked = ready && Notification.permission === 'denied';
  put('ntJ', mins ? `Jamaat, ${mins} minutes before` : 'When Jamaat starts');
  /* the page only invites people; once they have answered, the settings open from the button at the bottom */
  $('notify').hidden = !!mine || blocked; $('ntOpen').hidden = !mine && !blocked;
  put('ntTxt', say || (ready ? 'Be told about Namaz times, Jamaat, announcements and janazah on this phone.' : 'To get notifications on an iPhone, first add this page to your home screen: tap the Share button in Safari\'s bar, then Add to Home Screen. Then open it from there.'));
  put('ntMsg', say || (blocked ? 'Notifications are blocked for this page. You can allow them in your phone\'s settings.' : 'Choose what you would like to be told about.'));
  $('ntPick').hidden = $('ntStop').hidden = !mine || blocked; $('ntBtn').hidden = !ready; $('ntBtn').disabled = $('ntStop').disabled = busyN;
  put('ntBtn', busyN ? 'Please wait' : 'Get notifications');
  for (const i of document.querySelectorAll('#ntPick input')) { i.closest('label').hidden = !offered(i.value); i.checked = !!(mine && mine[i.value]); i.disabled = busyN; }
  return !$('notify').hidden && !declined;
}
const load = () => sdk = sdk || new Promise((ok, no) => { const t = setTimeout(() => no(new Error('slow')), 20000);
  (window.OneSignalDeferred = window.OneSignalDeferred || []).push(async O => { try { await O.init({appId:'acd2de3a-298f-4b5f-a854-ede801d26a26', safari_web_id:'web.onesignal.auto.521cdcf4-43b8-4659-a2e2-fd037f95e0d5', serviceWorkerPath:'OneSignalSDKWorker.js', serviceWorkerParam:{scope:'/push/'}, notifyButton:{enable:false}, welcomeNotification:{disable:true}}); clearTimeout(t); ok(O); } catch (e) { clearTimeout(t); no(e); } });
  const s = el('script'); s.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js'; s.onerror = () => { clearTimeout(t); no(new Error('blocked')); }; document.head.append(s); }).catch(e => { sdk = null; throw e; });
const tags = m => Object.fromEntries(KINDS.map(k => [k, m && m[k] ? '1' : '0']));
async function change(work) { if (busyN) return; busyN = true; say = ''; notifyDraw(); try { await work(); } catch (e) { console.error(e); say = 'That did not work. Please check your internet connection and try again.'; } busyN = false; notifyDraw(); }
const dlg = $('ntDlg');
$('ntOpen').addEventListener('click', () => { say = ''; notifyDraw(); dlg.showModal(); });
$('ntDone').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });      // a tap outside the box
$('ntStop').addEventListener('click', () => change(async () => { const O = await load(); await O.User.PushSubscription.optOut(); O.User.addTags(tags(null)); mine = null; save(null); dlg.close(); }));
$('ntBtn').addEventListener('click', () =>
  change(async () => { const p = await Notification.requestPermission(); if (p !== 'granted') { say = p === 'denied' ? '' : 'Notifications were not allowed.'; return; }      // asked first, straight from the tap, as iPhones insist
      const O = await load(); await O.User.PushSubscription.optIn(); if (!O.User.PushSubscription.optedIn) throw new Error('not subscribed'); const m = Object.fromEntries(KINDS.map(k => [k, true])); O.User.addTags(tags(m)); mine = m; save(m); notifyDraw(); dlg.showModal(); }));
for (const i of document.querySelectorAll('#ntPick input')) i.addEventListener('change', () => { const m = {...mine, [i.value]:i.checked}; change(async () => { const O = await load(); O.User.addTags(tags(m)); mine = m; save(m); }); });
if (mine && able && Notification.permission === 'granted') load().catch(() => {});

const click = (id, f) => $(id).addEventListener('click', () => { f(); draw(); });
click('prev', () => off--); click('fwd', () => off++); click('mPrev', () => mOff--); click('mFwd', () => mOff++);
$('mBtn').addEventListener('click', () => { go('month'); const t = document.querySelector('#mRows .on'); if (t) t.scrollIntoView({block:'center'}); }); $('mBack').addEventListener('click', () => go('times'));
for (const b of document.querySelectorAll('.pick button')) b.addEventListener('click', () => { which = b.dataset.w; for (const o of document.querySelectorAll('.pick button')) o.setAttribute('aria-pressed', o === b); draw(); });

/* the choices, opened from the button at the bottom */
const lk = $('lkDlg'), title = s => s.charAt(0).toUpperCase() + s.slice(1);
function lookBody() {
  const D = P.sheet(), S = setOf(D), H = house(D), box = $('lkBody'), css = v => 'rgb(' + v.join() + ')'; box.textContent = '';
  const group = (head, k, cls, list) => { const g = el('div', cls); g.setAttribute('role', 'group'); g.setAttribute('aria-label', head);
    for (const [v, name, art] of list) { const b = el('button'); b.type = 'button'; b.setAttribute('aria-pressed', String((look[k] || '') === v)); if (art) { const i = el('i'); art(i); b.append(i); } b.append(el('span', '', name));
      b.addEventListener('click', () => { if (v) look[k] = v; else delete look[k]; keep(); for (const o of g.children) o.setAttribute('aria-pressed', o === b); if (k === 'colours') { const y = lk.scrollTop; lookBody(); lk.scrollTop = y; } }); g.append(b); }
    box.append(el('h3', '', head), g); };
  const two = n => i => { const c = P.colours(n, S); i.style.background = `linear-gradient(90deg,${css(c['--ivory'])} 50%,${css(c['--plum'])} 50%)`; };
  group('Text size', 'size', 'pick', SIZES);
  group('Design', 'design', 'tiles', [['', "Masjid's design"], ...DESIGNS]);
  group('Colours', 'colours', 'tiles', [['', "Masjid's colours", two(H.colours)], ...[...Object.keys(P.THEMES), ...Object.keys(P.DARK)].map(n => [n, title(n.replace(' and gold', '')), two(n)])]);
  const c = P.colours(look.colours || H.colours, S), tex = b => i => { i.style.backgroundColor = css(c['--ivory']); if (b && b.u) { i.style.background = `url("${b.u}") center/cover`; return; } if (!b) return; const t = P.texture(b.tex, css(c['--gold']), .6); i.style.backgroundImage = t.css; i.style.backgroundSize = t.full ? 'cover' : t.w * .5 + 'px'; i.style.backgroundPosition = 'center bottom'; };
  group('Background', 'bg', 'tiles', [['', "Masjid's background", tex(P.findBg(H.bg, now()))], ['plain', 'Plain', tex(null)], ...P.ownPics().map(x => [x.name, x.name, tex(x)]), ...Object.keys(P.TEX).map(n => [n, title(n), tex({tex:n})])]);
}
function keep() { try { Object.keys(look).length ? localStorage.setItem(LK, JSON.stringify(look)) : localStorage.removeItem(LK); } catch (e) {} draw(); }
$('lkOpen').addEventListener('click', () => { lookBody(); lk.showModal(); lk.scrollTop = 0; });
$('lkDone').addEventListener('click', () => lk.close());
$('lkReset').addEventListener('click', () => { look = {}; keep(); lookBody(); lk.scrollTop = 0; });
lk.addEventListener('click', e => { if (e.target === lk) lk.close(); });

/* ---------- Qibla compass. The direction is worked out on the phone; the location is never sent or kept. ---------- */
const RAD = Math.PI / 180, qDlg = $('qDlg'), MASJID = [52.553, -2.02];
const qibla = ([la, lo]) => { const a = la * RAD, b = 21.42249 * RAD, d = (39.82617 - lo) * RAD; return (Math.atan2(Math.sin(d), Math.cos(a) * Math.tan(b) - Math.sin(a) * Math.cos(d)) / RAD + 360) % 360; };
const WAY = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
let qAt = qibla(MASJID), head = null, unsure = false, qWait = 0, qNote = '', facing = false, finding = true;
function rose() {
  const g = $('qRose'), NS = 'http://www.w3.org/2000/svg', add = (t, a, x) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (x) e.textContent = x; g.append(e); return e; }; g.textContent = '';
  for (let i = 0; i < 72; i++) add('path', {d:`M0 -104V${i % 18 ? i % 6 ? -98 : -94 : -90}`, transform:`rotate(${i * 5})`, class:'tick'});
  ['N', 'E', 'S', 'W'].forEach((l, i) => add('text', {y:-68, transform:`rotate(${i * 90})`, class:i ? '' : 'north'}, l));
  if (finding) return;
  /* the line to the Kaaba */
  add('path', {d:'M0 14V-58', transform:`rotate(${qAt})`, class:'line'}); const k = add('g', {transform:`rotate(${qAt})`, class:'kaaba'}), box = document.createElementNS(NS, 'path'), band = document.createElementNS(NS, 'path'); box.setAttribute('d', 'M-13 -86H13V-58H-13Z'); band.setAttribute('d', 'M-13 -79H13V-74H-13Z'); band.setAttribute('class', 'band'); k.append(box, band);
}
function compass() {
  const live = head != null, turn = live ? ((qAt - head + 540) % 360) - 180 : 0, ok = live && !finding && Math.abs(turn) <= 4; $('qRose').setAttribute('transform', `rotate(${live ? -head : 0})`); qDlg.classList.toggle('ok', ok);
  if (ok && !facing && navigator.vibrate) navigator.vibrate(60); facing = ok;
  put('qSay', finding ? 'Finding where you are…' : ok ? 'You are facing the Qibla' : live ? `Turn ${turn > 0 ? 'right' : 'left'} ${Math.round(Math.abs(turn))}°` : `${Math.round(qAt)}° from north, ${WAY[Math.round(qAt / 45) % 8]}`);
  put('qMsg', qNote || (live ? unsure ? 'The compass is not sure. Move your phone in a figure of eight a few times.' : 'Hold your phone flat, away from metal and magnets. It can be a few degrees out.' : Date.now() - qWait < 2500 ? 'Finding north…' : 'This phone or browser has no compass to use. Point north to the top of the dial and follow the line.'));
}
function sense(e) {
  let h = null; if (typeof e.webkitCompassHeading === 'number') { if (e.webkitCompassAccuracy < 0) { unsure = true; return; } h = e.webkitCompassHeading; unsure = e.webkitCompassAccuracy > 25; }
  else if (e.absolute && e.alpha != null) h = 360 - e.alpha; if (h == null) return; qNote = '';
  h += (screen.orientation && screen.orientation.angle) || window.orientation || 0; const d = head == null ? 0 : ((h - head + 540) % 360) - 180; head = head == null ? (h + 360) % 360 : (head + d * .25 + 360) % 360; compass();
}
const EV = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation'; let qTick;
$('n-qibla').addEventListener('click', async () => { head = null; unsure = facing = false; qNote = ''; qWait = Date.now(); finding = true; put('qFrom', ''); rose(); compass(); qDlg.showModal(); clearInterval(qTick); qTick = setInterval(compass, 500);
  const E = window.DeviceOrientationEvent; if (E && E.requestPermission) { try { if (await E.requestPermission() !== 'granted') { qNote = 'The compass was not allowed. Close this page, open it again and choose Allow.'; compass(); } } catch (e) {} }      // iPhones ask first
  if (qDlg.open) { addEventListener(EV, sense); locate(); } });
qDlg.addEventListener('close', () => { removeEventListener(EV, sense); clearInterval(qTick); });
$('qDone').addEventListener('click', () => qDlg.close()); qDlg.addEventListener('click', e => { if (e.target === qDlg) qDlg.close(); });
/* the phone's own location. If it cannot be had, the direction is worked out from the masjid and the page says so */
function locate() {
  const set = (at, say) => { qAt = qibla(at); finding = false; put('qFrom', say); rose(); compass(); }, no = e => set(MASJID, e && e.code === 1 ? 'Your location is not allowed, so this is the Qibla from the masjid. Allow location for this page to use it elsewhere.' : 'Your location could not be found, so this is the Qibla from the masjid.');
  finding = true; put('qFrom', ''); compass(); if (!navigator.geolocation) return no();
  navigator.geolocation.getCurrentPosition(p => set([p.coords.latitude, p.coords.longitude], 'From where you are now'), no, {timeout:15000, maximumAge:600000});
}

/* passing the link on: the phone's own share list, or a copied link where there is none */
$('share').addEventListener('click', async () => { const url = new URL('phone.html', location.href).href.split(/[?#]/)[0], b = $('share'), say = t => { b.textContent = t; setTimeout(() => b.textContent = 'Share with others', 4000); };
  if (navigator.share) { try { await navigator.share({title:'Madani Masjid, Wednesbury', text:'Namaz times and announcements from Madani Masjid, Wednesbury', url}); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); say('Link copied'); } catch (e) { say(url.replace('https://', '')); } });

/* adding it to the home screen */
const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iPhone|iPad|iPod/.test(navigator.userAgent); let ask;
/* Android can put it on the home screen in one tap; an iPhone, or a browser that does not offer that, gets the steps */
const adDlg = $('adDlg'), adStop = () => { noApp = true; try { localStorage.setItem('mm-add-no', '1'); } catch (e) {} draw(); };
function saveApp() { if (ask) { const a = ask; ask = null; a.prompt(); Promise.resolve(a.userChoice).then(adStop).catch(() => {}); return; } $('adIos').hidden = !apple; $('adAnd').hidden = apple; adDlg.showModal(); }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); if (!app) { ask = e; draw(); } }); addEventListener('appinstalled', adStop);
$('adOpen').addEventListener('click', saveApp); $('adDone').addEventListener('click', () => { adDlg.close(); adStop(); }); $('adNo').addEventListener('click', () => { adDlg.close(); adStop(); }); adDlg.addEventListener('click', e => { if (e.target === adDlg) adDlg.close(); });

/* private visit count (GoatCounter, no cookies): opened in the browser or from the home screen icon, saved, shared */
if (window.COUNT && location.protocol === 'https:' && location.hostname.endsWith('github.io')) {
  const tell = name => { try { window.goatcounter.count({path:name, title:name, event:true}); } catch (e) {} };
  window.goatcounter = {path:app ? 'Opened from the home screen icon' : 'Opened in a browser', title:'Phone page', referrer:''};
  const c = el('script'); c.async = true; c.src = 'https://gc.zgo.at/count.js'; c.dataset.goatcounter = 'https://' + window.COUNT + '.goatcounter.com/count'; document.head.append(c);
  addEventListener('appinstalled', () => tell('Saved to home screen (Android)')); $('share').addEventListener('click', () => tell('Pressed Share'));
}

for (const b of $('nav').children) if (b.dataset.p !== 'qibla') b.addEventListener('click', () => go(b.dataset.p));
$('alert').addEventListener('click', () => go('notices')); $('qAl').addEventListener('click', () => { $('qDlg').close(); go('notices'); });
$('strip').addEventListener('click', () => strip === 'app' ? saveApp() : go(strip)); $('jLine').addEventListener('click', () => go('notices'));
show(); P.draw = draw; draw(); P.pull();
setInterval(() => { if (!document.hidden) try { draw(); } catch (e) { console.error(e); } }, 1000);
setInterval(() => { if (!document.hidden) P.pull(); }, 120000);
let gone = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) { gone = Date.now(); return; } if (page !== 'times' && Date.now() - gone > 6e5 && !document.querySelector('dialog[open]')) go('times'); draw(); P.pull(); });      // back after ten minutes: the times again
if (location.protocol === 'https:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
