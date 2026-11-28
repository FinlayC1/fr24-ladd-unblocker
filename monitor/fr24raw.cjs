// (1.2.4) Every position the monitor gets from FR24, exactly as it came - kept 730 days. tracks.cjs keeps every blocked
// aircraft's path thinned (a point a minute, altitudes to the hundred feet, no speed or heading: what naming a playback
// needs); this keeps FR24's own: each point of a flight's FR24 trail and of the monitor's FR24 scans, and of the trails
// the browsers send (central.cjs), with every figure it came with - by FR24's id of the flight.
//   STORE/fr24raw/YYYY-MM-DD.gzl  gzip members one after another, each time the points gathered are written a member
//                                 for every 64 flights (a member: { "<fid hex>": { m: { hex, reg, cs, type, fn }, p: [[...], ...] }, ... })
//   STORE/fr24raw/YYYY-MM-DD.idx  a line for each flight in each member: "<fid hex> <offset> <length>"
//   STORE/fr24raw/YYYY-MM-DD.hex  (1.3.12) a line for each flight named in each member: "<aircraft hex> <fid hex> <first t>
//                                 <last t>" - a flight found by its aircraft and time (byHex: a rebuilt log's flight played
//                                 on FR24's own positions)
// (1.3.9) A flight's points are written column by column - 'z': { n, c: [column, ...] } - each column 0 (no figure in
// it), or [kind, values...]: 'd' whole numbers, the first as it is and each after as the step from the one before
// (times, heights, speeds), 'f' FR24's own single-precision latitudes and longitudes, the same steps between the
// numbers' 32-bit forms, 'r' as they are (anything else) - every figure exactly as it came, in a third of the room or
// less (the monitor keeps every flight its scans see: some 30 million points a day). Members written before as 'p': the
// points as lists - read as they are.
// A point is a list in the order of COLS (a figure not given null; those at the end left off). Points are gathered as
// they come and written every quarter of an hour (and on stop), each second of a flight once; a member goes in the file
// of the day it is written. Held in memory: the points not written yet, the times written of the flights of the last day
// and a half (none after a start: a flight's points sent again then are in two members - read once), and the index of
// the few days last read.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const dayOf = t => new Date(t * 1000).toISOString().slice(0, 10);
const fin = v => typeof v === 'number' && isFinite(v);
// (1.3.9: 'src' - FR24's source of the position: 0 ADS-B, 1 multilateration, 5 satellite ADS-C ...)
const COLS = ['t', 'lat', 'lon', 'alt', 'gs', 'trk', 'vr', 'sq', 'gnd', 'altGeom', 'ias', 'tas', 'hdg', 'mcp', 'fms', 'ws', 'wd', 'src'];
// ---- the columns' form (1.3.9) ---------------------------------------------------------------------------------------
const F32 = new DataView(new ArrayBuffer(4));
const bitsOf = v => { F32.setFloat32(0, v); return F32.getInt32(0); };
const ofBits = b => { F32.setInt32(0, b); return F32.getFloat32(0); };
const isInt = v => Number.isInteger(v) && Math.abs(v) < 2147483648 && !Object.is(v, -0);
const isF32 = v => typeof v === 'number' && Number.isFinite(v) && Math.fround(v) === v && !Object.is(v, -0);
function encode(rows) {
  const n = rows.length, w = rows.reduce((m, r) => Math.max(m, r.length), 0), c = [];
  for (let k = 0; k < w; k++) {
    const vals = rows.map(r => (k < r.length ? r[k] : null)), have = vals.filter(v => v !== null);
    if (!have.length) { c.push(0); continue; }
    const kind = have.every(isInt) ? 'd' : have.every(isF32) ? 'f' : 'r', col = [kind];
    let prev = null;
    for (const v of vals) {
      if (v === null || kind === 'r') { col.push(v); continue; }
      const x = kind === 'f' ? bitsOf(v) : v; col.push(prev === null ? x : x - prev); prev = x;
    }
    while (col.length > 1 && col[col.length - 1] === null) col.pop();
    c.push(col);
  }
  return { n, c };
}
function decode(z) {
  const n = z && Number.isInteger(z.n) && z.n > 0 ? z.n : 0, cols = z && Array.isArray(z.c) ? z.c : [], rows = [];
  for (let i = 0; i < n; i++) rows.push(new Array(cols.length).fill(null));
  cols.forEach((col, k) => {
    if (!Array.isArray(col) || !col.length) return;
    const kind = col[0]; let prev = null;
    for (let i = 0; i < n; i++) {
      let v = i + 1 < col.length ? col[i + 1] : null;
      if (v !== null && (kind === 'd' || kind === 'f')) { if (typeof v !== 'number') { v = null; } else { const x = prev === null ? v : prev + v; prev = x; v = kind === 'f' ? ofBits(x) : x; } }
      rows[i][k] = v;
    }
  });
  for (const r of rows) while (r.length > 3 && r[r.length - 1] === null) r.pop();
  return rows;
}
const GROUP = 64;
// ---- (1.4.4) the days' indexes, fast -------------------------------------------------------------------------------
// A day's .idx and .hex have a line for each flight in each member written: on a busy day of the scans 1.4 million of
// each (35 and 50 MB). 1.4.3 and before read them line by line into strings and lists, which took the server 6 to 14 s
// per day, standing still, and gigabytes of memory, and each playback asked for four days of three stores (playback slow
// to open, the monitor's p95 lag 3-5 s). Now:
//   - a day still written to (or not packed yet): read as bytes into number tables, and only the lines added since the
//     last read on each ask (about 0.25 s for a whole busy day, once)
//   - a day over: packed once, in the background, into a sorted table on disk (.fx from .idx, .hx from .hex), each ask
//     a binary search of that file (a few small reads, nothing held)
// KIND 0 (.idx): "<fid hex> <offset> <length>"; KIND 1 (.hex): "<aircraft hex> <fid hex> <first t> <last t>"
const HEXV = new Int8Array(256).fill(-1);
for (let c = 48; c < 58; c++) HEXV[c] = c - 48;
for (let c = 97; c < 103; c++) HEXV[c] = c - 87;
for (let c = 65; c < 71; c++) HEXV[c] = c - 55;
const NV = [2, 3];                      // values per line after its key
const W = [[6, 6, 4], [6, 6, 4, 4]];    // the packed record's fields, in bytes (key first): big-endian whole numbers
const REC = W.map(w => w.reduce((s, x) => s + x, 0)), MAXV = W.map(w => w.map(b => 2 ** (8 * b) - 1));
const PACK_EXT = ['.fx', '.hx'], SRC_EXT = ['.idx', '.hex'], MAGIC = 0x46525831;   // "FRX1"
function liveNew(kind) { return { kind, n: 0, cap: 0, key: new Float64Array(0), v: [], prev: new Int32Array(0), head: new Map(), bytes: 0, ino: 0, used: 0 }; }
function liveGrow(x) {
  const cap = Math.max(4096, x.cap * 2), key = new Float64Array(cap), prev = new Int32Array(cap);
  key.set(x.key.subarray(0, x.n)); prev.set(x.prev.subarray(0, x.n));
  const v = []; for (let c = 0; c < NV[x.kind]; c++) { const a = new Float64Array(cap); if (x.v[c]) a.set(x.v[c].subarray(0, x.n)); v.push(a); }
  x.key = key; x.prev = prev; x.v = v; x.cap = cap;
}
// (the whole lines of buf added to x - a line not ended yet left for the next read; a line not of the form skipped, as
// before. Returns the bytes taken)
function liveScan(x, buf) {
  const kind = x.kind, nf = NV[kind] + 1, f = [0, 0, 0, 0], L = buf.length;
  let i = 0;
  for (;;) {
    const e = buf.indexOf(10, i); if (e < 0) break;
    let k = 0, ok = true, v = 0, dg = 0;
    for (let j = i; j <= e; j++) {
      const c = j < e ? buf[j] : 32;
      const hexF = kind ? k <= 1 : k === 0;
      if (c === 32) {
        if (!dg || k >= nf || (kind === 1 && k === 0 && dg !== 6)) { ok = false; break; }
        f[k++] = v; v = 0; dg = 0; continue;
      }
      const d = hexF ? HEXV[c] : (c >= 48 && c <= 57 ? c - 48 : -1);
      if (d < 0 || ++dg > (hexF ? 12 : 15)) { ok = false; break; }
      v = hexF ? v * 16 + d : v * 10 + d;
    }
    // (each figure within its packed field: a day reads the same before and after it is packed)
    if (ok && k === nf) for (let c = 0; c < nf; c++) if (f[c] > MAXV[kind][c]) ok = false;
    if (ok && k === nf) {
      if (x.n >= x.cap) liveGrow(x);
      const r = x.n++; x.key[r] = f[0]; for (let c = 1; c < nf; c++) x.v[c - 1][r] = f[c];
      const h = x.head.get(f[0]); x.prev[r] = h === undefined ? -1 : h; x.head.set(f[0], r);
    }
    i = e + 1;
    if (i >= L) break;
  }
  return i;
}
// (a key's lines in x, in the order written: [[values...], ...])
function liveGet(x, key) {
  const out = []; let r = x.head.get(key);
  while (r !== undefined && r >= 0) { const a = []; for (let c = 0; c < NV[x.kind]; c++) a.push(x.v[c][r]); out.push(a); r = x.prev[r]; }
  return out.reverse();
}
// (x packed into the sorted table's bytes: a 16-byte head - "FRX1", the source's length, the lines - then the lines by key,
// each key's in the order written. breath: let go of the work now and then)
async function packBytes(x, srcLen, breath) {
  const kind = x.kind, w = W[kind], rec = REC[kind], buf = Buffer.alloc(16 + x.n * rec);
  buf.writeUInt32BE(MAGIC, 0); buf.writeUIntBE(srcLen, 4, 6); buf.writeUIntBE(x.n, 10, 6);
  const keys = Float64Array.from(x.head.keys()).sort();
  let o = 16, t = Date.now();
  for (let i = 0; i < keys.length; i++) {
    const rows = []; let r = x.head.get(keys[i]); while (r !== undefined && r >= 0) { rows.push(r); r = x.prev[r]; }
    for (let j = rows.length - 1; j >= 0; j--) {
      const q = rows[j]; buf.writeUIntBE(keys[i], o, w[0]); let p = o + w[0];
      for (let c = 0; c < NV[kind]; c++) { buf.writeUIntBE(x.v[c][q], p, w[c + 1]); p += w[c + 1]; }
      o += rec;
    }
    if (breath && Date.now() - t > 20) { await breath(); t = Date.now(); }
  }
  return buf;
}
// (a packed table's lines of one key: a binary search of the file - [[values...], ...] in the order written)
function packGet(file, kind, count, key) {
  const w = W[kind], rec = REC[kind], out = []; let fd = null;
  try {
    fd = fs.openSync(file, 'r'); const kb = Buffer.alloc(w[0]);
    const keyAt = i => { fs.readSync(fd, kb, 0, w[0], 16 + i * rec); return kb.readUIntBE(0, w[0]); };
    let lo = 0, hi = count; while (lo < hi) { const m = (lo + hi) >>> 1; if (keyAt(m) < key) lo = m + 1; else hi = m; }
    const blk = Buffer.alloc(rec * 256);
    for (let i = lo; i < count;) {
      const n = Math.min(256, count - i), got = fs.readSync(fd, blk, 0, n * rec, 16 + i * rec); let stop = got < n * rec;
      for (let j = 0; j < Math.floor(got / rec); j++) {
        const b = j * rec; if (blk.readUIntBE(b, w[0]) !== key) { stop = true; break; }
        const a = []; let p = b + w[0]; for (let c = 0; c < NV[kind]; c++) { a.push(blk.readUIntBE(p, w[c + 1])); p += w[c + 1]; }
        out.push(a);
      }
      if (stop) break; i += n;
    }
  } catch (e) { /* unreadable: none */ } finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) { /* closed */ } }
  return out;
}

