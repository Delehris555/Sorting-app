/* Top 10 scores for Santa's Helper, one board per difficulty (Standard, Hardcore, Story).
   Independent of the game: game.js only calls window.SantasScores inside try/catch.
   Saved in this browser's localStorage, so they carry over between plays.

   DEMO = true shows made-up sample rows on a board that is still empty (never saved), so you can see
   the layout. Set it to false once you are playing for real. */
(function () {
  var DEMO = true;
  var KEY = 'santasHelperScores', TAB_KEY = 'santasHelperScoresTab';
  var TABS = [['lives', 'Standard'], ['hardcore', 'Hardcore'], ['story', 'Story']];
  var SAMPLE = {
    lives: [[4210, 10, 1], [3655, 10, 1], [2980, 9, 0], [2410, 8, 0], [1870, 7, 0], [1320, 6, 0], [990, 5, 0], [640, 4, 0], [410, 3, 0], [180, 2, 0]],
    hardcore: [[3980, 10, 1], [2750, 9, 0], [2100, 8, 0], [1500, 7, 0], [980, 6, 0], [640, 5, 0], [330, 4, 0], [150, 3, 0]],
    story: [[2105, 10, 1], [1830, 10, 1], [1210, 10, 1]]
  };

  var data = { lives: [], hardcore: [], story: [] };
  try { var d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d) data = { lives: d.lives || [], hardcore: d.hardcore || [], story: d.story || [] }; } catch (e) { /* ignore */ }
  var tab = 'lives', root = null, fresh = null;
  try { tab = localStorage.getItem(TAB_KEY) || 'lives'; } catch (e) { /* ignore */ }
  if (!data[tab]) tab = 'lives';

  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ } }

  function add(mode, score, level, finished) {
    if (!data[mode] || !(score > 0)) return;
    var entry = { s: Math.floor(score), l: level, f: !!finished, d: Date.now() };
    data[mode].push(entry);
    data[mode].sort(function (a, b) { return b.s - a.s || a.d - b.d; });
    data[mode] = data[mode].slice(0, 10);
    save();
    fresh = data[mode].indexOf(entry) >= 0 ? entry : null;
    tab = mode;
    try { localStorage.setItem(TAB_KEY, tab); } catch (e) { /* ignore */ }
    render();
  }

  function fmtDate(t) {
    var d = new Date(t);
    return isNaN(d) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  }

  function rows() {
    var list = data[tab].map(function (e) { return { s: e.s, l: e.l, f: e.f, d: fmtDate(e.d), e: e }; });
    var sample = false;
    if (!list.length && DEMO) {
      sample = true;
      list = (SAMPLE[tab] || []).map(function (r) { return { s: r[0], l: r[1], f: !!r[2], d: '', e: null }; });
    }
    return { list: list, sample: sample };
  }

  function render() {
    if (!root) return;
    var r = rows(), html = '';
    html += '<div class="sc-wrap"><div class="sc-head"><span>TOP 10</span><span class="sc-note">' + (r.sample ? 'sample' : '') + '</span></div>';
    html += '<div class="sc-tabs" role="tablist">';
    TABS.forEach(function (t) {
      html += '<button type="button" role="tab" class="sc-tab' + (t[0] === tab ? ' on' : '') + '" data-tab="' + t[0] + '" aria-selected="' + (t[0] === tab) + '">' + t[1] + '</button>';
    });
    html += '</div><ol class="sc-list' + (r.sample ? ' sample' : '') + '">';
    for (var i = 0; i < 10; i++) {
      var x = r.list[i];
      if (x) {
        html += '<li class="' + (x.e && x.e === fresh ? 'new' : '') + '"><span class="rk">' + (i + 1) + '</span><span class="pt">' + x.s.toLocaleString() +
          '</span><span class="lv">' + (x.f ? '★ ' : '') + 'Lv ' + x.l + '</span><span class="dt">' + x.d + '</span></li>';
      } else {
        html += '<li class="empty"><span class="rk">' + (i + 1) + '</span><span class="pt">—</span><span class="lv"></span><span class="dt"></span></li>';
      }
    }
    html += '</ol></div>';
    root.innerHTML = html;
    Array.prototype.forEach.call(root.querySelectorAll('.sc-tab'), function (b) {
      b.addEventListener('click', function () {
        tab = b.getAttribute('data-tab'); fresh = null;
        try { localStorage.setItem(TAB_KEY, tab); } catch (e) { /* ignore */ }
        render();
      });
      b.addEventListener('keydown', function (e) { e.stopPropagation(); });   // arrow keys belong to the game
    });
  }

  function mount() {
    root = document.getElementById('scorePanel');
    if (!root) return;
    var css = document.createElement('style');
    css.textContent =
      '#scorePanel{min-height:0}' +
      '.sc-wrap{box-sizing:border-box;height:100%;display:flex;flex-direction:column;background:#10203a;border-radius:14px;padding:7px 8px;color:#cfe3ff;font:11px system-ui,sans-serif;min-height:0}' +
      '.sc-head{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px;font-weight:600;letter-spacing:.04em}' +
      '.sc-note{color:#7f94b8;font-weight:400;font-style:italic}' +
      '.sc-tabs{display:flex;gap:4px;margin-bottom:6px}' +
      '.sc-tab{flex:1;border:0;border-radius:8px;padding:4px 0;background:#16294a;color:#9fb8de;font:600 10px system-ui,sans-serif;cursor:pointer}' +
      '.sc-tab:hover{background:#1d3560}.sc-tab.on{background:#ffd34d;color:#2b2200}' +
      '.sc-list{list-style:none;margin:0;padding:0;flex:1;min-height:0;display:flex;flex-direction:column;justify-content:space-between;overflow:auto}' +
      '.sc-list li{display:grid;grid-template-columns:1.4em 1fr auto;gap:5px;align-items:baseline;padding:0 6px;border-radius:6px;font-variant-numeric:tabular-nums}' +
      '.sc-list li:nth-child(odd){background:#13244080}' +
      '.sc-list .rk{color:#7f94b8}.sc-list .pt{font-weight:700;color:#fff}.sc-list .lv{color:#ffd34d}.sc-list .dt{display:none}' +
      '.sc-list li:nth-child(-n+3) .rk{color:#ffd34d;font-weight:700}' +
      '.sc-list .empty{opacity:.35}.sc-list.sample{opacity:.55;font-style:italic}' +
      '@keyframes scNew{0%,100%{background:#ffd34d55}50%{background:#ffd34d22}}' +
      '.sc-list li.new{animation:scNew 1s ease-in-out infinite;box-shadow:inset 0 0 0 1px #ffd34d}';
    document.head.appendChild(css);
    render();
  }

  window.SantasScores = { add: add };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
