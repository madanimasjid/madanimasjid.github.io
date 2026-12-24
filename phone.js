/* The phone page. Times, sheet and settings all come from app.js, so a change there reaches the TVs and phones together. */
(() => {
'use strict';
const P = window.PHONE, $ = id => document.getElementById(id), {now, key, plus, at, norm, slug, on, within, span} = P;
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const memo = {}, put = (id, v, f) => { if (memo[id] !== v) { memo[id] = v; f ? f() : $(id).textContent = v; } };
/* the Phone tab: everything is on unless it says Off */
const set = l => { const r = (P.sheet().Phone || []).find(x => norm(x.setting) === l); return r ? norm(r.value) : ''; }, ph = l => set(l) !== 'off';
const here = x => on(x) && !/^(no|n|off)$/.test(norm(x['on phone']));      // the On phone column; empty means yes
let off = 0, mOff = 0, which = 'j', seen = '';

/* the Main Hall TV's colours, from the Screens and Settings tabs, unless "Same colours as the Main Hall" is Off in the Phone tab */
function paint(D) {
  const S = {}; for (const r of D.Settings || []) S[norm(r.setting)] = r.value;
  const tv = (D.Screens || []).find(r => slug(r.screen) === 'main-hall') || (D.Screens || [])[0] || {}, q = new URLSearchParams(location.search).get('colours');
  const c = P.colours(q || (ph('same colours as the main hall') ? tv.colours : '') || 'Plum and gold', S);
  put('pal', JSON.stringify(c), () => { const R = document.documentElement, rgb = v => 'rgb(' + v.join() + ')';
    let g = c['--gold']; while (P.contrast(g, c['--ivory']) < 5 && P.contrast(g, c['--ivory2']) < 21) { const n = P.mix(g, c.dark ? [255, 255, 255] : [0, 0, 0], .08); if (n.join() === g.join()) break; g = n; }      // gold words have to be readable
    R.classList.toggle('dark', !!c.dark); for (const n of Object.keys(c)) if (n !== 'dark') R.style.setProperty(n, rgb(c[n]));
    R.style.setProperty('--goldink', rgb(g)); R.style.setProperty('--rule', `rgba(${c['--gold']},.33)`); document.querySelector('meta[name=theme-color]').content = rgb(c['--plum']); });
}

function draw() {
  const N = now(), C = P.conf(), D = P.sheet(), days = [...P.TT.keys()], first = days[0], last = days[days.length - 1];
  /* "Phone page" set to Off leaves only the logo and a short line */
  const shut = !ph('phone page');
  $('off').hidden = !shut; document.querySelector('main').hidden = document.querySelector('footer').hidden = document.querySelector('header p').hidden = shut; if (shut) return;
  paint(D);
  if (seen !== key(N)) { seen = key(N); off = 0; mOff = 0; }
  const bare = t => C.h24 ? t : (+t.slice(0, 2) % 12 || 12) + t.slice(2), ap = t => C.h24 ? '' : +t.slice(0, 2) < 12 ? 'am' : 'pm', f = t => bare(t) + ap(t);
  const big = (e, t) => { e.textContent = bare(t); if (!C.h24) e.append(el('small', '', ap(t))); return e; };
  const left = ms => { const m = Math.max(1, Math.ceil(ms / 6e4)); return m < 60 ? m + ' min' : Math.floor(m / 60) + 'h ' + m % 60 + 'm'; };

  put('hijri', P.hijri(plus(N, C.hijri))); put('greg', P.longDay(N));

  /* flash messages: a still strip at the top */
  const fl = !ph('flash messages') ? [] :
    (D['Flash messages'] || []).filter(x => here(x) && x['flash message'] && P.mine(x) && within(span(x.from, x.until), key(N))).map(x => x['flash message']);
  $('flash').hidden = !fl.length; put('flash', JSON.stringify(fl), () => $('flash').replaceChildren(...fl.map(t => el('p', '', t))));

  notifyDraw();
  $('share').hidden = !ph('share button');

  /* next Jamaat, or the one going on now */
  const ev = []; for (const o of [0, 1]) { const d = plus(N, o); for (const p of P.day(d, C) || []) p.j.forEach(t => ev.push({p, t, o, at:at(d, t)})); for (const x of P.eidJ(d)) ev.push({p:x.p, t:x.t, o, at:at(d, x.t)}); }
  ev.sort((a, b) => a.at - b.at);
  const next = ev.find(e => e.at > N), busy = ev.filter(e => e.at <= N && N - e.at < 5 * 6e4).pop(), e = busy || next;
  $('next').hidden = !e;
  if (e) { put('nLab', busy ? 'Jamaat has started' : e.o ? 'Next Jamaat, tomorrow' : 'Next Jamaat'); put('nName', e.p.en); put('nTime', e.t + C.h24, () => big($('nTime'), e.t));
    put('nAr', e.p.ar, () => { const a = $('nAr'); a.textContent = ''; if (e.p.ju) a.append($('juAr').content.cloneNode(true)); else a.textContent = e.p.ar; });
    put('nLeft', busy ? '' : 'in ' + left(e.at - N)); }

  /* one day's times */
  const d = plus(N, off), list = P.day(d, C), r = P.TT.get(key(d));
  put('dName', off === 0 ? 'Today' : off === 1 ? 'Tomorrow' : P.DAYS[d.getDay()].slice(0, 3) + ' ' + d.getDate() + ' ' + P.MONTHS[d.getMonth()].slice(0, 3));
  $('prev').disabled = key(d) <= first; $('fwd').disabled = key(d) >= last;
  put('rows', JSON.stringify([list, r, C.h24, !off && e && !e.o && e.p.k]), () => { const b = $('rows'); b.textContent = ''; if (!list) { const t = el('tr'), c = el('td', '', 'No timetable for this day yet.'); c.colSpan = 3; t.append(c); b.append(t); return; }
    const sun = (n, t) => { if (!t) return; const x = el('tr', 'sun'), h = el('th', '', n), c = el('td'); h.scope = 'row'; c.append(big(el('span'), t)); x.append(h, c, el('td')); b.append(x); };
    list.forEach((p, i) => { if (i === 1) sun('Sunrise', r[3]); if (i === 3) sun('Sunset', r[12]);
      const x = el('tr', !off && e && !e.o && e.p.k === p.k ? 'on' : ''), h = el('th', '', p.en), a = el('td'), c = el('td'); h.scope = 'row'; a.append(big(el('span'), p.st)); p.j.forEach(t => c.append(big(el('em'), t))); x.append(h, a, c); b.append(x); }); });
  put('fast', list && list[0].sehri ? `Sehri ends ${f(list[0].sehri)}, Iftar ${f(list[3].iftar)}` : '');

  /* the month */
  if (!$('month').hidden) { const m = new Date(N.getFullYear(), N.getMonth() + mOff, 1), ym = key(m).slice(0, 7), n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    put('mName', P.MONTHS[m.getMonth()] + ' ' + m.getFullYear()); $('mPrev').disabled = ym <= first.slice(0, 7); $('mFwd').disabled = ym >= last.slice(0, 7);
    const all = Array.from({length:n}, (_, i) => P.day(plus(m, i), C));
    put('mRows', JSON.stringify([ym, which, C.h24, key(N), all]), () => { const b = $('mRows'); b.textContent = ''; all.forEach((q, i) => { const g = plus(m, i); if (!q) return;
      const x = el('tr', key(g) === key(N) ? 'on' : g.getDay() === 5 ? 'fri' : ''), h = el('th', '', P.DAYS[g.getDay()].slice(0, 3) + ' ' + (i + 1)); h.scope = 'row'; x.append(h);
      q.forEach(p => { const c = el('td'); (which === 'j' ? p.j : [p.st]).forEach((t, z) => { if (z) c.append(el('br')); c.append(bare(t)); }); x.append(c); }); b.append(x); }); }); }

  /* Jumu'ah: this Friday until its last Jamaat is over */
  let F = plus(N, (5 - N.getDay() + 7) % 7), q = P.day(F, C);
  if (q && N.getDay() === 5 && N > +at(F, q[1].j[q[1].j.length - 1]) + C.juMins * 6e4) { F = plus(N, 7); q = P.day(F, C); }
  $('jum').hidden = !q || !ph("jumu'ah times");
  if (q) { put('jDay', key(F) === key(N) ? 'Today' : P.longDay(F)); put('jTime', q[1].j.join() + C.h24, () => { $('jTime').textContent = ''; q[1].j.forEach(t => $('jTime').append(big(el('em'), t))); });
    const inf = ph("jumu'ah details") ? P.juDetails(F, C, f) : []; put('jMore', inf.map(x => [inf.length > 1 ? x.h : '', x.t, x.s].filter(Boolean).join('\n')).join('\n\n')); }

  /* Janazah and changed times, then announcements and posters */
  const note = (h, t, u) => { const n = el('article', 'note'); if (u) { const i = el('img'); i.src = u; i.alt = h || 'Poster'; i.referrerPolicy = 'no-referrer'; n.append(i); } if (h) n.append(el('h3', '', h)); if (t) n.append(el('p', '', t)); return n; };
  const top = [...P.eidNow(N, f).map(x => [x.name, [x.when, ...x.times, x.note].filter(Boolean).join('\n')]), ...(ph('janazah notices') ? P.janazah(N, C, f).map(x => ['Janazah: ' + x.name, [x.when, x.place, x.note].filter(Boolean).join('\n')]) : []),
    ...(ph('jamaat change notice') ? P.changes(N, C, f).map(c => [(c.list.length > 1 ? 'New Jamaat times' : 'New Jamaat time') + ' from ' + c.when, c.list.map(x => `${x.en} ${x.now} (was ${x.was})`).join('\n')]) : [])];
  put('urgent', JSON.stringify(top), () => $('urgent').replaceChildren(...top.map(x => note(...x))));
  const news = [...(ph('posters and events') ? P.slides(key(N), C) : []).map(x => [x.h, x.t, x.u]),
    ...(ph('announcements') ? D.Messages || [] : []).filter(x => here(x) && x.message && !(x.also && ph('posters and events')) && P.mine(x) && within(span(x.from, x.until), key(N))).map(x => [x.message, x['small text']])];
  put('news', JSON.stringify(news), () => $('news').replaceChildren(...(news.length ? [el('h2', '', 'Announcements'), ...news.map(x => note(...x))] : [])));

  /* donations */
  $('gChar').hidden = !C.charity; put('gChar', C.charity ? 'Registered charity ' + C.charity : ''); $('char').hidden = !C.charity; put('char', C.charity ? 'Madina Education Trust, registered charity ' + C.charity : '');
  const Z = C.ap, ap1 = ph('appeal bar') && Z.on, give = C.giveUrl && ph('donate button'), m$ = v => '£' + Math.round(v).toLocaleString('en-GB');
  $('give').hidden = !give && !ap1; $('gLink').hidden = !give; if (give) $('gLink').href = C.giveUrl;
  put('appeal', ap1 ? JSON.stringify(Z) : '', () => { const a = $('appeal'); a.textContent = ''; if (!ap1) return; a.append(el('h2', '', Z.name || 'Appeal')); if (Z.pic) { const m = el('img'); m.referrerPolicy = 'no-referrer'; m.alt = ''; m.onerror = () => m.remove(); m.src = Z.pic; a.append(m); } if (Z.text) a.append(el('p', '', Z.text));
    if (Z.goal) { const i = el('i'), b = el('b'); b.style.width = Math.min(100, Z.got / Z.goal * 100) + '%'; i.append(b); a.append(el('p', '', `${m$(Z.got)} raised of ${m$(Z.goal)}`), i); }
    if (Z.own) { const l = el('a', 'wide', 'Donate to this appeal'); l.href = Z.url; l.target = '_blank'; l.rel = 'noopener'; a.append(l); } });

  /* Jumu'ah collections: months to tap open, newest first */
  const Q = C.col; $('coll').hidden = !Q.phone;
  put('coll', Q.phone ? JSON.stringify([Q.title, Q.year, Q.months]) : '', () => { const s = $('coll'); s.textContent = ''; if (!Q.phone) return; const tot = c => P.pounds(Math.round((c[0] + c[1]) * 100) / 100);
    s.append(el('h2', '', Q.title + ' ' + Q.year));
    Q.months.slice().reverse().forEach((m, i) => { const d = el('details'), h = el('summary'), t = el('table'), row = (n, c, cls) => { const r = el('tr', cls), a = el('th', '', n); a.scope = 'row'; r.append(a, el('td', '', P.pounds(c[0])), el('td', '', P.pounds(c[1])), el('td', '', tot(c))); return r; };
      d.open = !i; h.append(el('span', '', m.name), el('b', '', tot(m.c))); const top = el('tr'); ['Week', 'Cash', 'Card', 'Total'].forEach(x => { const c = el('th', '', x); c.scope = 'col'; top.append(c); }); const hd = el('thead'), bd = el('tbody'); hd.append(top);
      bd.append(...m.weeks.map(w => row(w.name.replace('Friday ', '').replace(/(\d+ \w{3})\w*/, '$1'), w.c)), row('Total', m.c, 'tot')); t.append(hd, bd); d.append(h, t); s.append(d); });
    const y = el('p', 'year'); y.append(el('span', '', Q.year + ' total'), el('b', '', tot(Q.c))); s.append(y, el('p', 'split', `Cash ${P.pounds(Q.c[0])}, card ${P.pounds(Q.c[1])}`)); });

  /* one hadith, dua or ayah a day, in the order of the Reminders tab */
  const ram = C.ram && within(C.ram, key(N)), recs = !ph('dua or hadith of the day') ? [] : (D.Reminders || []).filter(x => (x.arabic || x.english) && !/a(d|t)han/i.test(x.type || '') && on(x) && (!norm(x.when).startsWith('ramadan') || ram)), x = recs[Math.floor(Date.UTC(N.getFullYear(), N.getMonth(), N.getDate()) / 864e5) % recs.length];
  $('dua').hidden = !x; if (x) { put('dType', !x.type ? 'Reminder for today' : /\s/.test(x.type.trim()) ? x.type : x.type + ' for today'); put('dAr', x.arabic || ''); put('dEn', x.english || ''); put('dRef', x.reference || ''); }
}

/* ---------- Notifications (OneSignal). Nothing from OneSignal loads until someone asks for them. ---------- */
const NK = 'mm-notify', KINDS = ['begins', 'jamaat', 'news', 'janazah'], old = () => { try { return JSON.parse(localStorage.getItem(NK)); } catch (e) { return null; } }, save = v => { try { v ? localStorage.setItem(NK, JSON.stringify(v)) : localStorage.removeItem(NK); } catch (e) {} };
let mine = old(), busyN = false, say = '', sdk;
const offered = k => ph({begins:'notify when namaz begins', jamaat:'notify before jamaat', news:'notify new announcements', janazah:'notify janazah'}[k]);
const mins0 = v => { const n = parseInt(v); return isFinite(n) ? Math.min(60, Math.max(0, n)) : 15; };
const able = 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
const home = matchMedia('(display-mode: standalone)').matches || navigator.standalone, apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
function notifyDraw() {
  const on = (set('phone notifications') === 'on' || new URLSearchParams(location.search).has('notify')) && KINDS.some(offered) && (able || (apple && !home));
  if (!on) { $('notify').hidden = $('ntOpen').hidden = true; return; }
  const mins = mins0(set('minutes before jamaat')), ready = able && !(apple && !home), blocked = ready && Notification.permission === 'denied';
  put('ntJ', mins ? `Jamaat, ${mins} minutes before` : 'When Jamaat starts');
  /* the page only invites people; once they have answered, the settings open from the button at the bottom */
  $('notify').hidden = !!mine || blocked; $('ntOpen').hidden = !mine && !blocked;
  put('ntTxt', say || (ready ? 'Be told about Namaz times, Jamaat, announcements and janazah on this phone.' : 'To get notifications on an iPhone, first add this page to your home screen: tap the Share button in Safari\'s bar, then Add to Home Screen. Then open it from there.'));
  put('ntMsg', say || (blocked ? 'Notifications are blocked for this page. You can allow them in your phone\'s settings.' : 'Choose what you would like to be told about.'));
  $('ntPick').hidden = $('ntStop').hidden = !mine || blocked; $('ntBtn').hidden = !ready; $('ntBtn').disabled = $('ntStop').disabled = busyN;
  put('ntBtn', busyN ? 'Please wait' : 'Get notifications');
  for (const i of document.querySelectorAll('#ntPick input')) { i.closest('label').hidden = !offered(i.value); i.checked = !!(mine && mine[i.value]); i.disabled = busyN; }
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
click('mBtn', () => { const h = $('month').hidden = !$('month').hidden; $('mBtn').setAttribute('aria-expanded', !h); $('mBtn').textContent = h ? 'Show the whole month' : 'Hide the month'; });
for (const b of document.querySelectorAll('.pick button')) b.addEventListener('click', () => { which = b.dataset.w; for (const o of document.querySelectorAll('.pick button')) o.setAttribute('aria-pressed', o === b); draw(); });

/* passing the link on: the phone's own share list, or a copied link where there is none */
$('share').addEventListener('click', async () => { const url = new URL('phone.html', location.href).href.split(/[?#]/)[0], b = $('share'), say = t => { b.textContent = t; setTimeout(() => b.textContent = 'Share with others', 4000); };
  if (navigator.share) { try { await navigator.share({title:'Madani Masjid, Wednesbury', text:'Namaz times and announcements from Madani Masjid, Wednesbury', url}); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); say('Link copied'); } catch (e) { say(url.replace('https://', '')); } });

/* adding it to the home screen */
const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iPhone|iPad|iPod/.test(navigator.userAgent); let ask;
if (!app && ios) { $('add').hidden = false; $('addTxt').textContent = 'To keep this on your phone like an app, tap the Share button in Safari\'s bar, then Add to Home Screen.'; }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); if (app) return; ask = e; $('add').hidden = $('addBtn').hidden = false; $('addTxt').textContent = 'Keep the prayer times on your phone like an app.'; });
$('addBtn').addEventListener('click', () => { if (ask) { ask.prompt(); ask = null; $('add').hidden = true; } });

/* private visit count (GoatCounter, no cookies): opened in the browser or from the home screen icon, saved, shared */
if (window.COUNT && location.protocol === 'https:' && location.hostname.endsWith('github.io')) {
  const tell = name => { try { window.goatcounter.count({path:name, title:name, event:true}); } catch (e) {} };
  window.goatcounter = {path:app ? 'Opened from the home screen icon' : 'Opened in a browser', title:'Phone page', referrer:''};
  const c = el('script'); c.async = true; c.src = 'https://gc.zgo.at/count.js'; c.dataset.goatcounter = 'https://' + window.COUNT + '.goatcounter.com/count'; document.head.append(c);
  addEventListener('appinstalled', () => tell('Saved to home screen (Android)')); $('share').addEventListener('click', () => tell('Pressed Share'));
}

P.draw = draw; draw(); P.pull();
setInterval(() => { if (!document.hidden) try { draw(); } catch (e) { console.error(e); } }, 1000);
setInterval(() => { if (!document.hidden) P.pull(); }, 120000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { draw(); P.pull(); } });
if (location.protocol === 'https:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
