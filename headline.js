/* The "Silent Night" headline: thick red letters with a little depth, set on an upward arch (ARC degrees),
   with snow on the TOP of each letter only. Pure SVG, drawn into #headline.
   Font: "Our Christmas" (DaFont, personal use only), embedded by headline-font.js.
   If anything fails the element just stays empty (or falls back to a heavy system font). */
(function () {
  var TEXT = 'Silent Night';
  var FS = 58;                    // letter size
  var ARC = 180;                  // degrees of arch (was 140)
  var TRACK = 1.16;               // letter spacing
  var DEPTH = 5;                  // layers of "thickness" behind the letters
  var SNOW = 6;                   // snow depth on top of a letter
  var FAMILY = '"SantasHeadline","Arial Black","Segoe UI Black",Impact,sans-serif';
  var NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function build(host) {
    var chars = TEXT.split(''), i;
    // measure every letter (advance width and the height of its ink) with the real font
    var c2 = document.createElement('canvas').getContext('2d');
    c2.font = '400 ' + FS + 'px ' + FAMILY;
    var m = chars.map(function (c) {
      var t = c2.measureText(c);
      return { c: c, w: (c === ' ' ? FS * 0.3 : t.width) * TRACK, asc: t.actualBoundingBoxAscent || FS * 0.7, inkW: t.width };
    });
    var total = 0;
    m.forEach(function (g) { total += g.w; });
    var arc = ARC * Math.PI / 180, R = total / arc;           // the radius that gives exactly that arch
    var maxAsc = 0;
    m.forEach(function (g) { if (g.asc > maxAsc) maxAsc = g.asc; });
    var xr = R + maxAsc + 14, minX = -xr, maxX = xr;
    var top = -R - maxAsc - SNOW - 8;
    var bottom = Math.max(-Math.cos(arc / 2) * R, 0) + FS * 0.35 + DEPTH + 6;
    var vb = [minX, top, maxX - minX, bottom - top];
    var svg = el('svg', { viewBox: vb.join(' '), role: 'img', 'aria-label': TEXT, class: 'hl' }, host);
    var defs = el('defs', {}, svg);

    // snow: the top edge of a letter (what is not covered by a copy of the letter pushed down), roughened into drifts.
    // The filter runs in each letter's own (rotated) space, and is then clipped to the top few pixels of that letter.
    var f = el('filter', { id: 'hlSnow', x: '-20%', y: '-20%', width: '140%', height: '140%' }, defs);
    el('feOffset', { 'in': 'SourceAlpha', dx: 0, dy: SNOW, result: 'dn' }, f);
    el('feComposite', { 'in': 'SourceAlpha', in2: 'dn', operator: 'out', result: 'band' }, f);
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.06, numOctaves: 2, seed: 5, result: 'n' }, f);
    el('feDisplacementMap', { 'in': 'band', in2: 'n', scale: 5, xChannelSelector: 'R', yChannelSelector: 'G', result: 'wob' }, f);
    el('feGaussianBlur', { 'in': 'wob', stdDeviation: 0.7, result: 'soft' }, f);
    el('feFlood', { 'flood-color': '#ffffff', result: 'white' }, f);
    el('feComposite', { 'in': 'white', in2: 'soft', operator: 'in', result: 'snow' }, f);
    el('feOffset', { 'in': 'soft', dx: 0, dy: 2, result: 'softLow' }, f);
    el('feFlood', { 'flood-color': '#a7c6e0', result: 'blue' }, f);
    el('feComposite', { 'in': 'blue', in2: 'softLow', operator: 'in', result: 'shade' }, f);
    var mg = el('feMerge', {}, f);
    ['shade', 'snow'].forEach(function (n) { el('feMergeNode', { 'in': n }, mg); });   // the snow only, not the letter

    var common = { 'font-family': FAMILY, 'font-weight': 400, 'font-size': FS, 'text-anchor': 'middle', x: 0, y: 0 };
    function copy(obj) { var o = {}, k; for (k in common) o[k] = common[k]; for (k in obj) o[k] = obj[k]; return o; }

    // lay the letters out along the arch
    var placed = [], s = 0;
    m.forEach(function (g, idx) {
      var mid = s + g.w / 2, th = mid / R - arc / 2;           // angle from straight up
      s += g.w;
      if (g.c === ' ') return;
      var x = Math.sin(th) * R, y = -Math.cos(th) * R;
      placed.push({ g: g, idx: idx, tf: 'translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ') rotate(' + (th * 180 / Math.PI).toFixed(2) + ')' });
    });

    // thickness: darker copies of the whole word pushed down and to the right (same direction for every letter)
    for (i = DEPTH; i >= 1; i--) {
      var col = i > 3 ? '#5e0b10' : '#7d0f16';
      var layer = el('g', { transform: 'translate(' + (i * 0.55).toFixed(2) + ' ' + (i * 0.95).toFixed(2) + ')' }, svg);
      placed.forEach(function (p) {
        var lg = el('g', { transform: p.tf }, layer);
        var t = el('text', copy({ fill: col, stroke: col, 'stroke-width': 2.4, 'stroke-linejoin': 'round' }), lg);
        t.textContent = p.g.c;
      });
    }
    // the red faces, each with its snow cap on top
    placed.forEach(function (p) {
      var lg = el('g', { transform: p.tf }, svg);
      var t = el('text', copy({ fill: '#dc2430', stroke: '#b3151f', 'stroke-width': 2.4, 'stroke-linejoin': 'round' }), lg);
      t.textContent = p.g.c;
      var id = 'hlClip' + p.idx, half = p.g.inkW / 2 + 8;
      var cp = el('clipPath', { id: id, clipPathUnits: 'userSpaceOnUse' }, defs);
      el('rect', { x: -half, y: -(p.g.asc + 6), width: half * 2, height: SNOW + 7 }, cp);      // the top of this letter only
      var sn = el('text', copy({ fill: '#ffffff', stroke: '#ffffff', 'stroke-width': 2.4, filter: 'url(#hlSnow)', 'clip-path': 'url(#' + id + ')' }), lg);
      sn.textContent = p.g.c;
    });
  }

  function mount() {
    var host = document.getElementById('headline');
    if (!host) return;
    var done = false;
    function go() { if (done) return; done = true; try { build(host); } catch (e) { /* the page works without it */ } }
    try {
      if (window.FontFace && window.SantasHeadlineFont) {
        var ff = new FontFace('SantasHeadline', 'url(' + window.SantasHeadlineFont + ')');
        ff.load().then(function () { document.fonts.add(ff); go(); }, go);
        setTimeout(go, 2500);
      } else go();
    } catch (e) { go(); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
