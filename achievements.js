/* Achievements for Santa's Helper. Independent of the game: if this file fails, the game still runs
   (game.js only calls window.SantasAch inside try/catch).

   Progress is kept in this browser's localStorage and carries over between plays.
   PREVIEW_ALL = true shows every achievement as unlocked WITHOUT saving anything,
   so you can look at the artwork. Set it to false to play for real. */
(function () {
  var PREVIEW_ALL = false;
  var KEY = 'santasHelperAch', SONGS_KEY = 'santasHelperSongs';

  function star(cx, cy, ro, ri, pts) {
    var p = [];
    for (var i = 0; i < pts * 2; i++) {
      var r = i % 2 ? ri : ro, a = -Math.PI / 2 + i * Math.PI / pts;
      p.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1));
    }
    return p.join(' ');
  }
  function starSvg(r, label) {
    return '<polygon points="' + star(32, 33, r, r * 0.45, 5) + '" fill="#ffd34d" stroke="#b8860b" stroke-width="2" stroke-linejoin="round"/>' +
      '<polygon points="' + star(32, 33, r * 0.55, r * 0.25, 5) + '" fill="#fff0a8" opacity=".7"/>';
  }

  var ART = {
    star_s: starSvg(13),
    star_m: starSvg(21),
    star_l: starSvg(30),
    tree:
      '<rect x="28" y="50" width="8" height="9" fill="#7a4a24"/>' +
      '<polygon points="32,12 46,30 18,30" fill="#2e9b57"/><polygon points="32,22 50,42 14,42" fill="#2a8c4f"/><polygon points="32,32 54,54 10,54" fill="#237a44"/>' +
      '<polygon points="' + star(32, 10, 6, 2.7, 5) + '" fill="#ffd34d"/>' +
      '<circle cx="27" cy="28" r="2.4" fill="#ff4d4d"/><circle cx="38" cy="38" r="2.6" fill="#4da6ff"/><circle cx="24" cy="44" r="2.6" fill="#ffd34d"/>' +
      '<circle cx="40" cy="48" r="2.6" fill="#ff7ad9"/><circle cx="32" cy="45" r="2.2" fill="#fff"/><circle cx="33" cy="21" r="2.2" fill="#ffa64d"/>',
    snowman:
      '<circle cx="32" cy="46" r="14" fill="#f4f8ff" stroke="#9db4d3" stroke-width="1.5"/><circle cx="32" cy="27" r="10.5" fill="#f4f8ff" stroke="#9db4d3" stroke-width="1.5"/>' +
      '<rect x="22" y="12" width="20" height="3" rx="1" fill="#222"/><rect x="25" y="3" width="14" height="10" fill="#2b2b3a"/>' +
      '<circle cx="28" cy="25" r="1.5" fill="#222"/><circle cx="36" cy="25" r="1.5" fill="#222"/>' +
      '<polygon points="32,28 44,31 32,32" fill="#ff8c1a"/>' +
      '<path d="M22 35 Q32 41 42 35" fill="none" stroke="#d93b3b" stroke-width="4" stroke-linecap="round"/>' +
      '<circle cx="32" cy="46" r="1.6" fill="#222"/><circle cx="32" cy="52" r="1.6" fill="#222"/>' +
      '<path d="M19 42 L8 34 M45 42 L56 34" stroke="#7a4a24" stroke-width="2.5" stroke-linecap="round"/>',
    santa:
      '<circle cx="32" cy="34" r="14" fill="#f6c9a6"/>' +
      '<path d="M16 36 Q18 58 32 60 Q46 58 48 36 Q40 42 32 42 Q24 42 16 36Z" fill="#fff"/>' +
      '<path d="M17 30 Q18 8 36 8 Q46 10 47 30Z" fill="#d62a2a"/><rect x="14" y="26" width="36" height="8" rx="4" fill="#fff"/>' +
      '<circle cx="38" cy="7" r="5" fill="#fff"/>' +
      '<circle cx="26" cy="36" r="2" fill="#222"/><circle cx="38" cy="36" r="2" fill="#222"/>' +
      '<circle cx="32" cy="41" r="3.4" fill="#e89a8a"/><path d="M27 47 Q32 50 37 47" fill="none" stroke="#b5483a" stroke-width="1.6" stroke-linecap="round"/>',
    rudolph:
      '<path d="M20 6 L20 20 M20 12 L12 8 M20 16 L10 16 M44 6 L44 20 M44 12 L52 8 M44 16 L54 16" stroke="#e8d3a8" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<path d="M18 20 Q32 14 46 20 Q50 34 42 48 Q32 58 22 48 Q14 34 18 20Z" fill="#8a5a33"/>' +
      '<ellipse cx="14" cy="22" rx="5" ry="3" fill="#8a5a33" transform="rotate(-25 14 22)"/><ellipse cx="50" cy="22" rx="5" ry="3" fill="#8a5a33" transform="rotate(25 50 22)"/>' +
      '<circle cx="26" cy="32" r="2.4" fill="#fff"/><circle cx="38" cy="32" r="2.4" fill="#fff"/><circle cx="26.5" cy="32.5" r="1.2" fill="#222"/><circle cx="38.5" cy="32.5" r="1.2" fill="#222"/>' +
      '<ellipse cx="32" cy="46" rx="9" ry="6" fill="#b88458"/><circle cx="32" cy="44" r="5" fill="#ff2d2d"/><circle cx="30.5" cy="42.5" r="1.5" fill="#ff9a9a"/>',
    glowstar:
      '<defs><radialGradient id="gsg"><stop offset="0" stop-color="#fff6b0" stop-opacity=".95"/><stop offset=".5" stop-color="#ffd34d" stop-opacity=".45"/><stop offset="1" stop-color="#ffd34d" stop-opacity="0"/></radialGradient></defs>' +
      '<circle cx="32" cy="33" r="31" fill="url(#gsg)" class="pulse"/>' +
      '<polygon points="' + star(32, 33, 20, 9, 5) + '" fill="#ffe36b" stroke="#fff6c4" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M32 4 V10 M32 56 V62 M3 33 H9 M55 33 H61 M12 13 L16 17 M52 13 L48 17" stroke="#fff6c4" stroke-width="2" stroke-linecap="round"/>',
    house:
      '<rect x="40" y="10" width="7" height="16" fill="#9c4a3a"/><rect x="38" y="8" width="11" height="4" fill="#7e382b"/>' +
      '<rect x="12" y="28" width="40" height="28" fill="#c98a52" stroke="#7a4a24" stroke-width="2"/>' +
      '<polygon points="7,30 32,8 57,30" fill="#b53a3a" stroke="#7e2323" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M10 30 L32 11 L54 30 Q48 33 44 30 Q40 33 36 30 Q32 33 28 30 Q24 33 20 30 Q16 33 10 30Z" fill="#fff" opacity=".95"/>' +
      '<rect x="18" y="37" width="11" height="11" fill="#ffe27a" stroke="#7a4a24" stroke-width="1.6"/><path d="M23.5 37 V48 M18 42.5 H29" stroke="#7a4a24" stroke-width="1.2"/>' +
      '<rect x="36" y="38" width="10" height="18" fill="#6d3f1f"/><circle cx="43" cy="48" r="1" fill="#ffd34d"/>',
    evil:
      '<defs><filter id="eg" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter></defs>' +
      '<circle cx="32" cy="34" r="14" fill="#d9a98a"/>' +
      '<path d="M16 36 Q18 58 32 60 Q46 58 48 36 Q40 42 32 42 Q24 42 16 36Z" fill="#e8e8ee"/>' +
      '<path d="M17 30 Q18 8 36 8 Q46 10 47 30Z" fill="#8f1414"/><rect x="14" y="26" width="36" height="8" rx="4" fill="#e8e8ee"/><circle cx="38" cy="7" r="5" fill="#e8e8ee"/>' +
      '<path d="M20 30 L30 35 M44 30 L34 35" stroke="#2a0a0a" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="26" cy="38" r="4.5" fill="#ff1a1a" filter="url(#eg)" class="pulse"/><circle cx="38" cy="38" r="4.5" fill="#ff1a1a" filter="url(#eg)" class="pulse"/>' +
      '<circle cx="26" cy="38" r="2.2" fill="#ff5a3a"/><circle cx="38" cy="38" r="2.2" fill="#ff5a3a"/>' +
      '<path d="M22 46 Q32 56 42 46 Q32 50 22 46Z" fill="#2a0a0a"/><path d="M25 47.5 L26.5 50 L28 48.5 M36 48.5 L37.5 50 L39 47.5" fill="#fff" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>',
    jukebox:
      '<path d="M12 58 V26 Q12 6 32 6 Q52 6 52 26 V58Z" fill="#a4552b" stroke="#5d2f15" stroke-width="2"/>' +
      '<path d="M18 56 V27 Q18 12 32 12 Q46 12 46 27 V56Z" fill="#2b1a2e"/>' +
      '<path d="M21 28 Q21 16 32 16 Q43 16 43 28Z" fill="#ffb347" opacity=".9"/><path d="M24 28 Q24 20 32 20 Q40 20 40 28Z" fill="#ff7a59"/>' +
      '<rect x="21" y="32" width="22" height="9" rx="2" fill="#ffd34d"/><circle cx="26" cy="36.5" r="2" fill="#5d2f15"/><circle cx="32" cy="36.5" r="2" fill="#5d2f15"/><circle cx="38" cy="36.5" r="2" fill="#5d2f15"/>' +
      '<rect x="22" y="46" width="20" height="6" rx="2" fill="#4fd1c5"/>' +
      '<path d="M53 14 V4 L60 2 V12" fill="none" stroke="#fff" stroke-width="2"/><circle cx="51" cy="14" r="2.4" fill="#fff"/><circle cx="58" cy="12" r="2.4" fill="#fff"/>',
    skill:
      '<rect x="3" y="20" width="58" height="26" rx="5" fill="#16091f" stroke="#ff3dbd" stroke-width="2.5" class="neon"/>' +
      '<rect x="6.5" y="23.5" width="51" height="19" rx="3" fill="none" stroke="#35e0ff" stroke-width="1.2" class="neon2"/>' +
      '<text x="32" y="38" text-anchor="middle" font-family="Impact,Arial Black,sans-serif" font-weight="900" font-size="12.5" fill="#fff35c" class="neontext" stroke="#ff9d00" stroke-width=".5" textLength="46" lengthAdjust="spacingAndGlyphs">SKILLLL</text>' +
      '<path d="M10 14 L13 18 M54 14 L51 18 M32 10 V16 M10 52 L13 48 M54 52 L51 48" stroke="#ff3dbd" stroke-width="2" stroke-linecap="round" class="neon"/>'
  };

  var LIST = [
    { id: 'star_s', name: 'Little Star',      desc: 'Finish the game in story mode.' },
    { id: 'star_m', name: 'Bright Star',      desc: 'Finish the game in standard mode (3 lives).' },
    { id: 'star_l', name: 'Great Star',       desc: 'Finish the game in hardcore mode.' },
    { id: 'tree',   name: 'Fully Decorated',  desc: 'Standard mode: collect every collectable and finish the game.' },
    { id: 'snowman',name: 'Nothing to See',   desc: 'Standard mode: collect none of the collectables and finish the game.' },
    { id: 'santa',  name: 'Santa\'s Pick',    desc: 'Hardcore mode: collect every collectable and finish the game.' },
    { id: 'rudolph',name: 'Red-Nosed Purist', desc: 'Hardcore mode: collect none of the collectables and finish the game.' },
    { id: 'glowstar', name: 'Top of the Tree',desc: 'Earn the star for the top of the tree.' },
    { id: 'house',  name: 'Home at Last',     desc: 'Unlock the house animation.' },
    { id: 'evil',   name: 'Naughty List',     desc: 'Get taken out by a Santa.' },
    { id: 'jukebox',name: 'Jukebox',          desc: 'Unlock every song (over several runs). Opens the jukebox.' },
    { id: 'skill',  name: 'SKILLLL',          desc: 'Finish standard mode without losing a life.' }
  ];

  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
  var panel = null, tip = null;

  function has(id) { return PREVIEW_ALL || !!saved[id]; }

  function render() {
    if (!panel) return;
    var grid = panel.querySelector('.ach-grid');
    var n = 0;
    grid.innerHTML = '';
    LIST.forEach(function (a) {
      var on = has(a.id); if (on) n++;
      var d = document.createElement('div');
      d.className = 'ach ' + (on ? 'on' : 'off') + ' a-' + a.id;
      d.setAttribute('data-id', a.id);
      d.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true">' + ART[a.id] + '</svg>';
      d.title = (on ? a.name + ' - ' : '??? - ') + a.desc;
      d.setAttribute('aria-label', d.title);
      d.addEventListener('mouseenter', function () { tip.textContent = on ? a.name + ': ' + a.desc : '??? ' + a.desc; });
      d.addEventListener('mouseleave', function () { tip.textContent = ''; });
      grid.appendChild(d);
    });
    panel.querySelector('.ach-count').textContent = n + ' / ' + LIST.length;
  }

  function mount(el) {
    if (!el) return;
    panel = el;
    var css = document.createElement('style');
    css.textContent =
      '.ach-wrap{box-sizing:border-box;height:100%;display:flex;flex-direction:column;background:#10203a;border-radius:14px;padding:7px 8px;color:#cfe3ff;font:12px system-ui,sans-serif;min-height:0}' +
      '.ach-head{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px;font-weight:600;letter-spacing:.04em}' +
      '.ach-count{color:#ffd34d}' +
      '.ach-grid{flex:1;min-height:0;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(38px,1fr));gap:5px;align-content:start;scrollbar-width:thin;scrollbar-color:#2e4a7a transparent}' +
      '.ach{aspect-ratio:1;background:#16294a;border-radius:10px;padding:3px;box-sizing:border-box;cursor:default}' +
      '.ach svg{width:100%;height:100%;display:block;overflow:visible}' +
      '.ach.off svg{filter:brightness(0) invert(.16)}' +
      '.ach.on{box-shadow:inset 0 0 0 1px #2e4a7a}' +
      '.ach-tip{display:none;height:1.3em;margin-top:4px;color:#9fb8de;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '@keyframes achPulse{0%,100%{opacity:1}50%{opacity:.55}}' +
      '@keyframes achNeon{0%,100%{opacity:1}45%{opacity:1}50%{opacity:.25}55%{opacity:1}75%{opacity:.5}80%{opacity:1}}' +
      '.ach.on .pulse{animation:achPulse 1.6s ease-in-out infinite}' +
      '.ach.on .neon,.ach.on .neontext{animation:achNeon 1.4s linear infinite}' +
      '.ach.on .neon2{animation:achNeon 1.4s linear infinite reverse}' +
      '.ach.on .neon{filter:drop-shadow(0 0 3px #ff3dbd)}.ach.on .neontext{filter:drop-shadow(0 0 3px #ffb300)}' +
      '.ach.on.a-glowstar svg{filter:drop-shadow(0 0 4px #ffe36b)}.ach.on.a-evil svg{filter:drop-shadow(0 0 3px #ff2a2a)}' +
      '.ach.fresh{animation:achPulse .5s ease-in-out 4}';
    document.head.appendChild(css);
    el.innerHTML = '<div class="ach-wrap"><div class="ach-head"><span>ACHIEVEMENTS</span><span class="ach-count"></span></div>' +
      '<div class="ach-grid"></div><div class="ach-tip"></div></div>';
    tip = el.querySelector('.ach-tip');
    render();
  }

  function unlock(id) {
    if (saved[id]) return false;
    saved[id] = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* ignore */ }
    render();
    if (panel) {
      var d = panel.querySelector('.a-' + id);
      if (d) { d.classList.add('fresh'); }
    }
    return true;
  }

  // Songs unlocked so far, over all runs; unlocking the last one earns the jukebox
  function songUnlocked(id) {
    var ids = [];
    try { ids = JSON.parse(localStorage.getItem(SONGS_KEY) || '[]') || []; } catch (e) { ids = []; }
    if (ids.indexOf(id) < 0) ids.push(id);
    try { localStorage.setItem(SONGS_KEY, JSON.stringify(ids)); } catch (e) { /* ignore */ }
    var all = (window.SantasSongs || []).filter(function (s) { return s.unlockable !== false; });
    if (all.length && all.every(function (s) { return ids.indexOf(s.id) >= 0; })) unlock('jukebox');
  }

  window.SantasAch = { mount: mount, unlock: unlock, has: has, songUnlocked: songUnlocked, list: LIST, previewAll: PREVIEW_ALL };
  function auto() { var el = document.getElementById('achPanel'); if (el) mount(el); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})();
