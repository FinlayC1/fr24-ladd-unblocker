// 1.4.4:
//   - the monitor's FR24 position stores read fast: a day's index read as bytes into number tables (only the lines added
//     since on each ask), a day over packed once into a sorted table searched in a few reads - the same answers as before,
//     before and after packing, across a restart; a day grown after it was packed read live until packed again; the
//     packed tables gone with their days
//   - FR24's live trail of a flight - every point its map draws - kept in the browser and sent to the monitor (again as
//     it grows and once it is down; 90 an hour at most), and asked of FR24 through the page for a flight the player opens
//   - the player's track asked of the monitor, FR24's live trail and FR24's playback at once: the monitor's whole track
//     played as soon as it is in; else all of them, each second once
//   - STD and STA of rows past what FR24 and the monitor kept: from the flight number's timetable - the same route, the
//     same season, the same local time; never across seasons or routes, nor where the take-off does not fit
//   - airport board cards (FR24's own too): "Bookmark aircraft", "Bookmark flight" through FR24's own store of them,
//     Download CSV/KML and Share - where FR24's card leaves them out (its phone layout)
//   - FR24's feed headers kept (the public ones only) for a flight's trail on pages with no map; its trail asked by key
//   - the playback map's night as Google's own shapes, a ring about a pole closed along the map's edge in steps
// usage: node test/unit_144.cjs <node_modules dir> [data dir]
const fs = require('fs'), os = require('os'), path = require('path');
const NM = process.argv[2] || path.join(__dirname, '../node_modules'), DATA = process.argv[3] || path.join(__dirname, '../monitor/data');
const { createFr24Raw } = require('../monitor/fr24raw.cjs');
let fails = 0;
const check = (name, ok, info) => { if (!ok) fails++; console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 400) : '')); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms) => { for (let i = 0; i < ms / 50; i++) { const v = f(); if (v) return v; await sleep(50); } return f(); };