function createFr24Raw(env) {
  const dir = path.join(env.store, env.dir || 'fr24raw'), keepDays = env.keepDays || 730, holdS = env.holdS || 36 * 3600;
  const stats = { put: 0, points: 0, written: 0, members: 0, flights: 0, read: 0, pruned: 0, err: '' };
  const pend = new Map();     // fid -> { m: meta, p: Map(t -> point) }
  const done = new Map();     // fid -> { ts: the times written, in order (numbers: a third of a Set's memory), at: when last written }
  // (1.4.4) the days' indexes (above): those read live, by kind and day, and the packed tables found good (or not there)
  const lives = [new Map(), new Map()], packs = new Map(), packTried = new Map();
  const fileOf = (d, ext) => path.join(dir, d + ext);
  const fidOf = id => typeof id === 'number' && id > 0 ? id.toString(16) : /^[0-9a-f]{1,12}$/i.test(String(id || '')) ? String(id).toLowerCase() : '';
  // (a point as kept: the figures FR24 gave, as given - the time to the second)
  function row(p) {
    if (!p || typeof p !== 'object' || !fin(p.t) || !fin(p.lat) || !fin(p.lon) || Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180) return null;
    const r = COLS.map(k => k === 't' ? Math.round(p.t) : k === 'gnd' ? (typeof p.gnd === 'boolean' ? (p.gnd ? 1 : 0) : null) : k === 'sq' ? (typeof p.sq === 'string' && /^[0-7]{4}$/.test(p.sq) ? p.sq : null) : k === 'src' ? (Number.isInteger(p.src) && p.src >= 0 && p.src < 100 ? p.src : null) : fin(p[k]) ? p[k] : null);
    while (r.length > 3 && r[r.length - 1] === null) r.pop();
    return r;
  }
  const filled = r => r.reduce((n, v) => n + (v === null ? 0 : 1), 0);
  // (in a list of times in order: there? - and two such lists made one, each time once)
  const has = (ts, t) => { let lo = 0, hi = ts.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ts[m] < t) lo = m + 1; else hi = m; } return lo < ts.length && ts[lo] === t; };
  function merge(a, b) { const out = []; let i = 0, j = 0; while (i < a.length || j < b.length) { const v = j >= b.length || (i < a.length && a[i] <= b[j]) ? a[i++] : b[j++]; if (out[out.length - 1] !== v) out.push(v); } return out; }
  // (1.4.1: and FR24's route of the flight - from, to: IATA codes - with its flight number)
  function cleanMeta(m) { const o = {}; for (const k of ['hex', 'reg', 'cs', 'type', 'fn', 'from', 'to']) if (m && typeof m[k] === 'string' && m[k]) o[k] = m[k].slice(0, 16); return o; }
  // a flight's points (any order, any number) and what it is - added to those to be written
  function put(id, meta, pts) {
    const fid = fidOf(id); if (!fid || !Array.isArray(pts) || !pts.length) return 0;
    const dn = done.get(fid); let e = pend.get(fid), n = 0;
    for (const p of pts) {
      const r = row(p); if (!r || (dn && has(dn.ts, r[0]))) continue;
      if (!e) { e = { m: {}, p: new Map() }; pend.set(fid, e); }
      // (two reports of the same second: the one with more figures)
      const o = e.p.get(r[0]); if (o && filled(o) >= filled(r)) continue;
      if (!o) n++; e.p.set(r[0], r);
    }
    if (e) Object.assign(e.m, cleanMeta(meta));
    stats.put++; stats.points += n;
    return n;
  }
  // (a day's packed table of a kind, if there is a good one - its head read once and kept, with the source's length it
  // was packed from: grown since, it is not used)
  function packed(d, kind, srcLen) {
    const k = d + PACK_EXT[kind], o = packs.get(k);
    if (o && o.srcLen === srcLen) return o.none ? null : o;
    let r = { none: true, srcLen }, fd = null;
    const file = fileOf(d, PACK_EXT[kind]);
    try {
      fd = fs.openSync(file, 'r'); const h = Buffer.alloc(16), sz = fs.fstatSync(fd).size;
      if (fs.readSync(fd, h, 0, 16, 0) === 16 && h.readUInt32BE(0) === MAGIC && h.readUIntBE(4, 6) === srcLen) { const count = h.readUIntBE(10, 6); if (sz === 16 + count * REC[kind]) r = { file, kind, count, srcLen }; }
    } catch (e) { /* none */ } finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) { /* closed */ } }
    packs.set(k, r);
    return r.none ? null : r;
  }
  // (a day's table of a kind: the packed one, else the one read live - the lines written since the last ask taken in.
  // Three days of each kind held live at most: the others are packed soon)
  function tableOf(d, kind) {
    const src = fileOf(d, SRC_EXT[kind]); let st = null;
    try { st = fs.statSync(src); } catch (e) { st = null; }
    if (!st) { lives[kind].delete(d); return null; }
    const pk = packed(d, kind, st.size); if (pk) { lives[kind].delete(d); return pk; }
    const L = lives[kind]; let x = L.get(d);
    if (!x || st.size < x.bytes || (x.ino && st.ino && st.ino !== x.ino)) {
      x = liveNew(kind); x.ino = st.ino || 0; L.set(d, x);
      if (L.size > 3) { const old = [...L].filter(e => e[0] !== d).sort((p, q) => p[1].used - q[1].used)[0]; if (old) L.delete(old[0]); }
    }
    if (st.size > x.bytes) {
      let fd = null;
      try { fd = fs.openSync(src, 'r'); const len = st.size - x.bytes, b = Buffer.allocUnsafe(len), got = fs.readSync(fd, b, 0, len, x.bytes); x.bytes += liveScan(x, b.subarray(0, got)); }
      catch (e) { /* unreadable now: as read so far */ } finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) { /* closed */ } }
    }
    x.used = Date.now();
    return { live: x };
  }
  // (a key's lines in a day's index of a kind: [[values...], ...] in the order written)
  function linesOf(d, kind, key) {
    if (!(key >= 0)) return [];
    const t = tableOf(d, kind); if (!t) return [];
    return t.live ? liveGet(t.live, key) : packGet(t.file, kind, t.count, key);
  }
  // (1.4.4) A day over, packed: its index read whole (a megabyte at a time, let go of between), sorted, written beside it
  async function pack(d, kind, srcLen, breath) {
    const src = fileOf(d, SRC_EXT[kind]), dst = fileOf(d, PACK_EXT[kind]), tmp = dst + '.tmp', rest = breath || (() => new Promise(r => setImmediate(r)));
    const buf = await fs.promises.readFile(src); if (buf.length !== srcLen) return false;
    const x = liveNew(kind);
    for (let i = 0; i < buf.length;) {
      let end = buf.indexOf(10, Math.min(buf.length - 1, i + (1 << 20))); end = end < 0 ? buf.length : end + 1;
      liveScan(x, buf.subarray(i, end)); i = end;
      await rest();
    }
    const out = await packBytes(x, srcLen, rest);
    await fs.promises.writeFile(tmp, out); await fs.promises.rename(tmp, dst);
    packs.delete(d + PACK_EXT[kind]); lives[kind].delete(d);
    stats.packed = (stats.packed || 0) + 1; stats.packedLast = d + SRC_EXT[kind];
    return true;
  }
  // The next day over (an hour past its end) whose index is not packed, newest first, packed - what was packed
  // ("<day>.idx"), else ''. A day that failed is tried again an hour later
  async function packNext(nowS, breath) {
    nowS = nowS || Date.now() / 1000; const cut = dayOf(nowS - 3600);
    let names = []; try { names = fs.readdirSync(dir); } catch (e) { return ''; }
    const due = [];
    for (const f of names) { const mt = /^(\d{4}-\d\d-\d\d)\.(idx|hex)$/.exec(f); if (mt && mt[1] < cut) due.push([mt[1], mt[2] === 'idx' ? 0 : 1]); }
    due.sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : a[1] - b[1]));
    for (const [d, kind] of due) {
      const k = d + SRC_EXT[kind]; if (Date.now() - (packTried.get(k) || 0) < 3600000) continue;
      let st = null; try { st = fs.statSync(fileOf(d, SRC_EXT[kind])); } catch (e) { continue; }
      if (!st.size || packed(d, kind, st.size)) continue;
      try { if (await pack(d, kind, st.size, breath)) return k; packTried.set(k, Date.now()); }
      catch (e) { packTried.set(k, Date.now()); stats.packErr = String(e && e.message || e).slice(0, 160); try { fs.unlinkSync(fileOf(d, PACK_EXT[kind]) + '.tmp'); } catch (e2) { /* none */ } if (env.log) env.log('pack', k, stats.packErr); }
      return '';
    }
    return '';
  }
  // every flight's points gathered: written - a member for every 64 flights (by id), so a flight is read back from a small
  // piece of the file, while the points of many flights together still pack small
  function flush(nowS) {
    nowS = nowS || Date.now() / 1000;
    const out = {}, fids = []; let n = 0;
    for (const [fid, e] of pend) {
      if (!e.p.size) continue;
      const p = [...e.p.values()].sort((a, b) => a[0] - b[0]); out[fid] = { m: e.m, z: encode(p), ts: p.map(r => r[0]) }; fids.push(fid); n += p.length;
    }
    pend.clear();
    for (const [fid, x] of done) if (nowS - x.at > holdS) done.delete(fid);
    if (!fids.length) return 0;
    fids.sort();
    const d = dayOf(nowS), bufs = [], lines = [];
    let off = 0; try { off = fs.statSync(fileOf(d, '.gzl')).size; } catch (e) { off = 0; }
    const start = off, spans = [];
    for (let i = 0; i < fids.length; i += GROUP) {
      const part = fids.slice(i, i + GROUP), o = {}; for (const f of part) o[f] = { m: out[f].m, z: out[f].z };
      const buf = zlib.gzipSync(JSON.stringify(o), { level: 6 }); bufs.push(buf);
      for (const f of part) lines.push(f + ' ' + off + ' ' + buf.length);
      spans.push([off, buf.length, part]); off += buf.length;
    }
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.appendFileSync(fileOf(d, '.gzl'), Buffer.concat(bufs));
      fs.appendFileSync(fileOf(d, '.idx'), lines.join('\n') + '\n');
      // (its aircraft as named in these points - or, sent again without it, as named when it was last written)
      const hexOfF = f => String(out[f].m.hex || (done.get(f) || {}).hex || '').toLowerCase();
      const hx = fids.filter(f => /^[0-9a-f]{6}$/.test(hexOfF(f))).map(f => hexOfF(f) + ' ' + f + ' ' + out[f].ts[0] + ' ' + out[f].ts[out[f].ts.length - 1]);
      // (the days' indexes read live take in the lines added at their next ask)
      if (hx.length) fs.appendFileSync(fileOf(d, '.hex'), hx.join('\n') + '\n');
      for (const f of fids) { const dn = done.get(f), h = String(out[f].m.hex || (dn && dn.hex) || '').toLowerCase(); done.set(f, { ts: merge(dn ? dn.ts : [], out[f].ts), at: nowS, hex: /^[0-9a-f]{6}$/.test(h) ? h : '' }); }
      stats.members += spans.length; stats.flights += fids.length; stats.written += n; stats.bytes = (stats.bytes || 0) + (off - start);
    } catch (e) { stats.err = String(e && e.message || e).slice(0, 160); if (env.log) env.log('fr24raw', d, stats.err); return 0; }
    return fids.length;
  }
  // (one day's points of one flight: every member it is in, read - the last few members read kept)
  const memo = new Map();
  function readDay(d, fid) {
    const res = { m: {}, p: [] }, num = parseInt(fid, 16), seen = new Set(), spans = [];
    for (const [off, len] of linesOf(d, 0, num)) { const k = off + ' ' + len; if (!seen.has(k)) { seen.add(k); spans.push([off, len]); } }
    if (!spans.length) return res;
    let fd = null;
    try {
      fd = fs.openSync(fileOf(d, '.gzl'), 'r');
      for (const [off, len] of spans) {
        const key = d + ' ' + off; let o = memo.get(key);
        if (!o) {
          try { const b = Buffer.alloc(len); fs.readSync(fd, b, 0, len, off); o = JSON.parse(zlib.gunzipSync(b).toString('utf8')); stats.read++; } catch (e) { o = {}; }
          memo.set(key, o); if (memo.size > 12) memo.delete(memo.keys().next().value);
        }
        // (written under the same number in another spelling - leading noughts: found by its number)
        let f = o[fid]; if (!f) for (const k in o) if (parseInt(k, 16) === num) { f = o[k]; break; }
        if (!f) continue;
        Object.assign(res.m, f.m || {}); for (const r of f.z ? decode(f.z) : f.p || []) if (Array.isArray(r) && fin(r[0])) res.p.push(r);
      }
    } catch (e) { /* the day's file unreadable: none */ } finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) { /* closed */ } }
    return res;
  }
  // (1.3.12) an aircraft's flights by FR24's ids, from t0 to t1: [{ fid, t0, t1 }] - those written (each day's .hex: the
  // days' indexes above) and those not written yet
  function byHex(hex, t0, t1) {
    hex = String(hex || '').toLowerCase(); if (!/^[0-9a-f]{6}$/.test(hex) || !fin(t0) || !fin(t1) || t1 < t0 || t1 - t0 > 3 * 86400) return [];
    const got = new Map(), add = (fid, a, b) => { if (b < t0 || a > t1) return; const o = got.get(fid); got.set(fid, o ? [Math.min(o[0], a), Math.max(o[1], b)] : [a, b]); };
    const hn = parseInt(hex, 16);
    for (const d of [...new Set([dayOf(t0), dayOf(t1), dayOf(t1 + 86400)])]) for (const [fn, a, b] of linesOf(d, 1, hn)) add(fn.toString(16), a, b);
    for (const [fid, e] of pend) if (String(e.m.hex || '').toLowerCase() === hex && e.p.size) { const ts = [...e.p.keys()]; add(fid, Math.min(...ts), Math.max(...ts)); }
    return [...got].map(([fid, [a, b]]) => ({ fid, t0: a, t1: b })).sort((p, q) => p.t0 - q.t0).slice(0, 40);
  }
  // A flight's FR24 points around moment t (the files of the day before to two days after, and the points not written
  // yet) - { fid, m: what it is, cols: COLS, p: the points in time order, each second once (the one with more figures) }
  function of(id, t) {
    const fid = fidOf(id); if (!fid) return null;
    t = fin(t) && t > 0 ? t : Date.now() / 1000;
    const m = {}, by = new Map(), add = r => { const o = by.get(r[0]); if (!o || filled(r) > filled(o)) by.set(r[0], r); };
    for (const d of [...new Set([dayOf(t - 86400), dayOf(t), dayOf(t + 86400), dayOf(t + 2 * 86400)])]) { const r = readDay(d, fid); Object.assign(m, r.m); r.p.forEach(add); }
    const e = pend.get(fid); if (e) { Object.assign(m, e.m); for (const r of e.p.values()) add(r); }
    if (!by.size) return null;
    return { fid, m, cols: COLS, p: [...by.values()].sort((a, b) => a[0] - b[0]) };
  }
  // (a day's indexes let go of)
  function forget(d) { lives[0].delete(d); lives[1].delete(d); packs.delete(d + '.fx'); packs.delete(d + '.hx'); }
  // (the days older than those kept: removed)
  function prune(nowS) {
    const cut = dayOf((nowS || Date.now() / 1000) - keepDays * 86400);
    let names = []; try { names = fs.readdirSync(dir); } catch (e) { return 0; }
    let n = 0;
    for (const f of names) { const mt = /^(\d{4}-\d\d-\d\d)\.(gzl|idx|hex|fx|hx)(\.tmp)?$/.exec(f); if (mt && mt[1] < cut) { try { fs.unlinkSync(path.join(dir, f)); forget(mt[1]); if (/^(gzl|idx|hex)$/.test(mt[2]) && !mt[3]) n++; } catch (e) { /* gone */ } } }
    stats.pruned += n;
    return n;
  }
  // (1.3.9) the oldest day kept, removed - a store that gives way first when the disk runs short of room: that day, or ''
  function pruneOldest(keepFrom) {
    let names = []; try { names = fs.readdirSync(dir); } catch (e) { return ''; }
    const days = [...new Set(names.map(f => (/^(\d{4}-\d\d-\d\d)\.(gzl|idx|hex|fx|hx)(\.tmp)?$/.exec(f) || [])[1]).filter(Boolean))].sort();
    const d = days.find(x => !keepFrom || x < keepFrom); if (!d) return '';
    for (const ext of ['.gzl', '.idx', '.hex', '.fx', '.hx', '.fx.tmp', '.hx.tmp']) try { fs.unlinkSync(fileOf(d, ext)); } catch (e) { /* gone */ }
    forget(d); for (const k of [...memo.keys()]) if (k.startsWith(d + ' ')) memo.delete(k);
    stats.pruned++; stats.freed = d;
    return d;
  }
  // (the disk short of room: the points gathered let go, counted - nothing written is touched)
  function drop() { let n = 0; for (const e of pend.values()) n += e.p.size; pend.clear(); stats.skipped = (stats.skipped || 0) + n; return n; }
  return { put, flush, drop, of, byHex, prune, pruneOldest, packNext, stats, COLS, get pending() { let n = 0; for (const e of pend.values()) n += e.p.size; return n; }, get held() { return done.size; } };
}
module.exports = { createFr24Raw, COLS, encode, decode };
