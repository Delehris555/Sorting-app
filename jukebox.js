/* Jukebox for Santa's Helper: the top half of a 1940s jukebox, drawn wide (400 x 140), below the achievements.
   Each song is one of the 36 red buttons on the two side towers. Optional file: if it fails,
   nothing else is affected.

   Available once the Jukebox achievement is earned. It plays only the songs unlocked in the CURRENT run
   (game.js exposes them through window.SantasGame.status()). With achievements in preview mode every song
   is enabled so the artwork can be tried out. */
(function () {
  var SVGNS = 'http://www.w3.org/2000/svg';
  var root = null, btns = [], songs = [], titleEl = null, hover = null, lastKey = '';

  function el(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function build(host) {
    songs = (window.SantasSongs || []).slice(0, 36);
    // drawn at 400 x 162 and stretched to 2x wide and 1.5x high; lettering and the mistletoe are kept undistorted
    var root = el('svg', { viewBox: '0 0 800 243', preserveAspectRatio: 'xMidYMax meet', class: 'jb' }, host);
    var svg = el('g', { transform: 'translate(0 33) scale(2 1.5)' }, root);
    var defs = el('defs', {}, svg);
    function grad(id, stops, vertical) {
      var g = el('linearGradient', { id: id, x1: 0, x2: vertical ? 0 : 1, y1: 0, y2: vertical ? 1 : 0 }, defs);
      stops.forEach(function (s) { el('stop', { offset: s[0], 'stop-color': s[1] }, g); });
    }
    grad('jbWoodV', [['0', '#b07a42'], ['.5', '#8a5a2b'], ['1', '#6a4120']], true);
    grad('jbWoodD', [['0', '#7b4c25'], ['1', '#4e2e14']], true);
    grad('jbGreen', [['0', '#2f9e5b'], ['.5', '#1f7a45'], ['1', '#16613a']], false);
    grad('jbGlass', [['0', '#ffffff'], ['1', '#e4e6dc']], true);
    grad('jbChrome', [['0', '#ffffff'], ['.5', '#aeb4bd'], ['1', '#eceef2']], true);
    // wood grain: a tile of wavy dark lines over the wood gradient
    function grain(id, base, line) {
      var p = el('pattern', { id: id, width: 46, height: 7, patternUnits: 'userSpaceOnUse' }, defs);
      el('rect', { width: 46, height: 7, fill: base }, p);
      el('path', { d: 'M0 1.6 Q11 -0.4 23 1.6 T46 1.6 M0 4.9 Q11 6.9 23 4.9 T46 4.9', fill: 'none', stroke: line, 'stroke-width': .7, opacity: .55 }, p);
      el('path', { d: 'M8 3.2 Q14 2.4 20 3.2', fill: 'none', stroke: line, 'stroke-width': .5, opacity: .4 }, p);
    }
    grain('jbGrainL', '#a8743d', '#5a3716');
    grain('jbGrainD', '#74461f', '#341d0a');

    // arched cabinet: wooden outline, then green, then a thin white line
    el('path', { d: 'M2 140 V72 A198 68 0 0 1 398 72 V140Z', fill: 'url(#jbGrainL)', stroke: '#4a2a10', 'stroke-width': 1.6 }, svg);
    el('path', { d: 'M2 140 V72 A198 68 0 0 1 398 72 V140Z', fill: 'url(#jbWoodV)', opacity: .35 }, svg);
    el('path', { d: 'M17 140 V72 A183 56 0 0 1 383 72 V140Z', fill: 'url(#jbGreen)', stroke: '#0f4727', 'stroke-width': 1 }, svg);
    el('path', { d: 'M23 140 V72 A177 51 0 0 1 377 72 V140Z', fill: 'none', stroke: '#ffffff', 'stroke-width': 1.6, opacity: .9 }, svg);
    el('path', { d: 'M30 140 V72 A170 49 0 0 1 370 72 V140Z', fill: 'url(#jbGrainD)', stroke: '#2a1507', 'stroke-width': 1 }, svg);
    // glowing white grille with fan lines
    el('path', { d: 'M40 90 V72 A160 45 0 0 1 360 72 V90Z', fill: 'url(#jbGlass)' }, svg);
    for (var i = 1; i < 12; i++) {
      var a = Math.PI * i / 12;
      el('line', { x1: 200, y1: 90, x2: (200 - 160 * Math.cos(a)).toFixed(1), y2: (72 - 45 * Math.sin(a)).toFixed(1), stroke: i % 2 ? '#c9473f' : '#2a8a52', 'stroke-width': .9, opacity: .75 }, svg);
    }
    el('line', { x1: 200, y1: 90, x2: 200, y2: 27, stroke: '#a93a33', 'stroke-width': 1.8 }, svg);

    // selection window in a wooden frame
    el('rect', { x: 126, y: 60, width: 148, height: 34, rx: 4, fill: 'url(#jbGrainL)', stroke: '#3e230c', 'stroke-width': 1.1 }, svg);
    el('rect', { x: 133, y: 65, width: 134, height: 16, rx: 2, fill: '#14210f', stroke: '#ffffff', 'stroke-width': 1 }, svg);
    titleEl = el('text', { x: 400, y: 147.3, 'text-anchor': 'middle', 'font-family': 'Courier New,monospace', 'font-size': 13.5, 'font-weight': 700, fill: '#ffffff', 'pointer-events': 'none' }, root);
    for (i = 0; i < 7; i++) el('rect', { x: 133 + i * 19.6, y: 85, width: 15, height: 4, rx: 1, fill: i % 2 ? '#d42a3a' : '#ffffff' }, svg);
    // green lower panel: white U, red diamond, white gem
    el('rect', { x: 100, y: 96, width: 200, height: 44, fill: '#1f7a45' }, svg);
    el('path', { d: 'M118 140 V106 H146 V123 Q200 137 254 123 V106 H282 V140Z', fill: '#fbfbf7', stroke: '#9a6a36', 'stroke-width': 1.6 }, svg);
    el('path', { d: 'M162 106 H238 L226 130 H174Z', fill: '#d42a3a', stroke: '#ffffff', 'stroke-width': 1.2 }, svg);
    el('ellipse', { cx: 200, cy: 122, rx: 5, ry: 6, fill: '#ffffff', stroke: '#d42a3a', 'stroke-width': 1.2 }, svg);

    // two wooden towers; the song buttons are the red lamps inside
    [[4, 0], [306, 18]].forEach(function (t) {
      var x0 = t[0], first = t[1];
      el('rect', { x: x0, y: 56, width: 90, height: 84, rx: 3, fill: 'url(#jbGrainL)', stroke: '#3e230c', 'stroke-width': 1 }, svg);
      el('rect', { x: x0 + 3, y: 60, width: 84, height: 76, rx: 2, fill: '#1a5c36', stroke: '#ffffff', 'stroke-width': .8 }, svg);
      for (var r = 0; r < 6; r++) for (var c = 0; c < 3; c++) {
        var idx = first + r * 3 + c;
        var bx = x0 + 6 + c * 27.5, by = 62 + r * 12.3;
        var b = el('rect', { x: bx, y: by, width: 25, height: 9.6, rx: 1.8, class: 'jb-btn', 'data-i': idx }, svg);
        b.setAttribute('tabindex', '-1');
        btns[idx] = b;
        el('line', { x1: bx - 1, y1: by + 11, x2: bx + 26, y2: by + 11, stroke: '#ffffff', 'stroke-width': 1, opacity: .85, 'pointer-events': 'none' }, svg);
        (function (i2, b2) {
          b2.addEventListener('click', function () { choose(i2); });
          b2.addEventListener('mouseenter', function () { hover = i2; refreshTitle(); });
          b2.addEventListener('mouseleave', function () { hover = null; refreshTitle(); });
        })(idx, b);
      }
    });

    mistletoe(root);
  }

  // A sprig of mistletoe on top: two leafy sprays, white berries and a red bow
  function mistletoe(svg) {
    var g = el('g', { 'pointer-events': 'none', transform: 'translate(400 33) scale(1.5) translate(-200 0)' }, svg);
    function leaf(x, y, rot, len) {
      var l = el('path', { d: 'M0 0 Q' + (len * 0.45) + ' -' + (len * 0.42) + ' ' + len + ' 0 Q' + (len * 0.45) + ' ' + (len * 0.42) + ' 0 0Z', fill: '#2e9e55', stroke: '#17653a', 'stroke-width': .8,
        transform: 'translate(' + x + ' ' + y + ') rotate(' + rot + ')' }, g);
      el('path', { d: 'M0 0 L' + (len * 0.9) + ' 0', stroke: '#17653a', 'stroke-width': .6, transform: 'translate(' + x + ' ' + y + ') rotate(' + rot + ')' }, g);
      return l;
    }
    // stems
    [['M200 6 Q186 -2 168 -8'], ['M200 6 Q214 -2 232 -8'], ['M200 6 Q200 -6 200 -16']].forEach(function (s) {
      el('path', { d: s[0], fill: 'none', stroke: '#17653a', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, g);
    });
    // leaves along each stem: [x, y, rotation, length]
    [[168, -8, 195, 17], [176, -6, 235, 15], [184, -2, 160, 16], [190, 0, 205, 14], [168, -8, 150, 15],
     [232, -8, -15, 17], [224, -6, -55, 15], [216, -2, 20, 16], [210, 0, -25, 14], [232, -8, 30, 15],
     [200, -16, -90, 15], [200, -12, -125, 14], [200, -12, -55, 14]].forEach(function (L) { leaf(L[0], L[1], L[2], L[3]); });
    // white berries
    [[196, 0], [204, 0], [200, -4], [180, -4], [186, -1], [220, -4], [214, -1], [200, -20]].forEach(function (p) {
      el('circle', { cx: p[0], cy: p[1], r: 3, fill: '#ffffff', stroke: '#c9d3c4', 'stroke-width': .8 }, g);
      el('circle', { cx: p[0] - 0.9, cy: p[1] - 0.9, r: .8, fill: '#ffffff' }, g);
    });
    // red bow tied round the stems
    el('path', { d: 'M200 5 Q188 -2 186 6 Q188 13 200 8Z', fill: '#d42a3a', stroke: '#8f1420', 'stroke-width': .8 }, g);
    el('path', { d: 'M200 5 Q212 -2 214 6 Q212 13 200 8Z', fill: '#d42a3a', stroke: '#8f1420', 'stroke-width': .8 }, g);
    el('path', { d: 'M199 8 L193 18 L198 16 L200 20Z M201 8 L207 18 L202 16 L200 20Z', fill: '#b5202e', stroke: '#8f1420', 'stroke-width': .6 }, g);
    el('circle', { cx: 200, cy: 6.5, r: 2.8, fill: '#e8404f', stroke: '#8f1420', 'stroke-width': .8 }, g);
  }

  function enabledIds() {
    var A = window.SantasAch, G = window.SantasGame;
    if (!A || !A.has('jukebox')) return null;                       // not earned yet
    if (A.previewAll || !G) return songs.map(function (s) { return s.id; });
    try { return G.status().ids; } catch (e) { return []; }
  }
  function currentId() {
    try { var c = window.SantasMusic && window.SantasMusic.current(); return c ? c.id : null; } catch (e) { return null; }
  }

  function short(t) { return t.length > 30 ? t.slice(0, 29) + '…' : t; }
  function refreshTitle() {
    if (!titleEl) return;
    var ids = enabledIds(), txt;
    if (!ids) txt = 'LOCKED';
    else if (hover != null && songs[hover]) txt = ids.indexOf(songs[hover].id) >= 0 ? short(songs[hover].title) : '--- locked ---';
    else {
      var cur = currentId(), s = songs.filter(function (x) { return x.id === cur; })[0];
      txt = s ? '♪ ' + short(s.title) : 'PICK A SONG';
    }
    titleEl.textContent = txt;
  }

  function refresh() {
    if (!root) return;
    var ids = enabledIds(), cur = currentId();
    var key = (ids ? ids.join(',') : 'x') + '|' + cur + '|' + hover;
    if (key === lastKey) return;
    lastKey = key;
    root.classList.toggle('jb-locked', !ids);
    btns.forEach(function (b, i) {
      var s = songs[i], on = !!(ids && s && ids.indexOf(s.id) >= 0);
      b.setAttribute('class', 'jb-btn' + (on ? ' on' : '') + (on && s.id === cur ? ' cur' : ''));
      b.setAttribute('aria-label', s ? s.title : '');
      var t = b.querySelector('title'); if (t) b.removeChild(t);
      if (s) { t = document.createElementNS(SVGNS, 'title'); t.textContent = on ? s.title + ' (' + s.artist + ')' : 'Locked'; b.appendChild(t); }
    });
    refreshTitle();
  }

  function choose(i) {
    var ids = enabledIds(), s = songs[i];
    if (!ids || !s || ids.indexOf(s.id) < 0) return;
    try {
      if (window.SantasGame && window.SantasGame.pick) window.SantasGame.pick(s.id);
      else if (window.SantasMusic) { window.SantasMusic.ensure(); window.SantasMusic.play(s.id); }
    } catch (e) { /* ignore */ }
    lastKey = ''; refresh();
  }

  function mount() {
    var host = document.getElementById('jukePanel');
    if (!host) return;
    root = host;
    var css = document.createElement('style');
    css.textContent =
      '#jukePanel{box-sizing:border-box;padding-top:4px}.jb{width:100%;height:100%;display:block}' +
      '.jb-btn{fill:#3b0d12;stroke:#1d0608;stroke-width:.8}' +
      '.jb-btn.on{fill:#e8303f;stroke:#ffb0b0;cursor:pointer;filter:drop-shadow(0 0 2px #ff5b5b)}' +
      '.jb-btn.on:hover{fill:#ff6a74}' +
      '@keyframes jbCur{0%,100%{fill:#ffe45c}50%{fill:#ffa51f}}' +
      '.jb-btn.cur{fill:#ffe45c;animation:jbCur 1s ease-in-out infinite}' +
      '.jb-locked .jb{filter:grayscale(.85) brightness(.5)}';
    document.head.appendChild(css);
    build(host);
    refresh();
    setInterval(function () { try { refresh(); } catch (e) { /* ignore */ } }, 300);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