(async () => {
  // ======== the monitor: the stores' indexes ===========================================================================
  {
    const store = fs.mkdtempSync(path.join(os.tmpdir(), 'fx-'));
    try {
      const raw = createFr24Raw({ store }), dir = path.join(store, 'fr24raw');
      // (a day of 2,000 flights written every quarter of an hour - each flight in many members - of 400 aircraft)
      const D0 = Date.UTC(2026, 10, 20) / 1000, fids = []; for (let i = 0; i < 2000; i++) fids.push(0x42000000 + i * 7);
      for (let r = 0; r < 40; r++) {
        const t = D0 + r * 900;
        for (let i = 0; i < fids.length; i++) { if ((i + r) % 3) continue; raw.put(fids[i], { hex: (0x400000 + (i % 400)).toString(16), cs: 'T' + i }, [{ t: t + (i % 60), lat: 50 + i / 1e4, lon: r / 100, alt: 1000 + r, gs: 200 }]); }
        raw.flush(t + 899);
      }
      const ask = r => ({ of: fids.slice(0, 200).map(f => { const o = r.of(f, D0 + 5 * 3600); return o ? o.p.length + ':' + o.m.cs : 0; }).join(','), hex: JSON.stringify(r.byHex('400005', D0, D0 + 86400)) + JSON.stringify(r.byHex('40018f', D0 + 3600, D0 + 7200)) });
      const before = ask(raw), idxLines = fs.readFileSync(path.join(dir, '2026-11-20.idx'), 'utf8').trim().split('\n').length;
      check('a day of 2,000 flights in 40 writes: each flight read back whole, its aircraft\'s flights by time', idxLines > 20000 && /^14:T0,13:T1/.test(before.of) && JSON.parse(before.hex.split('][')[0] + ']').length > 0, { idxLines, of: before.of.slice(0, 40) });
      // (packed: the days over only - not today, nor the hour after midnight)
      check('nothing packed of today, nor of a day over less than an hour ago', await createFr24Raw({ store }).packNext(D0 + 86400 + 1800) === '');
      const p1 = await raw.packNext(D0 + 3 * 86400), p2 = await raw.packNext(D0 + 3 * 86400), p3 = await raw.packNext(D0 + 3 * 86400);
      check('a day over: its index and its aircraft index packed, one at a time; then nothing', p1 === '2026-11-20.idx' && p2 === '2026-11-20.hex' && p3 === '' && fs.existsSync(path.join(dir, '2026-11-20.fx')) && fs.existsSync(path.join(dir, '2026-11-20.hx')), [p1, p2, p3]);
      const after = ask(raw), fresh = ask(createFr24Raw({ store }));
      check('... every answer the same from the packed tables, and after a restart', after.of === before.of && after.hex === before.hex && fresh.of === before.of && fresh.hex === before.hex);
      // (speed: a flight's lookup in the packed day a few small reads)
      const t0 = Date.now(), r2 = createFr24Raw({ store }); for (let k = 0; k < 300; k++) r2.of(fids[(k * 37) % fids.length], D0 + 5 * 3600); const ms = Date.now() - t0;
      check('... 300 flights looked up in a packed day (four days each, gzip members read) in well under a second', ms < 1500, ms);
      // (the day grown after it was packed - a write after midnight - read live: the new line in; packed again later)
      const r3 = createFr24Raw({ store }), extra = 0x42ffff01;
      r3.put(extra, { hex: '400005', cs: 'LATE' }, [{ t: D0 + 80000, lat: 51, lon: 1 }]); r3.flush(D0 + 80001);
      check('... a day written to after it was packed: its packed table set aside, the day read live (the new flight in)', !!r3.of(extra, D0 + 80000) && r3.of(extra, D0 + 80000).m.cs === 'LATE' && r3.byHex('400005', D0 + 79000, D0 + 81000).some(x => x.fid === extra.toString(16)) && r3.of(fids[0], D0 + 5 * 3600).p.length === 14);
      const p4 = await r3.packNext(D0 + 3 * 86400);
      check('... and packed again', p4 === '2026-11-20.idx' && createFr24Raw({ store }).of(extra, D0 + 80000).m.cs === 'LATE', p4);
      // (lines not of the form - as before: skipped; the same live and packed)
      fs.appendFileSync(path.join(dir, '2026-11-20.idx'), 'zz 1 2\n42aa0001 5\n42aa0002 1 2 3\n 1 2\n42aa0003 99999999999999999 2\n');
      fs.appendFileSync(path.join(dir, '2026-11-20.hex'), '4000 42aa0004 1 2\n40000g 42aa0004 1 2\n');
      const r4 = createFr24Raw({ store });
      check('lines not of the form skipped (live): none of them taken, the rest as before', r4.of(0x42aa0001, D0) === null && r4.of(0x42aa0003, D0) === null && r4.of(fids[0], D0 + 5 * 3600).p.length === 14);
      await r4.packNext(D0 + 3 * 86400); await r4.packNext(D0 + 3 * 86400);
      check('... and packed: the same', r4.of(0x42aa0001, D0) === null && createFr24Raw({ store }).of(fids[0], D0 + 5 * 3600).p.length === 14 && createFr24Raw({ store }).of(extra, D0 + 80000).m.cs === 'LATE');
      // (a member written under a flight's id with a nought in front: found by its number)
      const r5 = createFr24Raw({ store }); r5.put('0abc123', { cs: 'ZERO' }, [{ t: D0 + 3600 * 2, lat: 50, lon: 0 }]); r5.flush(D0 + 3600 * 2 + 10);
      check('a flight written as "0abc123": found as "abc123" too', createFr24Raw({ store }).of('abc123', D0 + 7200).m.cs === 'ZERO');
      // (today's index read live, the lines written since taken in at the next ask)
      const r6 = createFr24Raw({ store }), T6 = D0 + 86400 * 2;
      r6.put(0x43000001, { cs: 'A' }, [{ t: T6, lat: 1, lon: 1 }]); r6.flush(T6 + 1); const a6 = r6.of(0x43000001, T6).p.length;
      r6.put(0x43000001, {}, [{ t: T6 + 60, lat: 1, lon: 1 }]); r6.flush(T6 + 61);
      check('a day being written: each ask takes in the lines written since', a6 === 1 && r6.of(0x43000001, T6).p.length === 2);
      // (the days gone: their packed tables with them)
      check('old days removed with their packed tables', raw.prune(D0 + 800 * 86400) >= 3 && !fs.readdirSync(dir).some(f => /^2026-11-20\./.test(f)), fs.readdirSync(dir));
      const r7 = createFr24Raw({ store }); r7.put(0x44000001, { cs: 'B' }, [{ t: D0 + 86400 * 3, lat: 1, lon: 1 }]); r7.flush(D0 + 86400 * 3 + 5);
      await r7.packNext(D0 + 86400 * 9); await r7.packNext(D0 + 86400 * 9);
      check('the disk short of room: the oldest day removed with its packed tables', r7.pruneOldest() !== '' && !fs.readdirSync(dir).some(f => /\.(fx|hx)$/.test(f) && f.startsWith('2026-11-22')));
    } catch (e) { check('the stores\' indexes (fr24raw.cjs)', false, String(e && e.stack || e).slice(0, 500)); }
    finally { fs.rmSync(store, { recursive: true, force: true }); }
    const mon = fs.readFileSync(path.join(__dirname, '../monitor/monitor.cjs'), 'utf8');
    check('the monitor packs the three stores\' days over, a day at a time, newest first', /for \(const st of \[fr24scan, fr24raw, fr24apt\]\) \{ try \{ did = \(await st\.packNext\(Date\.now\(\) \/ 1000, \(\) => sleep\(15\)\)\) \|\| did;/.test(mon));
  }

  // ======== the browser =================================================================================================
  const { JSDOM } = require(path.join(NM, 'jsdom'));
  const FIDB = require(path.join(NM, 'fake-indexeddb'));
  const SRC = fs.readFileSync(path.join(__dirname, '..', 'dist', 'fr24-ladd-unblocker.user.js'), 'utf8');
  const AIRPORTS = fs.readFileSync(path.join(DATA, 'airports.json'), 'utf8'), APS = JSON.parse(AIRPORTS).rows, AP = c => APS.find(a => a.iata === c);
  const MON = 'https://143-47-224-210.sslip.io';
  const attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  function makeWin(url, pg, o) {
    o = o || {};
    const win = new JSDOM(`<!doctype html><html><head></head><body class="antialiased"><div id="app" data-page="${attr(JSON.stringify(pg))}"></div></body></html>`, { url, runScripts: 'dangerously', pretendToBeVisual: true }).window;
    win.indexedDB = new FIDB.IDBFactory(); win.IDBKeyRange = FIDB.IDBKeyRange; win.Response = Response; win.Headers = Headers; win.AbortController = AbortController;
    win.DecompressionStream = DecompressionStream; win.Blob = Blob; win.BroadcastChannel = function () { return { postMessage() {}, close() {}, addEventListener() {}, set onmessage(f) {} }; };
    win.caches = { open: async () => ({ match: async () => undefined, put: async () => {}, keys: async () => [], delete: async () => false }) };
    const asked = [], t0 = Date.now();
    const answer = (u, body) => {
      asked.push({ u, t: Date.now() - t0, body });
      if (o.answer) { const r = o.answer(u, body); if (r) return r; }
      if (/flightradar24\.com\/mobile\/airports\/format/.test(u)) return [0, 200, AIRPORTS];
      if (u.startsWith(MON + '/status')) return [5, 200, JSON.stringify({ v: 3, ver: 'test' })];
      return [0, 404, ''];
    };
    win.fetch = input => { let u = typeof input === 'string' ? input : input.url; if (u.startsWith('/')) u = 'https://www.flightradar24.com' + u; const a = answer(u); return new Promise(r => setTimeout(() => r(new Response(a[2] || '', { status: a[1] })), a[0])); };
    win.GM_xmlhttpRequest = q => { const a = answer(q.url, q.data); setTimeout(() => { q.onload && q.onload({ status: a[1], responseText: a[2], response: a[2] }); }, a[0] || 1); return { abort() {} }; };
    win.unsafeWindow = win; win.GM_notification = () => {};
    win.__posted = [];
    // (o.drop: kinds of message the page part here does not get - the test answers them itself)
    win.postMessage = data => { win.__posted.push(data); if (o.drop && data && o.drop.includes(data.__tweeksLadd)) return; setTimeout(() => win.dispatchEvent(new win.MessageEvent('message', { data, origin: 'https://www.flightradar24.com', source: win })), 0); };
    win.__logs = []; win.console.debug = (...a) => win.__logs.push(a.join(' ')); win.console.log = () => {}; win.console.error = (...a) => win.__logs.push('ERROR ' + a.join(' '));
    win.localStorage.setItem('tl.mon1', JSON.stringify({ u: MON, at: Date.now() - 60000, d: 1 }));
    win.eval(SRC); win.__asked = asked; return win;
  }
  const nowS = Math.floor(Date.now() / 1000);
  // ---- FR24's live trail: kept, sent to the monitor, asked for ----------------------------------------------------------
  {
    const w = makeWin('https://www.flightradar24.com/', { component: 'MapPage', props: {} }, { drop: ['needTrail'], answer: u => u.startsWith(MON + '/fr24track') ? [5, 200, JSON.stringify({ ok: true })] : null });
    await sleep(1500);
    const X = w.__tweeksLadd.t144, fid = 0x42c2e4e7, send = d => w.postMessage(Object.assign({ __tweeksLadd: 'trailFull' }, d));
    const trail = n => Array.from({ length: n }, (_, i) => ({ t: nowS - 2700 + i * 8, lat: 49.2 + i * 0.002, lon: -2.2 + i * 0.003, alt: i < 3 ? 0 : 1500 + i * 20, gs: i < 3 ? 12 : 180, trk: 40 }));
    send({ id: fid, pts: trail(300), m: { hex: '406B2C', reg: 'g-vnor', cs: 'lnx36vr', type: 'C25B' }, gnd: false });
    const sent = () => w.__asked.filter(a => a.u.startsWith(MON + '/fr24track')).map(a => JSON.parse(a.body));
    await until(() => sent().length >= 1, 5000);
    const s1 = sent();
    check('FR24\'s live trail from the page, every point (300, eight seconds apart): kept here and sent to the monitor whole - its aircraft as named', s1.length === 1 && s1[0].fid === '42c2e4e7' && s1[0].p.length === 300 && s1[0].p[5][0] - s1[0].p[4][0] === 8 && s1[0].m.hex === '406b2c' && s1[0].m.reg === 'G-VNOR' && s1[0].m.cs === 'LNX36VR' && X.fr24Full.get(fid).pts.length === 300, s1.map(x => [x.fid, x.p.length, x.m]));
    send({ id: fid, pts: trail(310), m: {}, gnd: false }); await sleep(1500);
    check('... grown by ten points a moment later: kept here, not sent again (twenty points and five minutes)', sent().length === 1 && X.fr24Full.get(fid).pts.length === 310);
    send({ id: fid, pts: trail(320), m: {}, gnd: true }); await until(() => sent().length >= 2, 5000);
    check('... down: sent again, whole', sent().length === 2 && sent()[1].p.length === 320, { n: sent().length, p: sent().map(x => x.p.length), live: X.liveSent.get('42c2e4e7'), full: X.fr24Full.get(fid) && X.fr24Full.get(fid).gnd });
    const lt = await X.fr24LiveTrail('42c2e4e7', 3000);
    check('the player asking for it: the trail kept here at once (the flight down)', !!lt && lt.pts.length === 320 && lt.m.reg === 'G-VNOR');
    // (one not kept: asked of the page by key - unanswered here: the wait's end, nothing)
    const t0 = Date.now(), none = await X.fr24LiveTrail('42c2e4e8', 600), waited = Date.now() - t0;
    const ask = w.__posted.find(m => m && m.__tweeksLadd === 'needTrail' && m.id === 0x42c2e4e8);
    check('... one not kept: asked of FR24 through the page by key; no answer: nothing after its wait', none === null && !!ask && /^l\d+$/.test(ask.key) && waited >= 550, { waited, ask });
    // (the page's answer by key)
    const p2 = X.fr24LiveTrail('42c2e4e9', 5000); await sleep(50);
    const ask2 = w.__posted.find(m => m && m.__tweeksLadd === 'needTrail' && m.id === 0x42c2e4e9);
    send({ id: 0x42c2e4e9, pts: trail(50), m: {}, gnd: false, key: ask2 && ask2.key });
    const got2 = await Promise.race([p2, sleep(1000).then(() => 'late')]);
    check('... answered by the page: at once', got2 && got2 !== 'late' && got2.pts.length === 50);
    // (no more than 90 an hour from here)
    for (let i = 0; i < 100; i++) send({ id: 0x43000000 + i, pts: trail(10), m: {}, gnd: true });
    await until(() => sent().length >= 92, 30000); await sleep(1000);
    check('no more than 90 an hour sent from one browser (the monitor takes 120 an hour from one address)', sent().length === 90, sent().length);
    w.close();
  }
  // ---- the player's track: everything asked at once ---------------------------------------------------------------------
  {
    const fid = '42aa0101', t0 = nowS - 4 * 3600, fr24 = [];
    for (let i = 0; i <= 120; i++) fr24.push({ latitude: 53 + i * 0.01, longitude: -3 + i * 0.01, altitude: { feet: i * 300 }, speed: { kts: 250 }, heading: 45, timestamp: t0 + i * 10, verticalSpeed: { fpm: 1200 }, squawk: '7000' });
    const pbJson = JSON.stringify({ result: { response: { data: { flight: { identification: { id: fid, callsign: 'EZY12', number: { default: 'U212' } }, aircraft: { identification: { modes: '4007f1', registration: 'G-EZAA' }, model: { code: 'A320' } }, airport: { origin: { code: { iata: 'LPL' } }, destination: { code: { iata: 'BFS' } } }, track: fr24 } } } } });
    const monRaw = (whole, n, step) => JSON.stringify({ v: 1, sp: whole ? 0 : 1, fid, m: { cs: 'EZY12', hex: '4007f1' }, cols: ['t', 'lat', 'lon', 'alt', 'gs', 'trk'], p: Array.from({ length: n }, (_, i) => [t0 + 5 + i * step, 53 + i * 0.01, -3 + i * 0.01, i * 300, 250, 45]) });
    let monWhole = false, pbMs = 10, pbAsked = 0;
    const w = makeWin('https://www.flightradar24.com/', { component: 'MapPage', props: {} }, { answer: u => {
      if (u.startsWith(MON + '/fr24raw?f=' + fid)) return [20, 200, monWhole ? monRaw(true, 200, 6) : monRaw(false, 7, 180)];
      if (u.startsWith(MON + '/fr24track')) return [5, 200, '{"ok":true}'];
      if (/flight-playback\.json\?flightId=42aa0101/.test(u)) { pbAsked++; return [pbMs, 200, pbJson]; }
      return null;
    } });
    await sleep(1500);
    const X = w.__tweeksLadd.t144;
    const a = await X.pbFr24Track(fid, t0);
    check('the monitor with only its scans\' points: FR24\'s playback and the monitor\'s together, each second once - FR24\'s first', a.pts.length === 128 && !a.sp && a.whole && a.fl && a.m.fn === 'U212' && a.pts.filter(p => p.t === t0 + 10)[0].sq === '7000', { n: a.pts.length, sp: a.sp });
    await sleep(200);
    const tracks = w.__asked.filter(q => q.u.startsWith(MON + '/fr24track')).map(q => JSON.parse(q.body));
    check('... FR24\'s playback sent to the monitor to keep (it had only the scans\' points)', tracks.length === 1 && tracks[0].fid === fid && tracks[0].p.length === 121);
    monWhole = true; pbMs = 6000; pbAsked = 0;
    const tA = Date.now(), b = await X.pbFr24Track(fid, t0), took = Date.now() - tA;
    check('the monitor with the whole track: played as soon as it is in - FR24 not asked (its own player has it; nothing asked twice)', b.pts.length === 200 && took < 2000 && !b.fl && pbAsked === 0, { took, n: b.pts.length, pbAsked });
    const c = await X.pbFr24Track(fid, t0, { meta: true, pbMs: 8000 });
    check('... the old pages\' player: FR24 asked at once for its own figures of the flight (its picture, average time), waited for a moment at most', pbAsked === 1 && c.pts.length === 200 && !c.fl, { pbAsked });
    monWhole = false; pbMs = 10; pbAsked = 0;
    await X.pbFr24Track(fid, nowS - 9 * 86400);
    const asked9 = pbAsked; await X.pbFr24Track(fid, nowS - 9 * 86400, { anyAge: true });
    check('FR24\'s playback not asked of a flight past its week - unless the old pages\' player asks it (a paid account plays more)', asked9 === 0 && pbAsked === 1, [asked9, pbAsked]);
    const m = X.pbFr24Merge([[{ t: 1, lat: 1, lon: 1, alt: null, sq: '' }], [{ t: 1, lat: 2, lon: 2, alt: 500, sq: '7000' }, { t: 2, lat: 3, lon: 3 }]]);
    check('each second once: the first source\'s point, a figure it lacks from the next', m.length === 2 && m[0].lat === 1 && m[0].alt === 500 && m[0].sq === '7000');
    w.close();
  }
  // ---- STD and STA from the flight number's timetable ------------------------------------------------------------------
  {
    const w = makeWin('https://www.flightradar24.com/', { component: 'MapPage', props: {} });
    await sleep(1500);
    const X = w.__tweeksLadd.t144, LPL = AP('LPL'), FAO = AP('FAO'), BFS = AP('BFS');
    const day = (y, mo, d, h, mi) => Date.UTC(y, mo, d, h, mi) / 1000;
    check('the IATA seasons: the summer from 01:00 UTC on the last Sunday of March, the winter from that of October', X.iataSeason(day(2026, 2, 29, 0, 59)) === 'W2025' && X.iataSeason(day(2026, 2, 29, 1, 0)) === 'S2026' && X.iataSeason(day(2026, 9, 25, 0, 59)) === 'S2026' && X.iataSeason(day(2026, 9, 25, 1, 0)) === 'W2026' && X.iataSeason(day(2027, 0, 10, 12, 0)) === 'W2026');
    check('a zone\'s offset at a moment: London an hour ahead in summer, none in winter; none for no zone', X.tzOffAt(day(2026, 6, 1, 12, 0), 'Europe/London') === 3600 && X.tzOffAt(day(2026, 11, 1, 12, 0), 'Europe/London') === 0 && X.tzOffAt(day(2026, 6, 1, 12, 0), '') === 0);
    // (FR4031 Liverpool to Faro, 07:05 local in the summer (06:05 UTC), 3 h 10 scheduled)
    const ref = (d0) => ({ fid: 'x', std: d0, sta: d0 + 3 * 3600 + 600, from: LPL.id, to: FAO.id });
    const refs = [ref(day(2026, 6, 6, 6, 5)), ref(day(2026, 6, 8, 6, 5))];   // (a Monday and a Wednesday in July)
    const leg = (t, from, to) => ({ tOff: t, tStart: t, from: { id: from || LPL.id }, to: { id: to || FAO.id } });
    const a = X.schedInfer(leg(day(2026, 7, 3, 6, 21)), refs);   // (Monday 3 Aug, took off 06:21 UTC)
    check('a row of August: the July timetable\'s 07:05 local that day (06:05 UTC), STA by its scheduled time, marked as such', !!a && a.inferred && a.std === day(2026, 7, 3, 6, 5) && a.sta === day(2026, 7, 3, 9, 15), a);
    check('... the winter: not from the summer\'s timetable', X.schedInfer(leg(day(2026, 10, 2, 7, 21)), refs) === null);
    check('... another route: none; a take-off far from the time (four hours after): none', X.schedInfer(leg(day(2026, 7, 3, 6, 21), LPL.id, BFS.id), refs) === null && X.schedInfer(leg(day(2026, 7, 3, 10, 30)), refs) === null);
    // (a number flown at another time on Sundays: the same day of the week first)
    const sun = ref(day(2026, 6, 12, 7, 35));   // (Sunday 12 July, 08:35 local)
    const b = X.schedInfer(leg(day(2026, 7, 2, 7, 50)), refs.concat([sun]));   // (Sunday 2 August, took off 07:50 UTC)
    check('... the same day of the week first (a Sunday\'s time on a Sunday)', !!b && b.std === day(2026, 7, 2, 7, 35), b);
    // (in winter: the time by the clocks then - London on UTC)
    const wref = { fid: 'y', std: day(2026, 10, 9, 7, 5), sta: day(2026, 10, 9, 10, 15), from: LPL.id, to: FAO.id };
    const c = X.schedInfer(leg(day(2026, 11, 7, 7, 15)), [wref]);
    check('... a winter row from the winter\'s timetable', !!c && c.std === day(2026, 11, 7, 7, 5), c);
    // (just after midnight: the day before's time - local 00:40, take-off 00:05 the next UTC day)
    const late = { fid: 'z', std: day(2026, 6, 6, 23, 30), sta: day(2026, 6, 7, 2, 0), from: LPL.id, to: FAO.id };
    const dd = X.schedInfer(leg(day(2026, 7, 4, 0, 5)), [late]);
    check('... a flight near midnight: its time on the right day', !!dd && dd.std === day(2026, 7, 3, 23, 30), dd);
    w.close();
  }
  // ======== the page part ================================================================================================
  {
    const dom = new JSDOM('<!doctype html><html><body><div id="app"></div></body></html>', { url: 'https://www.flightradar24.com/airport/lpl', runScripts: 'dangerously' });
    const w = dom.window, doc = w.document; let H = null; w.__tlTestHook = h => { H = h; };
    const posted = []; w.postMessage = d => posted.push(d); w.unsafeWindow = w; w.GM_xmlhttpRequest = () => {}; w.fetch = () => Promise.reject(new Error('offline')); w.Response = Response; w.Headers = Headers;
    // (FR24's feed headers kept from its map: the public ones only)
    w.localStorage.setItem('tl.feedHdr1', JSON.stringify({ 'fr24-device-id': 'web-abc', 'fr24-platform': 'web-26', 'x-grpc-web': '1', authorization: 'Bearer x', cookie: 'c' }));
    // (XMLHttpRequest: the requests made, answered by the test)
    const xhrs = [];
    w.XMLHttpRequest = function () { this.h = {}; xhrs.push(this); };
    Object.assign(w.XMLHttpRequest.prototype, { open(m, u) { this.m = m; this.u = u; }, setRequestHeader(k, v) { this.h[k] = v; }, overrideMimeType() {}, send(b) { this.body = b; }, abort() {} });
    const m = fs.readFileSync(path.join(__dirname, '..', 'dist', 'fr24-ladd-unblocker.user.js'), 'utf8').match(/function pageInterceptor\(\) \{[\s\S]*?\n {2}\}\n/);
    w.eval('(' + m[0] + ')()');
    await sleep(50);
    check('the page part loaded with its test hook', !!H && typeof H.cardExtras === 'function');
    const hs = H.feedHdrSaved();
    check('FR24\'s feed headers as kept from its map: its device id, platform and grpc-web marker - never an authorization or cookie', hs && hs['fr24-device-id'] === 'web-abc' && hs['x-grpc-web'] === '1' && !('authorization' in hs) && !('cookie' in hs), hs);
    // (a flight's trail asked by key: FR24's FollowFlight with the kept headers; its first frame read whole)
    H.bgFollowTrail(0x42c2e4e7, 'l7');
    const x = xhrs[xhrs.length - 1];
    check('... a trail asked for by key: FR24\'s follow stream asked with them (no map on the page)', !!x && /Feed\/FollowFlight$/.test(x.u) && x.h['fr24-device-id'] === 'web-abc' && !x.h.authorization);
    const varint = n => { const b = []; n = BigInt(n); do { let c = Number(n & 127n); n >>= 7n; if (n > 0n) c |= 128; b.push(c); } while (n > 0n); return b; };
    const f32 = (fn, v) => { const b = Buffer.alloc(4); b.writeFloatLE(v); return [(fn << 3) | 5, ...b]; };
    const vfield = (fn, v) => [(fn << 3), ...varint(v)], lfield = (fn, bytes) => [(fn << 3) | 2, ...varint(bytes.length), ...bytes];
    const pts = []; for (let i = 0; i < 400; i++) pts.push(lfield(6, [...vfield(1, nowS - 4000 + i * 5), ...f32(2, 49.2 + i * 0.001), ...f32(3, -2.2 + i * 0.001), ...vfield(4, i ? 2000 + i : 0), ...vfield(5, 180), ...vfield(6, 40)]));
    const msg = [].concat(...pts), frame = [0, (msg.length >>> 24) & 255, (msg.length >>> 16) & 255, (msg.length >>> 8) & 255, msg.length & 255, ...msg];
    x.responseText = String.fromCharCode(...frame); x.onload();
    const tf = posted.filter(d => d && d.__tweeksLadd === 'trailFull');
    check('... its first frame read whole: every point (400, five seconds apart) handed over, by the key asked', tf.length === 1 && tf[0].key === 'l7' && tf[0].id === 0x42c2e4e7 && tf[0].pts.length === 400 && tf[0].pts[1].t - tf[0].pts[0].t === 5, tf.map(d => [d.key, d.pts.length]));
    // (no headers at all: answered at once, empty)
    w.localStorage.removeItem('tl.feedHdr1'); H.bgFollowTrail(0x42c2e4e8, 'l8');
    const tf2 = posted.filter(d => d && d.__tweeksLadd === 'trailFull' && d.key === 'l8');
    check('... no headers to ask with: answered at once, with nothing', tf2.length === 1 && tf2[0].pts.length === 0);
    // ---- board cards: FR24's own on a phone (no bookmark items, no Download, no Share) -------------------------------------
    const store = { list: { flights: [], aircraft: [] }, count: 1, loading: false, calls: [],
      addBookmark(b) { this.calls.push(['add', b.type, b.identifier]); (b.type === 'aircraft' ? this.list.aircraft : this.list.flights).push(b.type === 'aircraft' ? { registration: b.identifier } : { flight_number: b.identifier }); return Promise.resolve(); },
      removeBookmark(b) { this.calls.push(['remove', b.type, b.identifier]); this.list.flights = this.list.flights.filter(f => f.flight_number !== b.identifier); return Promise.resolve(); }, save() {} };
    doc.getElementById('app').__vue_app__ = { config: { globalProperties: { $pinia: { _s: new Map([['bookmarks', store]]) } } } };
    const row = 5889300099;
    H.noteCard(row, 2002, 'departures', { flight: { id: '42a444ba', number: 'FR3731', callsign: 'RYR70PX' }, aircraft: { registration: 'EI-DCY', type: 'B738' }, status: { live: true }, schedule: { atd: nowS - 1800 } });
    const card = doc.createElement('li'); card.id = 'airport_schedule_' + row;
    card.innerHTML = `<div data-testid="airport-panel__schedules__flight__${row}"><span>FR3731</span></div><div data-testid="flight-actions"><a data-testid="flight-actions__action-flight-info" href="#" role="button"><svg class="size-7"></svg><span>Flight info - FR3731</span></a><a data-testid="flight-actions__action-playback" href="#" role="button"><svg class="size-10"></svg><span>Playback</span></a></div>`;
    doc.body.appendChild(card);
    H.cardExtras();
    const items = () => [...card.querySelectorAll('[data-testid="flight-actions"] > *')].map(e => e.textContent.trim() || e.className);
    check('an FR24 card on a phone: "Bookmark aircraft - EI-DCY", "Bookmark flight - FR3731", Download CSV/KML and Share put in - where FR24\'s own card has them (before Download, Share after Playback)', JSON.stringify(items()) === JSON.stringify(['Flight info - FR3731', 'Bookmark aircraft - EI-DCY', 'Bookmark flight - FR3731', 'Download CSV/KML', 'CSVKML', 'Playback', 'Share']), items());
    const bmf = card.querySelector('.tl-card-bm[data-tl-type="flights"]');
    check('... made from FR24\'s own item: no address, a star', !bmf.hasAttribute('href') && !bmf.hasAttribute('data-testid') && !!bmf.querySelector('svg path'));
    bmf.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); await sleep(20);
    check('... "Bookmark flight" pressed: FR24\'s own store adds it (its list, its notices); the item "Remove bookmark - FR3731", its star filled', JSON.stringify(store.calls[0]) === JSON.stringify(['add', 'flights', 'FR3731']) && /Remove bookmark - FR3731/.test(bmf.textContent) && bmf.querySelector('svg').getAttribute('fill') === '#fcd34d', store.calls);
    bmf.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); await sleep(20);
    check('... pressed again: removed', JSON.stringify(store.calls[1]) === JSON.stringify(['remove', 'flights', 'FR3731']) && /Bookmark flight - FR3731/.test(bmf.textContent));
    card.querySelector('.tl-card-bm[data-tl-type="aircraft"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); await sleep(20);
    check('... "Bookmark aircraft": by its registration', JSON.stringify(store.calls[2]) === JSON.stringify(['add', 'aircraft', 'EI-DCY']));
    H.cardExtras();
    check('... done again: nothing put in twice', card.querySelectorAll('.tl-card-bm').length === 2 && card.querySelectorAll('.tl-card-dl').length === 1 && card.querySelectorAll('.tl-card-share').length === 1);
    const shared = []; Object.defineProperty(w.navigator, 'share', { value: o => { shared.push(o); return Promise.resolve(); }, configurable: true });
    card.querySelector('.tl-card-share').dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
    check('... Share of a flight in the air: FR24\'s own live page of it', shared.length === 1 && shared[0].url === 'https://www.flightradar24.com/RYR70PX/42a444ba', shared);
    card.querySelector('.tl-card-dlpick button[data-tl-kind="kml"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
    const tfile = posted.filter(d => d && d.__tweeksLadd === 'trackFile').pop();
    check('... Download (KML): FR24\'s track of it asked of the userscript by its id', !!tfile && tfile.fid === '42a444ba' && tfile.file === 'kml', tfile);
    // (the same card on a computer: FR24's own items there - none put in)
    const row2 = 5889300100;
    H.noteCard(row2, 2002, 'departures', { flight: { id: '42a444bb', number: 'FR3732', callsign: 'RYR70PY' }, aircraft: { registration: 'EI-DCZ' }, status: { live: false }, schedule: {} });
    const card2 = doc.createElement('li'); card2.id = 'airport_schedule_' + row2;
    card2.innerHTML = `<div data-testid="airport-panel__schedules__flight__${row2}"></div><div data-testid="flight-actions">${['bookmark-aircraft', 'bookmark-flight', 'download_csv_kml', 'playback', 'share'].map(k => `<a data-testid="flight-actions__action-${k}" href="#"><svg></svg><span>${k === 'playback' ? 'Playback' : k === 'share' ? 'Share' : k === 'download_csv_kml' ? 'Download CSV/KML' : k}</span></a>`).join('')}</div>`;
    doc.body.appendChild(card2); H.cardExtras();
    check('a card with FR24\'s own bookmark, Download and Share items (a computer): none put in', !card2.querySelector('.tl-card-bm, .tl-card-dl, .tl-card-share'));
    // ---- the playback map's night: a ring about a pole closed along the map's edge in steps ----------------------------
    w.google = { maps: { LatLng: function (a, o) { this.a = a; this.o = o; } } };
    const ring = H.clmGPath([[-180, 60], [-90, 62], [0, 64], [90, 62], [180, 60], [180, -85.051129], [-180, -85.051129]]);
    const along = ring.slice(5).map(p => p.o);
    check('the night about a pole: closed along the map\'s edge in steps of 60 degrees (Google draws the shorter way)', ring.length === 12 && JSON.stringify(along) === JSON.stringify([180, 120, 60, 0, -60, -120, -180]) && ring.slice(5).every(p => p.a === -85.051129), along);
    w.close();
  }
  console.log(fails ? `\n${fails} failed` : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL  ' + (e && e.stack || e)); process.exit(1); });
