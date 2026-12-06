/* Silent Night: self-contained mini-game.
   Any error here falls back to a static scene and never touches the sorter.
   Sound (music.js / songs.js) is optional: if it is missing or fails, the game runs silently.

   Structure of a playthrough
     Level 1      tutorial (bell only)
     Levels 2-4   collect ornaments  -> dots on the tree; a star if >50% were collected overall
     Levels 5-7   collect blinking ornaments -> a pattern of light strands, colours shared by all
                  lights; a rainbow-lit tree if >50% were collected overall
     Levels 8-10  build a home: bricks (fireplace), firewood (fire), planks + glass (house).
                  After level 10, if every objective was met, an extra scene plays.
*/
(function () {
  'use strict';

  var canvas = document.getElementById('gameCanvas');
  var fallbackEl = document.getElementById('gameFallback');
  if (!canvas) return;

  var M = window.SantasMusic || null;
  function audio(name, a, b) {
    try { if (M && M[name]) return M[name](a, b); } catch (e) { /* sound must never break the game */ }
  }

  var ctx = null, W = 300, Hc = 200, U = 30, dpr = 1;
  var raf = 0, last = 0, broken = false;

  var C = {
    bg: '#10203a', ground: '#ffffff', deer: '#b9783a', nose: '#ff2a2a',
    tree: '#43d17a', snow: '#ffffff', penguin: '#dbe8ff', beak: '#ffa726',
    ball: '#e8f1ff', text: '#cfe3ff', muted: '#8fa6c7', gold: '#ffd54f',
    brick: '#d0694a', wood: '#d9b27a', hearth: '#0b1220'
  };
  var ORN_COLORS = ['#ff4d4d', '#ffd54f', '#4fc3f7', '#ff8ad8', '#b388ff', '#ff9e40', '#4dd0e1'];
  var RAINBOW = ['#8e24aa', '#3949ab', '#1e88e5', '#43a047', '#fdd835', '#fb8c00', '#e53935'];

  /* Tunables (distances in U = avatar standing height, time in seconds) */
  // SPEED_SCALE slows the whole game's pace: 0.67 = 33% slower scroll. Jump timing and the obstacle
  // spawn interval are divided by it, so jumps cover the same distance and obstacles are spaced the
  // same as before; everything just happens more slowly (this carries through every level).
  var SPEED_SCALE = 0.67;
  var SCROLL = 7 * SPEED_SCALE, RAMP_T = 2;
  var JUMP_T = 0.9 / SPEED_SCALE, JUMP_H = 3, DOUBLE_H = 5, DOUBLE_WINDOW = 0.5 / SPEED_SCALE, FALL_MULT = 1.69;
  var LEVEL_T = 45, BASE_INTERVAL = 1.7 / SPEED_SCALE, SPAWN_UP = 1.2;
  // Level-end scene: 10 s of tree/home building, then 3 s present opening + 3 s message
  var OPEN_START = 10, OPEN_AT = 13, SIGN_T = 3, CUT_T = OPEN_AT + SIGN_T;
  var EXTRA_T = 13;                // length of the all-objectives scene
  var FINALE_SONG = 'silent';      // closing song, plays during the last scenes ("Silent Night")
  var LEVEL1_BELLS = true;         // synthesised large bell on level 1 (no song)
  var BLINK_PERIOD = 0.5;          // seconds per blink cycle
  var MAX_LINES = 5;               // light strands on the tree (pattern _ / _ \ _)
  var TREE_W = 3.75, TREE_H = 5.25;
  var STAR_LEVEL = 4, STAR_NEEDED = 0.5;       // star: >50% of ornaments from levels 2-4, shown after level 4
  var RAINBOW_LEVEL = 7, RAINBOW_NEEDED = 0.5; // rainbow lights: >50% of blinking ornaments from levels 5-7
  var STAR_APPEAR = 4.8, STAR_ANIM = 1.4;
  var HOME_FROM = 8;               // from here the end-of-level scene is wider (camera pulls back)
  var FLYING_DEER_FROM = 8;        // flying reindeer join the obstacles after level 7
  var FINAL_LEVEL = 10;            // the game ends after this level's scene (no song is unlocked on it)
  var SANTA_L9 = 0.10;             // level 9: share of obstacles that are Santa (on the ground)
  var SANTA_L10 = 0.25;            // level 10: share that are Santa...
  var SANTA_FLYING = 0.7;          // ...of which this share fly on a sleigh (the rest stand on the ground)
  var SLEIGH_W = 2.7;              // sleigh width: 1.5x the widest ordinary obstacle (the 1.8U penguin)
  var SLEIGH_SPACE = 0.7;          // 30% fewer obstacles around a flying Santa: gaps are 1/0.7 bigger
  var SNOW_FROM_LEVEL = 4, SNOW_BASE = 100, SNOW_GROWTH = 1.1;   // snow: flakes on screen, +10% per level
  var SPEED_STEP = 0.25;           // left / right arrow: scroll speed -25% / +25%
  var MODE_HOLD = 5;               // seconds S / H must be held on the intro screen
  var START_LIVES = 3;             // lives at the start, including the current one
  var INVULN_T = 1.6;              // seconds of protection (avatar blinks) after losing a life
  var ITEM_POINTS = 5;             // points per collectible, in every mode
  var STORY_SCORE = 0.5;           // story mode scores half
  var G = 8 * JUMP_H / (JUMP_T * JUMP_T);
  var V0 = G * JUMP_T / 2;

  // Home geometry, in U relative to the tree's left edge (F), y up
  var FP_DX = 5.6, FP_W = 2.4, FP_H = 2.6;                          // fireplace
  var HS = { left: -4.9, right: 9.0, wallH: 6.15, apex: 7.75, over: 0.4 };   // house

  /* State */
  var state = 'intro';           // intro | playing | cutscene | dead
  // modes: 'lives' (standard: 3 lives) | 'hardcore' (one hit ends the game) | 'story' (cannot die, half score)
  var mode = 'lives';
  var holdKey = null, holdTime = 0;   // holding S (story) or H (hardcore) on the intro screen
  var lives = 3, invuln = 0;          // lives left (standard mode) and the brief protection after a hit
  var finishedGame = false, newBest = false;   // reached the end (vs. lost), and set a new best score
  var pendingGap = 1;                 // gap multiplier carried over to the obstacle after a flying Santa
  var paused = false;
  var ramp = 0, obstacles = [], items = [], pops = [], finale = null;
  var level = 1, levelTime = 0, score = 0, best = 0, finishing = false;
  var spawnTimer = 0, groundOff = 0, runPhase = 0, anim = 0, cutT = 0, extraT = 0, deadT = 0;
  var P = { y: 0, vy: 0, air: false, jumps: 0, jumpT: 0, down: false };
  var cam = { z: 1, dx: 0 };
  var stars = [];
  // per-playthrough state
  var lv = emptyLevel();         // this level's collectibles
  var usedColors = [], deco = freshDeco(), slots = [], played = {}, lastSongId = null, curSong = null;
  var prog = { ornC: 0, ornQ: 0, blinkC: 0, blinkQ: 0 };
  var goals = { rainbow: null, brick: null, log: null, wood: null, glass: null };
  var snow = [], snowA = 0;
  var kL = false, kR = false, spd = 1;

  try { best = parseInt(localStorage.getItem('santasHelperBest') || '0', 10) || 0; } catch (e) { best = 0; }

  var TREE_PTS = [[0.42, 0], [0.42, 0.12], [0.02, 0.12], [0.26, 0.42], [0.12, 0.42], [0.34, 0.68],
    [0.22, 0.68], [0.5, 1], [0.78, 0.68], [0.66, 0.68], [0.88, 0.42], [0.74, 0.42], [0.98, 0.12],
    [0.58, 0.12], [0.58, 0]];

  function emptyLevel() {
    return { kind: null, quota: 0, times: [], kinds: [], idx: 0, collected: 0, by: { wood: 0, glass: 0 },
      q: { wood: 0, glass: 0 }, color: null, glassColors: [] };
  }
  function freshDeco() {
    return { dots: [], lines: [], lightColors: [], rainbow: null, star: null, fp: null, fire: null, house: null, smoke: false };
  }

  function ax() { return W / 2; }
  function gy() { return Hc - U * 1.0; }
  function LW() { return Math.max(2, U * 0.07); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function bounce(x) {
    var n1 = 7.5625, d1 = 2.75;
    if (x < 1 / d1) return n1 * x * x;
    if (x < 2 / d1) { x -= 1.5 / d1; return n1 * x * x + 0.75; }
    if (x < 2.5 / d1) { x -= 2.25 / d1; return n1 * x * x + 0.9375; }
    x -= 2.625 / d1; return n1 * x * x + 0.984375;
  }

  /* ---------- Setup ---------- */
  function resize() {
    var r = canvas.getBoundingClientRect();
    W = Math.max(200, r.width); Hc = Math.max(120, r.height);
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(Hc * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    U = Math.max(14, Hc / 7.4);
    stars = [];
    for (var i = 0; i < 14; i++) {
      stars.push([0.04 + ((i * 37 + 11) % 93) / 100, 0.15 + ((i * 53 + 7) % 47) / 100, (i * 7) % 3, i * 1.7]);
    }
  }

  function mk(type, x, w, h, lane, label) {
    return { type: type, x: x, w: w, h: h, lane: lane || 0, label: label || '', ph: Math.random() * 6,
      flip: Math.random() < 0.5 };   // reindeer obstacles face either way
  }

  function buildIntro() {
    obstacles = []; items = []; finale = null;
    var a = ax();
    var f = Math.min(1, (W / 2 - 0.6 * U) / (7.2 * U));
    function put(type, off, w, h, lane, label) { obstacles.push(mk(type, a + off * f * U, w, h, lane, label)); }
    put('tree', -6.8, 1.3, 2, 0, 'Tree');
    put('ball', -5.4, 0.5, 0.5, 3, 'Snowball');
    put('bank', -5.1, 1.9, 2, 0, 'Snow bank');
    put('penguin', -4.0, 1.8, 0.6, 3.4, 'Penguin');
    put('deer', -2.0, 1.15, 1, 0, 'Reindeer');
    put('tree', 3.4, 0.8, 1, 0, 'Tree');
    put('bank', 5.6, 1.35, 1, 0, 'Snow bank');
  }

  function resetPlayer() { P.y = 0; P.vy = 0; P.air = false; P.jumps = 0; P.jumpT = 0; P.down = false; }

  /* ---------- Per-playthrough bookkeeping ---------- */
  function inTree(x, y) {
    var inside = false, n = TREE_PTS.length;
    for (var i = 0, j = n - 1; i < n; j = i++) {
      var xi = TREE_PTS[i][0], yi = TREE_PTS[i][1], xj = TREE_PTS[j][0], yj = TREE_PTS[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }

  function genSlots() {
    slots = [];
    for (var tries = 0; slots.length < 40 && tries < 4000; tries++) {
      var x = 0.12 + Math.random() * 0.76, y = 0.14 + Math.random() * 0.76;
      if (!inTree(x, y) || !inTree(x - 0.05, y) || !inTree(x + 0.05, y) || !inTree(x, y + 0.04)) continue;
      var ok = true;
      for (var i = 0; i < slots.length; i++) {
        var dx = (slots[i][0] - x) * TREE_W, dy = (slots[i][1] - y) * TREE_H;
        if (dx * dx + dy * dy < 0.3) { ok = false; break; }
      }
      if (ok) slots.push([x, y]);
    }
  }

  // Achievements (achievements.js is optional: any failure there is ignored). Story mode only earns the small star.
  var run = { coll: 0, quota: 0 }, lastHitType = null;
  function ach(id) {
    if (mode === 'story' && id !== 'star_s') return;
    try { if (window.SantasAch) window.SantasAch.unlock(id); } catch (e) { /* ignore */ }
  }
  // For the jukebox (jukebox.js): which songs this run has unlocked, and a way to play one
  window.SantasGame = {
    status: function () { return { ids: Object.keys(played), cur: curSong ? curSong.id : null }; },
    pick: function (id) {
      var s = songById(id);
      if (!s) return;
      audio('ensure'); audio('play', id);
      if (state === 'playing' || state === 'cutscene') curSong = s;
    }
  };
  function finishAchievements() {
    if (mode === 'story') { ach('star_s'); return; }
    var all = run.quota > 0 && run.coll >= run.quota, none = run.coll === 0;
    if (mode === 'hardcore') {
      ach('star_l');
      if (all) ach('santa');
      if (none) ach('rudolph');
    } else {
      ach('star_m');
      if (all) ach('tree');
      if (none) ach('snowman');
      if (lives >= START_LIVES) ach('skill');
    }
  }

  function resetRun() {
    run = { coll: 0, quota: 0 }; lastHitType = null;
    played = {}; usedColors = []; deco = freshDeco(); lastSongId = null; curSong = null;
    prog = { ornC: 0, ornQ: 0, blinkC: 0, blinkQ: 0 };
    goals = { rainbow: null, brick: null, log: null, wood: null, glass: null };
    snow = []; snowA = 0; spd = 1; cam = { z: 1, dx: 0 };
    genSlots();
  }

  // The song unlocked after beating level `beaten`: slow songs for the next levels 2-4,
  // faster ones after that, and the whole bucket during the home-building stage (8-10).
  function pickSong(beaten) {
    var list = window.SantasSongs || [];
    function allowed(s) {
      if (s.unlockable === false) return false;
      if (beaten >= 8) return true;
      return beaten <= 3 ? s.group === 'slow' : s.group === 'fast';
    }
    var pool = list.filter(function (s) { return allowed(s) && !played[s.id]; });
    if (!pool.length) pool = list.filter(function (s) { return allowed(s) && s.id !== lastSongId; });
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  }

  function songById(id) {
    var list = window.SantasSongs || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function pickColor() {
    var free = ORN_COLORS.filter(function (c) { return usedColors.indexOf(c) < 0; });
    if (!free.length) { usedColors = []; free = ORN_COLORS.slice(); }
    var c = free[Math.floor(Math.random() * free.length)];
    usedColors.push(c);
    return c;
  }

  // What the player collects on a level
  function kindFor(l) {
    if (l < 2) return null;
    if (l <= 4) return 'orn';
    if (l <= 7) return 'blink';
    if (l === 8) return 'brick';
    if (l === 9) return 'log';
    if (l === 10) return 'house';        // planks (60%) and glass (40%)
    return null;
  }

  function levelBegin() {
    items = [];
    var kind = kindFor(level);
    if (!kind) { lv = emptyLevel(); return; }
    // as many items as snowballs would be generated this level, but at least 5 (levels 2-4: exactly 5)
    var interval = BASE_INTERVAL / Math.pow(SPAWN_UP, level - 1) * 1.1;
    var quota = level <= 4 ? 5 : Math.max(5, Math.round(LEVEL_T / interval * 0.175));
    var times = [], kinds = [], i, wq = 0, gq = 0;
    for (i = 0; i < quota; i++) times.push(2 + Math.random() * (LEVEL_T - 9));
    times.sort(function (a, b) { return a - b; });
    if (kind === 'house') {
      wq = Math.round(quota * 0.6); gq = quota - wq;
      for (i = 0; i < wq; i++) kinds.push('wood');
      for (i = 0; i < gq; i++) kinds.push('glass');
      for (i = kinds.length - 1; i > 0; i--) {            // shuffle
        var j = Math.floor(Math.random() * (i + 1)), t = kinds[i]; kinds[i] = kinds[j]; kinds[j] = t;
      }
    }
    lv = { kind: kind, quota: quota, times: times, kinds: kinds, idx: 0, collected: 0, by: { wood: 0, glass: 0 },
      q: { wood: wq, glass: gq }, color: (kind === 'orn' || kind === 'blink') ? pickColor() : null, glassColors: [] };
  }

  function setPaused(p) {
    paused = p;
    audio(p ? 'pause' : 'resume');
  }

  function togglePause() {
    if (state !== 'playing' && state !== 'cutscene') return;
    setPaused(!paused);
  }

  function toIntro() {
    setPaused(false);
    audio('stop', 0.3);
    state = 'intro'; ramp = 0; level = 1; levelTime = 0; score = 0; finishing = false;
    finishedGame = false; newBest = false; pendingGap = 1;
    groundOff = 0; resetPlayer(); resetRun(); levelBegin(); buildIntro();
  }

  function startGame(downKey) {
    resetRun();
    state = 'playing'; ramp = 0; level = 1; levelTime = 0; score = 0; finishing = false;
    spawnTimer = 1.8; resetPlayer(); P.down = !!downKey; pops = []; holdKey = null; holdTime = 0;
    lives = START_LIVES; invuln = 0; finishedGame = false; newBest = false; pendingGap = 1;
    levelBegin();
    if (LEVEL1_BELLS) { curSong = { id: 'bells', title: 'Bell' }; audio('bells'); }
  }

  // The run is over (game lost, or all levels finished): show the game over screen and keep the best score
  function endRun(finished) {
    state = 'dead'; deadT = 0; finishedGame = finished; newBest = false;
    curSong = null;
    if (finished) finishAchievements();
    var s = Math.floor(score);
    try { if (window.SantasScores) window.SantasScores.add(mode, s, level, finished); } catch (e) { /* ignore */ }
    if (mode !== 'story' && s > best) {
      best = s; newBest = true;
      try { localStorage.setItem('santasHelperBest', String(best)); } catch (e) { /* ignore */ }
    }
  }

  function die() {
    if (mode === 'story') return;          // story mode: nothing can hurt the avatar
    audio('stop', 0.3); audio('sfx', 'die');
    if (lastHitType === 'santa' || lastHitType === 'sleigh') ach('evil');
    endRun(false);
  }

  /* ---------- Input ---------- */
  function pressUp() {
    if (paused) return;
    audio('ensure');
    if (state === 'intro') { startGame(false); return; }
    if (state === 'dead') { if (deadT > 0.6) toIntro(); return; }
    if (state !== 'playing') return;
    if (!P.air) { P.vy = V0; P.air = true; P.jumps = 1; P.jumpT = 0; audio('sfx', 'jump'); }
    else if (P.jumps === 1 && P.jumpT <= DOUBLE_WINDOW) {
      P.vy = Math.sqrt(2 * G * Math.max(0.5, DOUBLE_H - P.y)); P.jumps = 2; audio('sfx', 'jump2');
    }
  }
  function pressDown() {
    if (paused) return;
    audio('ensure');
    if (state === 'intro') { startGame(true); return; }
    if (state === 'dead') { if (deadT > 0.6) toIntro(); return; }
    P.down = true;
  }
  function releaseDown() { P.down = false; }

  function guard(fn) { return function (e) { if (broken) return; try { fn(e); } catch (err) { fail(err); } }; }

  window.addEventListener('keydown', guard(function (e) {
    var k = e.key;
    if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight' || k === ' ') e.preventDefault();
    if (e.repeat) return;
    if (k === ' ' || k === 'Spacebar') { togglePause(); return; }
    if (k === 'ArrowUp') pressUp();
    else if (k === 'ArrowDown') pressDown();
    else if (k === 'ArrowLeft') kL = true;
    else if (k === 'ArrowRight') kR = true;
    else if (k === 'm' || k === 'M') { audio('ensure'); audio('toggleMute'); }
    else if ((k === 's' || k === 'S') && state === 'intro') { holdKey = 's'; holdTime = 0; }   // hold 5 s: story mode
    else if ((k === 'h' || k === 'H') && state === 'intro') { holdKey = 'h'; holdTime = 0; }   // hold 5 s: hardcore mode
    else if ((k === 'l' || k === 'L') && state === 'intro') { mode = 'lives'; holdKey = null; holdTime = 0; }  // back to standard
  }));
  window.addEventListener('keyup', guard(function (e) {
    var k = e.key;
    if (k === 'ArrowDown') releaseDown();
    else if (k === 'ArrowLeft') kL = false;
    else if (k === 'ArrowRight') kR = false;
    else if (k === 's' || k === 'S' || k === 'h' || k === 'H') { holdKey = null; holdTime = 0; }
  }));
  window.addEventListener('blur', guard(function () { kL = false; kR = false; holdKey = null; holdTime = 0; releaseDown(); }));
  canvas.addEventListener('pointerdown', guard(function (e) {
    if (e.pointerType !== 'touch') { togglePause(); return; }   // mouse click pauses
    var r = canvas.getBoundingClientRect();                      // touch: top half jumps, bottom half ducks
    if (e.clientY - r.top < r.height / 2) pressUp(); else pressDown();
  }));
  window.addEventListener('pointerup', guard(releaseDown));
  window.addEventListener('pointercancel', guard(releaseDown));

  /* ---------- Simulation ---------- */
  function rectOf(o) {
    var wpx = o.w * U, hpx = o.h * U, b = o.lane ? o.lane * U - hpx / 2 : 0;
    var il = 0, ih = 1;
    if (o.type === 'bank') { il = 0.12; ih = 0.85; }
    else if (o.type === 'tree') { il = 0.22; ih = 0.95; }
    else if (o.type === 'deer') { il = 0.1; ih = 0.95; }
    else if (o.type === 'santa') { il = 0.15; ih = 0.97; }
    else if (o.type === 'sleigh') { il = 0.05; ih = 0.95; }
    return { l: o.x + wpx * il, r: o.x + wpx * (1 - il), b: b, t: b + hpx * ih };
  }

  function playerRect() {
    var left = ax() - 0.55 * U;
    var h = (P.down && !P.air) ? 0.42 : 0.85;
    return { l: left + 0.25 * U, r: left + 0.95 * U, b: P.y * U, t: P.y * U + h * U };
  }

  function clearOfItems(x, wpx) {
    for (var n = 0; n < 12; n++) {
      var bad = null;
      for (var i = 0; i < items.length; i++) {
        var q = items[i];
        if (x < q.x + q.w * U + 2 * U && x + wpx > q.x - 2 * U) { bad = q; break; }
      }
      if (!bad) break;
      x = bad.x + bad.w * U + 2 * U;
    }
    return x;
  }

  function spawn() {
    var right = -1e9;
    obstacles.forEach(function (o) { right = Math.max(right, o.x + o.w * U); });
    if (right > W + 8 * U) return null;
    var gapMul = pendingGap; pendingGap = 1;      // a flying Santa left extra room after it as well
    var x = Math.max(W + 2 * U, right + (4.2 + Math.random() * 1.6) * U * gapMul), ob, h, r, lane;
    // Santa replaces some obstacles: level 9: 10% on the ground; level 10: 25%, of which 70% fly on a sleigh
    var santaP = level === 9 ? SANTA_L9 : (level >= FINAL_LEVEL ? SANTA_L10 : 0);
    if (santaP && Math.random() < santaP) {
      if (level >= FINAL_LEVEL && Math.random() < SANTA_FLYING) {
        // Santa on a sleigh: 1.5x wider than the usual obstacle, with 30% fewer obstacles around it
        r = Math.random(); lane = r < 0.3 ? 1 : r < 0.55 ? 2 : r < 0.8 ? 3 : 4;
        x = Math.max(W + 2 * U, right + (4.2 + Math.random() * 1.6) * U / SLEIGH_SPACE);
        ob = mk('sleigh', x, SLEIGH_W, 1.1, lane);
        pendingGap = 1 / SLEIGH_SPACE;
      } else ob = mk('santa', x, 0.85, 1);        // as tall as the avatar, on the ground only
    } else if (Math.random() < 0.65) {
      var s = Math.random();
      if (s < 0.45) { h = 1 + Math.random(); ob = mk('bank', x, 0.8 + 0.55 * h, h); }
      else if (s < 0.9) { h = 1 + Math.random(); ob = mk('tree', x, 0.3 + 0.5 * h, h); }
      else if (level >= FLYING_DEER_FROM && Math.random() < 0.5) {
        // a flying reindeer: same share of the obstacles, but galloping through the air
        r = Math.random(); lane = r < 0.35 ? 1 : r < 0.6 ? 2 : r < 0.8 ? 3 : 4;
        ob = mk('deer', x, 1.15, 1, lane);
      } else ob = mk('deer', x, 1.15, 1);
    } else {
      r = Math.random(); lane = r < 0.35 ? 1 : r < 0.6 ? 2 : r < 0.8 ? 3 : 4;
      ob = Math.random() < 0.5 ? mk('ball', x, 0.5, 0.5, lane) : mk('penguin', x, 1.8, 0.6, lane);
    }
    ob.x = clearOfItems(ob.x, ob.w * U);       // keep obstacles 2U away from collectibles
    obstacles.push(ob);
    return ob.type;
  }

  function spawnItem() {
    var x = W + 2 * U, wpx = 0.5 * U;
    for (var n = 0; n < 12; n++) {                // keep collectibles 2U away from obstacles
      var bad = null;
      for (var i = 0; i < obstacles.length; i++) {
        var o = obstacles[i];
        if (x < o.x + o.w * U + 2 * U && x + wpx > o.x - 2 * U) { bad = o; break; }
      }
      if (!bad) break;
      x = bad.x + bad.w * U + 2 * U;
    }
    var r = Math.random(), lane = r < 0.3 ? 0.5 : r < 0.6 ? 1.5 : r < 0.85 ? 3 : 4.5;
    var kind = lv.kind === 'house' ? lv.kinds[lv.idx] : lv.kind;
    var color = lv.color;
    if (kind === 'glass') color = ORN_COLORS[Math.floor(Math.random() * ORN_COLORS.length)];
    items.push({ x: x, w: 0.5, h: 0.5, lane: lane, kind: kind, color: color, blink: kind === 'blink' });
  }

  // Everything the finished level adds to the end-of-level scene (called when that scene starts)
  function computeDecorations(f) {
    var k = 0, i, ok, all, n;
    deco.dots.forEach(function (d) { d.appear = 3.0; });
    deco.lines.forEach(function (l) { l.appear = 3.0; });
    ['star', 'rainbow', 'fp', 'fire', 'house'].forEach(function (key) {
      var d = deco[key];
      if (d) { d.appear = key === 'house' ? 4.0 : 3.0; d.fx = false; d.isNew = false; }
    });
    var kind = kindFor(level);
    if (kind) { run.coll += lv.collected; run.quota += lv.quota; }

    if (kind === 'orn') {
      prog.ornC += lv.collected; prog.ornQ += lv.quota;
      n = Math.min(lv.collected, 5);                       // one dot per ornament collected
      for (i = 0; i < n; i++) {
        deco.dots.push({ slot: deco.dots.length % Math.max(1, slots.length), color: lv.color, appear: 3.3 + (k++) * 0.3 });
      }
      if (level === STAR_LEVEL && !deco.star && prog.ornQ > 0 && prog.ornC / prog.ornQ > STAR_NEEDED) {
        deco.star = { appear: STAR_APPEAR, fx: true };
        ach('glowstar');
      }
    } else if (kind === 'blink') {
      prog.blinkC += lv.collected; prog.blinkQ += lv.quota;
      deco.lightColors.push(lv.color);                     // every level adds a colour for ALL the lights
      if (lv.collected > 0) {
        var bin = Math.max(1, Math.floor(lv.quota / 3));   // up to 3 new strands per level, 5 on the tree
        n = clamp(Math.floor(lv.collected / bin), 1, 3);
        for (i = 0; i < n && deco.lines.length < MAX_LINES; i++) deco.lines.push({ appear: 3.3 + (k++) * 0.3 });
      }
      if (level === RAINBOW_LEVEL) {
        goals.rainbow = prog.blinkQ > 0 && prog.blinkC / prog.blinkQ > RAINBOW_NEEDED;
        if (goals.rainbow) deco.rainbow = { appear: 5.0, fx: true };
      }
    } else if (kind === 'brick') {
      ok = lv.collected / lv.quota > 0.5; all = lv.collected >= lv.quota;
      goals.brick = ok;
      deco.fp = { crooked: !ok, glow: all, appear: 4.2, isNew: true };
    } else if (kind === 'log') {
      ok = lv.collected / lv.quota > 0.5; all = lv.collected >= lv.quota;
      goals.log = ok;
      deco.fire = { lit: ok, big: all, appear: 5.0, isNew: true };
    } else if (kind === 'house') {
      var wf = lv.q.wood ? lv.by.wood / lv.q.wood : 0, gf = lv.q.glass ? lv.by.glass / lv.q.glass : 0;
      goals.wood = wf > 0.5; goals.glass = gf > 0.5;
      var panels = [], np = gf <= 0 ? 0 : gf <= 1 / 3 ? 2 : gf <= 2 / 3 ? 4 : 6;
      // panel colours: the colours of the glass collected first, then other colours so they all differ
      var pcols = [];
      lv.glassColors.forEach(function (c) { if (pcols.indexOf(c) < 0) pcols.push(c); });
      ORN_COLORS.forEach(function (c) { if (pcols.length < np && pcols.indexOf(c) < 0) pcols.push(c); });
      for (i = 0; i < np; i++) panels.push(pcols[i % pcols.length]);
      deco.house = { crooked: !goals.wood, thick: lv.by.wood >= lv.q.wood, panels: panels, appear: 4.0, isNew: true };
      var wins = 0;
      ['rainbow', 'brick', 'log', 'wood', 'glass'].forEach(function (key) { if (goals[key]) wins++; });
      deco.smoke = wins >= 2;                              // 2+ objectives met: the chimney smokes
      f.extra = wins === 5;                                // all met: the extra scene
    }
  }

  /* ---------- Snow (from SNOW_FROM_LEVEL): 100 flakes, +10% each level ---------- */
  function newFlake(anywhere) {
    return { x: Math.random() * W, y: anywhere ? Math.random() * gy() : -4, vy: 0.5 + Math.random() * 0.7,
      vx: (Math.random() - 0.5) * 0.4, par: 0.15 + Math.random() * 0.45, s: Math.floor(Math.random() * 3) };
  }

  function updateSnow(dt, dx) {
    var n = level >= SNOW_FROM_LEVEL ? Math.round(SNOW_BASE * Math.pow(SNOW_GROWTH, level - SNOW_FROM_LEVEL)) : 0;
    snowA = n ? Math.min(1, snowA + dt / 1.5) : 0;
    while (snow.length < n) snow.push(newFlake(true));        // new flakes appear at random spots
    if (snow.length > n) snow.length = n;
    var g = gy();
    for (var i = 0; i < snow.length; i++) {
      var f = snow[i];
      f.y += f.vy * U * dt;
      f.x += f.vx * U * dt - dx * f.par;                       // drifts back as the world scrolls
      if (f.y > g) { f.y = -4; f.x = Math.random() * W; }
      else if (f.x < -6) { f.x = W + 6; f.y = Math.random() * g; }
      else if (f.x > W + 6) { f.x = -6; f.y = Math.random() * g; }
    }
  }

  function resumeLevel() {
    if (level >= FINAL_LEVEL) {              // the last level's scene is over: the game ends
      audio('stop', 1.2);
      endRun(true);
      return;
    }
    level++; levelTime = 0; finishing = false; state = 'playing'; spawnTimer = 2.2;
    levelBegin();
  }

  function startExtra() {
    finale.extraActive = true; extraT = 0; ach('house');
    var s = songById(FINALE_SONG);
    if (s && !(curSong && curSong.id === s.id)) {              // already playing from the level scene: keep it going
      audio('stop', 0.5);
      curSong = s; played[s.id] = true; audio('play', s.id);
    }
  }

  // Camera: pulled back (and panned) during the home-building scenes
  function camTarget() {
    if (state !== 'cutscene' || !finale || level < HOME_FROM) return { z: 1, dx: 0 };
    var zHouse = Math.min(1, W * 0.94 / (14.7 * U), (gy() - 0.15 * U) / (9.0 * U));   // leaves headroom for the smoke
    var zInside = Math.min(1.05, W * 0.98 / (13.9 * U), (gy() - 0.1 * U) / (6.2 * U));
    var z = level >= 10 ? (finale.extraActive ? zInside : zHouse) : 1;
    return { z: z, dx: 5.05 * U };
  }

  function step(dt) {
    if (paused) return;
    anim += dt;
    pops.forEach(function (p) { p.t += dt; });
    pops = pops.filter(function (p) { return p.t < 0.8; });
    if (state === 'intro') {
      if (holdKey) {                                            // hold S (story) or H (hardcore) on the intro screen
        holdTime += dt;
        if (holdTime >= MODE_HOLD) {
          mode = holdKey === 's' ? 'story' : 'hardcore'; holdKey = null; holdTime = 0;
          audio('ensure'); audio('sfx', 'sparkle');
        }
      }
      return;
    }
    if (state === 'dead') { deadT += dt; return; }

    if (state === 'playing') ramp = Math.min(1, ramp + dt / RAMP_T);
    else if (state === 'cutscene' && ramp > 0) {
      ramp = Math.max(0, ramp - dt * 2.5);
      if (ramp === 0) {
        cutT = 0;
        var fx = level >= HOME_FROM ? ax() + 3.0 * U : Math.min(ax() + 3.0 * U, W - TREE_W * U - 0.3 * U);
        finale = { x: fx, w: TREE_W, h: TREE_H, opened: false, parts: null, song: level >= FINAL_LEVEL ? null : pickSong(level),   // no song is unlocked on the last level
          extra: false, extraActive: false, extraDone: false };
        computeDecorations(finale);
        audio('stop', 0.25); curSong = null; audio('sfx', 'fanfare');
      }
    } else if (state === 'cutscene') {
      if (finale.extraActive) {
        extraT += dt;
        if (extraT >= EXTRA_T) { finale.extraActive = false; finale.extraDone = true; resumeLevel(); }
      } else {
        cutT += dt;
        if (!finale.opened && cutT >= OPEN_AT) {
          finale.opened = true;
          finale.parts = [];
          for (var i = 0; i < 30; i++) {
            finale.parts.push({ a: -Math.PI * Math.random(), s: 2 + Math.random() * 4,
              c: i % 3 === 0 ? C.gold : ORN_COLORS[i % ORN_COLORS.length] });
          }
          audio('sfx', 'sparkle');
          if (finale.song) {
            if (mode !== 'story') { try { if (window.SantasAch) window.SantasAch.songUnlocked(finale.song.id); } catch (e) { /* ignore */ } }
            played[finale.song.id] = true; lastSongId = finale.song.id; curSong = finale.song;
            audio('play', finale.song.id);
          } else if (level >= FINAL_LEVEL) {                       // the closing song: not an unlock, just the finale
            var fs = songById(FINALE_SONG);
            if (fs) { played[fs.id] = true; curSong = fs; audio('play', fs.id); }
          }
        }
        if (cutT >= CUT_T) {
          if (finale.extra && !finale.extraDone) startExtra(); else resumeLevel();
        }
      }
    }

    // camera easing
    var ct = camTarget(), ce = Math.min(1, dt * 2.5);
    cam.z += (ct.z - cam.z) * ce; cam.dx += (ct.dx - cam.dx) * ce;

    // left / right arrows: scroll (and so the avatar's pace) -25% / +25%, only while held
    var spdTarget = state === 'playing' ? 1 + (kR ? SPEED_STEP : 0) - (kL ? SPEED_STEP : 0) : 1;
    if (Math.abs(spdTarget - 1) < Math.abs(spd - 1)) spd = spdTarget;
    else spd += (spdTarget - spd) * Math.min(1, dt * 30);
    var dx = SCROLL * ramp * spd * U * dt;
    updateSnow(dt, dx);
    groundOff += dx; runPhase += dx / U * 3.2;
    obstacles.forEach(function (o) { o.x -= dx; });
    items.forEach(function (o) { o.x -= dx; });
    obstacles = obstacles.filter(function (o) { return o.x + o.w * U > -3 * U; });
    items = items.filter(function (o) { return o.x + o.w * U > -3 * U; });
    if (finale) {
      finale.x -= dx;
      if (state === 'playing' && finale.x + 16 * U < -U) finale = null;
    }

    if (state !== 'playing') return;

    // vertical physics
    if (P.air) {
      P.jumpT += dt;
      P.vy -= G * (P.down ? FALL_MULT : 1) * dt;
      P.y += P.vy * dt;
      if (P.y <= 0) { P.y = 0; P.vy = 0; P.air = false; P.jumps = 0; }
    }

    // score and level timer
    levelTime += dt;
    score += dt * (1 + 0.2 * (level - 1)) * (mode === 'story' ? STORY_SCORE : 1);
    if (invuln > 0) invuln = Math.max(0, invuln - dt);
    if (levelTime >= LEVEL_T) finishing = true;

    // spawning
    if (!finishing) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        var made = spawn();
        spawnTimer = BASE_INTERVAL / Math.pow(SPAWN_UP, level - 1) * (0.85 + Math.random() * 0.5);
        if (made === 'sleigh') spawnTimer /= SLEIGH_SPACE;       // fewer obstacles around a flying Santa
      }
      while (lv.idx < lv.times.length && levelTime >= lv.times[lv.idx]) { spawnItem(); lv.idx++; }
    }

    // collisions and pickups
    var pr = playerRect(), i2;
    if (mode !== 'story' && invuln <= 0) {
      for (i2 = 0; i2 < obstacles.length; i2++) {
        var rr = rectOf(obstacles[i2]);
        if (pr.l < rr.r && pr.r > rr.l && pr.b < rr.t && pr.t > rr.b) {
          lastHitType = obstacles[i2].type;
          if (mode === 'lives' && lives > 1) {          // standard mode: lose a life, keep going
            lives--; invuln = INVULN_T; audio('sfx', 'hit');
            break;
          }
          if (mode === 'lives') lives = 0;               // last life gone
          die(); return;                                 // hardcore: any hit ends the game
        }
      }
    }
    for (i2 = items.length - 1; i2 >= 0; i2--) {
      var q = items[i2], ql = q.x, qr = q.x + q.w * U, qb = q.lane * U - q.h * U / 2, qt = q.lane * U + q.h * U / 2;
      if (pr.l < qr && pr.r > ql && pr.b < qt && pr.t > qb) {
        items.splice(i2, 1); lv.collected++;
        if (q.kind === 'wood') lv.by.wood++;
        if (q.kind === 'glass') { lv.by.glass++; lv.glassColors.push(q.color); }
        var pts = ITEM_POINTS * (mode === 'story' ? STORY_SCORE : 1);       // 5 points per collectible
        score += pts;
        pops.push({ x: (ql + qr) / 2, y: gy() - q.lane * U, t: 0, c: q.color || C.wood, txt: '+' + pts });
        audio('sfx', 'collect');
      }
    }

    // level end: wait until the track is clear, then the end-of-level scene
    if (finishing && !P.air) {
      var edge = ax() - 1.2 * U;
      var clear = obstacles.every(function (o) { return o.x + o.w * U < edge; }) &&
        items.every(function (o) { return o.x + o.w * U < edge; });
      if (clear) { state = 'cutscene'; P.down = false; }
    }
  }

  /* ---------- Drawing primitives ---------- */
  function drawDeer(left, ground, o) {
    var sit = o.pose === 'sit', k = sit ? 0.55 : 1, up = o.up || 0;
    var by = sit ? 0.13 : 0.52, bry = sit ? 0.13 : 0.2;
    ctx.save();
    ctx.translate(left + (o.flip ? 1.15 * U : 0), ground); ctx.scale(o.flip ? -U : U, -U);   // flip = face left
    ctx.lineWidth = LW() / U; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = C.deer; ctx.fillStyle = C.bg;

    var amp = o.air ? 0 : (o.amp || 0) * 0.6, hipY = by - 0.1;
    var xs = [0.2, 0.32, 0.6, 0.72], offs = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
    function leg(i) {
      var a = o.air ? (i < 2 ? -0.5 : 0.5) : Math.sin((o.phase || 0) + offs[i]) * amp;
      ctx.beginPath(); ctx.moveTo(xs[i], hipY);
      ctx.lineTo(xs[i] + Math.sin(a) * hipY, hipY - Math.cos(a) * hipY); ctx.stroke();
    }
    if (!sit) { leg(0); leg(1); if (!up) { leg(2); leg(3); } }
    if (up) {                                   // standing on two legs / sitting upright: the upper body tips up at the hips
      ctx.translate(0.26, hipY); ctx.rotate(up * 1.15); ctx.translate(-0.26, -hipY);
      if (!sit) { leg(2); leg(3); }
    }
    ctx.beginPath(); ctx.ellipse(0.45, by, 0.38, bry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.08, by + 0.05 * k); ctx.lineTo(0.02, by + 0.15 * k); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.62, by + 0.17 * k); ctx.lineTo(0.76, by + 0.34 * k);
    ctx.moveTo(0.78, by + 0.02 * k); ctx.lineTo(0.9, by + 0.2 * k); ctx.stroke();
    var hx = 0.86, hy = by + 0.3 * k, th = 0.3;
    ctx.beginPath(); ctx.ellipse(hx, hy, 0.14, 0.09 * (sit ? 0.9 : 1), th, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(hx - 0.02, hy + 0.08 * k); ctx.lineTo(hx - 0.08, hy + 0.17 * k); ctx.lineTo(hx - 0.15, hy + 0.2 * k);
    ctx.moveTo(hx - 0.08, hy + 0.17 * k); ctx.lineTo(hx - 0.06, hy + 0.23 * k);
    ctx.moveTo(hx + 0.03, hy + 0.08 * k); ctx.lineTo(hx + 0.01, hy + 0.18 * k); ctx.lineTo(hx - 0.04, hy + 0.22 * k);
    ctx.stroke();
    ctx.fillStyle = C.deer; ctx.beginPath(); ctx.arc(hx + 0.02, hy + 0.025, 0.012, 0, Math.PI * 2); ctx.fill();
    if (o.nose) {
      ctx.fillStyle = C.nose; ctx.strokeStyle = C.nose;
      ctx.beginPath(); ctx.arc(hx + 0.14 * Math.cos(th), hy + 0.14 * Math.sin(th), 0.05, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function treePath(x, g, w, h) {
    var pts = TREE_PTS.map(function (p) { return [x + p[0] * w, g - p[1] * h]; });
    var len = 0;
    for (var i = 0; i < pts.length; i++) {
      var a = pts[i], b = pts[(i + 1) % pts.length];
      len += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (var j = 1; j < pts.length; j++) ctx.lineTo(pts[j][0], pts[j][1]);
    ctx.closePath();
    return len;
  }

  function drawTree(x, g, w, h, p) {
    if (p <= 0) return;
    ctx.save();
    ctx.lineWidth = LW(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = C.tree; ctx.fillStyle = C.bg;
    var len = treePath(x, g, w, h);
    if (p < 1) ctx.setLineDash([len * p, len * 2]); else ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawStar(cx, cy, r) {
    if (r <= 0) return;
    ctx.save();
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var ang = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r;
      ctx.lineTo(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
    }
    ctx.closePath(); ctx.fillStyle = C.gold; ctx.strokeStyle = C.gold; ctx.lineWidth = 1.5;
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function leftEdge(y) {
    if (y < 0.12) return 0.42;
    if (y < 0.42) return 0.02 + (y - 0.12) / 0.30 * 0.24;
    if (y < 0.68) return 0.12 + (y - 0.42) / 0.26 * 0.22;
    return 0.22 + (y - 0.68) / 0.32 * 0.28;
  }

  // Light strands, in the order they are added:  _  /  _  \  _   (bottom to top)
  //   1 horizontal low, 2 up the left side, 3 horizontal middle, 4 up the right side, 5 horizontal high
  var LIGHT_Y = [0.2, 0.5, 0.8];
  function lightGeom(k) {
    function xl(y) { return leftEdge(y) + 0.06; }
    function xr(y) { return 1 - xl(y); }
    var y0 = LIGHT_Y[0], y1 = LIGHT_Y[1], y2 = LIGHT_Y[2];
    switch (k) {
      case 0: return { a: [xl(y0), y0], b: [xr(y0), y0], sag: true };
      case 1: return { a: [xl(y0), y0], b: [xl(y1), y1], sag: false };
      case 2: return { a: [xl(y1), y1], b: [xr(y1), y1], sag: true };
      case 3: return { a: [xr(y1), y1], b: [xr(y2), y2], sag: false };
      default: return { a: [xl(y2), y2], b: [xr(y2), y2], sag: true };
    }
  }

  function drawDeco(f, t) {
    var g = gy(), w = f.w * U, h = f.h * U;
    ctx.save();
    deco.dots.forEach(function (d) {
      var s = slots[d.slot];
      if (!s || t < d.appear) return;
      var pop = clamp((t - d.appear) / 0.25, 0, 1), r = U * 0.12 * (pop < 1 ? 1.4 * pop : 1);
      var cx = f.x + s[0] * w, cy = g - s[1] * h;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = d.color; ctx.fill();
      ctx.beginPath(); ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
    });
    // light strands: every bulb cycles through ALL the colours collected (or the rainbow)
    var pal = deco.rainbow ? RAINBOW : (deco.lightColors.length ? deco.lightColors : [C.gold]);
    var shift = deco.rainbow ? Math.floor(anim * 3) : 0;
    deco.lines.forEach(function (ln, k) {
      if (t < ln.appear) return;
      var al = clamp((t - ln.appear) / 0.3, 0, 1), geo = lightGeom(k);
      var X0 = f.x + geo.a[0] * w, Y0 = g - geo.a[1] * h, X2 = f.x + geo.b[0] * w, Y2 = g - geo.b[1] * h;
      var X1 = (X0 + X2) / 2, Y1 = (Y0 + Y2) / 2 + (geo.sag ? 0.13 * h : 0);
      ctx.globalAlpha = 0.35 * al; ctx.strokeStyle = '#d8c9a0'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(X0, Y0); ctx.quadraticCurveTo(X1, Y1, X2, Y2); ctx.stroke();
      var len = Math.hypot(X2 - X0, Y2 - Y0), m = Math.max(4, Math.round(len / (0.34 * U)));
      for (var i = 0; i <= m; i++) {
        var tt = i / m, a = (1 - tt) * (1 - tt), b = 2 * (1 - tt) * tt, c = tt * tt;
        var bx = a * X0 + b * X1 + c * X2, by = a * Y0 + b * Y1 + c * Y2;
        var col = pal[(i + k + shift) % pal.length];
        var on = ((Math.floor(anim / (BLINK_PERIOD / 2)) + i) % 2) === 0;
        ctx.globalAlpha = al * (on ? 1 : 0.25);
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(bx, by, U * 0.07, 0, Math.PI * 2); ctx.fill();
        if (on) { ctx.globalAlpha = al * 0.25; ctx.beginPath(); ctx.arc(bx, by, U * 0.14, 0, Math.PI * 2); ctx.fill(); }
      }
    });
    ctx.restore();
  }

  function drawLid(s, lidH) {
    ctx.strokeStyle = '#ff5252'; ctx.fillStyle = C.bg;
    ctx.beginPath(); ctx.rect(-s * 0.56, -lidH, s * 1.12, lidH); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = C.gold;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -lidH); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-s * 0.16, -lidH - s * 0.07, s * 0.16, s * 0.09, -0.4, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(s * 0.16, -lidH - s * 0.07, s * 0.16, s * 0.09, 0.4, 0, Math.PI * 2); ctx.stroke();
  }

  function presentX(f) { return f.x - 1.25 * U; }

  function drawPresent(f, t) {
    if (t < 3) return;
    var g = gy(), s = 1.05 * U, bh = 0.72 * U, lidH = 0.26 * U;
    var fall = clamp((t - 3) / 0.6, 0, 1), yoff = -(1 - bounce(fall)) * 3 * U;
    var q = clamp((t - OPEN_START) / (OPEN_AT - OPEN_START), 0, 1), tb = t - OPEN_AT, opened = tb >= 0;
    var lift = opened ? 0.3 * U : q * q * 0.3 * U;
    ctx.save();
    ctx.translate(presentX(f) + (opened ? 0 : Math.sin(t * 38) * q * 0.035 * U), g + yoff);
    ctx.lineWidth = LW(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';

    var rayA = opened ? Math.max(0, 1 - tb / 1.2) : q;
    if (rayA > 0.02 && t >= OPEN_START) {
      ctx.fillStyle = 'rgba(255, 230, 140, ' + (0.3 * rayA) + ')';
      var L = (opened ? 3.2 : 0.6 + 1.8 * q) * U;
      for (var k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(k * 0.16 * s, -bh);
        ctx.lineTo(k * 0.16 * s + k * 0.45 * s - 0.12 * s, -bh - L);
        ctx.lineTo(k * 0.16 * s + k * 0.45 * s + 0.12 * s, -bh - L);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.strokeStyle = '#ff5252'; ctx.fillStyle = C.bg;
    ctx.beginPath(); ctx.rect(-s / 2, -bh, s, bh); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = C.gold;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -bh); ctx.stroke();

    if (!opened || tb < 1.2) {
      ctx.save();
      if (!opened) {
        ctx.translate(0, -bh - lift); ctx.rotate(Math.sin(t * 22) * q * 0.07);
      } else {
        ctx.translate(tb * 2.2 * U, -bh - lift - (4.5 * tb - 5 * tb * tb) * U);
        ctx.rotate(tb * 4); ctx.globalAlpha = Math.max(0, 1 - tb / 1.2);
      }
      drawLid(s, lidH);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawBurst(f, t) {
    var tau = t - OPEN_AT;
    if (tau < 0 || !f.parts) return;
    var ox = presentX(f), oy = gy() - 0.9 * U;
    ctx.save();
    f.parts.forEach(function (p) {
      if (tau > 1.6) return;
      var px = ox + Math.cos(p.a) * p.s * U * tau, py = oy + Math.sin(p.a) * p.s * U * tau + 0.5 * 6 * U * tau * tau;
      ctx.globalAlpha = 1 - tau / 1.6; ctx.fillStyle = p.c;
      ctx.fillRect(px - 2, py - 2, 4, 4);
    });
    var fade = clamp((CUT_T - t) / 0.5, 0, 1);
    ctx.fillStyle = C.gold; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold ' + U * 0.5 + 'px system-ui, sans-serif';
    for (var i = 0; i < 5; i++) {
      var ph = (tau * 0.7 + i / 5) % 1;
      ctx.globalAlpha = Math.sin(ph * Math.PI) * fade;
      ctx.fillText('♪', ox + (i - 2) * 0.45 * U + Math.sin(tau * 3 + i) * 0.2 * U, oy - 0.5 * U - ph * 3.2 * U);
    }
    ctx.restore();
  }

  // The earned tree-top star: a reveal with light behind it, then a gentle steady glow
  function drawTreeStar(f, t) {
    var s = deco.star;
    if (!s || t < s.appear) return;
    var cx = f.x + 0.5 * f.w * U, cy = gy() - f.h * U - U * 0.05, R = U * 0.34;
    var dur = s.fx ? STAR_ANIM : 0.4;
    var p = clamp((t - s.appear) / dur, 0, 1);
    var c1 = 1.70158, grow = 1 + (c1 + 1) * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);   // overshoot ease
    ctx.save();
    if (s.fx && p < 1) {
      var fade = 1 - p, i, a;
      var gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * (2 + 5 * p));
      gr.addColorStop(0, 'rgba(255, 244, 190, ' + (0.9 * fade) + ')');
      gr.addColorStop(1, 'rgba(255, 200, 60, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(cx, cy, R * (2 + 5 * p), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 226, 120, ' + (0.7 * fade) + ')';          // rotating rays
      for (i = 0; i < 12; i++) {
        a = i * Math.PI / 6 + p * 2.2;
        var len = R * (2.5 + 5 * p);
        ctx.beginPath(); ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a - 0.07) * len, cy + Math.sin(a - 0.07) * len);
        ctx.lineTo(cx + Math.cos(a + 0.07) * len, cy + Math.sin(a + 0.07) * len);
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255, 240, 170, ' + fade + ')'; ctx.lineWidth = 2;   // expanding ring
      ctx.beginPath(); ctx.arc(cx, cy, R * (1 + 4.5 * p), 0, Math.PI * 2); ctx.stroke();
    }
    var glow = (0.3 + 0.08 * Math.sin(anim * 2.2)) * (s.fx ? p : 1);
    var g2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.8);
    g2.addColorStop(0, 'rgba(255, 224, 120, ' + glow + ')');
    g2.addColorStop(1, 'rgba(255, 224, 120, 0)');
    ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(cx, cy, R * 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.shadowColor = C.gold; ctx.shadowBlur = U * 0.3;
    ctx.translate(cx, cy);
    if (s.fx && p < 1) ctx.rotate((1 - p) * -1.4);
    drawStar(0, 0, R * Math.max(0.001, grow));
    ctx.restore();
  }

  /* ---------- The home: fireplace, fire, house ---------- */
  function jit(a, b) { return (((a * 7 + b * 13) % 5) - 2) / 2; }   // deterministic -1..1

  function crookTransform(x, w, g) {
    ctx.translate(x + w / 2, g); ctx.rotate(0.07); ctx.translate(-(x + w / 2), -g);
  }

  function drawFireplace(F, t) {
    var fp = deco.fp;
    if (!fp || t < fp.appear) return;
    var g = gy(), x = F + FP_DX * U, w = FP_W * U, h = FP_H * U, rows = 10, rh = h / rows, bw = 0.62 * U;
    var p = fp.isNew ? clamp((t - fp.appear) / 2.8, 0, 1) : 1, nrows = Math.ceil(p * rows);
    ctx.save();
    if (fp.glow && p >= 1) {                      // all bricks collected: a small warm glow
      var gl = ctx.createRadialGradient(x + w / 2, g - h * 0.3, 0, x + w / 2, g - h * 0.3, 2.6 * U);
      gl.addColorStop(0, 'rgba(255, 150, 70, ' + (0.22 + 0.05 * Math.sin(anim * 2)) + ')');
      gl.addColorStop(1, 'rgba(255, 150, 70, 0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x + w / 2, g - h * 0.3, 2.6 * U, 0, Math.PI * 2); ctx.fill();
    }
    if (fp.crooked) crookTransform(x, w, g);
    ctx.lineWidth = Math.max(1.2, LW() * 0.6); ctx.lineJoin = 'round';
    for (var r = 0; r < nrows; r++) {
      var y0 = g - (r + 1) * rh, off = (r % 2) ? -bw / 2 : 0, i = 0;
      for (var bx = x + off; bx < x + w - 1; bx += bw, i++) {
        var l = Math.max(bx, x), rr = Math.min(bx + bw, x + w);
        var jx = fp.crooked ? jit(r, i) * 0.09 * U : 0, jy = fp.crooked ? jit(i, r) * 0.05 * U : 0;
        ctx.fillStyle = 'rgba(192, 86, 58, 0.28)'; ctx.strokeStyle = C.brick;
        ctx.beginPath(); ctx.rect(l + jx, y0 + jy, rr - l - 1, rh - 1); ctx.fill(); ctx.stroke();
      }
    }
    if (p >= 0.45) {                               // the opening (hearth)
      var ox = x + 0.3 * w, ow = 0.4 * w, oh = 0.46 * h;
      ctx.fillStyle = C.hearth; ctx.strokeStyle = '#7a3a2a';
      ctx.beginPath(); ctx.moveTo(ox, g); ctx.lineTo(ox, g - oh + ow / 2);
      ctx.arc(ox + ow / 2, g - oh + ow / 2, ow / 2, Math.PI, 0); ctx.lineTo(ox + ow, g); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    if (nrows >= rows) {                           // mantle
      ctx.fillStyle = '#6e3b2c'; ctx.strokeStyle = C.brick;
      ctx.beginPath(); ctx.rect(x - 0.18 * U, g - h - 0.2 * U, w + 0.36 * U, 0.2 * U); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function flame(cx, base, wd, ht, ph, col) {
    var h2 = ht * (0.85 + 0.15 * Math.sin(anim * 9 + ph)), sway = Math.sin(anim * 6 + ph) * wd * 0.15;
    ctx.beginPath(); ctx.moveTo(cx - wd / 2, base);
    ctx.quadraticCurveTo(cx - wd / 2, base - h2 * 0.55, cx + sway, base - h2);
    ctx.quadraticCurveTo(cx + wd / 2, base - h2 * 0.55, cx + wd / 2, base);
    ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  }

  function drawFire(F, t) {
    var fi = deco.fire, fp = deco.fp;
    if (!fi || !fp || t < fi.appear) return;
    var g = gy(), x = F + FP_DX * U, w = FP_W * U, cx = x + w / 2, base = g - 0.05 * U;
    ctx.save();
    if (fp.crooked) crookTransform(x, w, g);
    ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2, LW() * 1.3);
    ctx.strokeStyle = fi.lit ? '#8a5a35' : '#5a4636';                       // the logs
    ctx.beginPath(); ctx.moveTo(cx - 0.38 * U, base - 0.04 * U); ctx.lineTo(cx + 0.36 * U, base - 0.2 * U);
    ctx.moveTo(cx + 0.38 * U, base - 0.04 * U); ctx.lineTo(cx - 0.36 * U, base - 0.2 * U); ctx.stroke();
    if (fi.lit) {
      var grow = fi.isNew ? clamp((t - fi.appear) / 1.5, 0, 1) : 1, s = (fi.big ? 1.5 : 1) * grow;
      if (fi.big) {                                                          // all firewood: bigger, with a glow
        var gl = ctx.createRadialGradient(cx, g - 0.8 * U, 0, cx, g - 0.8 * U, 3.2 * U);
        gl.addColorStop(0, 'rgba(255, 140, 50, ' + (0.28 + 0.06 * Math.sin(anim * 5)) + ')');
        gl.addColorStop(1, 'rgba(255, 140, 50, 0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(cx, g - 0.8 * U, 3.2 * U, 0, Math.PI * 2); ctx.fill();
      }
      flame(cx, base - 0.1 * U, 0.7 * U * s, 0.95 * U * s, 0, '#ff7a1a');
      flame(cx - 0.2 * U * s, base - 0.1 * U, 0.4 * U * s, 0.6 * U * s, 2, '#ff9a2a');
      flame(cx + 0.2 * U * s, base - 0.1 * U, 0.4 * U * s, 0.6 * U * s, 4, '#ff9a2a');
      flame(cx, base - 0.1 * U, 0.35 * U * s, 0.55 * U * s, 1, '#ffd54f');
    }
    ctx.restore();
  }

  function housePts(F, crooked) {
    var base = [[HS.left, 0], [HS.left, HS.wallH], [HS.left - HS.over, HS.wallH], [(HS.left + HS.right) / 2, HS.apex],
      [HS.right + HS.over, HS.wallH], [HS.right, HS.wallH], [HS.right, 0]];
    var off = [[0.35, 0], [-0.25, -0.35], [-0.1, -0.55], [0.9, -0.45], [0.15, 0.25], [0.35, 0.3], [-0.35, 0]];
    var g = gy();
    return base.map(function (b, i) {
      var o = crooked ? off[i] : [0, 0];
      return [F + (b[0] + o[0]) * U, g - (b[1] + o[1]) * U];
    });
  }

  function drawWindow(F, hs, t, alpha) {
    var g = gy(), wx = F - 3.9 * U, wy = g - 4.9 * U, ww = 2.0 * U, wh = 2.0 * U, n = hs.panels.length;
    var cols = n <= 2 ? 2 : (n === 4 ? 2 : 3), rows = n <= 2 ? 1 : 2;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(8, 14, 28, 0.85)'; ctx.fillRect(wx, wy, ww, wh);
    var pw = ww / cols, ph = wh / rows;
    for (var i = 0; i < n; i++) {
      var tt = hs.appear + 5.0 + i * 0.15, pop = clamp((t - tt) / 0.25, 0, 1);
      if (pop <= 0) continue;
      var cx = i % cols, cy = Math.floor(i / cols), px = wx + cx * pw, py = wy + cy * ph;
      ctx.globalAlpha = alpha * 0.7 * pop; ctx.fillStyle = hs.panels[i];
      ctx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
      ctx.globalAlpha = alpha * 0.4 * pop; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(px + pw * 0.2, py + ph * 0.35); ctx.lineTo(px + pw * 0.4, py + ph * 0.15); ctx.stroke();
    }
    ctx.globalAlpha = alpha; ctx.strokeStyle = '#c9a27a'; ctx.lineWidth = LW() * 1.2;
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.beginPath();
    for (var c = 1; c < cols; c++) { ctx.moveTo(wx + c * pw, wy); ctx.lineTo(wx + c * pw, wy + wh); }
    for (var r = 1; r < rows; r++) { ctx.moveTo(wx, wy + r * ph); ctx.lineTo(wx + ww, wy + r * ph); }
    ctx.stroke();
    ctx.restore();
  }

  function drawHouse(F, t) {
    var hs = deco.house;
    if (!hs || t < hs.appear) return;
    var alpha = houseAlpha();
    if (alpha <= 0) return;
    var p = hs.isNew ? clamp((t - hs.appear) / 4.0, 0, 1) : 1;
    var closeP = hs.isNew ? clamp((t - (hs.appear + 4.0)) / 1.0, 0, 1) : 1;
    var pts = housePts(F, hs.crooked), g = gy();
    ctx.save();
    ctx.globalAlpha = alpha; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (closeP > 0) {                                           // glass closes the house: walls and roof are filled
      ctx.fillStyle = 'rgba(255, 196, 120, ' + (0.1 * closeP) + ')';
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]);
      ctx.lineTo(pts[5][0], pts[5][1]); ctx.lineTo(pts[6][0], pts[6][1]); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(150, 80, 60, ' + (0.3 * closeP) + ')';
      ctx.beginPath(); ctx.moveTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]); ctx.lineTo(pts[3][0], pts[3][1]);
      ctx.lineTo(pts[4][0], pts[4][1]); ctx.lineTo(pts[5][0], pts[5][1]); ctx.closePath(); ctx.fill();
    }
    // the planks: outline drawn in, three times thicker when all the wood was collected (insulation)
    ctx.strokeStyle = C.wood; ctx.lineWidth = LW() * (hs.thick ? 4.5 : 1.5);
    var len = 0, i;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (i = 1; i < pts.length; i++) { ctx.lineTo(pts[i][0], pts[i][1]); len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); }
    ctx.closePath(); len += Math.hypot(pts[0][0] - pts[6][0], pts[0][1] - pts[6][1]);
    if (p < 1) ctx.setLineDash([len * p, len * 2]);
    ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();

    if (closeP > 0) drawWindow(F, hs, t, alpha * closeP);

    if (p > 0.75) {                                             // chimney from the fireplace, through the roof
      var cp = clamp((p - 0.75) / 0.25, 0, 1), x1 = F + (FP_DX + 0.45) * U, x2 = F + (FP_DX + FP_W - 0.45) * U;
      var yb = g - (FP_H + 0.2) * U, yt = g - 7.62 * U;
      ctx.save();
      ctx.globalAlpha = alpha * cp; ctx.strokeStyle = C.brick; ctx.lineWidth = Math.max(1.5, LW() * 0.8);
      ctx.fillStyle = C.bg;
      ctx.beginPath(); ctx.rect(x1, yt, x2 - x1, yb - yt); ctx.fill(); ctx.stroke();
      for (var yy = yb - 0.4 * U; yy > yt + 0.1 * U; yy -= 0.4 * U) { ctx.beginPath(); ctx.moveTo(x1, yy); ctx.lineTo(x2, yy); ctx.stroke(); }
      ctx.beginPath(); ctx.rect(x1 - 0.1 * U, yt - 0.2 * U, x2 - x1 + 0.2 * U, 0.2 * U); ctx.fillStyle = '#6e3b2c'; ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  function drawSmoke(F, t) {
    var hs = deco.house;
    if (!deco.smoke || !hs || t < hs.appear + (hs.isNew ? 5.0 : 0)) return;
    var alpha = houseAlpha();
    if (alpha <= 0) return;
    var cx = F + (FP_DX + FP_W / 2) * U, y0 = gy() - 7.9 * U;
    ctx.save();
    ctx.lineWidth = Math.max(1.5, LW() * 0.8);
    for (var i = 0; i < 6; i++) {
      var ph = (anim * 0.3 + i / 6) % 1;
      var x = cx + Math.sin(ph * 6 + i) * 0.25 * U * ph + ph * 0.8 * U, y = y0 - ph * 1.6 * U, r = U * (0.14 + 0.3 * ph);
      ctx.globalAlpha = alpha * 0.7 * (1 - ph); ctx.strokeStyle = '#c9d4e4'; ctx.fillStyle = 'rgba(200, 212, 228, 0.18)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- The upright reindeer (final scene) and the armchair ---------- */
  var UPRIGHT = 0.75;                      // overall scale of the upright reindeer (about 1.7 avatar-heights tall)

  // A reindeer that stands and walks on two legs. o: { phase, amp, sy (squash/stretch), parts }
  // parts: 'all' (default) | 'head' (just the head and antlers, for the seated pose)
  function drawUprightDeer(cx, ground, o) {
    var sy = o.sy == null ? 1 : o.sy, S = UPRIGHT, headOnly = o.parts === 'head';
    var amp = o.amp || 0, ph = o.phase || 0;
    ctx.save();
    ctx.translate(cx, ground); ctx.scale(U * S, -U * S * sy);
    ctx.lineWidth = LW() / (U * S); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = C.deer; ctx.fillStyle = C.bg;
    var bob = headOnly ? 0 : Math.abs(Math.sin(ph)) * 0.04 * amp;
    ctx.translate(0, bob);
    var i, a;
    if (!headOnly) {
      for (i = 0; i < 2; i++) {                                    // legs
        a = Math.sin(ph + i * Math.PI) * amp * 0.5;
        var hx0 = (i ? -0.08 : 0.08), fx = hx0 + Math.sin(a) * 0.78, fy = 0.78 - Math.cos(a) * 0.78;
        ctx.beginPath(); ctx.moveTo(hx0, 0.78); ctx.lineTo(fx, fy); ctx.lineTo(fx + 0.1, fy); ctx.stroke();
      }
      ctx.beginPath(); ctx.ellipse(0, 1.12, 0.28, 0.4, 0.06, 0, Math.PI * 2); ctx.fill(); ctx.stroke();   // torso
      ctx.beginPath(); ctx.arc(-0.3, 0.9, 0.06, 0, Math.PI * 2); ctx.stroke();                              // tail
      for (i = 0; i < 2; i++) {                                    // arms swing against the legs
        a = Math.sin(ph + i * Math.PI + Math.PI) * amp * 0.5;
        ctx.beginPath(); ctx.moveTo(0.04, 1.38); ctx.lineTo(0.04 + Math.sin(a) * 0.5 + 0.1, 1.38 - Math.cos(a) * 0.5);
        ctx.stroke();
      }
    }
    // head, snout, ear, antlers and the red nose
    ctx.beginPath(); ctx.ellipse(0.1, 1.75, 0.2, 0.15, 0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0.28, 1.7, 0.1, 0.07, 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0.0, 1.9, 0.05, 0.09, -0.4, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.04, 1.88); ctx.lineTo(-0.05, 2.12); ctx.lineTo(-0.16, 2.22); ctx.moveTo(-0.05, 2.12); ctx.lineTo(-0.02, 2.28);
    ctx.moveTo(0.14, 1.88); ctx.lineTo(0.16, 2.12); ctx.lineTo(0.08, 2.24); ctx.moveTo(0.16, 2.12); ctx.lineTo(0.26, 2.2);
    ctx.stroke();
    ctx.fillStyle = C.deer; ctx.beginPath(); ctx.arc(0.17, 1.79, 0.02, 0, Math.PI * 2); ctx.fill();         // eye
    ctx.fillStyle = C.nose; ctx.strokeStyle = C.nose;
    ctx.beginPath(); ctx.arc(0.37, 1.71, 0.055, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // The armchair faces the fire (to the right). It is solid and filled green, so a seated reindeer
  // shows only its head, antlers and the arm resting on the armrest.
  var CHAIR_W = 1.7, CHAIR_SIDE = 1.3, CHAIR_BACK = 2.0;
  function chairLeft(F) { return F + 3.85 * U; }
  function chairFill() { return '#2f7d4f'; }

  function seatedAlpha() {
    if (!finale) return 0;
    if (finale.extraDone) return 1;                       // stays seated on the game over screen
    return finale.extraActive ? clamp((extraT - 8.0) / 0.6, 0, 1) : 0;
  }

  // The outer wall disappears during the final scene and stays gone afterwards
  function houseAlpha() {
    if (!finale) return 1;
    if (finale.extraActive) return 1 - clamp(extraT / 1.6, 0, 1);
    return finale.extraDone ? 0 : 1;
  }

  function drawArmchair(F) {
    if (!finale || !(finale.extraActive || finale.extraDone)) return;
    var a = finale.extraDone ? 1 : clamp((extraT - 0.8) / 1.0, 0, 1);
    if (a <= 0) return;
    var g = gy(), x = chairLeft(F), sa = seatedAlpha();
    ctx.save();
    ctx.globalAlpha = a; ctx.lineWidth = LW(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.fillStyle = chairFill(); ctx.strokeStyle = '#7be0a1';
    // backrest (behind the reindeer)
    ctx.beginPath(); ctx.rect(x, g - CHAIR_BACK * U, 0.5 * U, CHAIR_BACK * U); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 0.25 * U, g - CHAIR_BACK * U, 0.25 * U, Math.PI, 0); ctx.fill(); ctx.stroke();
    // the seated reindeer: only the head and antlers show above the armrest
    if (sa > 0) {
      ctx.globalAlpha = a * sa;
      drawUprightDeer(x + 1.0 * U, g - 0.4 * U, { parts: 'head' });
      ctx.globalAlpha = a;
    }
    // solid side panel and armrest: hides the body
    ctx.fillStyle = chairFill(); ctx.strokeStyle = '#7be0a1';
    ctx.beginPath(); ctx.rect(x + 0.3 * U, g - CHAIR_SIDE * U, (CHAIR_W - 0.3) * U, CHAIR_SIDE * U); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3e9a63';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x + 0.25 * U, g - (CHAIR_SIDE + 0.18) * U, (CHAIR_W - 0.2) * U, 0.22 * U, 0.1 * U);
    else ctx.rect(x + 0.25 * U, g - (CHAIR_SIDE + 0.18) * U, (CHAIR_W - 0.2) * U, 0.22 * U);
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 0.9 * U, g - 0.9 * U); ctx.lineTo(x + 1.4 * U, g - 0.9 * U);   // seam
    ctx.globalAlpha = a * 0.5; ctx.stroke(); ctx.globalAlpha = a;
    // the arm resting on the armrest (outline only)
    if (sa > 0) {
      ctx.globalAlpha = a * sa; ctx.strokeStyle = C.deer; ctx.lineWidth = LW() * 1.2;
      ctx.beginPath(); ctx.moveTo(x + 1.0 * U, g - 1.68 * U); ctx.lineTo(x + 1.26 * U, g - 1.6 * U);
      ctx.lineTo(x + 1.6 * U, g - 1.55 * U); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + 1.64 * U, g - 1.54 * U, 0.05 * U, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- Santa (levels 9 and 10) ---------- */
  // On foot: as tall as the avatar. Drawn in outline like everything else.
  function drawSanta(x, g, flip) {
    ctx.save();
    ctx.translate(x + (flip ? 0.85 * U : 0), g); ctx.scale(flip ? -U : U, -U);   // y up, origin at the left foot edge
    ctx.translate(0.425, 0);
    ctx.lineWidth = LW() / U; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.fillStyle = C.bg;
    ctx.strokeStyle = '#8a6a4a';                                                   // boots
    ctx.beginPath(); ctx.rect(-0.2, 0, 0.16, 0.1); ctx.rect(0.04, 0, 0.16, 0.1); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ff5252';
    ctx.beginPath(); ctx.rect(-0.18, 0.1, 0.36, 0.26); ctx.fill(); ctx.stroke();    // trousers
    ctx.beginPath(); ctx.ellipse(0, 0.52, 0.31, 0.24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();   // coat and belly
    ctx.strokeStyle = '#f0f0f0';
    ctx.beginPath(); ctx.moveTo(-0.3, 0.5); ctx.lineTo(0.3, 0.5); ctx.moveTo(0, 0.3); ctx.lineTo(0, 0.74); ctx.stroke();  // belt, trim
    ctx.strokeStyle = C.gold; ctx.beginPath(); ctx.rect(-0.05, 0.46, 0.1, 0.08); ctx.stroke();       // buckle
    ctx.strokeStyle = '#ff5252';
    ctx.beginPath(); ctx.moveTo(0.27, 0.66); ctx.lineTo(0.4, 0.5); ctx.moveTo(-0.27, 0.66); ctx.lineTo(-0.4, 0.5); ctx.stroke();  // arms
    ctx.strokeStyle = '#f1c9a5';                                                   // face, white beard, red hat
    ctx.beginPath(); ctx.arc(0, 0.83, 0.11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#f0f0f0'; ctx.beginPath(); ctx.arc(0, 0.82, 0.11, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.strokeStyle = '#ff5252';
    ctx.beginPath(); ctx.moveTo(-0.12, 0.89); ctx.lineTo(0.05, 1.0); ctx.lineTo(0.12, 0.89); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#f0f0f0'; ctx.beginPath(); ctx.arc(0.05, 1.0, 0.03, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // Santa flying on a sleigh pulled by one reindeer. Local box: SLEIGH_W wide, 1.1 tall; base = box bottom.
  function drawSleigh(x, base, flip, ph) {
    var w = SLEIGH_W * U;
    ctx.save();
    ctx.translate(x + (flip ? w : 0), base); ctx.scale(flip ? -1 : 1, 1);
    ctx.lineWidth = LW(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function P2(a, b) { return [a * U, -b * U]; }
    function poly(pts, close) {
      ctx.beginPath();
      pts.forEach(function (p, i) { var q = P2(p[0], p[1]); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
      if (close) ctx.closePath();
    }
    // the reindeer in front (nose-less, galloping)
    drawDeer(1.5 * U, 0, { pose: 'stand', nose: false, amp: 1.3, phase: anim * 9 + ph, flip: false });
    ctx.strokeStyle = '#c9a27a'; ctx.lineWidth = LW() * 0.7;                    // reins
    poly([[1.55, 0.6], [1.3, 0.5]], false); ctx.stroke();
    ctx.lineWidth = LW();
    // the sack of presents
    ctx.fillStyle = C.bg; ctx.strokeStyle = '#c9a27a';
    var sk = P2(0.18, 0.62); ctx.beginPath(); ctx.arc(sk[0], sk[1], 0.2 * U, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Santa sitting in the sleigh: head, hat, beard, coat
    ctx.strokeStyle = '#ff5252';
    var co = P2(0.78, 0.66); ctx.beginPath(); ctx.ellipse(co[0], co[1], 0.26 * U, 0.2 * U, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    var hd = P2(0.8, 0.92); ctx.strokeStyle = '#f1c9a5'; ctx.beginPath(); ctx.arc(hd[0], hd[1], 0.12 * U, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#f0f0f0'; ctx.beginPath(); ctx.arc(hd[0], hd[1] + 0.01 * U, 0.12 * U, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.strokeStyle = '#ff5252';
    poly([[0.67, 0.98], [0.85, 1.1], [0.93, 0.98]], true); ctx.fill(); ctx.stroke();
    var pm = P2(0.85, 1.1); ctx.strokeStyle = '#f0f0f0'; ctx.beginPath(); ctx.arc(pm[0], pm[1], 0.03 * U, 0, Math.PI * 2); ctx.stroke();
    // the sleigh body and curled runner
    ctx.strokeStyle = '#ff5252'; ctx.fillStyle = C.bg;
    poly([[0.05, 0.72], [0.05, 0.3], [1.3, 0.3], [1.2, 0.55], [0.45, 0.55], [0.25, 0.72]], true); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = C.gold;
    var r0 = P2(0.0, 0.26), r1 = P2(0.15, 0.1), r2 = P2(1.15, 0.1), r3 = P2(1.42, 0.2), r4 = P2(1.35, 0.42);
    ctx.beginPath(); ctx.moveTo(r0[0], r0[1]); ctx.quadraticCurveTo(r1[0] - 0.1 * U, r1[1], r1[0], r1[1]);
    ctx.lineTo(r2[0], r2[1]); ctx.quadraticCurveTo(r3[0], r3[1], r4[0], r4[1]); ctx.stroke();
    ctx.restore();
  }

  function drawFinale(f, t) {
    var g = gy(), w = f.w * U, h = f.h * U;
    if (level >= HOME_FROM && !f.noPresent) drawHouse(f.x, t);          // behind everything else
    drawTree(f.x, g, w, h, clamp((t - 0.3) / 2.7, 0, 1));
    if (t >= 3) drawDeco(f, t);
    drawTreeStar(f, t);
    if (!f.noPresent) {
      if (level >= HOME_FROM) { drawFireplace(f.x, t); drawFire(f.x, t); drawSmoke(f.x, t); drawArmchair(f.x); }
      drawPresent(f, t); drawBurst(f, t);
    }
  }

  function drawPenguin(l, top, w, h, ph) {
    ctx.save();
    ctx.lineWidth = LW(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = C.penguin; ctx.fillStyle = C.bg;
    ctx.beginPath(); ctx.ellipse(l + w * 0.46, top + h / 2, w * 0.42, h * 0.48, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    var hx = l + w * 0.88, hy = top + h * 0.45, r = h * 0.34;
    ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = C.beak; ctx.fillStyle = C.beak;
    ctx.beginPath(); ctx.moveTo(hx + r * 0.8, hy - h * 0.12); ctx.lineTo(hx + r + U * 0.12, hy + h * 0.05);
    ctx.lineTo(hx + r * 0.8, hy + h * 0.18); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = C.penguin; ctx.beginPath(); ctx.arc(hx + r * 0.1, hy - r * 0.2, Math.max(1.5, U * 0.025), 0, Math.PI * 2); ctx.fill();
    // curved "<" wing that sways up and down about the middle of its right-hand side
    ctx.strokeStyle = C.penguin;
    var WING = 0.4;
    var L = w * 0.24 * WING, sp = h * 0.5 * WING;
    var wy = top + h * 0.5 + h * 0.2;
    var wx = l + w * 0.46 + 0.85 * L;
    var swayAmp = Math.asin(Math.min(1, 0.3 * 2 * sp / (1.7 * L)));
    ctx.save();
    ctx.translate(wx, wy); ctx.rotate(Math.sin(anim * 12 + ph) * swayAmp);
    ctx.beginPath(); ctx.moveTo(0, -sp);
    ctx.quadraticCurveTo(-L * 0.8, -sp * 0.75, -L * 1.7, 0);
    ctx.quadraticCurveTo(-L * 0.8, sp * 0.75, 0, sp);
    ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(l + w * 0.1, top + h * 0.28); ctx.lineTo(l - w * 0.04, top + h * 0.5);
    ctx.lineTo(l + w * 0.1, top + h * 0.72); ctx.stroke();
    ctx.restore();
  }

  function drawBank(x, g, w, h) {
    ctx.save();
    ctx.lineWidth = LW(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = C.snow; ctx.fillStyle = C.bg;
    ctx.beginPath(); ctx.moveTo(x, g);
    ctx.bezierCurveTo(x + 0.12 * w, g - 1.33 * h, x + 0.88 * w, g - 1.33 * h, x + w, g);
    ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 0.6;
    ctx.beginPath(); ctx.moveTo(x + 0.22 * w, g - 0.4 * h);
    ctx.quadraticCurveTo(x + 0.35 * w, g - 0.65 * h, x + 0.5 * w, g - 0.62 * h); ctx.stroke();
    ctx.restore();
  }

  function drawBall(cx, cy, r) {
    ctx.save();
    ctx.lineWidth = LW(); ctx.lineCap = 'round';
    ctx.strokeStyle = C.ball; ctx.fillStyle = C.bg;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.55, anim * 6, anim * 6 + 2); ctx.stroke();
    ctx.restore();
  }

  // Collectibles ---------------------------------------------------------------------------
  // Ornament: the snowball shape in colour, with a small cap on top (blinking from level 5)
  function drawOrnament(cx, cy, r, color, blink) {
    var on = !blink || (Math.floor(anim / (BLINK_PERIOD / 2)) % 2 === 0);
    ctx.save();
    ctx.lineWidth = LW(); ctx.lineCap = 'round';
    ctx.globalAlpha = on ? 1 : 0.35;
    ctx.fillStyle = '#d9c27a';
    ctx.fillRect(cx - r * 0.28, cy - r - r * 0.4, r * 0.56, r * 0.4);
    ctx.strokeStyle = color; ctx.fillStyle = color;
    ctx.globalAlpha = (on ? 1 : 0.35) * 0.45;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = on ? 1 : 0.35;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.55, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
    if (blink && on) {
      ctx.globalAlpha = 0.25; ctx.strokeStyle = color;
      ctx.beginPath(); ctx.arc(cx, cy, r * 1.5, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawItem(o) {
    var r = o.w * U / 2, cx = o.x + r, cy = gy() - o.lane * U;
    if (o.kind === 'orn' || o.kind === 'blink') { drawOrnament(cx, cy, r, o.color, o.blink); return; }
    ctx.save();
    ctx.lineWidth = LW(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (o.kind === 'brick') {
      ctx.fillStyle = 'rgba(192, 86, 58, 0.5)'; ctx.strokeStyle = '#e08a6a';
      ctx.beginPath(); ctx.rect(cx - r, cy - r * 0.6, 2 * r, r * 1.2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r * 0.6); ctx.lineTo(cx, cy); ctx.stroke();
    } else if (o.kind === 'log') {
      ctx.fillStyle = 'rgba(140, 90, 53, 0.55)'; ctx.strokeStyle = '#c08a55';
      ctx.beginPath(); ctx.rect(cx - r, cy - r * 0.55, 2 * r, r * 1.1); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx - r, cy, r * 0.28, r * 0.55, 0, 0, Math.PI * 2); ctx.fillStyle = '#d9b27a'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx - r, cy, r * 0.12, r * 0.25, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (o.kind === 'wood') {
      ctx.translate(cx, cy); ctx.rotate(-0.35);
      ctx.fillStyle = 'rgba(217, 178, 122, 0.55)'; ctx.strokeStyle = C.wood;
      ctx.beginPath(); ctx.rect(-r * 1.15, -r * 0.3, r * 2.3, r * 0.6); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.9, -r * 0.1); ctx.lineTo(r * 0.4, -r * 0.1);
      ctx.moveTo(-r * 0.5, r * 0.12); ctx.lineTo(r * 0.9, r * 0.12); ctx.stroke();
      ctx.fillStyle = '#e8d2a8'; ctx.beginPath(); ctx.arc(-r * 0.95, 0, r * 0.07, 0, Math.PI * 2); ctx.fill();
    } else if (o.kind === 'glass') {
      ctx.fillStyle = o.color; ctx.globalAlpha = 0.4;
      ctx.beginPath(); ctx.rect(cx - r * 0.85, cy - r * 0.85, r * 1.7, r * 1.7); ctx.fill();
      ctx.globalAlpha = 1; ctx.strokeStyle = o.color; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.moveTo(cx - r * 0.5, cy - r * 0.1); ctx.lineTo(cx - r * 0.1, cy - r * 0.5); ctx.stroke();
    }
    ctx.restore();
  }

  function drawObstacle(o) {
    var g = gy(), wpx = o.w * U, hpx = o.h * U, labelX = o.x + wpx / 2, labelY;
    if (o.type === 'bank') drawBank(o.x, g, wpx, hpx);
    else if (o.type === 'tree') drawTree(o.x, g, wpx, hpx, 1);
    else if (o.type === 'deer') {
      var fly = o.lane > 0;
      var base = fly ? g - (o.lane * U - hpx / 2) + Math.sin(anim * 9 + o.ph) * 0.05 * U : g;
      drawDeer(o.x, base, { pose: 'stand', nose: false, amp: fly ? 1.3 : 0, phase: fly ? anim * 9 + o.ph : 0, flip: o.flip });
    }
    else if (o.type === 'santa') drawSanta(o.x, g, o.flip);
    else if (o.type === 'sleigh') {
      var sb = g - (o.lane * U - hpx / 2) + Math.sin(anim * 5 + o.ph) * 0.05 * U;
      drawSleigh(o.x, sb, o.flip, o.ph);
    }
    else if (o.type === 'ball') drawBall(o.x + wpx / 2, g - o.lane * U, wpx / 2);
    else if (o.type === 'penguin') drawPenguin(o.x, g - o.lane * U - hpx / 2, wpx, hpx, o.ph);
    if (state === 'intro' && o.label) {
      ctx.save();
      ctx.font = Math.max(10, U * 0.28) + 'px system-ui, sans-serif';
      ctx.fillStyle = C.muted; ctx.textAlign = 'center';
      labelY = o.lane ? g - o.lane * U - hpx / 2 - U * 0.2 : g + U * 0.6;
      ctx.fillText(o.label, labelX, labelY);
      ctx.restore();
    }
  }

  function drawBackdrop() {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, Hc);
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff';
    stars.forEach(function (s) {
      ctx.globalAlpha = 0.45 + 0.35 * Math.sin(anim * 1.4 + s[3]);
      ctx.font = 'bold ' + Math.round(U * (0.3 + 0.12 * s[2])) + 'px system-ui, sans-serif';
      ctx.fillText('*', s[0] * W, s[1] * Hc);
    });
    if (snow.length && snowA > 0) {                // snow: small "." flakes (from level 4)
      ctx.fillStyle = '#ffffff';
      for (var sz = 0; sz < 3; sz++) {
        ctx.font = 'bold ' + Math.round(U * (0.4 + 0.18 * sz)) + 'px system-ui, sans-serif';
        ctx.globalAlpha = snowA * (0.5 + 0.2 * sz);
        for (var i = 0; i < snow.length; i++) if (snow[i].s === sz) ctx.fillText('.', snow[i].x, snow[i].y);
      }
    }
    ctx.restore();
    var g = gy();
    ctx.strokeStyle = C.ground; ctx.lineCap = 'butt'; ctx.lineWidth = Math.max(4, U * 0.14);
    ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(W, g); ctx.stroke();
    if (state !== 'intro') {
      ctx.lineWidth = 2; ctx.lineCap = 'round';
      var sp = 2.2 * U;
      for (var row = 0; row < 2; row++) {
        ctx.strokeStyle = row ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.55)';
        var shift = row ? sp / 2 : 0;
        for (var x = -((groundOff + shift) % sp); x < W; x += sp) {
          ctx.beginPath(); ctx.moveTo(x, g + U * (0.22 + 0.23 * row)); ctx.lineTo(x + 0.6 * U, g + U * (0.22 + 0.23 * row)); ctx.stroke();
        }
      }
    }
  }

  // The all-objectives scene: the avatar stands up, walks to the armchair and sits by the fire
  //   0 - 1.8   the avatar waits as usual
  //   1.8 - 3.0 it swaps for the upright reindeer (crouched), which straightens up
  //   3.0 - 8.0 it walks to the armchair
  //   8.0 - 8.6 it sits down: the upright figure fades behind the chair as the seated pose appears
  function extraPose() {
    var T = extraT, F = finale.x, g = gy();
    var left0 = F - 3.55 * U, x0 = F - 2.975 * U, x1 = chairLeft(F) + 1.0 * U - 0.0 * U;
    var w = clamp((T - 3) / 5, 0, 1), walking = T >= 3 && T < 8;
    var r = clamp((T - 2.2) / 0.8, 0, 1), c1 = 1.70158;
    var rise = 1 + (c1 + 1) * Math.pow(r - 1, 3) + c1 * Math.pow(r - 1, 2);        // overshoot
    var sy = T < 2.2 ? 0.6 : 0.6 + 0.4 * rise;
    var swap = clamp((T - 1.8) / 0.4, 0, 1), fade = 1 - seatedAlpha();
    return { left0: left0, cx: x0 + (x1 - x0) * w, swap: swap, sy: sy, alpha: fade,
      amp: walking ? 1 : 0, phase: walking ? anim * 7 : 0 };
  }

  function drawPlayer() {
    if (finale && finale.extraDone) return;          // the reindeer is in the armchair (drawn with it)
    if (finale && finale.extraActive) {
      var e = extraPose();
      ctx.save();
      if (e.swap < 1) {                           // the ordinary avatar, fading into the upright reindeer
        ctx.globalAlpha = 1 - e.swap;
        drawDeer(e.left0, gy(), { pose: 'stand', nose: true, amp: 0, phase: 0 });
      }
      if (e.swap > 0 && e.alpha > 0) {
        ctx.globalAlpha = e.swap * e.alpha;
        drawUprightDeer(e.cx, gy(), { sy: e.sy, amp: e.amp, phase: e.phase });
      }
      ctx.restore();
      return;
    }
    var sit = P.down && !P.air && state === 'playing';
    var bob = (!P.air && ramp > 0 && !sit) ? Math.abs(Math.sin(runPhase)) * 0.03 * U : 0;
    var blink = invuln > 0 && Math.floor(anim * 12) % 2 === 0;       // protected after losing a life: flicker
    if (blink) { ctx.save(); ctx.globalAlpha = 0.3; }
    drawDeer(ax() - 0.55 * U, gy() - P.y * U - bob,
      { pose: sit ? 'sit' : 'stand', nose: true, air: P.air, amp: ramp, phase: runPhase });
    if (blink) ctx.restore();
  }

  function drawSign() {
    var t = cutT - OPEN_AT;
    if (state !== 'cutscene' || !finale || finale.extraActive || t < 0 || t > SIGN_T) return;
    var a = Math.min(clamp(t / 0.3, 0, 1), clamp((SIGN_T - t) / 0.4, 0, 1));
    var fs = Math.max(13, U * 0.5);
    var l1 = finale.song ? 'You\'ve unlocked ' + finale.song.title + '!'
      : (level >= FINAL_LEVEL ? 'Your home is complete!' : 'A new present!');
    var l2 = 'Congratulations!!!';
    ctx.save();
    ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold ' + fs + 'px system-ui, sans-serif';
    var bw = Math.min(W - 16, Math.max(ctx.measureText(l1).width, 8 * U) + 2 * U), bh = fs * 3.4;
    var bx = W / 2 - bw / 2, by = Hc * 0.42 - bh / 2;
    ctx.fillStyle = 'rgba(8, 18, 36, 0.9)'; ctx.strokeStyle = C.gold; ctx.lineWidth = 2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 12); else ctx.rect(bx, by, bw, bh);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fillText(l1, W / 2, by + bh * 0.33, bw - 16);
    ctx.font = 'bold ' + fs * 1.3 + 'px system-ui, sans-serif'; ctx.fillStyle = C.gold;
    ctx.fillText(l2, W / 2, by + bh * 0.7, bw - 16);
    ctx.restore();
  }

  function itemHud() {
    switch (lv.kind) {
      case 'orn': return 'Ornaments ' + lv.collected + '/' + lv.quota;
      case 'blink': return 'Lights ' + lv.collected + '/' + lv.quota;
      case 'brick': return 'Bricks ' + lv.collected + '/' + lv.quota;
      case 'log': return 'Firewood ' + lv.collected + '/' + lv.quota;
      case 'house': return 'Planks ' + lv.by.wood + '/' + lv.q.wood + '  Glass ' + lv.by.glass + '/' + lv.q.glass;
      default: return '';
    }
  }

  function drawHUD() {
    ctx.save();
    var fs = Math.max(11, U * 0.38);
    ctx.font = fs + 'px system-ui, sans-serif'; ctx.fillStyle = C.text;
    if (state === 'intro') {
      ctx.textAlign = 'center';
      ctx.font = 'bold ' + fs * 1.15 + 'px system-ui, sans-serif';
      ctx.fillText('Silent Night: press ↑ or ↓ to start', W / 2, U * 0.85);
      ctx.textAlign = 'left'; ctx.fillStyle = mode !== 'lives' || holdKey ? C.gold : C.muted;
      ctx.font = 'bold ' + fs * 0.8 + 'px system-ui, sans-serif';
      var ml = holdKey ? 'Hold ' + holdKey.toUpperCase() + '… ' + holdTime.toFixed(1) + ' / ' + MODE_HOLD + ' s'
        : (mode === 'story' ? 'STORY MODE' : mode === 'hardcore' ? 'HARDCORE' : 'STANDARD · ' + START_LIVES + ' lives');
      ctx.fillText(ml, U * 0.4, U * 0.8);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText('Level ' + level + (mode === 'story' ? ' · story' : mode === 'hardcore' ? ' · hardcore' : ''), U * 0.4, U * 0.8);
      ctx.textAlign = 'right';
      ctx.fillText('Score ' + Math.floor(score) + '   Best ' + best, W - U * 0.4, U * 0.8);
      if (mode === 'lives') {                        // lives: red noses under the score card (lost ones are hollow)
        for (var li = 0; li < START_LIVES; li++) {
          var nx = W - U * 0.55 - (START_LIVES - 1 - li) * U * 0.42, ny = U * 1.3, alive = li < lives;
          ctx.beginPath(); ctx.arc(nx, ny, U * 0.14, 0, Math.PI * 2);
          if (alive) { ctx.fillStyle = C.nose; ctx.fill(); }
          else { ctx.strokeStyle = 'rgba(255, 42, 42, 0.45)'; ctx.lineWidth = 1.5; ctx.stroke(); }
        }
        ctx.fillStyle = C.text;
      }
      if (state === 'cutscene') {
        ctx.textAlign = 'center'; ctx.fillStyle = C.gold;
        ctx.fillText('Level ' + level + ' complete!', W / 2, U * 0.8);
      } else if (state === 'playing' && lv.quota > 0) {
        ctx.textAlign = 'center'; ctx.fillStyle = C.text;
        var label = itemHud();
        ctx.fillText(label, W / 2 + U * 0.25, U * 0.8);
        if (lv.color) {
          ctx.fillStyle = lv.color;
          ctx.beginPath(); ctx.arc(W / 2 - ctx.measureText(label).width / 2 - U * 0.1, U * 0.68, U * 0.14, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    // sound hints
    ctx.font = fs * 0.7 + 'px system-ui, sans-serif'; ctx.fillStyle = C.muted;
    ctx.textAlign = 'left';
    if (curSong) ctx.fillText('♪ ' + curSong.title, U * 0.4, Hc - U * 0.2);
    ctx.textAlign = 'right';
    var muted = false;
    try { muted = !!(M && M.isMuted && M.isMuted()); } catch (e) { /* ignore */ }
    if (M && state !== 'intro') ctx.fillText('M: sound ' + (muted ? 'off' : 'on'), W - U * 0.4, Hc - U * 0.2);

    if (paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 0, W, Hc);
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
      ctx.font = 'bold ' + fs * 2 + 'px system-ui, sans-serif';
      ctx.fillText('Paused', W / 2, Hc * 0.42);
      ctx.font = fs * 0.95 + 'px system-ui, sans-serif'; ctx.fillStyle = C.muted;
      ctx.fillText('Press Space or click to resume', W / 2, Hc * 0.42 + fs * 1.8);
    }
    if (state === 'dead') {
      // game over screen: the score is the star of it
      ctx.fillStyle = 'rgba(4, 10, 22, 0.72)'; ctx.fillRect(0, 0, W, Hc);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff'; ctx.font = 'bold ' + fs * 1.7 + 'px system-ui, sans-serif';
      ctx.fillText('Game over', W / 2, Hc * 0.19);
      ctx.font = fs * 0.95 + 'px system-ui, sans-serif';
      if (finishedGame) { ctx.fillStyle = C.gold; ctx.fillText('You finished all ' + FINAL_LEVEL + ' levels!', W / 2, Hc * 0.29); }
      else { ctx.fillStyle = C.muted; ctx.fillText('You reached level ' + level, W / 2, Hc * 0.29); }
      ctx.fillStyle = C.muted; ctx.font = fs * 0.8 + 'px system-ui, sans-serif';
      ctx.fillText('YOUR SCORE' + (mode === 'story' ? ' (story mode, half points)' : ''), W / 2, Hc * 0.42);
      ctx.save();
      ctx.shadowColor = 'rgba(255, 213, 79, 0.7)'; ctx.shadowBlur = fs * 1.2;
      ctx.fillStyle = C.gold; ctx.font = 'bold ' + fs * 3.4 + 'px system-ui, sans-serif';
      ctx.fillText(String(Math.floor(score)), W / 2, Hc * 0.64);
      ctx.restore();
      ctx.font = fs + 'px system-ui, sans-serif';
      if (newBest) { ctx.fillStyle = C.gold; ctx.fillText('New best score!', W / 2, Hc * 0.75); }
      else if (mode !== 'story') { ctx.fillStyle = C.text; ctx.fillText('Best ' + best, W / 2, Hc * 0.75); }
      ctx.fillStyle = C.muted; ctx.font = fs * 0.9 + 'px system-ui, sans-serif';
      ctx.fillText('Press ↑ or ↓ to play again', W / 2, Hc * 0.89);
    }
    ctx.restore();
    drawSign();
  }

  function draw() {
    ctx.clearRect(0, 0, W, Hc);
    drawBackdrop();
    var camOn = Math.abs(cam.z - 1) > 0.001 || Math.abs(cam.dx) > 0.5;
    if (camOn) {                       // pulled-back / panned view for the home-building scenes
      ctx.save();
      ctx.translate(W / 2, gy()); ctx.scale(cam.z, cam.z); ctx.translate(-(W / 2 + cam.dx), -gy());
    }
    obstacles.forEach(drawObstacle);
    items.forEach(drawItem);
    if (finale) drawFinale(finale, cutT);
    drawPlayer();
    pops.forEach(function (p) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p.t / 0.4); ctx.strokeStyle = p.c; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, U * (0.3 + Math.min(p.t, 0.4) * 2), 0, Math.PI * 2); ctx.stroke();
      if (p.txt) {                                   // floating "+5"
        ctx.globalAlpha = Math.max(0, 1 - p.t / 0.8); ctx.fillStyle = '#ffffff';
        ctx.font = 'bold ' + Math.round(U * 0.4) + 'px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(p.txt, p.x, p.y - U * 0.5 - p.t * U * 1.2);
      }
      ctx.restore();
    });
    if (camOn) ctx.restore();
    drawHUD();
  }

  /* ---------- Fallback: static avatar + decorated tree ---------- */
  function drawFallback() {
    try {
      state = 'intro'; groundOff = 0; ramp = 0; level = 1; cam = { z: 1, dx: 0 };
      if (!slots.length) genSlots();
      deco = freshDeco();
      deco.lightColors = ['#4fc3f7', '#ff8ad8', '#ffd54f'];
      deco.lines = [{ appear: 0 }, { appear: 0 }, { appear: 0 }, { appear: 0 }, { appear: 0 }];
      for (var i = 0; i < 9; i++) deco.dots.push({ slot: i, color: ORN_COLORS[i % ORN_COLORS.length], appear: 0 });
      deco.star = { appear: 0, fx: false };
      ctx.clearRect(0, 0, W, Hc);
      drawBackdrop();
      drawDeer(W / 2 - 2.4 * U, gy(), { pose: 'stand', nose: true, amp: 0, phase: 0 });
      drawFinale({ x: W / 2 + 0.2 * U, w: TREE_W, h: TREE_H, noPresent: true }, 99);
      ctx.font = Math.max(11, U * 0.34) + 'px system-ui, sans-serif';
      ctx.fillStyle = C.muted; ctx.textAlign = 'center';
      ctx.fillText('Mini-game unavailable — sorting is not affected', W / 2, U * 0.9);
    } catch (e) {
      if (fallbackEl) fallbackEl.style.display = 'flex';
    }
  }

  function fail(e) {
    broken = true;
    try { cancelAnimationFrame(raf); } catch (_) { /* ignore */ }
    try { audio('stop', 0.1); } catch (_) { /* ignore */ }
    try { console.error('Santa\'s Helper stopped:', e); } catch (_) { /* ignore */ }
    drawFallback();
  }

  /* ---------- Loop ---------- */
  function frame(ts) {
    raf = requestAnimationFrame(frame);
    try {
      var dt = Math.min(0.05, (ts - last) / 1000 || 0);
      last = ts;
      step(dt); draw();
    } catch (e) { fail(e); }
  }

  function init() {
    ctx = canvas.getContext('2d');
    if (!ctx) { if (fallbackEl) fallbackEl.style.display = 'flex'; return; }
    resize(); toIntro();
    var onResize = function () {
      try { resize(); if (broken) drawFallback(); else if (state === 'intro') buildIntro(); }
      catch (e) { fail(e); }
    };
    if (window.ResizeObserver) new ResizeObserver(onResize).observe(canvas.parentNode);
    else window.addEventListener('resize', onResize);
    raf = requestAnimationFrame(frame);
  }

  try { init(); } catch (e) { fail(e); }
})();
