/* Help for older TV browsers (made before late 2022). Newer ones skip all of this. Plain old JavaScript on purpose. */
(function () {
  if (!Object.fromEntries) Object.fromEntries = function (it) { var o = {}; Array.from(it).forEach(function (p) { o[p[0]] = p[1]; }); return o; };
  if (!Array.prototype.flatMap) Array.prototype.flatMap = function (f) { return Array.prototype.concat.apply([], this.map(f)); };
  if (!String.prototype.padStart) String.prototype.padStart = function (n, c) { var s = String(this); while (s.length < n) s = (c || ' ') + s; return s; };
  if (!Element.prototype.append) Element.prototype.append = function () { for (var i = 0; i < arguments.length; i++) this.appendChild(typeof arguments[i] === 'object' ? arguments[i] : document.createTextNode(arguments[i])); };
  if (window.CSS && CSS.supports && CSS.supports('width', '1cqw') && CSS.supports('width', 'min(1px,2px)')) return;

  var link = document.querySelector('link[href="style.css"]'), times = document.getElementById('times'), stage = document.getElementById('stage');
  var css = '', out = null, last = '', gapSel = '';

  /* gaps between items in a row or column, for browsers that only know them in grids */
  var t = document.createElement('div'); t.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute'; t.appendChild(document.createElement('div')); t.appendChild(document.createElement('div'));
  document.body.appendChild(t); var needGap = t.scrollHeight !== 1; document.body.removeChild(t);
  function gaps() {
    var L = document.querySelectorAll(gapSel), i, j;
    for (i = 0; i < L.length; i++) { var cs = getComputedStyle(L[i]); if (!/flex/.test(cs.display)) { clear(L[i]); continue; }
      var col = /column/.test(cs.flexDirection), g = parseFloat(col ? cs.rowGap || cs.gridRowGap : cs.columnGap || cs.gridColumnGap) || 0, side = (col ? 'marginTop' : 'marginLeft'), first = true, K = L[i].children;
      clear(L[i]);
      for (j = 0; j < K.length; j++) { var k = getComputedStyle(K[j]); if (k.display === 'none' || k.position === 'absolute') continue; if (!first && g && !(parseFloat(k[side]) > 150)) {      /* a very wide margin is one that pushes the item to the far side */
        K[j].style[side] = (parseFloat(k[side]) || 0) + g + 'px'; K[j].mmGap = side; } first = false; } }
  }
  function clear(e) { for (var j = 0; j < e.children.length; j++) { var k = e.children[j]; if (k.mmGap) { k.style[k.mmGap] = ''; k.mmGap = ''; } } }

  /* sizes that depend on the prayer-times area: work them out here and hand the browser plain pixels */
  function px(v, W, H, len) { v = v.replace(/calc/g, '').replace(/var\(--len\)/g, len).replace(/([\d.]+)cqw/g, function (m, n) { return n * W / 100; }).replace(/([\d.]+)cqh/g, function (m, n) { return n * H / 100; }).replace(/px/g, '');
    return /^[\d.\s()*\/+\-]+$/.test(v) ? Function('return ' + v)() : 0; }
  function size() {
    if (!css) return;
    var W = times.clientWidth, H = times.clientHeight, len = getComputedStyle(times).getPropertyValue('--len').trim() || getComputedStyle(stage).getPropertyValue('--len').trim() || '4', now = [W, H, len].join();
    if (now === last || !W) return; last = now;
    var s = css.replace(/([:,(\s])min\(((?:[^()]|\((?:[^()]|\([^()]*\))*\))*)\)/g, function (m, a, args) { var p = [], d = 0, c = ''; for (var i = 0; i < args.length; i++) { var x = args[i]; if (x === '(') d++; if (x === ')') d--; if (x === ',' && !d) { p.push(c); c = ''; } else c += x; } p.push(c);
      return a + Math.min.apply(null, p.map(function (v) { return px(v, W, H, len); })).toFixed(2) + 'px'; })
      .replace(/([\d.]+)cqw/g, function (m, n) { return (n * W / 100).toFixed(2) + 'px'; }).replace(/([\d.]+)cqh/g, function (m, n) { return (n * H / 100).toFixed(2) + 'px'; });
    if (!out) { out = document.createElement('style'); document.head.appendChild(out); }
    out.textContent = s; link.disabled = true;
  }
  var busy = 0;
  function all() { busy = 0; size(); if (needGap && gapSel) { gaps(); seen.takeRecords(); } }
  function soon() { if (!busy) busy = setTimeout(all, 30); }
  var seen = new MutationObserver(soon);
  var x = new XMLHttpRequest(); x.open('GET', 'style.css'); x.onload = function () { css = x.responseText.replace(/\/\*[\s\S]*?\*\//g, '');
    var m, re = /([^{}]+)\{([^{}]*)\}/g, S = []; while (m = re.exec(css)) if (/gap:/.test(m[2]) && m[1].indexOf('@') < 0) S.push(m[1].trim().replace(/::?(before|after)/g, '')); gapSel = S.join(',');
    seen.observe(stage, {subtree:true, childList:true, attributes:true, attributeFilter:['class']}); all(); setTimeout(all, 500); if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon); };
  x.send(); setInterval(size, 1000); addEventListener('resize', soon);
})();
