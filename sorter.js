(function () {
  'use strict';

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];
  var IMG_RE = /\.(jpe?g|png|heic|heif|tiff?|webp|gif|avif|dng|cr2|cr3|nef|arw|orf|rw2|raf)$/i;
  var VID_RE = /\.(mp4|m4v|mov|3gp|3g2|avi|mkv|webm|mts|m2ts|mpe?g|wmv|flv|mxf)$/i;
  var MP4_RE = /\.(mp4|m4v|mov|3gp|3g2)$/i;   // container formats whose metadata we parse ourselves
  var MAX_MOOV = 48 * 1024 * 1024;            // skip absurdly large metadata boxes
  var MAC_EPOCH = 2082844800;                 // seconds between 1904-01-01 and 1970-01-01
  var CLUSTER_KM = 15;
  var META_WEIGHT = 0.15; // share of the progress bar used by the metadata pass

  var $ = function (id) { return document.getElementById(id); };
  var btn = $('loadBtn'), fill = $('fill'), track = $('track'), pctEl = $('pct'),
    etaEl = $('eta'), panel = $('statusPanel'), titleEl = $('statusTitle'), bodyEl = $('statusBody');

  var running = false, t0 = 0, smoothRem = null, lastPaint = 0;

  /* ---------- UI helpers ---------- */
  function setStatus(title, lines, kind) {
    panel.className = kind || '';
    titleEl.textContent = title;
    bodyEl.textContent = '';
    (lines || []).forEach(function (l) {
      var p = document.createElement('p');
      p.textContent = l;
      bodyEl.appendChild(p);
    });
  }

  function fmt(sec) {
    sec = Math.max(0, Math.round(sec));
    if (sec < 60) return sec + 's';
    var m = Math.floor(sec / 60), s = sec % 60;
    if (m < 60) return m + 'm ' + (s < 10 ? '0' : '') + s + 's';
    return Math.floor(m / 60) + 'h ' + (m % 60) + 'm';
  }

  function setProgress(frac, force) {
    var now = performance.now();
    if (!force && now - lastPaint < 80) return;
    lastPaint = now;
    frac = Math.max(0, Math.min(1, frac));
    fill.style.clipPath = 'inset(0 ' + ((1 - frac) * 100).toFixed(2) + '% 0 0)';
    pctEl.textContent = Math.floor(frac * 100) + '%';
    var el = (now - t0) / 1000;
    if (frac >= 1) {
      etaEl.textContent = 'Done in ' + fmt(el);
    } else if (frac > 0.02 && el > 2) {
      var rem = el * (1 - frac) / frac;
      smoothRem = smoothRem == null ? rem : smoothRem * 0.8 + rem * 0.2;
      etaEl.textContent = 'about ' + fmt(smoothRem) + ' remaining';
    } else {
      etaEl.textContent = 'Estimating time remaining…';
    }
  }

  function setBusy(b) {
    running = b;
    btn.disabled = b;
    track.classList.toggle('running', b);
  }

  window.addEventListener('beforeunload', function (e) {
    if (running) { e.preventDefault(); e.returnValue = ''; }
  });

  /* ---------- Metadata ---------- */
  function validDate(d) { return d instanceof Date && !isNaN(d.getTime()); }

  async function readMeta(file) {
    var date = null, lat = null, lon = null, fromExif = false;
    if (window.exifr) {
      try {
        var tags = await window.exifr.parse(file, ['DateTimeOriginal', 'CreateDate']);
        if (tags) {
          var d = tags.DateTimeOriginal || tags.CreateDate;
          if (validDate(d)) { date = d; fromExif = true; }
        }
      } catch (e) { /* no readable EXIF */ }
      try {
        var gps = await window.exifr.gps(file);
        if (gps && isFinite(gps.latitude) && isFinite(gps.longitude) &&
          !(gps.latitude === 0 && gps.longitude === 0)) {
          lat = gps.latitude; lon = gps.longitude;
        }
      } catch (e) { /* no GPS */ }
    }
    if (!date) date = new Date(file.lastModified);
    return { date: date, lat: lat, lon: lon, fromExif: fromExif };
  }

  function haversineKm(a, b, c, d) {
    var R = 6371, rad = Math.PI / 180;
    var dLat = (c - a) * rad, dLon = (d - b) * rad;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a * rad) * Math.cos(c * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function coordName(lat, lon) {
    return Math.abs(lat).toFixed(3) + (lat >= 0 ? 'N' : 'S') + ' ' +
      Math.abs(lon).toFixed(3) + (lon >= 0 ? 'E' : 'W');
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* ---------- Video metadata ---------- */
  // MP4 / MOV (also 3GP): read the 'moov' box for the creation date, the picture size, the rotation
  // flag and the GPS tag. Other containers fall back to the browser's own <video> decoder for the size.
  function ascii(u8, a, b) { return String.fromCharCode.apply(null, u8.subarray(a, b)); }

  async function readBytes(file, start, len) {
    return new Uint8Array(await file.slice(start, start + len).arrayBuffer());
  }

  async function findTopBox(file, wanted) {
    var pos = 0, size = file.size;
    while (pos + 8 <= size) {
      var h = await readBytes(file, pos, 16);
      var dv = new DataView(h.buffer);
      var len = dv.getUint32(0), type = ascii(h, 4, 8), hdr = 8;
      if (len === 1) {
        if (pos + 16 > size) return null;
        len = dv.getUint32(8) * 4294967296 + dv.getUint32(12); hdr = 16;
      } else if (len === 0) {
        len = size - pos;
      }
      if (len < hdr) return null;
      if (type === wanted) return { start: pos + hdr, end: Math.min(pos + len, size) };
      pos += len;
    }
    return null;
  }

  function eachBox(u8, dv, start, end, cb) {
    var pos = start;
    while (pos + 8 <= end) {
      var len = dv.getUint32(pos), type = ascii(u8, pos + 4, pos + 8), hdr = 8;
      if (len === 1) {
        if (pos + 16 > end) return;
        len = dv.getUint32(pos + 8) * 4294967296 + dv.getUint32(pos + 12); hdr = 16;
      } else if (len === 0) {
        len = end - pos;
      }
      if (len < hdr) return;
      var stop = Math.min(pos + len, end);
      cb(type, pos + hdr, stop);
      pos += len;
    }
  }

  function macDate(secs) {
    if (!secs) return null;
    var d = new Date((secs - MAC_EPOCH) * 1000);
    var y = d.getFullYear();
    if (!validDate(d) || y < 1990 || d.getTime() > Date.now() + 864e5) return null;
    return d;
  }

  // ISO 6709 location such as "+37.7749-122.4194+012.3/" (Android udta/©xyz, iPhone meta/ilst)
  function findIso6709(u8, s, e) {
    if (e - s > 1048576) return null;
    var txt = new TextDecoder('latin1').decode(u8.subarray(s, e));
    var m = /([+-]\d{1,2}\.\d+)([+-]\d{1,3}\.\d+)/.exec(txt);
    if (!m) return null;
    var lat = parseFloat(m[1]), lon = parseFloat(m[2]);
    if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    if (lat === 0 && lon === 0) return null;
    return { lat: lat, lon: lon };
  }

  function parseMoov(u8) {
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    var res = { date: null, w: 0, h: 0, lat: null, lon: null };
    eachBox(u8, dv, 0, u8.length, function (type, s, e) {
      if (type === 'mvhd' && e - s >= 12) {
        var secs = u8[s] === 1 ? dv.getUint32(s + 4) * 4294967296 + dv.getUint32(s + 8) : dv.getUint32(s + 4);
        res.date = macDate(secs);
      } else if (type === 'trak' && !res.w) {
        eachBox(u8, dv, s, e, function (t2, s2, e2) {
          if (t2 !== 'tkhd' || res.w) return;
          var mo = u8[s2] === 1 ? 52 : 40;          // offset of the 3x3 matrix
          if (e2 - s2 < mo + 44) return;
          var a = dv.getInt32(s2 + mo), b = dv.getInt32(s2 + mo + 4);
          var w = dv.getUint32(s2 + mo + 36) / 65536, h = dv.getUint32(s2 + mo + 40) / 65536;
          if (!(w > 0 && h > 0)) return;            // audio / data tracks have no size
          if (a === 0 && b !== 0) { var t = w; w = h; h = t; }   // rotated 90° or 270°
          res.w = w; res.h = h;
        });
      } else if ((type === 'udta' || type === 'meta') && res.lat == null) {
        var g = findIso6709(u8, s, e);
        if (g) { res.lat = g.lat; res.lon = g.lon; }
      }
    });
    return res;
  }

  function probeVideo(file) {
    return new Promise(function (resolve) {
      var v = document.createElement('video'), url = '', done = false, timer = 0;
      function finish(r) {
        if (done) return;
        done = true; clearTimeout(timer);
        try { v.removeAttribute('src'); v.load(); } catch (e) { /* ignore */ }
        try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ }
        resolve(r);
      }
      timer = setTimeout(function () { finish(null); }, 8000);
      v.preload = 'metadata'; v.muted = true;
      v.onloadedmetadata = function () {
        finish(v.videoWidth && v.videoHeight ? { w: v.videoWidth, h: v.videoHeight } : null);
      };
      v.onerror = function () { finish(null); };
      url = URL.createObjectURL(file);
      v.src = url;
    });
  }

  async function readVideoMeta(file) {
    var date = null, lat = null, lon = null, w = 0, h = 0, fromMeta = false;
    if (MP4_RE.test(file.name)) {
      try {
        var box = await findTopBox(file, 'moov');
        if (box && box.end - box.start <= MAX_MOOV) {
          var r = parseMoov(await readBytes(file, box.start, box.end - box.start));
          date = r.date; lat = r.lat; lon = r.lon; w = r.w; h = r.h;
        }
      } catch (e) { /* unreadable container: fall back below */ }
    }
    if (!(w && h)) {
      var p = await probeVideo(file);
      if (p) { w = p.w; h = p.h; }
    }
    if (date) fromMeta = true; else date = new Date(file.lastModified);
    return { date: date, lat: lat, lon: lon, fromMeta: fromMeta, dims: !!(w && h),
      orient: (w && h && h > w) ? 'V' : 'H' };
  }

  /* ---------- File system ---------- */
  async function scan(dir, out, isRoot, onCount) {
    for await (var entry of dir.entries()) {
      var name = entry[0], handle = entry[1];
      if (handle.kind === 'file') {
        var kind = IMG_RE.test(name) ? 'img' : VID_RE.test(name) ? 'vid' : null;
        if (kind) {
          out.push({ handle: handle, parent: dir, name: name, kind: kind });
          if (out.length % 100 === 0) onCount(out.length);
        }
      } else {
        if (name.charAt(0) === '.') continue;
        // already-sorted output folders: year folders and the Videos tree
        if (isRoot && (/^\d{4}$/.test(name) || name === 'Videos')) continue;
        await scan(handle, out, false, onCount);
      }
    }
  }

  async function fileExists(dir, name) {
    try { await dir.getFileHandle(name); return true; }
    catch (e) {
      if (e.name === 'NotFoundError') return false;
      if (e.name === 'TypeMismatchError') return true;
      throw e;
    }
  }

  async function uniqueName(dir, name) {
    if (!(await fileExists(dir, name))) return name;
    var dot = name.lastIndexOf('.');
    var base = dot > 0 ? name.slice(0, dot) : name;
    var ext = dot > 0 ? name.slice(dot) : '';
    for (var n = 1; n < 10000; n++) {
      var c = base + ' (' + n + ')' + ext;
      if (!(await fileExists(dir, c))) return c;
    }
    throw new Error('Too many files with the same name');
  }

  async function copyFile(file, destDir, name, onBytes) {
    var fh = await destDir.getFileHandle(name, { create: true });
    try {
      var writable = await fh.createWritable();
      var counter = new TransformStream({
        transform: function (chunk, ctl) { onBytes(chunk.byteLength); ctl.enqueue(chunk); }
      });
      await file.stream().pipeThrough(counter).pipeTo(writable);
      var copied = await fh.getFile();
      if (copied.size !== file.size) throw new Error('Size mismatch after copy');
    } catch (e) {
      try { await destDir.removeEntry(name); } catch (_) { /* ignore */ }
      throw e;
    }
  }

  /* ---------- Main run ---------- */
  async function run(root) {
    t0 = performance.now(); smoothRem = null;
    setProgress(0, true);
    setStatus('Scanning…', ['Looking for photos and videos in "' + root.name + '"…']);

    var found = [];
    await scan(root, found, true, function (n) {
      var v = 0;
      found.forEach(function (x) { if (x.kind === 'vid') v++; });
      setStatus('Scanning…', ['Found ' + (n - v) + ' photos and ' + v + ' videos so far…']);
    });

    if (!found.length) {
      setProgress(0, true);
      etaEl.textContent = '';
      setStatus('No photos or videos found', ['The selected folder has no supported photo or video files.'], 'error');
      return;
    }

    // Per-kind statistics for the summary
    var st = {
      img: { found: 0, moved: 0, loc: 0, folders: {} },
      vid: { found: 0, moved: 0, loc: 0, folders: {}, H: 0, V: 0 }
    };
    found.forEach(function (x) { st[x.kind].found++; });

    // Pass 1: read metadata
    var infos = [], failed = [], totalBytes = 0, noExif = 0, noVidDate = 0, noOrient = 0;
    for (var i = 0; i < found.length; i++) {
      var it = found[i];
      try {
        var file = await it.handle.getFile();
        var m;
        if (it.kind === 'vid') {
          m = await readVideoMeta(file);
          if (!m.fromMeta) noVidDate++;
          if (!m.dims) noOrient++;
        } else {
          m = await readMeta(file);
          if (!m.fromExif) noExif++;
        }
        infos.push({ kind: it.kind, handle: it.handle, parent: it.parent, name: it.name, size: file.size,
          date: m.date, lat: m.lat, lon: m.lon, orient: m.orient });
        totalBytes += file.size;
      } catch (e) {
        failed.push(it.name + ': ' + (e && e.message ? e.message : e));
      }
      setProgress(META_WEIGHT * (i + 1) / found.length);
      if (i % 20 === 0) setStatus('Reading metadata…', ['Checked ' + (i + 1) + ' of ' + found.length + ' files.']);
    }

    // Plan destinations (oldest first so location clusters are deterministic).
    // Photos: Year / Month / Location.  Videos: Videos / Horizontal|Vertical / Year / Month / Location.
    infos.sort(function (a, b) { return a.date - b.date; });
    var clusters = {};
    infos.forEach(function (f) {
      var y = String(f.date.getFullYear());
      var mo = f.date.getMonth();
      var monthName = pad2(mo + 1) + ' - ' + MONTHS[mo];
      var locName = null;
      var top = f.kind === 'vid' ? ['Videos', f.orient === 'V' ? 'Vertical' : 'Horizontal'] : [];
      var s = st[f.kind];
      if (f.lat != null) {
        var key = top.join('/') + '|' + y + '/' + mo;
        var list = clusters[key] || (clusters[key] = []);
        var hit = null;
        for (var k = 0; k < list.length; k++) {
          if (haversineKm(list[k].lat, list[k].lon, f.lat, f.lon) <= CLUSTER_KM) { hit = list[k]; break; }
        }
        if (!hit) { hit = { lat: f.lat, lon: f.lon, name: coordName(f.lat, f.lon) }; list.push(hit); }
        locName = hit.name;
        s.loc++;
      }
      f.path = top.concat([y, monthName], locName ? [locName] : []);
      s.folders[f.path.join('/')] = true;
    });

    // Pass 2: copy, verify, delete original
    var dirCache = {}, doneBytes = 0, moved = 0;
    async function getDir(path) {
      var key = '', cur = root;
      for (var i = 0; i < path.length; i++) {
        key += '/' + path[i];
        if (!dirCache[key]) dirCache[key] = await cur.getDirectoryHandle(path[i], { create: true });
        cur = dirCache[key];
      }
      return cur;
    }
    function onBytes(n) {
      doneBytes += n;
      setProgress(META_WEIGHT + (1 - META_WEIGHT) * (totalBytes ? doneBytes / totalBytes : 0));
    }

    // Videos/Horizontal and Videos/Vertical: reused if they exist, created otherwise
    if (st.vid.found) {
      await getDir(['Videos', 'Horizontal']);
      await getDir(['Videos', 'Vertical']);
    }

    for (var j = 0; j < infos.length; j++) {
      var f = infos[j];
      var before = doneBytes;
      try {
        var src = await f.handle.getFile();
        var dest = await getDir(f.path);
        var name = await uniqueName(dest, f.name);
        await copyFile(src, dest, name, onBytes);
        await f.parent.removeEntry(f.name);
        moved++;
        st[f.kind].moved++;
        if (f.kind === 'vid') st.vid[f.orient === 'V' ? 'V' : 'H']++;
      } catch (e) {
        failed.push(f.name + ': ' + (e && e.message ? e.message : e));
        doneBytes = before + f.size; // keep progress honest
      }
      setProgress(META_WEIGHT + (1 - META_WEIGHT) * (totalBytes ? doneBytes / totalBytes : 1));
      if (j % 5 === 0) setStatus('Sorting…', ['Moved ' + moved + ' of ' + infos.length + ' files.']);
    }

    setProgress(1, true);
    var lines = [];
    if (st.img.found) {
      lines.push(st.img.moved + ' of ' + st.img.found + ' photos moved into ' +
        Object.keys(st.img.folders).length + ' folders.');
      lines.push(st.img.loc + ' photos had GPS data and went into location subfolders (15 km grouping).');
      lines.push(noExif + ' photos had no EXIF date and were sorted by file date.');
    }
    if (st.vid.found) {
      lines.push(st.vid.moved + ' of ' + st.vid.found + ' videos moved into ' +
        Object.keys(st.vid.folders).length + ' folders (' + st.vid.H + ' horizontal, ' + st.vid.V + ' vertical).');
      lines.push(st.vid.loc + ' videos had GPS data and went into location subfolders.');
      lines.push(noVidDate + ' videos had no date metadata and were sorted by file date.');
      if (noOrient) lines.push(noOrient + ' videos had no readable size and were placed in Horizontal.');
    }
    if (failed.length) {
      lines.push(failed.length + ' could not be moved (originals left in place):');
      failed.slice(0, 5).forEach(function (m) { lines.push('  • ' + m); });
      if (failed.length > 5) lines.push('  …and ' + (failed.length - 5) + ' more.');
    }
    setStatus(failed.length ? 'Finished with some problems' : 'All done! 🎉', lines,
      failed.length ? 'error' : 'done');
  }

  async function onLoad() {
    if (running) return;
    if (!window.showDirectoryPicker) {
      setStatus('Browser not supported',
        ['Folder access needs Chrome, Edge or Opera on a desktop computer, opened over https.'], 'error');
      return;
    }
    var root;
    try {
      root = await window.showDirectoryPicker({ mode: 'readwrite', id: 'photo-sorter' });
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      setStatus('Could not open folder', [String(e && e.message || e)], 'error');
      return;
    }
    btn.blur();
    setBusy(true);
    try {
      await run(root);
    } catch (e) {
      setStatus('Something went wrong', [String(e && e.message || e)], 'error');
      etaEl.textContent = '';
    } finally {
      setBusy(false);
    }
  }

  setStatus('Ready', [
    'Pick a folder of photos and videos. Photos are moved into Year › "01 - January" style month folders, ' +
    'with a location subfolder when GPS data exists.',
    'Videos go into Videos › Horizontal or Vertical, then the same Year › Month › location folders.',
    'Works in Chrome, Edge and Opera. Nothing is uploaded; everything happens on your computer.'
  ]);
  if (!window.exifr) {
    bodyEl.appendChild(Object.assign(document.createElement('p'),
      { textContent: 'Note: the EXIF library could not load (offline?). File dates will be used and GPS ignored.' }));
  }
  btn.addEventListener('click', onLoad);
})();
