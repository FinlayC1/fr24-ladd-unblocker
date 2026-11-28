// FR24 LADD unblocker - the permanent monitor. Runs on its own (node monitor.cjs), whether FR24 is open or not:
//  - every 10 s adsb.lol's LADD list (every aircraft whose owner asked the FAA to keep it off public sites, worldwide)
//  - every 30 s its military list, every 2 minutes its PIA list (privacy addresses) - adsb.fi's military list while
//    adsb.lol rate-limits - so the userscript needs none of these lists itself while the monitor answers (/live)
//  - every 30 s, by their addresses, every other blocked aircraft heard in the last 45 minutes (the rest every 10 minutes) (FR24 hides more than the FAA list: the
//    Isle of Man BAE shuttles, Guernsey and San Marino jets...) - wherever in the world they fly
//  - every 2 minutes every aircraft around the areas of monitor.json (default: the UK and Ireland) and the places the
//    userscript has been looking at (its boards and map, anywhere in the world)
// And FR24 itself: its whole map scanned every two minutes (fr24.cjs), every flight it draws without callsign or registration
// named from public ADS-B (ident.cjs) and given a rough destination (dest.cjs), kept for the life of the flight - so a
// browser opening FR24 anywhere, over an ocean included, has every name at once.
// Each aircraft's positions become flights with the userscript's own engine (take-off, landing, airports), kept for
// 90 days in memory and for good on disk (blocked aircraft), or 4 days (the rest). What it missed while it was off - or before it knew of an aircraft -
// it reads back from adsb.lol's day traces (three days back). And every finished day of every blocked aircraft that
// flew is rebuilt from adsb.lol's full day trace, exactly as the userscript builds its flight logs (/hist): the browser
// then reads those days here instead of fetching them from adsb.lol itself.
// The userscript asks it (data: adsb.lol, ODbL):
//  /status                       what it has
//  /fr24ids[?since=<ms>]         every callsign-less FR24 flight named here: FR24 flight id -> aircraft, origin, rough destination
//  /fr24of?hex=&t0=&t1=         (1.3.12) an aircraft's FR24 flights in that time, by FR24's ids (each read with /fr24raw)
//  POST /report                  a browser's FR24 feed headers, the callsign-less flights it sees, the ones it named itself,
//                                the owners and operators it found
//  /owners?hex=a,b,c             the owner and operator of aircraft (looked up here once - owners.cjs - and kept for good)
//  /airport?ap=<FR24 id>[&days=] its runways in full, radio frequencies, the runways the flights tracked there used (airport.cjs)
//  /live                         every LADD / military / PIA / blocked aircraft heard in the last 5 minutes (readsb rows)
//  /board?ap=<FR24 airport id>   flights at an airport, three days back to now (both ends, as rebuilt logs)
//  /legs?hex=<icao>[,<icao>..]   aircraft's flights (90 days)
//  /hist?hex=<icao>[,<icao>..]   blocked aircraft's finished days in the userscript's flight-log format (and days with none);
//                                 the last 40 days of the first five asked for built here if they are not yet (fillHist)
//  /photos?hex=<icao>[,<icao>..]  the pictures of blocked aircraft the browsers found (photos.cjs; sent with /report)
//  /learn?from=YYYY-MM-DD        every blocked aircraft's completed flights of the days after it (two weeks at most), for learning
//  /ladd                         the LADD list as last polled (fresh, no rate limit for the userscript)
//  /last                         where each blocked jet was last heard in the last 14 h (to recognise it over an ocean)
//  /seed?hex=a,b[&front=1]       blocked aircraft the userscript knows: tracked from now on, their last days rebuilt
//  /parked?ap=&type=             aircraft of a type whose last flight ended at that airport (14 days): parked there since
//  /rwyap?ap=&from=&to=          (1.2.7) the runway of every take-off and landing at an airport in a window, logged live
//  /rwyof?fid=|hex=&off=ap,t&on=ap,t  (1.4.1) a flight's runways at both ends, by FR24's id or its aircraft and times
//  /fr24ends?f=fid[:t],...           (1.4.1) FR24's flights' first and last positions kept, forty at once
//  /onground?ap=                 (1.4.0) every aircraft on the ground at an airport - FR24's or OurAirports' - from its
//                                landing until it is seen in the air again, a week at most (onground.cjs)
//  /fr24fn?fn=[&from=&to=]       (1.4.1) a flight number's flights as FR24's map showed them - FR24's id, callsign,
//                                aircraft, route, first and last seen - a year back (fr24fn.cjs)
//  /csfn?cs=a,b                  (1.4.1) each callsign's flight number as FR24's map last showed it
//  /fnsched?fn=a,b&from=&to=     (1.4.3) FR24's scheduled times of flight numbers' flights, kept a year (fr24fn.cjs)
//  /oaap                         (1.3) every OurAirports airport FR24 does not list (oaap.cjs), gzipped
//  /apwx?ap=                     (1.3) an airport's weather now, for one FR24 has none for: the live weather at the
//                                 airport and a METAR made from it (apwx.cjs)
//                                (1.2.8: &use=1 - with the runway in use's ends, runways and last day's movements, one answer;
//                                from the days in memory unless &old=1; made once per 20 s, the airports asked lately ahead)
//                                from FR24's tracks (rwylog.cjs) - a board's all at once - and blocked flights' by address
//  /rwyuse?ap=                   (1.2.7) an airport's runways and its last 24 hours' movements by runway: the runway in use
//  /area?lat=&lon=               a place the userscript is looking at: its traffic polled too, for three days
//  POST /hello                   an install saying it is there - counted anonymously (installs.cjs); the newest version,
//                                the owner's notice and minimum version back. /badge: the people counted, for shields.io
// And the owner (the secret): /dash - the admin panel - with /stats, /admin/installs, /admin/options, /admin/log,
// /admin/update, /admin/restart
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const zlib = require('zlib');
const DIR = __dirname, DATA = process.env.MON_DATA || path.join(DIR, 'data'), STORE = process.env.MON_STORE || path.join(DIR, 'store');
// (1.3.2) OurAirports' files as last fetched (oaap.cjs, oarwy.cjs): in the store, never in the checkout
const OADIR = path.join(STORE, 'oa');
const PORT = +(process.env.PORT || process.env.MON_PORT || 47524), HOST = process.env.MON_HOST || '127.0.0.1';
// (on a server: MON_TOKEN is the owner's secret - header X-Monitor-Token. A public monitor (monitor.json "public", the
// default) answers every copy of the script without it, the dashboard's numbers and the full answers only with it; each
// address is held to MON_RATE requests a minute (300 by default when public). Not public: every request needs the secret)
const TOKEN = process.env.MON_TOKEN || '', hits = new Map();
// (the secret as sent, against TOKEN: in constant time, both hashed first so not even its length shows - every comparison
// goes through here; no secret set: never)
const TOKEN_H = crypto.createHash('sha256').update(TOKEN).digest();
const tokenOk = t => !!TOKEN && typeof t === 'string' && crypto.timingSafeEqual(crypto.createHash('sha256').update(t).digest(), TOKEN_H);
// (/atrace has its own allowance: a log page reads every day of an aircraft, 365 at most, one request each)
const arcHits = new Map(), limitedArc = ip => { const cap = +CFG.atraceRate || 1200, t = Math.floor(Date.now() / 60000), h = arcHits.get(ip); if (!h || h.t !== t) { arcHits.set(ip, { t, n: 1 }); if (arcHits.size > 5000) arcHits.clear(); return false; } return ++h.n > cap; };
const limited = ip => { if (!RATE) return false; const t = Math.floor(Date.now() / 60000), h = hits.get(ip); if (!h || h.t !== t) { hits.set(ip, { t, n: 1 }); if (hits.size > 5000) hits.clear(); return false; } return ++h.n > RATE; };
// laddEvery/milEvery/piaEvery/areaEvery/hexEvery: seconds between polls; apiPerMin: adsb.lol API requests a minute at most
// (all of them together); liveMaxAge: seconds an aircraft stays in /live after its last position; closeDelayH: hours after
// a day ends before its flights are rebuilt from adsb.lol's day traces (published with some delay); fullGap: the longest
// silence (s) of the lists in a day for it to count as watched throughout
const CFG = Object.assign({ areas: [[53.8, -2.6, 250]], laddEvery: 10, milEvery: 30, piaEvery: 120, areaEvery: 120, hexEvery: 30, coldEvery: 600, hotWindow: 2700, hexBatch: 100, backWorkers: 3, userAreas: 8, apiPerMin: 20, liveMaxAge: 300, closeDelayH: 3, fullGap: 200, apiWindowMs: 60000, openskyEvery: 900, openskyAuthEvery: 120, adsbxDaily: 150, adsbxKey: process.env.MON_ADSBX_KEY || '', fr24Scan: true, fr24Every: 60, fr24Gap: 400, rwyLow: true, rwyLowEvery: 30, rwyHotEvery: 40, lookupRadius: 220, ident: {}, dest: {}, public: true, rate: 300, crowdNeed: 2, nearPerMin: 30, telMax: 30000, trackDays: 730, learnDays: 90, lolKeepDays: 40, archiveDays: 365, archiveJobs: 1, worldDays: 366, worldFreeGb: 4, central: true, centralFreeMb: 300, centralMsPerMin: 12000, datalink: true, airframes: true, airframesPerMin: 20, tatEvery: 60, tatDays: 5 }, (() => { try { return JSON.parse(fs.readFileSync(path.join(DIR, 'monitor.json'), 'utf8')); } catch (e) { return {}; } })());
// (PUBLIC0 / RATE_ENV: as started; PUBLIC / RATE: as now - the owner's options (/admin/options, applyOptions) may change
// both while it runs, and every use reads them as they are at the time)
const PUBLIC0 = process.env.MON_PUBLIC ? process.env.MON_PUBLIC !== '0' : CFG.public !== false, RATE_ENV = +(process.env.MON_RATE || 0) || 0;
const rateFor = pub => RATE_ENV || (pub ? +CFG.rate || 0 : 0);
let PUBLIC = PUBLIC0, RATE = rateFor(PUBLIC0);
const { createRouteEngine } = require(fs.existsSync(path.join(DIR, 'engine.js')) ? path.join(DIR, 'engine.js') : '../src/engine.js');
const E = createRouteEngine();
const FR = require('./fr24.cjs'), { createIdent } = require('./ident.cjs'), { createDest } = require('./dest.cjs'), { createOwners } = require('./owners.cjs');
const { createAirportInfo } = require('./airport.cjs'), APT = createAirportInfo({ E, apOf: id => (id >= 1e7 ? OAAP.get(id) : null) });
const { createNames } = require('./names.cjs');
const { createTel } = require('./tel.cjs');
const { createTracks } = require('./tracks.cjs');
const ARCH = require('./archive.cjs');
const W = require('./world.cjs');
const { createApStats } = require('./apstats.cjs');
const { createBoards } = require('./boards.cjs');
const { createCentral } = require('./central.cjs');
const DL = require('./datalink.cjs');
const { createAirframes } = require('./airframes.cjs');
const { createCsRoute, CS_RE } = require('./csroute.cjs');
const { createOpenSky, createOskyEnds } = require('./opensky.cjs');
const { createProf } = require('./prof.cjs');
const { createWaiting } = require('./waiting.cjs');
const { createPhotos } = require('./photos.cjs'), photos = createPhotos();
// (the newest report of every aircraft heard - for the figures FR24 padlocks, any aircraft: tel.cjs)
const tel = createTel({ max: CFG.telMax });
// (every blocked aircraft's track, 90 days: playback named from it - tracks.cjs)
const tracks = createTracks({ store: STORE, keepDays: CFG.trackDays, log: (...a) => log('tracks', ...a) });
// (1.2.4: every position from FR24 as it came - its trails, its scans, the trails the browsers send - kept as long as
// the tracks: fr24raw.cjs)
const fr24raw = require('./fr24raw.cjs').createFr24Raw({ store: STORE, keepDays: CFG.trackDays, log: (...a) => log('fr24raw', ...a) });
// (1.2.7: FR24's own positions of every flight where it meets an airport - climbing out, on final, rolling on a runway -
// from the scans of the whole map: the runways of every take-off and landing worked out from them, rwylog.cjs. 14 days)
const fr24apt = require('./fr24raw.cjs').createFr24Raw({ store: STORE, dir: 'fr24apt', keepDays: +CFG.rwyRawDays || 14, holdS: 3 * 3600, log: (...a) => log('fr24apt', ...a) });
// (1.3.9) Every flight FR24's scans see, every position of it as it came - the world scan's every minute, the low scan's
// every half minute (every take-off and landing, airliners too), the airports looked at, and the airliners at cruise
// (cruiseRound) - by FR24's id, whatever it is and whether FR24 knows where it goes or not: CFG.fr24ScanDays (365) kept,
// the oldest days let go first while the disk has less than CFG.fr24ScanFreeGb (30 GB) free. FR24's estimated positions
// (its own guesses past the last report) are not kept. 0 days: none
const fr24scan = require('./fr24raw.cjs').createFr24Raw({ store: STORE, dir: 'fr24scan', keepDays: +CFG.fr24ScanDays || 365, holdS: 2 * 3600, log: (...a) => log('fr24scan', ...a) });
// (what public ADS-B lacks where no radar asks for it - airspeeds, Mach, wind, temperature - from a weather model: wx.cjs)
const { createWx } = require('./wx.cjs');
const wx = createWx(Object.assign({ fetch: (u, o) => global.fetch(u, o) }, CFG.wx || {}));
// (1.2.1: FR24's locked weather layers - cloud, precipitation, radar, winds, WAFS, METARs, AIRMETs/SIGMETs, oceanic
// tracks - built here for every browser: wxmap.cjs. MON_WXMAP=0 turns it off)
const { createWxMap } = require('./wxmap.cjs');
const WXMAP_ON = process.env.MON_WXMAP !== '0' && CFG.wxmap !== false;
const wxmap = createWxMap({ dir: path.join(STORE, 'wxmap'), fetch: (u, o) => global.fetch(u, o), log: (...a) => log(...a) });
const wxHits = new Map(), limitedWx = ip => { const cap = +CFG.wxRate || 6000, t = Math.floor(Date.now() / 60000), h = wxHits.get(ip); if (!h || h.t !== t) { wxHits.set(ip, { t, n: 1 }); if (wxHits.size > 5000) wxHits.clear(); return false; } return ++h.n > cap; };
const { createRegistry } = require(fs.existsSync(path.join(DIR, 'registry.js')) ? path.join(DIR, 'registry.js') : '../src/registry.js');
// (the last 300 lines are also kept in memory for the owner's LADD Unblock window - /admin/log - never the secret)
const logRing = [];
const scrub = s => TOKEN ? String(s).split(TOKEN).join('[secret]') : String(s);
const log = (...a) => {
  const t = new Date().toISOString().slice(0, 19);
  console.log(t, ...a);
  try { logRing.push(scrub(t + ' ' + a.map(x => x instanceof Error ? (x.stack || x.message) : typeof x === 'string' ? x : JSON.stringify(x)).join(' ')).slice(0, 2000)); if (logRing.length > 300) logRing.splice(0, logRing.length - 300); } catch (e) { /* not kept */ }
};

// (the folder OurAirports' airports file is read from: the store's once it has one, else the checkout's)
function oaFieldsDir() { return fs.existsSync(path.join(OADIR, 'oa_airports.csv')) ? OADIR : DATA; }
function loadEngine() {
  E.setAirports(JSON.parse(fs.readFileSync(path.join(DATA, 'airports.json'), 'utf8')).rows);
  const rd = f => { const p = path.join(DATA, f); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
  const rw = rd('runways.json'); if (rw) E.setRunways(rw);
  const rl = rd('runway_len.json'); if (rl) E.setRunwayLengths(rl);
  APT.load(DATA);
  // (1.3.2: every airport's runways and frequencies as OurAirports had them when last asked - the store's files, once
  // there are any - over the checkout's)
  try { const d = OARW.buildSync(OAAP.file); if (d) APT.set(d.info, d.freqs, d.pads); } catch (e) { console.log('OurAirports runways', String(e && e.message || e)); }
  const oaDir = oaFieldsDir();
  if (fs.existsSync(path.join(oaDir, 'oa_airports.csv'))) { const fields = require(fs.existsSync(path.join(DIR, 'dataset.cjs')) ? path.join(DIR, 'dataset.cjs') : '../test/dataset.cjs').loadFields(oaDir); E.setFields(fields); }
  // (the learned tables and weights the userscript is built with: airports' usage by kind of aircraft, routes, the model -
  // for the rough destinations, and so a flight's guessed end is weighed as the browser weighs it)
  const src = f => [path.join(DIR, f), path.join(DIR, '..', 'src', f)].find(x => fs.existsSync(x));
  const tb = src('tables.json'), lg = src('logit.json');
  if (tb) E.setTables(JSON.parse(fs.readFileSync(tb, 'utf8')));
  if (lg) E.setLogit(JSON.parse(fs.readFileSync(lg, 'utf8')));
}

const dayOf = t => new Date(t * 1000).toISOString().slice(0, 10);
const dayStart = d => Date.parse(d + 'T00:00:00Z') / 1000;
const slashDay = d => d.replace(/-/g, '/');           // (the userscript's day keys: 'YYYY/MM/DD')
// (the days from the one of time a to the one of time b, both included)
const daysBetween = (a, b) => { const out = []; for (let d = dayOf(a), z = dayOf(b); d <= z; d = dayOf(dayStart(d) + 86400)) out.push(d); return out; };

// ---- the blocked aircraft (kept on disk: the FAA list's and every one the userscript has identified) ----------------
const blocked = new Map();   // hex -> { reg, type, at: known since, heard: last heard, faa: on the LADD list, lad: last seen with the LADD flag,
                             //   fr: last drawn by FR24 as a flight it hides - identified here (1.0.2) }
let laddNow = new Set();     // hexes in the LADD list as last polled (those need no asking by address)
const userAreas = [];        // [lat, lon, radius nm, last asked]
let lastRun = 0, stateDirty = false;
const isBlocked = hex => blocked.has(hex);
function markBlocked(hex, m, nowS) {
  let b = blocked.get(hex);
  if (!b) { blocked.set(hex, b = { reg: '', type: '', at: Math.round(nowS), heard: 0 }); stateDirty = true; wantBackfill(hex, nowS); owners.want(hex, m && m.reg); }
  if (m && m.reg && b.reg !== m.reg) { b.reg = m.reg; stateDirty = true; }
  if (m && m.type && b.type !== m.type) { b.type = m.type; stateDirty = true; }
  return b;
}

// ---- which days the lists were watched without a gap: a blocked aircraft not heard in the air on such a day did not fly
// (as far as adsb.lol knows) - the userscript need not ask adsb.lol for that day at all. 'ladd': the LADD list (the FAA's
// aircraft), 'hex': a whole round of the others by address. Per day [first, last, longest gap] of the polls touching it.
const watch = {};            // 'YYYY-MM-DD' -> { ladd: [a, z, gap], hex: [a, z, gap] }
const lastW = {};            // kind -> time of its last good round (kept across restarts: the time off counts as a gap)
function noteWatch(kind, t) {
  const p = lastW[kind]; lastW[kind] = t;
  if (!p || t <= p) return;
  for (const d of daysBetween(p, t)) { const w = watch[d] || (watch[d] = {}), x = w[kind]; if (!x) w[kind] = [p, t, t - p]; else { x[0] = Math.min(x[0], p); x[1] = Math.max(x[1], t); x[2] = Math.max(x[2], t - p); } }
}
const watchedAll = (d, kind) => { const x = watch[d] && watch[d][kind], s = dayStart(d); return !!x && x[0] <= s && x[1] >= s + 86400 && x[2] <= CFG.fullGap; };
// blocked aircraft heard in the air, by day - until that day's flights are rebuilt from adsb.lol's day trace
const flew = new Map();      // 'YYYY-MM-DD' -> Set(hex)
let closed = '';             // the last day whose flights were sent to be rebuilt
const flewAdd = (hex, d) => { let s = flew.get(d); if (!s) flew.set(d, s = new Set()); if (!s.has(hex)) { s.add(hex); stateDirty = true; } };

function saveState() {
  fs.mkdirSync(STORE, { recursive: true });
  const f = path.join(STORE, 'state.json'), tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ v: 2, lastRun, blocked: Object.fromEntries([...blocked].map(([h, b]) => [h, [b.reg, b.type, b.at, b.heard, b.faa ? 1 : 0, b.lad || 0, b.fr || 0, b.ft || '']])), areas: userAreas,
    watch, lastW, closed, flew: Object.fromEntries([...flew].map(([d, s]) => [d, [...s]])), histQ: histQ.map(j => [j.hex, j.day, j.tries, j.at, j.fill ? 1 : 0]),
    fr24: { dev: fr24.st.deviceId, hdr: fr24.st.hdr, ua: fr24.st.ua, hdrAt: fr24.st.hdrAt } }));
  fs.renameSync(tmp, f); stateDirty = false;
}
function loadState() {
  let s = null; try { s = JSON.parse(fs.readFileSync(path.join(STORE, 'state.json'), 'utf8')); } catch (e) { return null; }
  for (const [h, b] of Object.entries(s.blocked || {})) blocked.set(h, { reg: b[0] || '', type: b[1] || '', at: b[2] || 0, heard: b[3] || 0, faa: !!b[4], lad: b[5] || 0, fr: b[6] || 0, ft: b[7] || '' });
  for (const a of s.areas || []) if (Array.isArray(a) && a.length === 4) userAreas.push(a);
  Object.assign(watch, s.watch || {}); Object.assign(lastW, s.lastW || {}); closed = s.closed || '';
  for (const [d, l] of Object.entries(s.flew || {})) for (const h of l) flewAdd(h, d);
  for (const [hex, day, tries, at, fill] of s.histQ || []) queueHist(hex, day, tries, at, !!fill);
  if (s.fr24) { if (s.fr24.dev) fr24.st.deviceId = s.fr24.dev; if (s.fr24.hdr) { fr24.st.hdr = s.fr24.hdr; fr24.st.ua = s.fr24.ua || ''; fr24.st.hdrAt = s.fr24.hdrAt || 0; } }
  return s;
}

// ---- positions -> flights ----------------------------------------------------------------------------------------
const ac = new Map();        // hex -> { meta: {reg,type,cs,mil,cat}, rows: [readsb trace rows], last, first, dirty }
const legs = new Map();      // hex -> Map(key -> leg)
const dirtyDays = new Set();
let lastLadd = { at: 0, ac: [] };
const legKey = l => Math.round((l.tOff || l.tStart) / 600);
// Every LADD / military / PIA / blocked aircraft heard lately, as its newest report (what the userscript matches FR24's
// blocked flights against - only the fields it reads)
const LIVE_KEYS = ['hex', 'flight', 'r', 't', 'desc', 'ownOp', 'year', 'lat', 'lon', 'alt_baro', 'alt_geom', 'gs', 'track', 'dbFlags', 'squawk', 'category', 'emergency', 'baro_rate', 'geom_rate', 'ias', 'tas', 'mach', 'oat', 'wd', 'ws', 'nav_altitude_mcp', 'nav_altitude_fms', 'nav_heading', 'nav_qnh'];
const live = new Map();      // hex -> { a: report, t: time of its position (s) }
const lastOk = {};           // list -> when it last answered (ms): ladd, mil, pia, hex, area

// (1.2.8) a day's track's registration: the one it sent as its callsign, where it is its country's form, over the
// database's (G-RVNX, ex G-AWTL - engine regOfCs)
function csReg(reg, pts, hex) {
  if (!E.regOfCs) return reg;
  const p = (pts || []).find(q => q && /^[A-Z]{4,6}$/.test(String(q.cs || ''))); return p ? E.regOfCs(reg, p.cs, hex) : reg;
}
// one aircraft's report (adsb.lol /v2 format) at poll time nowS
function ingest(a, nowS) {
  if (!a || !a.hex || a.lat == null || a.lon == null) return;
  const hex = String(a.hex).toLowerCase().replace(/^~/, ''), t = Math.round(nowS - (a.seen_pos != null ? a.seen_pos : a.seen || 0));
  if (a.dbFlags & 8) { const b0 = markBlocked(hex, { reg: a.r, type: a.t }, nowS); if (!b0.faa) { b0.faa = true; stateDirty = true; } if (t > (b0.lad || 0)) b0.lad = t; }
  // (heard without the flag - its owner has left the LADD programme: no longer on that list, so asked for by address)
  else if (a.dbFlags != null && blocked.has(hex) && blocked.get(hex).faa) { blocked.get(hex).faa = false; stateDirty = true; }
  if ((a.dbFlags & 13) || blocked.has(hex)) { const p = live.get(hex); if (!p || t > p.t) { const o = {}; for (const k of LIVE_KEYS) if (a[k] != null) o[k] = a[k]; live.set(hex, { a: o, t, upd: Date.now() }); } }
  if (blocked.has(hex) && a.alt_baro !== 'ground' && a.alt_baro != null) flewAdd(hex, dayOf(t));
  let x = ac.get(hex); if (!x) ac.set(hex, x = { meta: {}, rows: [], last: 0, first: t, dirty: false });
  const m = x.meta, cs = String(a.flight || '').trim();
  // (1.2.8: the registration it sends as its callsign over a database's stale one - G-RVNX, ex G-AWTL; engine regOfCs)
  // (kept once learned: a later flight under another callsign - "RVR12" - does not give the stale one back)
  const dbr = String(a.r || '').toUpperCase(), r1 = E.regOfCs ? E.regOfCs(dbr || m.reg, cs.toUpperCase(), hex) : dbr;
  if (r1 && dbr && r1 !== dbr) { m.reg = r1; m.regCs = r1; }
  else if (!(m.regCs && dbr && dbr !== m.regCs && !/^[A-Z]{4,6}$/.test(cs.toUpperCase())) && r1) { m.reg = r1; if (m.regCs && r1 === dbr) delete m.regCs; }
  const reg0 = m.reg || '';
  if (a.t) m.type = a.t; if (a.desc) m.desc = a.desc; if (a.ownOp) m.ownOp = a.ownOp; if (a.category) m.cat = a.category;
  if (a.dbFlags & 1) m.mil = true; if (a.dbFlags & 4) m.pia = true;
  const b = blocked.get(hex); if (b && t > b.heard) { b.heard = t; if (reg0 && b.reg !== reg0) b.reg = reg0; }
  if (t <= x.last) return;
  const csNew = cs && cs !== m.cs; if (cs) m.cs = cs;
  x.rows.push([t, a.lat, a.lon, a.alt_baro === 'ground' ? 'ground' : a.alt_baro, a.gs, a.track, 0, a.baro_rate != null ? a.baro_rate : a.geom_rate, csNew ? { flight: cs } : null, a.type || null, a.alt_geom]);
  x.last = t; x.dirty = true;
  m.lastPos = { t, lat: a.lat, lon: a.lon, alt: a.alt_baro, gs: a.gs, trk: a.track };
}
// (the runways a flight used, where it took off and landed at an airport - airport.cjs)
// (1.2.12: rwyV 2 - worked out by 1.2.10's rule; a leg kept from before it - JFK's take-offs from 22R that 1.2.9 gave to
// 22L, its start 900 m aside - is not given out: laddRwys)
// (1.3.8: and a flight down at its field still kept open - quiet on the ground there less than twenty minutes - its landing's
// too: M-ARNZ's at Farnborough, 16 Nov, kept open until it took off again, had none)
function legRunways(leg, l) {
  const sure = e => !!e && /^(ground|low)$/.test(e.conf || '');
  leg.rwyV = 2;
  if (sure(leg.from)) { const r = APT.runwayOf(E.byId(leg.from.id), l.pts, false); if (r) leg.rwyOff = r; }
  if (leg.to && (!leg.open || (leg.ended && leg.how === 'ground')) && sure(leg.to)) { const r = APT.runwayOf(E.byId(leg.to.id), l.pts, true); if (r) leg.rwyOn = r; }
}
// (1.3.8) A flight built again, its positions since let go in part (the take-off roll of one under way): a runway found
// the time before, at the same field, kept
function keepRunways(leg, old) {
  if (!old || old.rwyV !== 2) return;
  if (!leg.rwyOff && old.rwyOff && leg.from && old.from && leg.from.id === old.from.id) leg.rwyOff = old.rwyOff;
  if (!leg.rwyOn && old.rwyOn && leg.to && old.to && leg.to.id === old.to.id) leg.rwyOn = old.rwyOn;
}
// (a flight kept open, heard again as a new piece first heard in the air: the same flight - within three hours, or high
// both sides after a crossing out of coverage at no more than the speed it was doing, 1,300 km/h at most, with no time
// over to have landed (engine stitchLegs, idleHole). N811MK out of Trenton on 23 Oct, last heard off Newfoundland at 13:05
// and again west of Spain at 16:20 - the monitor restarted in between - was "Trenton -> ?" and "? -> ?")
// (1.3.9: and one already reaching past the piece's start - joined to it the time before, from the same positions, and
// built again as the flight goes on. G-RVNA, out of Liverpool at 15:34 on 17 Nov, heard again in the air at 15:52 after the
// monitor's restart: joined once, then "Liverpool -> ?" left open for good beside a "? -> Liverpool" of the same flight)
function carriesOn(o, leg) {
  const gap = leg.tStart - o.tEnd; if (!(gap >= -60)) return o.tStart < leg.tStart;
  if (gap < 3 * 3600) return true;
  if (gap > 10 * 3600 || !(o.endAlt >= 18000) || !(leg.startAlt >= 18000) || ![o.endLat, o.endLon, leg.startLat, leg.startLon].every(Number.isFinite)) return false;
  const km = E.dist(o.endLat, o.endLon, leg.startLat, leg.startLon), v = Math.min(1300, Math.max(1000, Math.max(o.endGs || 0, leg.startGs || 0) * 1.852 * 1.15));
  return km < 100 + gap / 3600 * v && !E.idleHole(gap, km, o.endGs || leg.startGs, leg.startGs || o.endGs);
}
// (1.4.2) A finished flight of an aircraft FR24 shows, as FR24's own flights of it have it: where FR24's positions have it
// come down - on the ground, or a helicopter slow and low over a pad - is that end (FR24 hears it down low where the public
// networks do not), and a stop FR24 split into two flights is two flights. M-SKTO on 19 Nov: "Newcastle -> Ince Blundell"
// here, heard low 12 km off, came down on Axis Business Park's helipad; and its 18 minutes on that pad between Blackpool
// and Newcastle were never heard, one flight "Blackpool -> Newcastle". FR24's flights of the aircraft from every store of
// its positions; a leg with none of them left as it is
function fr24FlightsOf(hex, t0, t1) {
  const by = new Map();
  for (const st of [fr24raw, fr24scan, fr24apt]) { let xs = []; try { xs = st.byHex(hex, t0, t1); } catch (e) { xs = []; } for (const x of xs) { const o = by.get(x.fid); by.set(x.fid, o ? { fid: x.fid, t0: Math.min(o.t0, x.t0), t1: Math.max(o.t1, x.t1) } : x); } }
  return [...by.values()].sort((a, b) => a.t0 - b.t0);
}
// (where one of FR24's positions has the aircraft down: the airport, field or pad - and how: on the ground, or low)
function fr24Down(row, cols, heli) {
  const v = k => { const i = cols.indexOf(k); return i >= 0 && row[i] !== undefined && row[i] !== null ? row[i] : null; };
  const lat = row[1], lon = row[2], alt = v('alt'), gs = v('gs'), gnd = !!v('gnd');
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const slow = Number.isFinite(gs) ? gs < (heli ? 40 : 70) : gnd;
  if (!(gnd || (slow && Number.isFinite(alt)))) return null;
  // (a helicopter: the pad it is over - within 500 ft of it; else the airport or field it is on, or low and slow beside)
  let p = heli ? E.heliportAt(lat, lon, 0.6, gnd ? null : { alt, maxAgl: 500 }) : null;
  if (!p) p = E.placeAt(lat, lon, 4, 1.5, gnd ? null : { alt, maxAgl: heli ? 500 : 400 });
  if (!p || !p.airport) return null;
  const a = p.airport;
  return { id: a.id, code: a.iata || a.icao || a.code || '', conf: gnd ? 'ground' : 'low', t: row[0] };
}
const F24FIX = { checked: 0, split: 0, moved: 0, err: '' };
// (1.4.2) the flights set right here, by FR24's id: where FR24's own positions have them down - o where one began, d where
// it ended (an airport id; 0 not set right). An airport's board leaves FR24's rows of them at another airport out (/board):
// FR24's schedule had M-SKTO's Blackpool flight of 19 Nov into Liverpool, its own track down on Axis Business Park's pad -
// one browser that had opened the aircraft's log showed it at Axis only, every other one at Liverpool too
const F24ENDS = new Map();
function f24EndNote(fid, k, id) {
  if (!fid || !id) return;
  const o = F24ENDS.get(fid) || { o: 0, d: 0, at: 0 }; o[k] = id; o.at = Date.now(); F24ENDS.delete(fid); F24ENDS.set(fid, o);
  while (F24ENDS.size > 20000) F24ENDS.delete(F24ENDS.keys().next().value);
}
// (an end here weaker than FR24's sighting: none, guessed from the flights around it, or only heard low somewhere near - "low"
// is below 3,000 ft within 15 km; FR24's is the aircraft slow on or just over the field itself. One heard on the ground stands)
const fixWeak = e => !e || e.conf !== 'ground';
function fr24Fix(hex, leg, heli) {
  const tA = leg.tOff || leg.tStart, tB = leg.tOn || leg.tEnd || tA;
  const fl = fr24FlightsOf(hex, tA - 1800, tB + 1800).filter(f => f.t1 > tA - 900 && f.t0 < tB + 900);
  if (!fl.length) return [leg];
  const fx = [];
  for (const f of fl.slice(0, 8)) {
    let r = null; try { r = rawOf(f.fid, f.t0 + 60); } catch (e) { r = null; }
    if (!r || !Array.isArray(r.p) || !r.p.length) continue;
    const C = r.cols || [], first = r.p[0], last = r.p[r.p.length - 1];
    fx.push({ fid: f.fid, t0: first[0], t1: last[0], s: fr24Down(first, C, heli), e: fr24Down(last, C, heli) });
  }
  if (!fx.length) return [leg];
  F24FIX.checked++;
  const end = (p, kind) => ({ id: p.id, code: p.code, conf: p.conf, via: 'fr24', [kind]: 1 });
  // (FR24's two flights inside this one, down at a place in between for two minutes and more: two flights)
  const out = []; let cur = Object.assign({}, leg);
  for (let i = 0; i < fx.length - 1; i++) {
    const a = fx[i], b = fx[i + 1], place = a.e || b.s;
    if (!place || b.t0 - a.t1 < 120 || !(a.t1 > (cur.tOff || cur.tStart) + 300) || !(b.t0 < tB - 300)) continue;
    out.push(Object.assign({}, cur, { to: end(place, 'fr24End'), tOn: a.t1, tEnd: a.t1, ended: true, open: false, rwyOn: null, fid: a.fid, fr24Fix: 1 }));
    f24EndNote(a.fid, 'd', place.id); f24EndNote(b.fid, 'o', place.id);
    cur = Object.assign({}, leg, { from: end(place, 'fr24Start'), tStart: b.t0, tOff: b.t0, startedOnGround: place.conf === 'ground', rwyOff: null, fid: b.fid, fr24Fix: 1 });
    F24FIX.split++;
  }
  out.push(cur);
  // (the first flight's start and the last one's end where FR24 has it down, over a weaker end here)
  const f0 = fx[0], fN = fx[fx.length - 1], o0 = out[0], oN = out[out.length - 1];
  if (f0.s && Math.abs(f0.t0 - (o0.tOff || o0.tStart)) < 1800 && (!o0.from || o0.from.id !== f0.s.id) && fixWeak(o0.from, f0.s)) { o0.from = end(f0.s, 'fr24Start'); o0.fr24Fix = 1; F24FIX.moved++; f24EndNote(f0.fid, 'o', f0.s.id); }
  if (fN.e && (oN.ended || !oN.open) && Math.abs(fN.t1 - (oN.tOn || oN.tEnd)) < 1800 && (!oN.to || oN.to.id !== fN.e.id) && fixWeak(oN.to, fN.e)) { oN.to = end(fN.e, 'fr24End'); oN.ended = true; oN.fr24Fix = 1; F24FIX.moved++; f24EndNote(fN.fid, 'd', fN.e.id); }
  if (!o0.fid && fx.length === 1) o0.fid = f0.fid;
  return out;
}
// (the flights kept before this was done - the last three days': each looked at once against FR24's, a few hundred a minute)
const fixSeen = new Set(); let fixAt = 0;
function fr24FixKept(nowS, max) {
  let n = 0;
  for (const [hex, m] of legs) {
    if (n >= (max || 400)) break;
    const cls = E.classify({ hex, type: (m.values().next().value || {}).type || '' }), heli = cls === 'heli';
    for (const [k, l] of [...m]) {
      if (n >= (max || 400)) break;
      if (l.open || l.fr24Chk || l.via === 'fr24' || l.ladd || (l.tEnd || l.tStart) < nowS - 3 * 86400 || (l.tEnd || l.tStart) > nowS - 900) continue;
      // (an airliner's flights are FR24's boards' own; an end heard on the ground and a flight too short to hide a stop: as is)
      if (cls === 'airliner' || (l.from && l.from.conf === 'ground' && l.to && l.to.conf === 'ground' && (l.tOn || l.tEnd) - (l.tOff || l.tStart) < 1800)) { l.fr24Chk = 1; continue; }
      const key = hex + ':' + k; if (fixSeen.has(key)) continue; fixSeen.add(key); n++;
      let parts; try { parts = fr24Fix(hex, l, heli); } catch (e) { F24FIX.err = String(e && e.message || e).slice(0, 120); continue; }
      if (parts.length === 1 && parts[0] === l) { l.fr24Chk = 1; continue; }
      m.delete(k);
      for (const pt of parts) { pt.fr24Chk = 1; m.set(legKey(pt), pt); dirtyDays.add(dayOf(pt.tOff || pt.tStart)); }
    }
  }
  if (fixSeen.size > 400000) fixSeen.clear();
  fixAt = nowS;
  return n;
}
// The flights in an aircraft's kept positions; finished ones stored, their positions let go
function buildLegs(hex, nowS) {
  const x = ac.get(hex); if (!x || !x.dirty || x.rows.length < 2) return;
  x.dirty = false;
  const bl = blocked.get(hex);
  // (a blocked aircraft's positions heard since the last time: into its track)
  if (bl) { const from = x.trkAt || 0, nw = x.rows.filter(r => r[0] > from); if (nw.length) { tracks.put(hex, nw); x.trkAt = nw[nw.length - 1][0]; } }
  const info = { hex, type: x.meta.type || (bl && bl.type) || '', reg: x.meta.reg || (bl && bl.reg) || '', cs: x.meta.cs || '', mil: !!x.meta.mil, cat: x.meta.cat || '' };
  const cls = E.classify(info);
  let ls; try { ls = E.legsFromPoints(E.parseTrace({ timestamp: 0, trace: x.rows }), { heli: cls === 'heli', patrol: cls === 'fighter' || cls === 'milheavy', cls, type: info.type, rangeKm: E.typeRangeKm(info) }); } catch (e) { return; }
  let keepFrom = 0;
  ls.forEach((l, i) => {
    let s; try { s = E.summarizeLeg(l, { cls, type: info.type, grp: E.groupOf(cls), mil: info.mil }); } catch (e) { return; }
    const last = i === ls.length - 1;
    if (!l.pts.some(p => !p.gnd)) return;                                  // (never off the ground: taxiing)
    // (first heard already in the air and not climbing - on final, say: where it came from was not heard, not the
    // field it is about to land at)
    const f = l.pts[0], g = l.pts.find(p => p.t - f.t >= 60), climbing = !!(g && f.alt != null && g.alt != null && g.alt - f.alt > 200);
    if (f.t <= x.first + 60 && !s.startedOnGround && !climbing) s.from = null;
    // (done: landed and the next flight begun, or quiet on the ground/low for 20 minutes; an open one is kept as it goes.
    // Lost from view on the ground or low beside a field and silent 20 minutes: landed there - G-BOIL at -125 ft, 49 kt by
    // its strip stayed "open", no destination, for the 14 hours before)
    const lostLow = last && !s.ended && nowS - x.last > 1200 && !!s.to && /^(ground|low)$/.test(s.to.conf || '');
    const done = !last || (s.ended && nowS - x.last > 1200) || lostLow || nowS - x.last > 14 * 3600;
    const leg = { hex, reg: info.reg, type: info.type, cs: s.cs || info.cs, ladd: !!bl, from: s.from, to: done || s.ended ? s.to : null, tStart: s.tStart, tEnd: s.tEnd, tOff: s.tOff, tOn: s.tOn, ended: !!s.ended || lostLow, open: !done, startedOnGround: s.startedOnGround, startLat: s.startLat, startLon: s.startLon, startAlt: s.startAlt, startGs: s.startGs, startTrk: s.startTrk, endLat: s.endLat, endLon: s.endLon, maxAlt: s.maxAlt || 0, pathKm: s.pathKm || 0, endAlt: s.endAlt, endGs: s.endGs, how: s.how, endRules: s.endRules };
    legRunways(leg, l);
    let m = legs.get(hex); if (!m) legs.set(hex, m = new Map());
    // (a flight already under way when the monitor last stopped: its take-off as kept then)
    if (!leg.from && !leg.startedOnGround) for (const [k, o] of m) if (o.open && o.tStart < leg.tStart && carriesOn(o, leg)) { Object.assign(leg, { from: o.from, tStart: o.tStart, tOff: o.tOff, startedOnGround: o.startedOnGround, startLat: o.startLat, startLon: o.startLon, startAlt: o.startAlt, startGs: o.startGs }); if (o.rwyOff && o.rwyV === 2) leg.rwyOff = o.rwyOff; m.delete(k); break; }
    // (the same flight logged from FR24's positions before ADS-B had it: ADS-B's record replaces it - the ends it missed taken over)
    for (const [k, o] of m) if (o.via === 'fr24' && o.tStart < leg.tEnd + 600 && o.tEnd > leg.tStart - 600) { if (!leg.from && o.from) { leg.from = o.from; leg.tOff = leg.tOff || o.tOff; if (o.rwyOff && o.rwyV === 2) leg.rwyOff = o.rwyOff; } if (done && !leg.to && o.to) { leg.to = o.to; leg.tOn = leg.tOn || o.tOn; if (o.rwyOn && o.rwyV === 2) leg.rwyOn = o.rwyOn; } m.delete(k); dirtyDays.add(dayOf(o.tOff || o.tStart)); }
    keepRunways(leg, m.get(legKey(leg)));
    // (1.4.2: a finished flight set against FR24's own flights of the aircraft - fr24Fix)
    let parts = [leg];
    if (done && !bl && cls !== 'airliner') { try { parts = fr24Fix(hex, leg, cls === 'heli'); } catch (e) { F24FIX.err = String(e && e.message || e).slice(0, 120); parts = [leg]; } for (const pt of parts) pt.fr24Chk = 1; }
    for (const pt of parts) { m.set(legKey(pt), pt); dirtyDays.add(dayOf(pt.tOff || pt.tStart)); }
    // (1.3.9) an earlier build of this same flight still open under another key - begun within it (a piece first heard in
    // the air, its take-off reckoned from its climb, joined to the flight since): let go
    for (const [k, o] of m) if (k !== legKey(leg) && o.open && o.via !== 'fr24' && o.tStart >= leg.tStart - 60 && o.tStart < leg.tEnd) { m.delete(k); dirtyDays.add(dayOf(o.tOff || o.tStart)); }
    if (done) keepFrom = l.end.t;
  });
  // (positions of finished flights are no longer needed; the last of them stays, for the next take-off)
  if (keepFrom) { const i = x.rows.findIndex(r => r[0] >= keepFrom); x.rows = i < 0 ? x.rows.slice(-1) : x.rows.slice(Math.max(0, i - 1)); }
  if (nowS - x.last > 14 * 3600) ac.delete(hex);
}

// ---- a blocked aircraft's flight log, day by day, as the userscript builds its own (03-data.js loadHistory): each day
// from both networks, merged - adsb.lol's full day trace (the last 40 days: what it keeps) and airplanes.live's (every day;
// the only one older than that) - through the same engine: legsFromPoints to the end of the day, summarizeLeg with what its
// earlier flights say of its home. Each hears what the other's receivers miss - a whole flight one of them never heard
// (TC-ACN's London - Istanbul of 13 Sep, on airplanes.live only). One file per aircraft, kept for good; read when asked,
// never all held in memory.
const HIST_V = 8;            // (the userscript's HIST_V: the same leg reconstruction, or its days are not used - 7: the networks' answers read anew, adsb.lol's days from its archives; every log kept before is rebuilt. 8: the flights heard here live that a day's archive lacks served with it - a log kept by 7 is read as it is)
const HIST_KEEP = new Set([7, HIST_V]);   // (the logs kept on disk read as they are: 7's are the same days)
const HIST_DIR = path.join(STORE, 'hist');
const histFile = hex => path.join(HIST_DIR, hex + '.json');
const histStats = { built: 0, empty: 0, merged: 0, part: 0, fails: 0, fromArchive: 0, heard: 0, live: 0 };
// (a log kept by an older build: none - it is built again from both networks. part: the days built with one network only,
// the other refusing - a browser looking at the aircraft reads them again, both networks; lo: the days built from adsb.lol's
// archive alone - airplanes.live not asked for them here (thousands of aircraft a day): a browser looking adds it)
function histRead(hex) {
  try {
    const h = JSON.parse(fs.readFileSync(histFile(hex), 'utf8'));
    if (h && HIST_KEEP.has(h.hv) && h.days && Array.isArray(h.legs)) { h.part = h.part && typeof h.part === 'object' ? h.part : {}; h.lo = h.lo && typeof h.lo === 'object' ? h.lo : {}; h.fr = h.fr && typeof h.fr === 'object' ? h.fr : {}; return h; }
  } catch (e) { /* none yet */ }
  return { hv: HIST_V, days: {}, legs: [], part: {}, lo: {}, fr: {} };
}
// Every saved flight log deleted, once, the first time a monitor with this reset id starts (and when the owner asks): the
// files of STORE/hist - nothing else; what the monitor learned (learn/, learn-crowd/), its tracks and its names are kept.
// They are built again from both networks as aircraft are looked at.
const HIST_RESET = '22.31.9';
const histResetMark = path.join(STORE, 'hist-reset.txt');
function resetHistLogs() {
  let n = 0;
  try { for (const f of fs.readdirSync(HIST_DIR)) { try { fs.unlinkSync(path.join(HIST_DIR, f)); n++; } catch (e) { /* gone */ } } } catch (e) { /* none yet */ }
  try { fs.mkdirSync(STORE, { recursive: true }); fs.writeFileSync(histResetMark, HIST_RESET); } catch (e) { /* the next start does it again */ }
  return n;
}
let histResetN = -1;
try { if (fs.readFileSync(histResetMark, 'utf8').trim() !== HIST_RESET) throw new Error('older'); } catch (e) { histResetN = resetHistLogs(); log('flight logs: every saved log deleted (reset ' + HIST_RESET + '):', histResetN, 'files - built again from both networks as aircraft are looked at'); }
// (kept for good: a blocked aircraft's whole history - a few kilobytes a month)
function histWrite(hex, h) {
  fs.mkdirSync(HIST_DIR, { recursive: true });
  h.legs.sort((a, b) => a.tStart - b.tStart);
  const f = histFile(hex), tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(h)); fs.renameSync(tmp, f);
}
// (what the userscript learns from a flight - squawk blocks, FMS altitudes, where it flew - needs the positions, which the
// summary does not keep: worked out here, alongside it)
function learnOf(raw, s) {
  if (!s.from || !s.to) return null;
  const sq = new Set(), fm = new Set();
  for (const p of raw.pts) { if (p.alt > 1500 && p.sq && /^[0-7]{4}$/.test(p.sq) && !E.SQ_NOINFO.test(p.sq)) sq.add(p.sq.slice(0, 2)); if (p.fms > 5000 && !(p.vr < -500)) fm.add(Math.round(p.fms / 2000)); }
  return [[...sq].join(','), [...fm].join(','), E.flowKeysOf(raw.pts, E.byId(s.to.id)).slice(0, 16).join('|')];
}
// ---- the networks' trace files, read for what each answer is (as the userscript reads them: 03-data classifyTrace) - the
// file, no file (404: a day the network heard nothing of the aircraft), a verification page (adsb.lol's proof-of-work
// "Verifying connection", Cloudflare's "Just a moment": shown to servers now - the host is left alone an hour; adsb.lol's
// days come from its archives), a refusal to slow down (two minutes), a failure. Only the file and no file are answers.
const WALL_RE = /<title>\s*(?:verification|just a moment|attention required)|verifying connection|solving security challenge|proof[- ]of[- ]work|cf[-_]chl|challenge-platform|cf-browser-verification/i;
const netSt = {};      // host -> { ok, none, wall, rate, err, last, lastAt, wallAt }
const pauseWhy = {};   // host -> 'wall' | 'rate'
function classifyTrace(hex, status, text) {
  const body = String(text || ''), head = body.slice(0, 4000).replace(/^\uFEFF/, '').trimStart();
  if (status === 404) return { state: 'none' };
  if (status >= 200 && status < 300) {
    if (head[0] === '{') {
      let j; try { j = JSON.parse(body); } catch (e) { return { state: 'err', err: 'file cut short' }; }
      if (!j || !Array.isArray(j.trace)) return { state: 'err', err: 'not a trace file' };
      const ic = String(j.icao || '').toLowerCase().replace(/^~/, '');
      if (hex && ic && ic !== hex) return { state: 'err', err: 'another aircraft\'s file' };
      return { state: 'ok', j };
    }
    if (head[0] === '<' && WALL_RE.test(body.slice(0, 30000))) return { state: 'wall', err: 'verification page' };
    return { state: 'err', err: head ? 'not a trace file' : 'empty answer' };
  }
  if (status === 429) return { state: 'rate', err: 'HTTP 429' };
  if (status >= 400 && WALL_RE.test(body.slice(0, 30000))) return { state: 'wall', err: 'verification page (HTTP ' + status + ')' };
  return { state: 'err', err: status ? 'HTTP ' + status : 'no answer' };
}
// -> { state: 'ok' (j) | 'none' | 'wall' | 'rate' | 'paused' (the host left alone: why in pauseWhy) | 'err', err }
async function traceGet(url, hex) {
  const host = hostOf(url), S = netSt[host] || (netSt[host] = { ok: 0, none: 0, wall: 0, rate: 0, err: 0, last: '', lastAt: 0, wallAt: 0 });
  if (Date.now() < (pause[host] || 0)) return { state: 'paused', why: pauseWhy[host] || 'rate', err: (pauseWhy[host] === 'wall' ? 'verification page' : 'rate-limited') + ' - paused' };
  let c;
  try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) }); c = classifyTrace(hex, r.status, await r.text()); }
  catch (e) { c = { state: 'err', err: String(e && e.message || e).slice(0, 60) }; }
  S[c.state]++; S.last = c.state === 'err' ? c.err : c.state; S.lastAt = Date.now();
  if (c.state === 'wall') { if (!(pause[host] > Date.now())) log(host + ': verification page in front of its trace files - left alone an hour' + (host === 'adsb.lol' ? ' (its days come from its archives)' : '')); pause[host] = Date.now() + 3600e3; pauseWhy[host] = 'wall'; S.wallAt = Date.now(); }
  if (c.state === 'rate') { pause[host] = Date.now() + 120000; pauseWhy[host] = 'rate'; }
  return c;
}
let apliveLast = 0;          // (airplanes.live's history files: one at a time, two seconds apart)
// (-> { state: 'ok', j } | 'none' | 'err' - a refusal or a verification page leaves it alone a while; the userscript reads
// those days itself)
async function apliveTrace(hex, day) {
  const host = 'globe.airplanes.live';
  if (Date.now() < (pause[host] || 0)) return { state: 'err' };
  const wait = apliveLast + 2000 - Date.now(); apliveLast = Math.max(Date.now(), apliveLast + 2000); if (wait > 0) await sleep(wait);
  const r = await traceGet(`https://${host}/globe_history/${slashDay(day)}/traces/${hex.slice(-2)}/trace_full_${hex}.json`, hex);
  // (refused - it asks scripts to keep to its globe now and then: left alone six hours)
  if (r.state === 'err' && /HTTP 403/.test(r.err)) { pause[host] = Date.now() + 6 * 3600e3; pauseWhy[host] = 'rate'; }
  return r.state === 'ok' ? { state: 'ok', j: r.j } : r.state === 'none' ? { state: 'none' } : { state: 'err' };
}
// (a day that could not be rebuilt - its file never came, or would not read: marked so - never taken for a day without
// flights; the userscript reads it itself)
function histUnknown(hex, day) {
  const h = histRead(hex), hd = slashDay(day);
  if (!(h.days[hd] >= 0)) { h.days[hd] = -1; histWrite(hex, h); }
  histStats.fails++;
}
// (the points of a day the monitor heard itself - its track of the aircraft: a point a minute in the air - in the holes of
// the networks' files: none within two minutes of a point of theirs. As the engine's points)
function heardPts(hex, day, have) {
  const tr = tracks.of(hex, day); if (!tr.length) return [];
  const ts = (have || []).map(p => p.t), near = t => { let lo = 0, hi = ts.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ts[m] < t) lo = m + 1; else hi = m; } return (lo < ts.length && ts[lo] - t < 120) || (lo > 0 && t - ts[lo - 1] < 120); };
  const rows = tr.filter(p => !near(p[0])).map(p => [p[0], p[1], p[2], p[4] ? 'ground' : p[3], null, null, 0, null, null, null, null]);
  return rows.length ? E.parseTrace({ timestamp: 0, trace: rows }) : [];
}
// One day of one aircraft from what each network answered of it - { state: 'ok', j } its file, 'none' no file (a day it
// heard nothing of the aircraft), 'skip' not asked (adsb.lol, older than it keeps), 'err' refused or failed. The day's
// flights from all the files had, merged. A day with no file anywhere is one without flights only when every network asked
// answered; with one refusing, the day is not known (-1) - unless the other had flights: kept, marked part of it.
async function histDay(hex, day, lol, apl, batch) {
  if (E.airports.length < 1000) throw new Error('airports not loaded');   // (never a log with no airports in it)
  const ptsL = lol.state === 'ok' ? E.parseTrace(lol.j) : [], ptsA = apl.state === 'ok' ? E.parseTrace(apl.j) : [];
  let pts = ptsL.length && ptsA.length ? E.mergePoints(ptsL, ptsA) : ptsL.length ? ptsL : ptsA;
  if (ptsL.length && ptsA.length && pts.length > ptsL.length) histStats.merged++;
  // (and what the monitor heard of it itself, where the files have nothing for two minutes and more: N811MK's take-off from
  // Trenton at 23:22 on 15 Oct and its arrival at Valencia were heard here live, from the lists polled - adsb.lol's archive
  // of the 15th ends with it parked at 22:38, and of the 16th has no file of it)
  const heard = heardPts(hex, day, pts);
  if (heard.length) { pts = pts.length ? E.mergePoints(pts, heard) : heard; histStats.heard = (histStats.heard || 0) + 1; }
  const complete = lol.state !== 'err' && apl.state !== 'err';
  if (!pts.length && !complete) { histUnknown(hex, day); return 0; }
  const j = (lol.state === 'ok' && lol.j) || (apl.state === 'ok' && apl.j) || null;
  const b = blocked.get(hex), x = ac.get(hex), meta = (x && x.meta) || {}, hd = slashDay(day);
  const info = { hex, type: String((j && j.t) || meta.type || (b && b.type) || '').toUpperCase(), reg: csReg(String((j && j.r) || meta.reg || (b && b.reg) || '').toUpperCase(), pts, hex), mil: !!((j && j.dbFlags & 1) || meta.mil), cat: meta.cat || ((pts.find(p => p.cat) || {}).cat) || '' };
  const cls = E.classify(info), opt = { heli: cls === 'heli', patrol: cls === 'fighter' || cls === 'milheavy', cls, type: info.type, rangeKm: E.typeRangeKm(info), dataEnd: Math.min(Date.now() / 1000, dayStart(day) + 86400) };
  const h = histRead(hex);
  // (its home and usual fields, from its flights before that day - as the userscript's summary has them from its log)
  const before = E.chainLegs(E.stitchLegs(h.legs.filter(l => l.day < hd).map(l => Object.assign({}, l))), { cls, type: info.type }).slice(-60);
  const hs = E.histStats(before, Date.now() / 1000), ctx = { visits: hs.visits, base: hs.base, mil: info.mil, grp: E.groupOf(cls), cls, type: info.type };
  const raws = E.legsFromPoints(pts, opt), sums = raws.map(l => E.summarizeLeg(l, ctx));
  if (pts.length) tracks.put(hex, pts);   // (the whole day, both networks: its track filled in)
  const h2 = histRead(hex);   // (read again: another worker may have written a day meanwhile)
  // (read again with one network refusing, and fewer flights than kept: the day stays as it was)
  if (!complete && h2.legs.filter(l => l.day === hd).length > sums.length) return sums.length;
  h2.legs = h2.legs.filter(l => l.day !== hd).concat(sums.map((s, i) => Object.assign(s, { day: hd, lx: learnOf(raws[i], s) })));
  h2.days[hd] = sums.length;
  if (complete) delete h2.part[hd]; else { h2.part[hd] = 1; histStats.part++; }
  if (apl.state === 'later') h2.lo[hd] = 1; else delete h2.lo[hd];
  // (1.0.2) a day with five minutes and more of its track from what was heard here - FR24's positions of the flight among
  // them (fr24Track) - that the networks' files have not: the day as built here is the one the browsers keep (their own
  // read of the networks has none of it: N162GB's take-off from Lagos, only FR24 saw)
  if (heard.length >= 5) h2.fr[hd] = Math.round(Date.now() / 1000); else delete h2.fr[hd];
  histWrite(hex, h2);
  const lrows = sums.map(s => learnRow(hex, s, h2.legs.find(l => l.day === hd && l.tStart === s.tStart), cls, info)).filter(Boolean);
  // (a whole day's archive: its rows written once at the end - one file rewritten per aircraft would be thousands)
  if (batch) batch.push(...lrows); else learnWrite(hd, lrows);
  if (sums.length) histStats.built++; else histStats.empty++;
  return sums.length;
}
// ---- every blocked aircraft's completed flights, for the userscript's own learning (03-data learnFromLeg): the same row,
// [hex|take-off, from, to, landed, squawk blocks, FMS levels, class, military, take-off, callsign, type, flow cells] - one
// file per day, kept for good; /learn hands out the days a browser has not had (two weeks at most at a time)
const LEARN_DIR = path.join(STORE, 'learn');
function learnRow(hex, s, kept, cls, info) {
  if (!s || !s.from || !s.to || s.from.id === s.to.id || !['ground', 'low'].includes(s.from.conf) || !['ground', 'low'].includes(s.to.conf) || s.tEnd - s.tStart < 480) return null;
  const lx = (kept && kept.lx) || ['', '', ''];
  return [hex + '|' + Math.round(s.tStart), s.from.id, s.to.id, Math.round(s.tEnd), lx[0] || '', lx[1] || '', cls, info.mil ? 1 : 0, Math.round(s.tStart), s.cs || '', info.type || '', lx[2] || ''];
}
function learnWrite(hd, rows) {
  const f = path.join(LEARN_DIR, hd.replace(/\//g, '-') + '.json'); let all = [];
  try { all = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { all = []; }
  if (!rows.length && !all.length) return;
  const keys = new Set(rows.map(r => r[0])), out = all.filter(r => !keys.has(r[0])).concat(rows);
  fs.mkdirSync(LEARN_DIR, { recursive: true }); fs.writeFileSync(f + '.tmp', JSON.stringify(out)); fs.renameSync(f + '.tmp', f);
}
// (1.0) Event surges (engine.surgeOf): from the learning rows - each blocked aircraft's flights, from adsb.lol's archives -
// the landings at each field per day (military aircraft left out), the last 32 days; worked out again every hour
let surgeCache = { at: 0, day: '', list: [], map: new Map() };
function surgeNow(nowS) {
  nowS = nowS || Date.now() / 1000;
  const day = dayOf(nowS); if (surgeCache.day === day && Date.now() - surgeCache.at < 3600e3) return surgeCache;
  const daily = {};
  for (let k = 1; k <= 32; k++) {
    const d = dayOf(nowS - k * 86400); let rows = []; try { rows = JSON.parse(fs.readFileSync(path.join(LEARN_DIR, d + '.json'), 'utf8')); } catch (e) { continue; }
    for (const r of rows) { if (!Array.isArray(r) || r[7] || !(r[2] > 0) || !(r[3] > 0)) continue; const ad = dayOf(r[3]); (daily[ad] = daily[ad] || {})[r[2]] = (daily[ad][r[2]] || 0) + 1; }
  }
  const map = E.surgeOf ? E.surgeOf(daily, day) : new Map();
  surgeCache = { at: Date.now(), day, list: [...map].sort((a, b) => b[1] - a[1]).slice(0, 3000), map };
  return surgeCache;
}
function learnSince(from, nowS) {
  nowS = nowS || Date.now() / 1000;
  const days = fs.existsSync(LEARN_DIR) ? fs.readdirSync(LEARN_DIR).map(f => (/^(\d{4}-\d\d-\d\d)\.json$/.exec(f) || [])[1]).filter(Boolean).sort() : [];
  const today = dayOf(nowS), floor = dayOf(nowS - 14 * 86400), want = days.filter(d => d > (from || '') && d >= floor && d < today).slice(0, 14);
  let rows = []; for (const d of want) { try { rows = rows.concat(JSON.parse(fs.readFileSync(path.join(LEARN_DIR, d + '.json'), 'utf8'))); } catch (e) { /* a file being written */ } }
  return { days: want, rows };
}
// ---- (22.25) what the browsers learned: the flights each one rebuilt from an aircraft's track with its own engine
// (adsb.lol's traces, ADS-B Exchange with the user's key, the heatmaps - aircraft the monitor does not follow too), in
// the same row as the monitor's own (learnRow). Kept apart (STORE/learn-crowd/YYYY-MM-DD.json) and learned with them
// (learnedBuild): every browser's engine has them with its next /learned. A row is taken when it reads as a real flight
// (two airports, eight minutes and more, no faster than a jet, within the days learned), not when the monitor has that
// aircraft's flight of the time itself (its own is the better one); from anyone else's browser CFG.learnPerHour an hour
const LEARN_CROWD_DIR = path.join(STORE, 'learn-crowd');
const crowdLearn = new Map();   // day -> Map(key -> row): taken, to be written (work)
const LC = { got: 0, taken: 0, refused: 0, dup: 0 };
// (each report's flights taken get a number that only grows - kept with them, [12]; /learned says the last one it has:
// a browser leaves its own copy of a flight out of its tables exactly when the monitor's learning has it - no clocks)
let learnSeq = Date.now();   // (from the clock at start: above every number kept from before)
function learnCheck(r, nowS) {
  if (!Array.isArray(r) || r.length < 12) return null;
  const m = /^([0-9a-f]{6})\|(\d{9,10})$/.exec(String(r[0] || '')); if (!m) return null;
  const from = E.byId(+r[1]), to = E.byId(+r[2]), t0 = +r[8], t1 = +r[3];
  if (!from || !to || from.id === to.id || !(t0 > 0) || Math.abs(t0 - +m[2]) > 60 || !(t1 - t0 >= 480 && t1 - t0 <= 20 * 3600)) return null;
  if (t0 < nowS - CFG.learnDays * 86400 || t1 > nowS + 600) return null;
  if (E.dist(from.lat, from.lon, to.lat, to.lon) / ((t1 - t0) / 3600) > 1100) return null;
  const str = (v, re, n) => { v = String(v == null ? '' : v); return v.length <= n && re.test(v) ? v : null; };
  const sq = str(r[4], /^(\d\d(,\d\d)*)?$/, 60), fm = str(r[5], /^(\d{1,2}(,\d{1,2})*)?$/, 80), cls = str(r[6], /^[a-z]{2,12}$/, 12), cs = str(r[9], /^[A-Z0-9]{0,8}$/, 8), ty = str(r[10], /^[A-Z0-9]{0,5}$/, 5), fl = str(r[11], /^[0-9,|]*$/, 400);
  if ([sq, fm, cls, cs, ty, fl].some(v => v == null)) return null;
  return [m[1] + '|' + m[2], from.id, to.id, Math.round(t1), sq, fm, cls, r[7] ? 1 : 0, Math.round(t0), cs, ty, fl];
}
// (-> how many were taken, the place in the list of each one not - refused, or past the hour's share: the browser goes
// on learning those itself, the monitor's learning never covering them - and the report's number)
function learnFromCrowd(rows, who, nowMs) {
  const nowS = nowMs / 1000, ok = who ? allowance('learn', who, +CFG.learnPerHour || 600) : null, not = [], seq = learnSeq = Math.max(learnSeq + 1, Math.floor(nowMs)); let n = 0;
  for (let i = 0; i < rows.length; i++) {
    if (i >= 1000) { not.push(i); continue; }
    LC.got++;
    const r = learnCheck(rows[i], nowS); if (!r) { LC.refused++; not.push(i); continue; }
    const m = legs.get(r[0].slice(0, 6));
    if (m && [...m.values()].some(l => (l.tOff || l.tStart) < r[3] + 600 && (l.tOn || l.tEnd || l.tStart) > r[8] - 600)) { LC.dup++; continue; }
    if (ok && !ok()) { LC.refused++; not.push(i); continue; }
    const d = dayOf(r[8]); let x = crowdLearn.get(d); if (!x) crowdLearn.set(d, x = new Map());
    if (!x.has(r[0])) x.set(r[0], r.concat([seq])); n++; LC.taken++;
  }
  return { n, not, seq };
}
// (a flight already kept - another browser sent it first - stays as it was, with its number)
function crowdLearnSave() {
  for (const [d, x] of crowdLearn) {
    const f = path.join(LEARN_CROWD_DIR, d + '.json'); let all = [];
    try { all = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { all = []; }
    all = all.filter(r => Array.isArray(r)); const have = new Set(all.map(r => r[0]));
    const out = all.concat([...x.values()].filter(r => !have.has(r[0])));
    fs.mkdirSync(LEARN_CROWD_DIR, { recursive: true }); fs.writeFileSync(f + '.tmp', JSON.stringify(out)); fs.renameSync(f + '.tmp', f);
  }
  crowdLearn.clear();
}
// (a day's rows from the browsers, less the flights the monitor's own rows of that day have - and each flight once;
// upTo: those taken by then only - one taken while a build is on its way waits for the next)
function crowdRows(d, own, upTo) {
  let rows = []; try { rows = JSON.parse(fs.readFileSync(path.join(LEARN_CROWD_DIR, d + '.json'), 'utf8')); } catch (e) { return []; }
  const by = new Map(), add = r => { const h = String(r[0]).slice(0, 6); (by.get(h) || by.set(h, []).get(h)).push([r[8], r[3]]); };
  for (const r of own) if (Array.isArray(r)) add(r);
  const out = [];
  for (const r of rows) { if (!Array.isArray(r) || r[12] > upTo) continue; if ((by.get(String(r[0]).slice(0, 6)) || []).some(([a, b]) => a < r[3] + 600 && b > r[8] - 600)) continue; out.push(r); add(r); }
  return out;
}
// The days still to rebuild - one blocked aircraft's day each - after the day ends; persisted, retried a while when adsb.lol
// has not published the day's file yet
const histQ = [], histPend = new Set();
function queueHist(hex, day, tries, at, fill) { const k = hex + '|' + day; if (histPend.has(k)) return; histPend.add(k); histQ.push({ hex, day, tries: tries || 0, at: at || 0, fill: !!fill }); }
// A blocked aircraft's log built here when someone looks at it: the finished days of the last 40 (adsb.lol keeps 40,
// airplanes.live is asked for any it has no file of) it has no answer of yet - then every browser has them at once, the
// panel's "Recent flights" and the log page with no wait. Once every 12 hours for an aircraft, 4000 days waiting at most
// (one worker, a second apart: in the background of the day's own)
const FILL_DAYS = 365, fillAsked = new Map();
function fillHist(hex, nowS) {
  const b = blocked.get(hex); if (!b || histQ.length > 4000 || nowS - (fillAsked.get(hex) || 0) < 12 * 3600) return 0;
  fillAsked.set(hex, nowS); if (fillAsked.size > 20000) fillAsked.delete(fillAsked.keys().next().value);
  const h = fs.existsSync(histFile(hex)) ? histRead(hex) : { days: {}, part: {} }, served = histOf(hex).days;
  let n = 0;
  for (let k = 1; k <= FILL_DAYS; k++) {
    const d = dayOf(nowS - k * 86400), hd = slashDay(d);
    // (a day served as one without flights only because it was watched and not heard is built too: adsb.lol can have missed
    // what airplanes.live heard - TC-ACN's 13 and 26 Sep)
    if (d > closed || (served[hd] > 0 && !(h.part && h.part[hd])) || (hd in h.days && h.days[hd] >= 0 && !(h.part && h.part[hd]))) continue;
    // (a day adsb.lol's archives cover - read, or to be read: every aircraft of it at once, nothing asked of the sites)
    if (archiveState(d, nowS) !== 'off') continue;
    queueHist(hex, d, 0, 0, true); n++;
  }
  return n;
}
// (a day ended - and some hours more, for adsb.lol to publish it: each blocked aircraft heard in the air that day rebuilt)
function closeDays(nowS) {
  const ready = d => dayStart(d) + 86400 + CFG.closeDelayH * 3600 <= nowS;
  for (const d of [...flew.keys()].sort()) { if (!ready(d)) continue; for (const hex of flew.get(d)) queueHist(hex, d); flew.delete(d); stateDirty = true; }
  const c = dayOf(nowS - 86400 - CFG.closeDelayH * 3600); if (c > closed) { closed = c; stateDirty = true; }
}
async function histOne(job) {
  const { hex, day } = job, key = hex + '|' + day, hd = slashDay(day), nowS = Date.now() / 1000, endS = dayStart(day) + 86400;
  const again = (ms, count) => { job.at = Date.now() + ms; if (count) job.tries++; histQ.push(job); };
  // adsb.lol's side of the day: from its archive when the day is one the archives cover (every blocked aircraft of the day
  // at once - archiveLoop); a day whose archive is not out yet waits for it, a day and a half at most. Else its file.
  let lol = { state: 'skip' };
  const arch = archiveState(day, nowS);
  if (arch === 'done') {
    const h = histRead(hex);
    if (hd in h.days && h.days[hd] >= 0 && !h.part[hd]) { histPend.delete(key); return; }   // (built from it)
    lol = { state: 'none' };   // (not in it: adsb.lol heard nothing of the aircraft that day)
  } else if (arch === 'wait') return again(3600e3, false);
  else if (dayStart(day) >= nowS - (+CFG.lolKeepDays || 40) * 86400) {   // (adsb.lol's globe history: the last 40 days)
    const r = await traceGet(`https://adsb.lol/globe_history/${hd}/traces/${hex.slice(-2)}/trace_full_${hex}.json`, hex);
    if (r.state === 'rate' || (r.state === 'paused' && r.why === 'rate')) return again(120000, false);
    if (r.state === 'ok') lol = { state: 'ok', j: r.j };
    else if (r.state === 'none') {
      // (heard flying, no file: not published yet - asked again every two hours for a day and a half; a day asked for
      // to fill a log, or still none then: adsb.lol has none of it)
      if (!job.fill && nowS < endS + 36 * 3600) return again(2 * 3600e3, true);
      lol = { state: 'none' };
    } else if (r.state === 'err' && job.tries < 6) return again(10 * 60000, true);
    else lol = { state: 'err' };   // (a verification page, or failing still: not known from adsb.lol)
  }
  histPend.delete(key);
  // and airplanes.live's, every day (one at a time, two seconds apart; left alone a while when it refuses)
  const apl = await apliveTrace(hex, day);
  // (a day it was heard flying with no file of it anywhere: built from what was heard here, when that has it in the air;
  // else not known - never a day without flights, it flew; the browsers read it themselves)
  if (!job.fill && lol.state !== 'ok' && apl.state !== 'ok' && !tracks.of(hex, day).some(p => !p[4])) { histUnknown(hex, day); return; }
  await histDay(hex, day, lol, apl);
}
// ---- the routes aircraft send over their datalinks (datalink.cjs): adsb.lol's open data of them, read as each hour's
// files are published (today's and yesterday's release, every ten minutes); kept in memory, the last 36 hours - read again
// from the files after a restart
const datalink = DL.createDatalink({ isAirport: c => !!E.byIcao(c) });
// (1.0.1) Central calculation (central.cjs): every flight a browser shows worked out here, the userscript's own route code
// on what all the browsers showing it send and on the monitor's logs - one answer for all of them (POST /calc)
// (1.1.0) every answer of central calculation noted and scored once the flight is down - live accuracy, training data
const { createScores } = require('./scores.cjs');
// (1.3.2) Where a followed flight came down is looked for in the flights heard here these last days (the live log, in
// memory) - not in the aircraft's whole log (logOf): that reads its file and looks each of 366 days up in the world log,
// for every one of ten thousand flights followed, every five minutes - the monitor's own profile (prof.cjs) showed it
// holding the server for 70 to 98 seconds each time. A flight is given up after eight hours: the live log has it.
function recentLog(hex) {
  const m = legs.get(hex); if (!m || !m.size) return [];
  const b = blocked.get(hex), x = ac.get(hex), type = String(((x && x.meta) || {}).type || (b && b.type) || '').toUpperCase();
  return E.chainLegs(E.stitchLegs([...m.values()].map(l => Object.assign({}, l))), type ? { cls: E.classify({ type }), type } : null);
}
const SC = createScores({ store: STORE, E, log: (...a) => log('scores', ...a), logOf: hex => recentLog(hex), room: () => !WS.full });
// (1.2.9) What central calculation may hold, by the heap this process may use: the 1 GB VM's 1,500 flights and 400,000
// points with a heap under 4 GB; eight thousand and 2.5 million with more (the A1's 12 GB) - full, it let new flights go
// unanswered
function centralCfg() {
  let lim = 0; try { lim = require('v8').getHeapStatistics().heap_size_limit; } catch (e) { lim = 0; }
  const big = lim >= 4 * 1073741824;
  return { msPerMin: +CFG.centralMsPerMin || 12000, maxFlights: +CFG.centralMaxFlights || (big ? 8000 : 1500), allPts: +CFG.centralAllPts || (big ? 2500000 : 400000) };
}
const central = createCentral({ E, onAnswer: (F, r) => SC.note(F, r), fleetOf: hex => fleetOf(hex), log: (...a) => log('central', ...a), logOf: hex => logOf(hex).filter(l => !l.open), surge: () => surgeNow().map, datalink: (reg, hex) => datalink.of(reg, hex), selfEvidence: id => selfEvidence(id), busy: () => loopLag > 300, cfg: centralCfg(),
  // (1.1.0) a destination a browser's user confirmed for a flight the monitor named (ident.crowdRoute): in its answer for
  // every browser - "confirmed in another browser"
  confirmedOf: (id, hex) => { const R = ident.ids.get(id), c = R && R.hex === hex ? R.crowd : null; return c && c.d && c.dc === 'confirmed' ? { d: c.d, p: c.p, eta: c.eta || 0, at: c.at || 0 } : null; },
  boardPlan: (id, originId, destId) => boardPlan(id, originId, destId), rawPut: (id, meta, pts) => { fr24raw.put(id, meta, pts); try { RL.fromTrack(Number(id).toString(16), pts, 'trail'); } catch (e) { /* none */ } } });
// (1.2.4) The runway of a landing or take-off of an FR24 flight - FR24's airport flight history shows it a Business
// account only: worked out from the flight's own track near the airport, as the movement counts are (airport.cjs
// runwayOf), and kept for every browser by the flight's id. POST /rwyfit { ap, fid, landing, pts: [{ t, lat, lon, alt,
// gnd, trk, gs }] } -> { rwy } ('' none fits)
const rwyKnown = new Map();
function rwyFit(d) {
  const ap = d && E.byId(+d.ap), landing = !!(d && d.landing), fid = String((d && d.fid) || '').toLowerCase();
  if (!ap || !Array.isArray(d.pts)) return { v: 1, rwy: '' };
  const n = v => typeof v === 'number' && isFinite(v) ? v : null;
  const pts = d.pts.slice(0, 600).map(p => p && typeof p === 'object' ? { t: n(p.t), lat: n(p.lat), lon: n(p.lon), alt: n(p.alt), gnd: !!p.gnd, trk: n(p.trk), gs: n(p.gs) } : null)
    .filter(p => p && p.t != null && p.lat != null && p.lon != null && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180).sort((a, b) => a.t - b.t);
  let rwy = ''; try { rwy = APT.runwayOf(ap, pts, landing) || ''; } catch (e) { rwy = ''; }
  rwy = String(rwy).slice(0, 8);
  // (1.2.7: kept in the runway log, by airport and time - its boards given it with the rest)
  if (/^[0-9a-f]{1,12}$/.test(fid) && rwy) { const air = pts.filter(p => !p.gnd && p.alt != null), pa = landing ? air[air.length - 1] : air[0]; RL.put(fid, landing ? 1 : 0, rwy, ap.id, (pa || pts[landing ? pts.length - 1 : 0] || {}).t || 0, 'fit'); RL.stats.fit++; }
  return { v: 1, rwy };
}
// GET /rwy?f=<fid>:<1 landing|0 take-off>,...[&ap=<FR24 airport id>&ts=<each one's time>,...] -> { "<key>": runway }: the
// runways known; with the airport, up to six more worked out here from the flights' FR24 positions kept (fr24raw) - a
// flight past FR24's week of tracks too
function rwyAnswer(keys, apId, times) {
  const o = {}, ap = apId > 0 ? E.byId(apId) : null; let tried = 0;
  keys.slice(0, 50).forEach((k, i) => {
    if (!/^[0-9a-f]{1,12}:[01]$/.test(k)) return;
    const t = times[i] > 1e9 ? times[i] : 0, known = RL.get(k, t); if (known) { o[k] = known; return; }
    if (!ap || tried >= 6) return;
    tried++;
    // (FR24's positions of the flight kept: its whole trail, the scans' - and those near airports, fr24apt)
    const fid = k.split(':')[0], l = k.split(':')[1], r0 = rawOf(fid, t || undefined), raws = r0 ? [r0] : []; if (!raws.length) return;
    const C = raws[0].cols, at = name => C.indexOf(name), pts = [];
    for (const r of [].concat(...raws.map(x => x.p)).sort((a, b) => a[0] - b[0])) {
      const lat = r[1], lon = r[2]; if (E.dist(lat, lon, ap.lat, ap.lon) > 30) continue;
      // (around the moment asked, when it is given: the same flight's other visits to the airport left out)
      if (t && Math.abs(r[0] - t) > 3 * 3600) continue;
      const alt = r[at('alt')], gnd = r[at('gnd')];
      pts.push({ t: r[0], lat, lon, alt: alt > 0 ? alt : null, gnd: gnd === 1 || alt === 0, gs: r[at('gs')], trk: r[at('trk')] });
    }
    if (pts.length < 3) return;
    const r = rwyFit({ ap: apId, fid, landing: l === '1', pts: l === '1' ? pts.slice(-600) : pts.slice(0, 600) });
    if (r.rwy) o[k] = r.rwy;
  });
  return o;
}
// (1.4.1) A flight's runways - its take-off's and its landing's - in one answer, for a playback: by FR24's id where it
// has one (logged as it happened, else worked out here from its positions kept - rwyAnswer); else by its aircraft and its
// times: the blocked flights' own log by address, then FR24's flights of that aircraft then (the stores' index by
// address) and each one's. Nothing is asked of the browser: every take-off and landing in the world is logged here as it
// happens (the low scan), and what was not is worked out from what is kept.
//   ends: [{ end: 0 take-off | 1 landing, ap: FR24 airport id, t: its time }] -> { 0: runway, 1: runway }
function rwyOfFlight(fid, hex, ends) {
  const out = {}; hex = /^[0-9a-f]{6}$/.test(hex || '') ? hex : ''; fid = /^[0-9a-f]{1,12}$/.test(fid || '') ? fid : '';
  for (const e of (ends || []).slice(0, 2)) {
    const a = E.byId(+e.ap), end = e.end === 1 ? 1 : 0, t = +e.t; if (!a || !(t > 1e9)) continue;
    if (fid) { const k = fid + ':' + end, r = rwyAnswer([k], a.id, [Math.round(t)]); if (r[k]) { out[end] = r[k]; continue; } }
    if (!hex) continue;
    const near = (x, y) => Math.abs(x[3] - t) - Math.abs(y[3] - t);
    const own = laddRwys(a.id, t - 1800, t + 1800).filter(x => x[0] === hex && x[1] === end).sort(near)[0];
    if (own) { out[end] = String(own[2]).slice(0, 8); continue; }
    const by = new Map();
    for (const st of [fr24raw, fr24scan, fr24apt]) for (const x of st.byHex(hex, t - 3 * 3600, t + 3 * 3600)) { const o = by.get(x.fid); by.set(x.fid, o ? { fid: x.fid, t0: Math.min(o.t0, x.t0), t1: Math.max(o.t1, x.t1) } : x); }
    const cands = [...by.values()].filter(x => t >= x.t0 - 1800 && t <= x.t1 + 1800).sort((x, y) => Math.min(Math.abs(x.t0 - t), Math.abs(x.t1 - t)) - Math.min(Math.abs(y.t0 - t), Math.abs(y.t1 - t)));
    for (const x of cands.slice(0, 3)) { const k = x.fid + ':' + end, r = rwyAnswer([k], a.id, [Math.round(t)]); if (r[k]) { out[end] = r[k]; break; } }
  }
  return out;
}
// (the runways worked out, kept across a restart: STORE/runways-known.json, written with the FR24 positions)
const RWY_FILE = path.join(STORE, 'runways-known.json');
let rwyDirty = false;
function rwyLoad() { try { const o = JSON.parse(fs.readFileSync(RWY_FILE, 'utf8')); for (const [k, v] of Object.entries(o || {})) if (/^[0-9a-f]{1,12}:[01]$/.test(k) && typeof v === 'string' && v) rwyKnown.set(k, v.slice(0, 8)); } catch (e) { /* none kept yet */ } }
function rwySave() { if (!rwyDirty) return; rwyDirty = false; try { const tmp = RWY_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(rwyKnown))); fs.renameSync(tmp, RWY_FILE); } catch (e) { log('runways', String(e && e.message || e)); } }
rwyLoad();
// (1.2.7) every take-off's and landing's runway, logged as it happens from FR24's tracks (rwylog.cjs) - the runways worked
// out before kept with it
const { createRwyLog } = require('./rwylog.cjs');
const RL = createRwyLog({ E, APT, store: STORE, legacy: rwyKnown, keepDays: +CFG.rwyDays || 30, log: (...a) => log('runways', ...a) });
// (1.3) an airport's weather now where FR24 has none for it (no METAR sent from there): the live weather at the airport
// itself, and a METAR made from it - apwx.cjs
const { createApWx } = require('./apwx.cjs');
// (1.3) every OurAirports airport FR24 does not list, closed ones aside, as airports of their own - oaap.cjs
const { createOaAirports } = require('./oaap.cjs');
const OAAP = createOaAirports({ E, dataDir: DATA, storeDir: OADIR });
// (1.3.6) the heliports of the list for the route engine: where a helicopter that comes down there has landed (engine.js
// setHeliports) - by the list's own ids
function oaHeliports() {
  try { const n = E.setHeliports(OAAP.rows().filter(r => r[9] === 'H').map(r => ({ id: r[0], ident: r[2], code: r[1], name: r[3], city: r[4], lat: r[6], lon: r[7], alt: r[8] }))); log('heliports for the route engine', n); return n; }
  catch (e) { log('heliports', String(e && e.message || e)); return 0; }
}
const OARW = require('./oarwy.cjs').createOaRunways({ storeDir: OADIR });
const APWX = createApWx(Object.assign({ E: { byId: id => E.byId(id) || (id >= 1e7 ? OAAP.get(id) : null) }, fetch: (u, o) => global.fetch(u, o) }, CFG.apwx || {}));
try { RL.load(); } catch (e) { log('runways', String(e && e.message || e)); }
// (1.4.0) every aircraft on the ground at every airport, from the scans (onground.cjs)
const { createOnGround } = require('./onground.cjs');
const OG = createOnGround({ E, store: STORE, log: (...a) => log('onground', ...a) });
try { OG.load(); } catch (e) { log('onground', String(e && e.message || e)); }
// (1.4.1) every flight of FR24's map by its flight number, and each callsign's flight number (fr24fn.cjs)
const { createFnIndex } = require('./fr24fn.cjs');
const FN = createFnIndex({ store: STORE, keepDays: +CFG.fnDays || 365, log: (...a) => log('fr24fn', ...a) });
try { FN.load(); } catch (e) { log('fr24fn', String(e && e.message || e)); }
// (a blocked flight's take-offs and landings, from its ADS-B track - its legs: [hex, 0 | 1, runway, time] at an airport.
// 1.2.8: by airport, gathered once a minute for every airport at once - not every leg of every aircraft read per answer)
let laddIdx = null, laddIdxAt = 0;
function laddRwys(apId, from, to) {
  if (!laddIdx || Date.now() - laddIdxAt > 60000) {
    const ix = new Map(), add = (ap, x) => { let a = ix.get(ap); if (!a) ix.set(ap, a = []); a.push(x); };
    for (const [hex, m] of legs) for (const l of m.values()) {
      const tO = l.tOff || l.tStart, tL = l.tOn || l.tEnd;
      if (l.rwyV !== 2) continue;
      if (l.rwyOff && l.from && l.from.id > 0 && Number.isFinite(tO)) add(l.from.id, [hex, 0, l.rwyOff, Math.round(tO)]);
      if (l.rwyOn && l.to && l.to.id > 0 && !l.open && Number.isFinite(tL)) add(l.to.id, [hex, 1, l.rwyOn, Math.round(tL)]);
    }
    laddIdx = ix; laddIdxAt = Date.now();
  }
  return (laddIdx.get(apId) || []).filter(x => x[3] >= from && x[3] <= to);
}
// (1.2.8) An airport's runways, everything at once and at once: every take-off's and landing's runway of its window (the
// boards' rows and cards), and with use=1 its runways and the last day's movements by runway (which are in use, PREDICTED
// or CONFIRMED with the wind the page shows). From the runway log's days in memory - today's and yesterday's, every
// airport in the world kept as it happens - so no answer waits on the disk; an older window (old=1) reads the days kept
// on disk. Each airport's answer made once every 20 s whoever asks; the airports asked for lately made afresh every
// minute ahead of the next asking.
const rwyApCache = new Map(), rwyApHot = new Map(), rwyApHits = new Map();   // (apId -> last asked; apId -> [times asked])
function rwyApAnswer(ap, from, to, use, old, nowS) {
  const a = E.byId(ap); if (!a) return null;
  const memFrom = Math.floor(nowS / 86400) * 86400 - 86400;
  if (!old) from = Math.max(from, memFrom);
  const key = ap + ':' + (use ? 1 : 0) + ':' + (old ? Math.floor(from / 3600) : 0), c = rwyApCache.get(key);
  rwyApHot.set(ap, Date.now()); if (rwyApHot.size > 2000) rwyApHot.delete(rwyApHot.keys().next().value);
  { const h = (rwyApHits.get(ap) || []).filter(t => Date.now() - t < 30 * 60000); h.push(Date.now()); rwyApHits.set(ap, h.slice(-60)); if (rwyApHits.size > 2000) rwyApHits.delete(rwyApHits.keys().next().value); }
  if (c && Date.now() - c.at < 20000 && (old || c.to >= to - 120)) return c.j;
  const j = { v: 1, ap, at: Math.round(nowS), f: RL.airport(ap, from, to), h: laddRwys(ap, from, to) };
  if (use && a.icao) {
    const f2 = nowS - 86400;
    j.ends = APT.endsOf(a.icao).map(e => [e.id, Math.round(e.hdg)]);
    j.runways = APT.runwaysOf(a.icao).map(r => [r[0], r[1], r[2] || 0, r[7] ? 1 : 0]);
    // (1.2.12: the runway log's - FR24's own tracks, every flight there since 1.2.10's low scan - and the ADS-B legs' only
    // where it has nothing of the last three hours: the two together counted the same flights twice, the legs' by a rule of
    // their own day)
    const rlMv = RL.movements(ap, f2, nowS);
    j.mv = (rlMv.some(m => nowS - m[2] <= 3 * 3600) ? rlMv : rlMv.concat(laddRwys(ap, f2, nowS).map(x => [x[2], x[1], x[3]]))).sort((x, y) => x[2] - y[2]);
  }
  rwyApCache.set(key, { at: Date.now(), to, j }); if (rwyApCache.size > 300) rwyApCache.delete(rwyApCache.keys().next().value);
  return j;
}
// (the airports asked for in the last half hour: their answers made ahead, once a minute)
function rwyApWarm() {
  const nowS = Date.now() / 1000;
  for (const [ap, at] of rwyApHot) {
    if (Date.now() - at > 30 * 60000) { rwyApHot.delete(ap); continue; }
    rwyApCache.delete(ap + ':1:0'); rwyApCache.delete(ap + ':0:0');
    try { rwyApAnswer(ap, nowS - 36 * 3600, nowS + 3600, true, false, nowS); } catch (e) { log('runways', String(e && e.message || e)); }
    rwyApHot.set(ap, at);
  }
}
// (1.2.4) A blocked flight's filed plan from FR24's own boards kept here (boards.cjs). FR24 lists a blocked flight on its
// origin's departures and its destination's arrivals - "N/A", but with its flight id and both airports: the FAA's own
// flow data keeps a blocked flight's line with its identity masked (N300CR White Plains -> East Midlands, 3 Nov). Looked up
// for every blocked flight central works out that no browser has sent a plan of; the airports' boards wanted here, so the
// monitor reads FR24's schedule of them itself
function boardPlan(id, originId, destId) {
  if (!(id > 0)) return null;
  const fid = Number(id).toString(16), nowS = Date.now() / 1000;
  for (const [apId, kind] of [[originId, 'departures'], [destId, 'arrivals']]) {
    if (!(apId > 0) || apId >= 1e7) continue;
    BD.want(apId);
    const r = ((BD.rows(apId, nowS - 36 * 3600, nowS + 24 * 3600) || {})[kind] || []).find(x => x && x.fid === fid && x.ap > 0 && x.ap !== apId);
    if (!r) continue;
    return kind === 'departures' ? { originId: apId, destId: r.ap, std: r.sch || 0, etd: r.est || 0, status: r.st || '' } : { originId: r.ap, destId: apId, sta: r.sch || 0, eta: r.est || 0, status: r.st || '' };
  }
  return null;
}
// (what the monitor itself has of a flight it named: its track as the rough destinations read it - dest.cjs trackOf -
// for central's working out when no browser has sent one)
// (1.3.1) an airport by its IATA code: looked up in a table made once for the airports as they are (the whole list was
// gone through for every flight FR24 draws without a destination, every two minutes each)
let iataIdx = null, iataN = -1;
function byIata(code) {
  if (!iataIdx || iataN !== E.airports.length) { iataIdx = new Map(); iataN = E.airports.length; for (const a of E.airports) if (a.iata && !iataIdx.has(a.iata)) iataIdx.set(a.iata, a); }
  return iataIdx.get(code) || null;
}
function selfEvidence(id) {
  const R = ident.ids.get(id), F = ident.flights.get(id);
  // (1.1.0) a flight FR24 draws without a destination: its track as the scans saw it, where FR24 says it came from
  if ((!R || !F || !R.hex) && naF.has(id)) {
    const x = naF.get(id), o = x.from && (E.byIcao(x.from) || byIata(x.from)), last = x.pts[x.pts.length - 1];
    if (!last || x.pts.length < 2) return null;
    return { id, hex: x.hex, kind: 'pub', ac: { reg: x.reg, type: x.type, cs: x.cs }, pos: Object.assign({}, last), trail: { full: true, pts: x.pts }, plan: o ? { originId: o.id, fr24: true } : null };
  }
  if (!R || !F || !R.hex) return null;
  let tr = []; try { tr = dest.trackOf(R.hex, F); } catch (e) { tr = []; }
  if (tr.length < 2) return null;
  const x = ac.get(R.hex), meta = (x && x.meta) || {}, last = tr[tr.length - 1];
  return { id, hex: R.hex, kind: 'live', ac: { reg: R.reg || meta.reg || '', type: R.type || meta.type || '', cs: R.cs || meta.cs || '', mil: !!meta.mil || !!(R.flags & 2), cat: meta.cat || '', ladd: !!(R.flags & 1) },
    pos: Object.assign({}, last, { gnd: !!F.gnd }), trail: { full: true, pts: tr, cut: !!tr.cut, gapFrom: tr.gapFrom || null, gapInfo: tr.gapInfo || null } };
}
const SRC_DIR = [path.join(DIR, '..', 'src'), DIR].find(d => fs.existsSync(path.join(d, 'tables2.json'))) || path.join(DIR, '..', 'src');
// (1.1.0) Fleets: the aircraft one owner has - its name as owners.cjs found it, not a trust company or a bank; two to fifteen
// of them - and where the others flew in the last 60 days (each airport, how many times): what central calculation weighs
// as the fleet's habits, the same for every browser. The owners gathered once an hour; each fleet's flights from the
// monitor's own logs of them (its days, its live log), once an hour too.
const TRUSTEE = /\b(owner\s+)?(trustees?|trste|trst)\s*\.?$|^(tvpx|wells\s+fargo\s+(trust|bank\s+northwest)|bank\s+of\s+utah|wilmington\s+trust|umb\s+bank|aircraft\s+guaranty|u\.?\s?s\.?\s+bank\s+trust|delaware\s+trust|first\s+security\s+bank|bny\s+mellon\s+trust)\b/i;
const FL = { at: 0, by: new Map(), of: new Map(), legs: new Map(), fleets: 0 };
function fleetOf(hex) {
  const t = Date.now();
  if (t - FL.at > 3600e3) {
    FL.by = new Map(); FL.of = new Map(); FL.legs = new Map(); FL.at = t;
    for (const [h, r] of owners.db) { const ow = r && r.owner; if (!ow || TRUSTEE.test(String(ow).trim())) continue; const k = E.ownerKey(ow); if (!k) continue; (FL.by.get(k) || FL.by.set(k, []).get(k)).push(h); FL.of.set(h, k); }
    FL.fleets = [...FL.by.values()].filter(m => m.length >= 2 && m.length <= 15).length;
  }
  const k = FL.of.get(hex), mates = k ? FL.by.get(k) : null; if (!mates || mates.length < 2 || mates.length > 15) return null;
  const from = t / 1000 - 60 * 86400, out = new Map();
  for (const h of mates) {
    if (h === hex) continue;
    let c = FL.legs.get(h);
    if (!c) {
      c = new Map(); const seen = new Set(), add = l => { if (!l || !l.from || !l.to || l.from.id === l.to.id || !(l.tEnd > from)) return; const key = Math.round(l.tStart / 600); if (seen.has(key)) return; seen.add(key); for (const id of [l.from.id, l.to.id]) c.set(id, (c.get(id) || 0) + 1); };
      try { if (fs.existsSync(histFile(h))) for (const l of histRead(h).legs) add(l); } catch (e) { /* none */ }
      const m = legs.get(h); if (m) for (const l of m.values()) if (!l.open) add(l);
      FL.legs.set(h, c);
    }
    for (const [id, n] of c) out.set(id, (out.get(id) || 0) + n);
  }
  return out.size ? out : null;
}
// (1.1.0) How many worker threads central calculation has: monitor.json "centralWorkers" - a number, or "auto": a core left
// for the rest of the monitor, each one some 800 MB (its tables, the landing sites, its flights), 2 GB kept free, six at most
function centralWorkers() {
  const v = CFG.centralWorkers;
  if (Number.isInteger(v) && v >= 0) return Math.min(v, 16);
  const cores = (require('os').cpus() || []).length || 1, freeMb = memAvail() / 1048576;
  return Math.max(0, Math.min(6, cores - 1, Math.floor((freeMb - 2000) / 800)));
}
function centralStart() {
  let ops = null; try { ops = learnedOut && learnedOut.json ? JSON.parse(learnedOut.json).ops : null; } catch (e) { ops = null; }
  return central.start({ off: CFG.central === false, free: memAvail(), freeNow: () => { memAt = 0; return memAvail(); }, needMb: +CFG.centralFreeMb || 300, srcDir: SRC_DIR, mainDir: path.join(SRC_DIR, 'main'), sitesCsv: path.join(DATA, 'oa_airports.csv'), learnedOps: ops,
    workers: centralWorkers(), engineFile: require.resolve('../src/engine.js'), dataDir: DATA, fieldsDir: oaFieldsDir(), datasetFile: fs.existsSync(path.join(DIR, 'dataset.cjs')) ? path.join(DIR, 'dataset.cjs') : require.resolve('../test/dataset.cjs') })
    .then(st => log('central calculation', st.on ? `on - tables ${st.mb} MB, ${st.sites || 0} landing sites, ${st.learned || 0} learned increments, ${st.workers ? st.workers + ' worker threads' : 'on the main thread' + (st.workersWhy ? ' (' + st.workersWhy + ')' : '')}` : 'off - ' + st.why));
}
const dlSeen = new Set();
async function datalinkRound(io) {
  io = io || { list: DL.newFiles, json: DL.netJson, buf: DL.netBuf };
  const nowS = Date.now() / 1000; let n = 0;
  for (const d of [dayOf(nowS - 86400), dayOf(nowS)]) {
    let files; try { files = await io.list(d, dlSeen, io.json); } catch (e) { datalink.stats.err = String(e && e.message || e).slice(0, 120); datalink.stats.errAt = Date.now(); continue; }
    for (const f of files) {
      // (a file of an hour that ended more than 36 hours ago: nothing in it is kept)
      const m = /_(\d{8})-(\d{6})\.jsonl\.zst$/.exec(f.name), end = m ? Date.parse(`${m[1].slice(0, 4)}-${m[1].slice(4, 6)}-${m[1].slice(6)}T${m[2].slice(0, 2)}:${m[2].slice(2, 4)}:${m[2].slice(4)}Z`) / 1000 : nowS;
      if (end < nowS - 36 * 3600) { dlSeen.add(f.name); continue; }
      try { const txt = DL.zstd(await io.buf(f.url)).toString('utf8'); await datalink.ingestSlow(txt, Date.now() / 1000); dlSeen.add(f.name); datalink.stats.files++; datalink.stats.lastFile = f.name; datalink.stats.lastAt = Date.now(); n++; }
      catch (e) { datalink.stats.err = f.name + ': ' + String(e && e.message || e).slice(0, 100); datalink.stats.errAt = Date.now(); }
      await sleep(200);
    }
  }
  datalink.prune(Date.now() / 1000);
  if (dlSeen.size > 3000) { const keep = [...dlSeen].slice(-1500); dlSeen.clear(); for (const k of keep) dlSeen.add(k); }
  return n;
}
async function datalinkLoop() { for (;;) { try { const n = await datalinkRound(); if (n) log('datalink', n, 'files read,', datalink.byReg.size, 'aircraft with a route'); } catch (e) { log('datalink', String(e)); } await sleep(10 * 60000); } }
// (1.3.1) Airframes.io (airframes.cjs): the same messages, live and per aircraft, its satellite links too - asked only for
// flights in the air with no destination from FR24: those central calculation holds (a browser is showing them) first,
// then every aircraft of the LADD list flying now; one with no route of this flight yet sooner than one that has
const AF = createAirframes({ fetch: (u, o) => fetch(u, o), perMin: +CFG.airframesPerMin || 20, take: (m, nowS, sure) => datalink.take(m, nowS, sure),
  onRoute: reg => { for (const F of central.flights.values()) if (F.rec && F.rec.reg === reg) central.again(F.id); } });
function afTargets(nowMs) {
  const out = new Map(), nowS = nowMs / 1000, ok = r => typeof r === 'string' && /^[A-Z0-9-]{2,10}$/.test(r);
  const need = (reg, hex) => { const l = datalink.of(reg, hex); return !l || !l.length || l[l.length - 1].t < nowS - 3 * 3600; };
  for (const F of central.flights.values()) {
    const reg = F.rec && F.rec.reg; if (!ok(reg) || !F.pos || F.pos.gnd || nowMs - F.at > 600000 || nowS - F.pos.t > 900) continue;
    if (F.plan && F.plan.destId && !F.plan.datalink) continue;                 // (FR24 has its destination)
    out.set(reg, { reg, hex: F.hex || '', pri: 2, need: need(reg, F.hex) });
  }
  if (nowMs - lastLadd.at < 180000) for (const a of lastLadd.ac) {
    const reg = String(a.r || '').toUpperCase(); if (!ok(reg) || out.has(reg) || a.alt_baro === 'ground' || !(a.seen_pos < 300)) continue;
    out.set(reg, { reg, hex: String(a.hex || ''), pri: 1, need: need(reg, a.hex) });
  }
  return [...out.values()];
}
// (1.3.8) An airline's flight in the air that FR24 shows no route for and no datalink message names one for: the route
// usually flown under its callsign, from the open callsign databases (csroute.cjs) - taken as likely only, where the
// aircraft's position and the airport it left agree (the route code's checks)
const CSR = createCsRoute({ fetch: (u, o) => fetch(u, o), perDay: +((CFG.csRoute && CFG.csRoute.perDay) || 3000) });
function csTargets(nowMs) {
  const out = [], nowS = nowMs / 1000;
  for (const F of central.flights.values()) {
    const r = F.rec || {}; if (!F.pos || F.pos.gnd || nowMs - F.at > 600000 || nowS - F.pos.t > 900) continue;
    if (F.plan && F.plan.destId && !F.plan.datalink) continue;                 // (FR24 has its destination)
    if (!CS_RE.test(String(r.cs || '').trim().toUpperCase())) continue;
    const cls = E.classify({ type: r.type || '' }); if (cls !== 'airliner' && cls !== 'unknown') continue;
    const l = datalink.of(r.reg, F.hex); if (l && l.some(e => e.t > nowS - 3 * 3600 && !e.kinds.every(k => k === 'csdb'))) continue;   // (its own message names it)
    out.push({ id: F.id, reg: r.reg || '', hex: String(F.hex || '').replace(/^~/, '').toUpperCase(), cs: String(r.cs).trim().toUpperCase() });
  }
  return out;
}
async function csRouteLoop() {
  for (;;) {
    try {
      const again = new Set();
      await CSR.round(csTargets(Date.now()), (f, o, d) => { const ok = datalink.put({ reg: f.reg, hex: f.reg ? '' : f.hex, t: Date.now() / 1000, flight: f.cs }, { o, d, kind: 'csdb' }); if (ok) again.add(f.id); return ok; });
      for (const id of again) central.again(id);
    } catch (e) { log('callsign routes', String(e && e.message || e)); }
    await sleep(15000);
  }
}
// (1.3.8) and every aircraft's messages of the forms that carry a route, Airframes' whole stream searched for them - two
// requests a round at most, the aircraft asked for one at a time first (AF.sweep)
async function airframesLoop() {
  let k = 0;
  for (;;) {
    try { const n = await AF.round(afTargets(Date.now()), 3); if (n) log('airframes', n, 'routes'); if (CFG.airframesSweep !== false) { const w = await AF.sweep(2); if (w) log('airframes', w, 'routes (all aircraft)'); } if (++k % 360 === 0) AF.prune(Date.now() / 1000); }
    catch (e) { log('airframes', String(e)); }
    await sleep(10000);
  }
}

// ---- adsb.lol's day archives (archive.cjs): each finished day of the last CFG.archiveDays, newest first, one at a time -
// every blocked aircraft's whole day (and every aircraft the archive flags LADD) built from it. A day not published yet is
// asked again an hour later. Kept: STORE/archive/<day>.json, what was read.
const ARCH_DIR = path.join(STORE, 'archive');
const archMark = d => path.join(ARCH_DIR, d + '.json');
const archTried = new Map();   // day -> when it was last found not published
const archRunning = new Set(); // days being read now
const AR = { running: '', days: 0, taken: 0, last: null, err: '', errAt: 0 };
const archRead = d => { try { return JSON.parse(fs.readFileSync(archMark(d), 'utf8')); } catch (e) { return null; } };
// (the days read - true - or given up as never published - false: from the notes on disk, once, then kept up to date)
const archDays = new Map();
// (a day given up as never published by a build before 1.0.1 is looked for again: adsb.lol published its short days as one
// tar, not in parts, and those were taken for none - pv: the parts as 1.0.1 looks for them)
try { for (const f of fs.readdirSync(ARCH_DIR)) { const m = /^(\d{4}-\d\d-\d\d)\.json$/.exec(f); if (m) { const r = archRead(m[1]); if (r && !(r.published === false && !(r.pv >= 2))) archDays.set(m[1], r.published !== false); } } } catch (e) { /* none yet */ }
function archNote(d, o) { fs.mkdirSync(ARCH_DIR, { recursive: true }); fs.writeFileSync(archMark(d), JSON.stringify(o)); archDays.set(d, o.published !== false); }
// (each day's index - where every aircraft's file is in that day's archive: STORE/archive/idx/<day>.bin, archive.cjs - so
// any aircraft's day can be fetched alone, for browsers adsb.lol's and airplanes.live's sites wall: an FR24 aircraft page
// of an ordinary aircraft read 82 days of its log from them and got none, 23 Oct)
const IDX_DIR = path.join(ARCH_DIR, 'idx'), idxFile = d => path.join(IDX_DIR, d + '.bin');
const archIdx = new Set(), idxTried = new Map(), idxHeads = new Map();
try { for (const f of fs.readdirSync(IDX_DIR)) { const m = /^(\d{4}-\d\d-\d\d)\.bin$/.exec(f); if (m) archIdx.add(m[1]); } } catch (e) { /* none yet */ }
function idxWrite(d, index) { fs.mkdirSync(IDX_DIR, { recursive: true }); const f = idxFile(d); fs.writeFileSync(f + '.tmp', ARCH.indexBuffer(d, index)); fs.renameSync(f + '.tmp', f); archIdx.add(d); idxHeads.delete(d); }
// (an aircraft in a day's index: { at, size, parts }; null - not in that day's archive; undefined - no index of that day)
function idxLookup(d, hexNum) {
  if (!archIdx.has(d)) return undefined;
  let fd; try { fd = fs.openSync(idxFile(d), 'r'); } catch (e) { archIdx.delete(d); return undefined; }
  try {
    let h = idxHeads.get(d); if (!h) { h = ARCH.indexHead(fd); idxHeads.set(d, h); if (idxHeads.size > 800) idxHeads.delete(idxHeads.keys().next().value); }   // (1.3.2: every day's, not the last 64 read - a year of days is gone through for each aircraft)
    const r = ARCH.indexFind(fd, h, hexNum); return r ? Object.assign(r, { parts: h.parts }) : null;
  } finally { fs.closeSync(fd); }
}
function idxHave(nowS) {
  const n = +CFG.archiveDays || 0; nowS = nowS || Date.now() / 1000; let k = 0;
  for (let i = 1; i <= n; i++) if (archIdx.has(dayOf(nowS - i * 86400))) k++;
  return k;
}
// (how many of the days the archives cover are read - /status, and the log page under each aircraft's flights)
function archHave(nowS) {
  const n = +CFG.archiveDays || 0; nowS = nowS || Date.now() / 1000; let k = 0;
  for (let i = 1; i <= n; i++) if (archDays.get(dayOf(nowS - i * 86400)) === true) k++;
  return k;
}
// 'off' (not covered: older than the days read, or never published), 'done', 'wait' (to come: the loop gets to every day
// it covers, newest first)
function archiveState(day, nowS) {
  const n = +CFG.archiveDays || 0;
  if (!n || dayStart(day) < nowS - (n + 1) * 86400) return 'off';
  if (archDays.has(day)) return archDays.get(day) ? 'done' : 'off';
  return 'wait';
}
function archiveNext(nowS) {
  const n = +CFG.archiveDays || 0;
  for (let k = 1; k <= n; k++) {
    const d = dayOf(nowS - k * 86400);
    if (dayStart(d) + 86400 + 1800 > nowS || archDays.has(d) || archRunning.has(d) || Date.now() - (archTried.get(d) || 0) < 3600e3) continue;
    return d;
  }
  return null;
}
// ---- (1.0.1) the world log (world.cjs): every aircraft's flights of every day of the last CFG.worldDays (366), built from the
// day's archive as it is read - the same read that makes its index - and kept for good: a day read for the blocked
// aircraft builds it too; a day read before, read again for it (and its index, if it has none). Newest first. Not while the
// disk has less than CFG.worldFreeGb free (4 GB) - nothing is deleted to make room: said in /status
const WORLD = W.createWorld(path.join(STORE, 'world'));
// (every airport's movements and runway use, each day of the world log - apstats.cjs)
const AS = createApStats({ store: STORE });
// (1.1.0) every airport's board - FR24's own rows, seven days either side - kept here for every browser (boards.cjs)
// (1.4.2: each of FR24's schedule rows with a callsign and a flight number teaches the callsign's flight number - fr24fn.cjs
// noteCs; the boards kept before, read once, a minute after the start)
const BD = createBoards({ store: STORE, E, log: (...a) => log('boards', ...a), fetch: (u, o) => global.fetch(u, o), ua: () => fr24.st.ua, cfg: CFG.boards, onRow: (r, ap, kind) => { if (r.cs && r.num) FN.noteCs(r.cs, r.num, r.t); FN.noteSched(r, ap, kind); } });
// (1.4.3: FR24's scheduled times of the week of boards kept - noted once, a minute and a half after the start)
setTimeout(() => { BD.eachRow((r, ap, kind) => FN.noteSched(r, ap, kind)).then(n => log('fr24fn', `boards' rows looked at for FR24's scheduled times: ${n}, ${FN.scheduled} held`), e => log('fr24fn', String(e && e.message || e))); }, 90000).unref();
const worldTried = new Map(), WS = { running: '', days: 0, aircraft: 0, legs: 0, bad: 0, ms: 0, full: false, freeGb: null, err: '', last: null };
let freeAt = 0;
function worldRoom() {
  if (Date.now() - freeAt > 60000) { freeAt = Date.now(); const f = W.freeBytes(STORE); WS.freeGb = isFinite(f) ? Math.round(f / 1e8) / 10 : null; const full = isFinite(f) && f < (+CFG.worldFreeGb || 4) * 1e9; if (full && !WS.full) log('world log: the disk has', WS.freeGb, 'GB free - not built further (nothing deleted)'); WS.full = full; }
  return !WS.full;
}
function worldStatus() {
  const nw = +CFG.worldDays || 0, nowS = Date.now() / 1000; let have = 0;
  for (let k = 1; k <= nw; k++) if (WORLD.has(dayOf(nowS - k * 86400), W.WORLD_V)) have++;
  return { on: nw, v: W.WORLD_V, days: WORLD.days.size, have, gb: Math.round(WORLD.stats.bytes / 1e8) / 10, lookups: WORLD.stats.lookups, lookupMs: WORLD.stats.ms, running: WS.running, built: WS.days, last: WS.last, bad: WS.bad, full: WS.full, freeGb: WS.freeGb, minFreeGb: +CFG.worldFreeGb || 4, err: WS.err, cut: WS.cut || 0, airports: { days: AS.stats.days, counted: AS.stats.counted, written: AS.stats.written, err: AS.stats.err } };
}
// (a day of the last worldDays the world log has no file of - or one an older build made - and could read now)
function worldWants(d, nowS) {
  const nw = +CFG.worldDays || 0;
  if (!nw || dayStart(d) < nowS - (nw + 1) * 86400 || dayStart(d) + 86400 + 1800 > nowS || WORLD.has(d, W.WORLD_V) || archDays.get(d) === false) return false;
  return Date.now() - (worldTried.get(d) || 0) >= 3600e3 && worldRoom();
}
// The next day's work, newest first: { d, index: false } a day not read yet (read whole, its index made as it goes - and its
// world log, world: true), { d, index: true } a day read before there were indexes (read again for its index alone), or
// { d, index: false, world: true, only: true } a day read before the world log (read again for it; its index too if it
// has none). null: nothing to do.
function archiveJob(nowS) {
  const n = +CFG.archiveDays || 0, N = Math.max(n, +CFG.worldDays || 0);
  for (let k = 1; k <= N; k++) {
    const d = dayOf(nowS - k * 86400);
    if (dayStart(d) + 86400 + 1800 > nowS || archRunning.has(d)) continue;
    const w = worldWants(d, nowS);
    if (k <= n && !archDays.has(d)) { if (Date.now() - (archTried.get(d) || 0) >= 3600e3) return { d, index: false, world: w }; continue; }
    if (w) return { d, index: false, world: true, only: true };
    if (k <= n && archDays.get(d) === true && !archIdx.has(d) && Date.now() - (idxTried.get(d) || 0) >= 3600e3) return { d, index: true };
  }
  return null;
}
// The server first. Reading a day's archive is hours of work on a small machine (3.8 GB, tens of thousands of traces);
// two at a time on the 1 GB VM ran it into swap, and /status took longer than browsers wait - they took the monitor for
// gone (no logs, no live figures). The archive waits while the server is slow to answer (its event loop late) or the
// machine is short of memory - a minute at most at a time.
let loopLag = 0, loopAt = Date.now(), memAt = 0, memFree = Infinity;
const lagRing = [];   // (1.1.3) the last minute's lags, one every half second - /status loop, the console's "lag"
let lagWorst = { ms: 0, at: 0 };   // (1.2.8: the longest the server stood still since it started, and when)
// (1.3.1) what the main thread is busy with, and what ran each time it stood still a second or more (prof.cjs)
const PROF = createProf({ log: (...a) => log('prof', ...a) });
setInterval(() => { const t = Date.now(); loopLag = Math.max(0, t - loopAt - 500); loopAt = t; lagRing.push(loopLag); if (lagRing.length > 120) lagRing.shift(); if (loopLag > lagWorst.ms) lagWorst = { ms: loopLag, at: t }; if (loopLag >= 1000) PROF.stall(t, loopLag); }, 500).unref();
// (1.2.8) The heap and the garbage collector's last minute - a heap near its limit has the collector running for seconds at
// a time, the server answering nothing meanwhile (the 1 GB VM's 700 MB limit on the 24 GB A1: stalls of minutes)
const V8 = require('v8');
let gcRing = [];
try { const { PerformanceObserver } = require('perf_hooks'); new PerformanceObserver(l => { for (const e of l.getEntries()) gcRing.push([Date.now(), e.duration]); if (gcRing.length > 20000) gcRing = gcRing.slice(-10000); }).observe({ entryTypes: ['gc'] }); } catch (e) { /* no observer: no figures */ }
function heapStats() {
  const cut = Date.now() - 60000; gcRing = gcRing.filter(x => x[0] >= cut);
  let ms = 0, max = 0; for (const x of gcRing) { ms += x[1]; if (x[1] > max) max = x[1]; }
  let h = {}; try { h = V8.getHeapStatistics(); } catch (e) { h = {}; }
  return { heapMb: Math.round((h.used_heap_size || 0) / 1048576), heapLimitMb: Math.round((h.heap_size_limit || 0) / 1048576), gcMsLastMin: Math.round(ms), gcMaxMs: Math.round(max), gcs: gcRing.length, worstMs: lagWorst.ms, worstAt: lagWorst.at };
}
function lagStats() { const a = lagRing.slice().sort((x, y) => x - y); return { nowMs: loopLag, maxMs: a.length ? a[a.length - 1] : 0, p95Ms: a.length ? a[Math.floor(a.length * 0.95)] : 0, avgMs: a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : 0, over200: a.filter(x => x > 200).length, samples: a.length }; }
// (memory the machine can still give: Linux's MemAvailable - os.freemem() leaves out the page cache under Node 18, and
// on the 1 GB VM that is nearly always "short")
function memAvail() {
  if (Date.now() - memAt < 1000) return memFree; memAt = Date.now();
  try { const m = /MemAvailable:\s+(\d+) kB/.exec(fs.readFileSync('/proc/meminfo', 'utf8')); memFree = m ? +m[1] * 1024 : require('os').freemem(); } catch (e) { memFree = require('os').freemem(); }
  return memFree;
}
async function archBreath(wait, st) {
  wait = wait || sleep; st = st || {};
  for (let i = 0; i < 120; i++) {
    const lag = 'lag' in st ? st.lag : loopLag, free = 'free' in st ? st.free : memAvail();
    if (lag < 200 && free > (+CFG.archiveFreeMb || 120) * 1048576) return i;
    AR.waits = (AR.waits || 0) + 1; await wait(500);
  }
  return 120;
}
// One day's archive: every blocked aircraft in it, every aircraft it flags LADD (blocked from now on) and every military
// one (its log kept here; not followed live)
async function archiveDay(d, io, world) {
  archRunning.add(d); AR.running = [...archRunning].join(', '); const nowS = Date.now() / 1000, rows = [];
  // (the world log of the day built in the same read - every aircraft's trace read, not only the blocked ones')
  const wb = (world === undefined ? worldWants(d, nowS) : world) ? WORLD.writer(d) : null; let taken = 0, wDone = false;
  if (wb) wb.aps = AS.acc();
  try {
    const st = await ARCH.importDay(d, (hex, hd) => !!wb || blocked.has(hex) || (hd.flags & 9) !== 0, async (hex, j) => {
      if (wb) await worldAdd(wb, hex, j, d, io);
      if (!(blocked.has(hex) || ((j.dbFlags || 0) & 9) !== 0)) return;
      taken++;
      // (an aircraft the archive flags LADD that the monitor did not know: blocked from now on - its days come from here)
      if (blocked.has(hex) || (j.dbFlags & 8)) { if (!blocked.has(hex)) backDone.add(hex); markBlocked(hex, { reg: j.r || '', type: j.t || '' }, nowS); }
      try { await histDay(hex, d, { state: 'ok', j }, { state: 'later' }, rows); histStats.fromArchive++; AR.taken++; } catch (e) { log('archive day', hex, d, String(e)); }
      // (the server answers meanwhile; a test's own network: its own pace)
      await (!io ? archBreath() : io.breath ? io.breath() : new Promise(r => setImmediate(r)));
    }, Object.assign({ index: true }, io || { get: ARCH.netGet, open: ARCH.netOpen, pace: () => archBreath() }));
    if (wb) st.taken = taken;   // (the blocked aircraft's, as before - every trace was read for the world log)
    // (not out a week after the day: none of it will be - noted, and the day read the old way)
    if (!st.published) { archTried.set(d, Date.now()); if (nowS > dayStart(d) + 8 * 86400) archNote(d, { at: Date.now(), published: false, pv: 2 }); return st; }
    if (st.index) { try { idxWrite(d, st.index); } catch (e) { log('archive index', d, String(e)); } st.indexed = st.index.list.length; delete st.index; }
    if (wb) { try { worldFinish(wb, d, st); wDone = true; } catch (e) { worldErr(d, e); } }
    if (rows.length) learnWrite(slashDay(d), rows);
    // (its tracks written and let go - the days read one after another would otherwise sit in memory ten at a time)
    try { tracks.save(); tracks.release(d); } catch (e) { log('archive tracks', d, String(e)); }
    archNote(d, Object.assign({ at: Date.now() }, st));
    AR.days++; AR.last = Object.assign({ day: d }, st);
    log('archive', d, '-', st.taken, 'aircraft of', st.traces, 'traces,', Math.round(st.ms / 1000), 's');
    return st;
  } finally { if (wb && !wDone) wb.abort(); archRunning.delete(d); AR.running = [...archRunning].join(', '); }
}
// One aircraft's day for the world log: its trace through the engine as a day's log is built (histDay - without its
// earlier flights: the day is built alone), its flights kept. The server answers meanwhile: the work is let go of every
// 30 ms
let worldYield = 0;
const worldCtx = { visits: new Map(), base: 0 };
// (a trace the engine cannot read is left out of the day - not in it as "no flights": /hist then says nothing of that day
// for it. A write that fails - the disk full - gives the day up: never a day kept with aircraft missing from it)
async function worldAdd(wb, hex, j, d, io) {
  if (wb.failed) return;
  let sums = null, cat = '', reg = String(j.r || '').toUpperCase();
  try {
    const pts = E.parseTrace(j), info = { hex, type: String(j.t || '').toUpperCase(), reg: csReg(String(j.r || '').toUpperCase(), pts, hex), mil: !!(j.dbFlags & 1), cat: (pts.find(p => p.cat) || {}).cat || '' };
    cat = info.cat; reg = info.reg;
    const cls = E.classify(info), opt = { heli: cls === 'heli', patrol: cls === 'fighter' || cls === 'milheavy', cls, type: info.type, rangeKm: E.typeRangeKm(info), dataEnd: Math.min(Date.now() / 1000, dayStart(d) + 86400) };
    const raws = pts.length ? E.legsFromPoints(pts, opt) : [];
    sums = raws.map(l => E.summarizeLeg(l, { visits: worldCtx.visits, base: worldCtx.base, mil: info.mil, grp: E.groupOf(cls), cls, type: info.type }));
    // (1.0.2) every airport's take-offs and landings of the day, and the runway each used (apstats.cjs)
    if (wb.aps) for (let i = 0; i < sums.length; i++) { const r = {}; legRunways(Object.assign(r, { from: sums[i].from, to: sums[i].to }), raws[i]); wb.aps.add(sums[i], r.rwyOff || null, r.rwyOn || null); }
  } catch (e) { WS.bad++; }
  if (sums) { try { wb.add(hex, sums, [String(j.t || '').toUpperCase(), reg, j.dbFlags | 0, cat]); } catch (e) { wb.failed = e; } }
  if (Date.now() - worldYield > 30) { await (io && io.breath ? io.breath() : new Promise(r => setImmediate(r))); worldYield = Date.now(); }
}
function worldFinish(wb, d, st) {
  if (wb.failed) throw wb.failed;
  const t0 = Date.now(), h = wb.finish();
  if (wb.aps) { try { AS.write(d, wb.aps, true); } catch (e) { log('airport counts', d, String(e.message || e)); } }
  WS.days++; WS.aircraft = h.n; WS.legs = h.legs; WS.ms = (st && st.ms || 0) + Date.now() - t0; WS.last = Object.assign({ day: d }, WORLD.stats.last); WS.err = ''; worldTried.delete(d);
  log('world log', d, '-', h.n, 'aircraft,', h.legs, 'flights,', WORLD.stats.last && WORLD.stats.last.mb, 'MB');
}
function worldErr(d, e) { WS.err = String(e && e.message || e).slice(0, 120); worldTried.set(d, Date.now()); log('world log', d, WS.err); }
// A day read before the world log: read again for it - every aircraft's trace - and for its index if it has none; the
// blocked aircraft's days are not built again
async function worldDay(d, io) {
  archRunning.add(d); AR.running = [...archRunning].join(', '); WS.running = d;
  const nowS = Date.now() / 1000, wb = WORLD.writer(d), needIdx = !archIdx.has(d); let done = false;
  try {
    const st = await ARCH.importDay(d, () => true, async (hex, j) => { await worldAdd(wb, hex, j, d, io); }, Object.assign({ index: needIdx }, io || { get: ARCH.netGet, open: ARCH.netOpen, pace: () => archBreath() }));
    if (!st.published) { worldTried.set(d, Date.now()); if (nowS > dayStart(d) + 8 * 86400 && !archDays.has(d)) archNote(d, { at: Date.now(), published: false, pv: 2 }); return st; }
    if (st.index) { try { idxWrite(d, st.index); } catch (e) { log('archive index', d, String(e)); } st.indexed = st.index.list.length; delete st.index; }
    worldFinish(wb, d, st); done = true;
    return Object.assign({}, st, { world: WORLD.days.get(d) && WORLD.days.get(d).n });
  } finally { if (!done) wb.abort(); archRunning.delete(d); AR.running = [...archRunning].join(', '); WS.running = ''; }
}
// A day read before there were indexes: its archive read again for the index alone - no file read, nothing taken
async function indexDay(d, io) {
  archRunning.add(d); AR.running = [...archRunning].join(', ');
  try {
    const st = await ARCH.importDay(d, () => false, async () => {}, Object.assign({ indexOnly: true }, io || { get: ARCH.netGet, open: ARCH.netOpen, pace: () => archBreath() }));
    if (!st.published || !st.index) { idxTried.set(d, Date.now()); return st; }
    idxWrite(d, st.index); AR.indexed = (AR.indexed || 0) + 1;
    log('archive index', d, '-', st.index.list.length, 'aircraft,', Math.round(st.ms / 1000), 's');
    const out = Object.assign({}, st, { indexed: st.index.list.length }); delete out.index; return out;
  } finally { archRunning.delete(d); AR.running = [...archRunning].join(', '); }
}
// (archiveJobs days read at once - one: on the 1 GB VM two ran it into swap)
const asTried = new Set();
async function archiveLoop() {
  for (;;) {
    const j = archiveJob(Date.now() / 1000);
    if (j) {
      try { await (j.index ? indexDay(j.d) : j.only ? worldDay(j.d) : archiveDay(j.d, null, j.world)); }
      catch (e) { AR.err = String(e && e.message || e).slice(0, 120); AR.errAt = Date.now(); (j.index ? idxTried : j.only ? worldTried : archTried).set(j.d, Date.now()); if (j.world) worldTried.set(j.d, Date.now()); log('archive', j.d, AR.err); }
    }
    // (1.0.2) nothing to read: a world day built before every airport's movements were counted, counted from its file -
    // the newest first, one at a time (its runways not: the tracks are not kept)
    const c = j ? null : [...WORLD.days.keys()].sort().reverse().find(d => !AS.has(d) && !archRunning.has(d) && !asTried.has(d));
    if (c) {
      try { const t0 = Date.now(), n = await AS.countWorld(WORLD, c, () => archBreath()); log('airport counts', c, '-', n, 'airports,', Math.round((Date.now() - t0) / 1000), 's'); }
      catch (e) { asTried.add(c); AS.stats.err = String(e && e.message || e).slice(0, 120); log('airport counts', c, AS.stats.err); }
    }
    await sleep(j || c ? 2000 : 10 * 60000);
  }
}
// One aircraft's file of a day as adsb.lol published it in that day's archive - fetched alone, a range of the part it is
// in, from GitHub (no verification page in front of it) - for browsers the networks' own sites wall. In the file's own
// form (gzipped JSON, sent as such). 404: not in that day's archive (adsb.lol heard nothing of it that day); 409: no index
// of that day here yet - the browser asks adsb.lol's site. Four fetched at a time.
const arcQ = { busy: 0, wait: [] }, ARC = { served: 0, none: 0, noidx: 0, err: 0, lastErr: '' };
let arcRange = (url, from, to) => ARCH.netRange(url, from, to);
async function archTrace(hex, day) {
  hex = String(hex || '').toLowerCase(); day = String(day || '').replace(/\//g, '-');
  if (!/^[0-9a-f]{6}$/.test(hex) || !/^\d{4}-\d\d-\d\d$/.test(day)) return { _bin: 1, status: 400, body: '' };
  // (a day adsb.lol never published - 6 May 2026, its outage: no one's file of that day anywhere; said so - not "no index
  // yet", which sent browsers to sites that wall them, and their logs said "not read yet" for good)
  if (archDays.get(day) === false) { ARC.none++; return { _bin: 1, status: 404, body: '{"none":1,"unpub":1}', type: 'application/json' }; }
  const f = idxLookup(day, parseInt(hex, 16));
  if (f === undefined) { ARC.noidx++; return { _bin: 1, status: 409, body: '{"noindex":1}', type: 'application/json' }; }
  // (said in the answer: a monitor from before 1.0 answers 404 for a path it does not know - never "no flights")
  if (f === null) { ARC.none++; return { _bin: 1, status: 404, body: '{"none":1}', type: 'application/json' }; }
  if (arcQ.busy >= 4) { if (arcQ.wait.length > 300) return { _bin: 1, status: 503, body: '' }; await new Promise(r => arcQ.wait.push(r)); }
  arcQ.busy++;
  try {
    const bufs = []; for (const r of ARCH.rangesOf(f.parts, f.at, f.size)) bufs.push(await arcRange(r.url, r.from, r.to));
    const b = Buffer.concat(bufs); ARC.served++;
    return { _bin: 1, status: 200, body: b, type: 'application/json', gz: b[0] === 0x1f && b[1] === 0x8b };
  } catch (e) { ARC.err++; ARC.lastErr = String(e && e.message || e).slice(0, 120); return { _bin: 1, status: 502, body: '' }; }
  finally { arcQ.busy--; const n = arcQ.wait.shift(); if (n) n(); }
}
const nextHist = () => { const n = Date.now(), i = histQ.findIndex(j => j.at <= n); return i < 0 ? null : histQ.splice(i, 1)[0]; };
// What the userscript gets for an aircraft: the days rebuilt here, and the days it was watched throughout and not heard
// in the air (no flights - nothing to fetch); a day still to be rebuilt, or that could not be, is not among them. An
// aircraft of the FAA's list counts as watched by that list only while it is seen on it (with the flag) - within two weeks
// of the day: one whose owner has left the programme is on no list, and its days are not claimed)
const LAD_SPAN = 14 * 86400
// (1.3.2) What a past day's files say of an aircraft - whether it is in adsb.lol's archive of the day, and its line of the
// world log - kept once looked up: a past day does not change, and the same aircraft is asked about again every quarter
// of an hour while it flies (central calculation's history of it) and by every browser that opens it. Each asking went
// through a year of days, two files opened, searched and closed for each: by the monitor's own count a sixth of all its
// time. Kept as the file has it (a line of text, read into flights when used), for the 3,000 aircraft asked about last
// and 300 MB at most; a day built again (its file's own time) or indexed since is looked up afresh.
const dayMemo = new Map(); let dayMemoChars = 0;
const DM = { hits: 0, misses: 0 };
function dayLook(d, hex, hexNum) {
  let m = dayMemo.get(hex);
  if (m) { dayMemo.delete(hex); dayMemo.set(hex, m); } else { m = new Map(); dayMemo.set(hex, m); }
  const wh = WORLD.days.get(d), stamp = wh ? wh.at || 1 : 0, e = m.get(d);
  if (e && e[2] === stamp && !(e[0] === undefined && archIdx.has(d))) { DM.hits++; return e; }
  DM.misses++;
  let ix; try { const r = idxLookup(d, hexNum); ix = r === null ? null : r === undefined ? undefined : true; } catch (err) { return [undefined, undefined, -1]; }
  let raw;
  if (ix !== null && wh) { try { raw = WORLD.lookupRaw(d, hex); } catch (err) { return [ix, undefined, -1]; } }
  const n = [ix, raw, stamp];
  if (e && typeof e[1] === 'string') dayMemoChars -= e[1].length;
  m.set(d, n); if (typeof raw === 'string') dayMemoChars += raw.length;
  while ((dayMemo.size > 3000 || dayMemoChars > 300e6) && dayMemo.size > 1) {
    const k = dayMemo.keys().next().value, old = dayMemo.get(k); dayMemo.delete(k);
    for (const v of old.values()) if (typeof v[1] === 'string') dayMemoChars -= v[1].length;
  }
  return n;
}
// (since: 'YYYY-MM-DD' - the world log's days from it on only: a browser asks for the days it has not got)
function histOf(hex, since) {
  const b = blocked.get(hex), own = fs.existsSync(histFile(hex)), h = own ? histRead(hex) : { days: {}, legs: [] }, days = {};
  for (const [d, n] of Object.entries(h.days)) if (n >= 0) days[d] = n;
  if (b) for (const d of Object.keys(watch)) {
    const hd = slashDay(d); if (hd in h.days || d > closed || dayStart(d) < b.at) continue;
    if (histPend.has(hex + '|' + d) || (flew.get(d) && flew.get(d).has(hex))) continue;
    if (b.faa ? (b.lad || 0) >= dayStart(d) - LAD_SPAN && watchedAll(d, 'ladd') : watchedAll(d, 'hex')) days[hd] = 0;
  }
  // (a day adsb.lol's archive has been read for, the aircraft not in it: adsb.lol heard nothing of it that day - no flights,
  // as adsb.lol knows it; served as that - lo, adsb.lol alone - like the days built from the archive: a browser that can
  // read airplanes.live adds it)
  const lo = new Set(Object.keys(h.lo || {})), nA = +CFG.archiveDays || 0, nowS = Date.now() / 1000;
  const served = h.legs.filter(l => days[l.day] > 0);
  // (1.0.1) the days of adsb.lol's archive this aircraft's own log has not (any aircraft's; a blocked one's day read before it
  // was known to be blocked): not in the day's index - adsb.lol heard nothing of it that day, no flights; in it, and the
  // world log has the day - its flights from there. Both from adsb.lol's file alone (lo). A day neither says, of an
  // aircraft the archive's read takes (it has a log here: blocked, LADD, military), read before there were indexes: none,
  // as before. Anything else is left out - the browser reads it as before - and so is what 1.5 s of lookups did not reach
  // (no since - a browser before 1.0.1: the days the archive covers, as before)
  const t0 = Date.now(), sinceD = since ? String(since).replace(/\//g, '-') : dayOf(nowS - (Math.max(nA, 1) + 1) * 86400), hexNum = parseInt(hex, 16);
  const arch = d => archDays.get(d) === true && dayStart(d) >= nowS - (nA + 1) * 86400;
  const dset = new Set(WORLD.days.keys()); if (nA) for (const [d, ok] of archDays) if (ok) dset.add(d);
  for (const d of [...dset].sort().reverse()) {
    const hd = slashDay(d); if (d < sinceD || h.days[hd] >= 0 || hd in days) continue;
    if (Date.now() - t0 > 1500) { WS.cut = (WS.cut || 0) + 1; break; }
    const dl = dayLook(d, hex, hexNum), ix = dl[0];
    if (ix === null) { days[hd] = 0; lo.add(hd); continue; }
    let wl; if (typeof dl[1] === 'string') { try { wl = WORLD.decode(dl[1], d); } catch (e) { wl = undefined; } } else wl = dl[1];
    // (in the day's index, not in the world log: its file would not read - not known, not "no flights")
    if (wl === null && ix) wl = undefined;
    if (wl !== undefined) { days[hd] = wl ? wl.length : 0; lo.add(hd); for (const l of wl || []) served.push(Object.assign(l, { src: 'world', lx: ['', '', ''] })); continue; }
    if (ix === undefined && (own || b) && nA && arch(d)) { days[hd] = 0; lo.add(hd); }
  }
  // (1.0.1) and the flights heard here live that a day's files do not have - N811MK's Trenton - Valencia of 15 Oct: adsb.lol's
  // archive has it parked at Trenton that evening and nothing of it the next day; the monitor heard it take off and land
  for (const l of liveExtra(hex, served, days)) { days[l.day] = (days[l.day] || 0) + 1; served.push(l); }
  // (1.0.2) blk: held here as blocked - 2 when FR24 has been seen hiding it (identified here) or it is on the FAA's list
  // now, 1 otherwise (known as blocked once - the userscript's word, the archive's LADD flag): a browser that FR24 lists no
  // flights of the aircraft to takes it as blocked on this (M-PORT, whose six-day proof read adsb.lol, which walls browsers)
  const blk = b ? (b.faa || b.fr ? 2 : 1) : 0;
  // (1.3.8: ends not heard here that OpenSky heard - its flights of those days, where asked for)
  const servedOut = OSE.fill(hex, served);
  return { hex, days, legs: servedOut, part: Object.keys(h.part || {}).filter(d => days[d] > 0), lo: [...lo].filter(d => d in days && !(h.part && h.part[d])), fr: Object.fromEntries(Object.entries(h.fr || {}).filter(([d]) => days[d] > 0)), blk };
}
// The flights of the monitor's live log (heard from the lists it polls) on the days served, that no flight of those days
// covers - most of their time not within one (pieces of a flight cut at midnight count together). In the days' form, the
// day of the take-off; marked live (the userscript keeps them when it reads such a day again itself)
function liveExtra(hex, served, days) {
  const m = legs.get(hex); if (!m) return [];
  const out = [];
  for (const l of m.values()) {
    if (l.open || !(l.from || l.to) || !(l.tEnd > l.tStart)) continue;
    const hd = slashDay(dayOf(l.tStart)); if (!(hd in days)) continue;
    const over = served.filter(s => s.tStart < l.tEnd && s.tEnd > l.tStart);
    if (over.length && Math.min(...over.map(s => s.tStart)) <= l.tStart + 900 && Math.max(...over.map(s => s.tEnd)) >= l.tEnd - 900) continue;
    if (out.some(o => o.tStart < l.tEnd && o.tEnd > l.tStart)) continue;
    const o = { day: hd, src: 'live', lx: ['', '', ''] };
    for (const k of ['tStart', 'tEnd', 'tOff', 'tOn', 'tOffEst', 'tOnEst', 'from', 'to', 'cs', 'ended', 'how', 'startedOnGround', 'startLat', 'startLon', 'startAlt', 'startTrk', 'endLat', 'endLon', 'endAlt', 'endTrk', 'endGs', 'startGs', 'maxAlt', 'pathKm', 'endRules', 'rwyOff', 'rwyOn']) if (l[k] != null) o[k] = l[k];
    out.push(o); histStats.live++;
  }
  return out;
}
// An aircraft's whole log as the userscript shows it: the days rebuilt here (adsb.lol's archive, what was heard here) and
// the flights of the live log since, stitched and chained (engine stitchLegs / chainLegs) - the flight-number page's flights
function logOf(hex) {
  const h = histOf(hex), m = legs.get(hex);
  // (the live log's flights of the days not served: today's, and those of days not rebuilt yet)
  const later = m ? [...m.values()].filter(l => !(slashDay(dayOf(l.tStart)) in h.days)) : [];
  const b = blocked.get(hex), x = ac.get(hex), type = String(((x && x.meta) || {}).type || (b && b.type) || '').toUpperCase();
  return E.chainLegs(E.stitchLegs(h.legs.concat(later).map(l => Object.assign({}, l))), type ? { cls: E.classify({ type }), type } : null);
}

// An aircraft's positions heard here over the last 26 hours - its track as kept (a point a minute in the air, the moments
// it took off and landed) and the flight now in full - in adsb.lol's trace format: today's flights for a browser that the
// networks' own files are walled from (null: nothing heard)
function traceOf(hex, nowS) {
  const from = nowS - 26 * 3600, x = ac.get(hex), live0 = x && x.rows.length ? x.rows[0][0] : Infinity, out = [];
  for (const d of [dayOf(nowS - 86400), dayOf(nowS)]) for (const p of tracks.of(hex, d)) if (p[0] >= from && p[0] < live0) out.push([p[0], p[1], p[2], p[4] ? 'ground' : p[3], null, null, 0, null, null, null, null]);
  out.sort((a, b) => a[0] - b[0]);
  if (x) for (const r of x.rows) if (r[0] >= from) out.push(r);
  if (!out.length) return null;
  const m = (x && x.meta) || {}, b = blocked.get(hex) || {};
  return { icao: hex, r: m.reg || b.reg || '', t: m.type || b.type || '', dbFlags: (b.faa ? 8 : 0) | (m.mil ? 1 : 0), timestamp: 0, trace: out, src: 'monitor' };
}

// ---- what a blocked aircraft flew while the monitor did not hear it: adsb.lol's traces of those days - today's for a
// flight under way when first heard (its take-off), the three days before for one it has just learned of (M-ARNZ's
// Barrow shuttles of the week, T7-MUSIC into Toulouse), and every day the monitor was off. Three files at a time.
const backQ = [], backDone = new Set();
function wantBackfill(hex, nowS) {
  if (backDone.has(hex)) return; backDone.add(hex);
  const m = legs.get(hex), have = m && [...m.values()].some(l => nowS - l.tEnd < 3 * 86400);
  backQ.push({ hex, days: have ? [dayOf(nowS)] : [3, 2, 1, 0].map(k => dayOf(nowS - k * 86400)) });
}
// (aircraft the userscript has identified - parked now, transponder off, so never heard here: known from now on)
// (allow: how many aircraft not yet followed may be added - a stranger's browser on a public monitor is held to a budget)
function seed(hexes, front, nowS, allow) {
  let n = 0;
  for (const h of hexes) {
    const hex = String(h).toLowerCase(); if (!/^[0-9a-f]{6}$/.test(hex)) continue;
    if (!blocked.has(hex) && allow && !allow()) continue;
    const had = backDone.has(hex); markBlocked(hex, null, nowS);
    if (had) continue;
    wantBackfill(hex, nowS); n++;
    if (front) backQ.unshift(backQ.pop());
  }
  return n;
}
// (after a time off - the monitor stopped overnight - every blocked aircraft's days since, the most recently heard
// first)
function gapFill(from, nowS) {
  const days = []; for (let t = Math.max(from, nowS - 3 * 86400); dayOf(t) <= dayOf(nowS); t += 86400) days.push(dayOf(t));
  if (!days.includes(dayOf(nowS))) days.push(dayOf(nowS));
  const list = [...blocked].sort((a, b) => b[1].heard - a[1].heard);
  for (const [hex] of list) { if (backDone.has(hex)) continue; backDone.add(hex); backQ.push({ hex, days: days.slice() }); }
  log('time off since', new Date(from * 1000).toISOString().slice(0, 16), '-', list.length, 'blocked aircraft,', days.length, 'days each');
}
async function backfillOne({ hex, days }) {
  const rows = [], today = dayOf(Date.now() / 1000);
  for (const d of days) {
    const url = `https://adsb.lol/${d === today ? 'data' : 'globe_history/' + slashDay(d)}/traces/${hex.slice(-2)}/trace_full_${hex}.json`;
    // (a verification page: nothing of adsb.lol's for now - its finished days come from the archives)
    const r = await traceGet(url, hex);
    if (r.state === 'rate' || (r.state === 'paused' && r.why === 'rate')) { backQ.unshift({ hex, days: days.slice(days.indexOf(d)) }); await sleep(60000); return; }
    const j = r.state === 'ok' ? r.j : null, none = r.state === 'none';
    if (j && Array.isArray(j.trace)) {
      for (const p of j.trace) rows.push([j.timestamp + p[0]].concat(p.slice(1, 11)));
      if (j.dbFlags & 8 || isBlocked(hex)) markBlocked(hex, { reg: j.r, type: j.t }, Date.now() / 1000);
      if (j.r || j.t) { const x0 = ac.get(hex) || ac.set(hex, { meta: {}, rows: [], last: 0, first: Date.now() / 1000, dirty: false }).get(hex); if (j.r && !x0.meta.reg) x0.meta.reg = csReg(String(j.r).toUpperCase(), E.parseTrace(j), hex); if (j.t && !x0.meta.type) x0.meta.type = j.t; if (j.dbFlags & 1) x0.meta.mil = true; }
    }
    // (a past day: its flight log as the userscript would build it, from this same file and airplanes.live's - and a day
    // neither has a file for, well after it ended, a day without flights; today: in the air today, so rebuilt once the
    // day is over)
    if (isBlocked(hex)) {
      if (d !== today && ((j && Array.isArray(j.trace)) || (none && Date.now() / 1000 > dayStart(d) + 86400 + 6 * 3600))) {
        const apl = await apliveTrace(hex, d);
        try { await histDay(hex, d, j && Array.isArray(j.trace) ? { state: 'ok', j } : { state: 'none' }, apl); } catch (e) { log('history day', hex, d, String(e)); }
      }
      else if (d === today && j && Array.isArray(j.trace) && j.trace.some(p => p[3] !== 'ground' && p[3] != null)) flewAdd(hex, d);
    }
    await sleep(1000);
  }
  let x = ac.get(hex);
  if (!rows.length) { if (x && !x.rows.length) ac.delete(hex); return; }
  if (!x) ac.set(hex, x = { meta: {}, rows: [], last: 0, first: Date.now() / 1000, dirty: false });
  rows.sort((a, b) => a[0] - b[0]);
  const before = rows.filter(r => r[0] < x.first - 5);
  if (!before.length) return;
  // (the flights kept of those hours give way to the ones rebuilt from the whole of them)
  const lo = before[0][0], hi = before[before.length - 1][0], m = legs.get(hex);
  if (m) for (const [k, l] of m) if ((l.tOff || l.tStart) >= lo && (l.tEnd || l.tStart) <= hi + 600 && !l.open) { m.delete(k); dirtyDays.add(dayOf(l.tOff || l.tStart)); }
  // (no position heard live: the trace's last one is its last heard - a flight still under way stays open)
  if (!x.rows.length) x.last = Math.max(x.last, hi);
  if (isBlocked(hex)) tracks.put(hex, before);
  x.rows = before.concat(x.rows); x.first = before[0][0]; x.dirty = true;
  buildLegs(hex, Date.now() / 1000);
}
// (the live lists come first: while adsb.lol is pausing the monitor, or the LADD list is more than three rounds behind,
// the workers wait - after a restart thousands of day files are to be read, and adsb.lol seems to limit an address's
// history files and API requests together. Never more than ten minutes on end: an API down for hours does not hold up
// the day logs, which come from the history files)
const backWaits = { n: 0, since: 0 };
const liveBusy = () => { const n = Date.now(); return n < (pause['api.adsb.lol'] || 0) || n < (pause['adsb.lol'] || 0) || (!!lastOk.ladd && n - lastOk.ladd > 3 * CFG.laddEvery * 1000 + 5000); };
// (the workers: aircraft to catch up on first, then the finished days to rebuild)
async function backfillLoop() {
  for (;;) {
    if (liveBusy() && !(backWaits.since && Date.now() - backWaits.since > 600000)) { if (!backWaits.since) backWaits.since = Date.now(); backWaits.n++; await sleep(5000); continue; }
    backWaits.since = 0;
    const job = backQ.shift();
    if (job) { await backfillOne(job).catch(e => log('backfill', job.hex, String(e))); continue; }
    const hj = nextHist();
    if (hj) { await histOne(hj).catch(e => { histPend.delete(hj.hex + '|' + hj.day); try { histUnknown(hj.hex, hj.day); } catch (e2) { /* disk */ } log('history', hj.hex, hj.day, String(e)); }); await sleep(1000); }
    else await sleep(5000);
  }
}

// ---- storage: a file per day of flights ---------------------------------------------------------------------------
const KEEP_LADD = 90 * 86400, KEEP_OTHER = 4 * 86400;
// (a day all of whose flights are held in memory is written from memory; an older one - partly let go from memory - has
// its file's blocked flights kept and those in memory put over them: the store on disk only ever grows)
// (1.3.1) The flights held are gone through once, not once for every changed day (690,000 flights and a day's name made
// for each, for each day: seconds in which the server answered nothing - after a rebuild of many days, a minute), and a
// day's name is made once a day, not once a flight. The days to write are taken off the list first: one changed again
// while they are written is written again the next time.
const dayNames = new Map(), dayNum = t => Math.floor(t / 86400);
function saveDay(d, out) {
  const memFrom = Date.now() / 1000 - KEEP_LADD;
  const f = path.join(STORE, 'legs-' + d + '.json'), tmp = f + '.tmp';
  if (dayStart(d) < memFrom + 86400) {
    const have = new Set(out.map(l => l.hex + '|' + legKey(l)));
    let old = []; try { old = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { old = []; }
    for (const l of old) if (l && l.ladd && !have.has(l.hex + '|' + legKey(l))) out.push(l);
  }
  fs.writeFileSync(tmp, JSON.stringify(out)); fs.renameSync(tmp, f);
  diskDays.delete(d);
}
function saveTake() {
  fs.mkdirSync(STORE, { recursive: true });
  const days = [...dirtyDays]; dirtyDays.clear();
  const by = new Map(); for (const d of days) { const n = dayNum(dayStart(d)); dayNames.set(n, d); by.set(n, []); }
  return { days, by };
}
function saveWrite(job, from) {
  for (let i = from || 0; i < job.days.length; i++) {
    const d = job.days[i];
    try { saveDay(d, job.by.get(dayNum(dayStart(d))) || []); } catch (e) { for (let k = i; k < job.days.length; k++) dirtyDays.add(job.days[k]); throw e; }
  }
}
function save() {
  const job = saveTake(); if (!job.days.length) return;
  for (const m of legs.values()) for (const l of m.values()) { const b = job.by.get(dayNum(l.tOff || l.tStart)); if (b) b.push(l); }
  saveWrite(job, 0);
}
// (the same, a slice at a time: the server answers in between - the two-minute round)
const breathe = () => new Promise(r => setImmediate(r));
async function saveSlow() {
  const job = saveTake(); if (!job.days.length) return;
  let t = Date.now();
  try {
    for (const m of legs.values()) {
      for (const l of m.values()) { const b = job.by.get(dayNum(l.tOff || l.tStart)); if (b) b.push(l); }
      if (Date.now() - t >= 15) { await breathe(); t = Date.now(); }
    }
  } catch (e) { for (const d of job.days) dirtyDays.add(d); throw e; }
  for (let i = 0; i < job.days.length; i++) {
    const d = job.days[i];
    try { saveDay(d, job.by.get(dayNum(dayStart(d))) || []); } catch (e) { for (let k = i; k < job.days.length; k++) dirtyDays.add(job.days[k]); throw e; }
    await breathe();
  }
}
function loadStore(nowS) {
  if (!fs.existsSync(STORE)) return;
  for (const f of fs.readdirSync(STORE)) {
    const m = f.match(/^legs-(\d{4}-\d\d-\d\d)\.json$/); if (!m) continue;
    const age = nowS - Date.parse(m[1]) / 1000;
    if (age > KEEP_LADD + 86400) continue;            // (older days stay on disk for good - read when asked for: boardLegs)
    let list; try { list = JSON.parse(fs.readFileSync(path.join(STORE, f), 'utf8')); } catch (e) { continue; }
    for (const l of list) { if (!l.ladd && !isBlocked(l.hex) && age > KEEP_OTHER) continue; let mm = legs.get(l.hex); if (!mm) legs.set(l.hex, mm = new Map()); mm.set(legKey(l), l); }
  }
}
function prune(nowS) {
  for (const [hex, m] of legs) {
    const bl = isBlocked(hex);
    for (const [k, l] of m) {
      if (bl && !l.ladd) { l.ladd = true; dirtyDays.add(dayOf(l.tOff || l.tStart)); }
      if (nowS - (l.tEnd || l.tStart) > (l.ladd ? KEEP_LADD : KEEP_OTHER)) m.delete(k);
      else if (l.open && !ac.has(hex) && nowS - l.tEnd > 14 * 3600) { l.open = false; dirtyDays.add(dayOf(l.tOff || l.tStart)); }   // (never heard again)
    }
    if (!m.size) legs.delete(hex);
  }
  for (let i = userAreas.length - 1; i >= 0; i--) if (nowS - userAreas[i][3] > 3 * 86400) { userAreas.splice(i, 1); stateDirty = true; }
  // (aircraft not heard for 14 hours let go - their flights are kept; only a changed one was looked at before)
  for (const [hex, x] of ac) if (nowS - x.last > 14 * 3600 && !x.dirty) ac.delete(hex);
  for (const [hex, l] of live) if (nowS - l.t > CFG.liveMaxAge) live.delete(hex);
  const cut = dayOf(nowS - KEEP_LADD - 86400); for (const d of Object.keys(watch)) if (d < cut) delete watch[d];
}

// ---- polling (one request at a time, gently) -----------------------------------------------------------------------
const UA = { 'User-Agent': 'fr24-ladd-unblocker-monitor (personal use)', Accept: 'application/json' };
const pause = {};      // host -> until (answered 429: left alone a while - the API and the history files apart)
const hostOf = url => url.split('/')[2];
// (its requests to adsb.lol's API in one queue, 2 s apart - and never more than apiPerMin in any minute)
const gate = { q: [], busy: false, last: 0, sent: [] };
function apiGet(url) { return new Promise((res, rej) => { gate.q.push({ url, res, rej }); pumpGate(); }); }
async function pumpGate() {
  if (gate.busy) return; gate.busy = true;
  while (gate.q.length) {
    const j = gate.q.shift(); let wait = gate.last + 2000 - Date.now();
    while (gate.sent.length && Date.now() - gate.sent[0] > CFG.apiWindowMs) gate.sent.shift();
    if (gate.sent.length >= CFG.apiPerMin) wait = Math.max(wait, gate.sent[0] + CFG.apiWindowMs - Date.now() + 50);
    if (wait > 0) await sleep(wait);
    gate.last = Date.now(); gate.sent.push(gate.last);
    try { const r = await fetch(j.url, { headers: UA, signal: AbortSignal.timeout(20000) }); if (r.status === 429) pause[hostOf(j.url)] = Date.now() + 120000; j.res({ status: r.status, text: await r.text() }); } catch (e) { j.rej(e); }
  }
  gate.busy = false;
}
async function getJson(url, headers) {
  if (Date.now() < (pause[hostOf(url)] || 0)) throw new Error('paused');
  const api = /^https:\/\/api\.adsb\.lol\//.test(url);
  const r = api ? await apiGet(url) : await fetch(url, { headers: Object.assign({}, UA, headers || {}), signal: AbortSignal.timeout(20000) }).then(async x => ({ status: x.status, text: await x.text() }));
  if (r.status === 429) { pause[hostOf(url)] = Date.now() + 120000; throw new Error('HTTP 429'); }
  if (r.status < 200 || r.status >= 300) throw new Error('HTTP ' + r.status);
  return JSON.parse(r.text);
}
const stats = { since: Date.now(), polls: 0, fails: 0, lastErr: '', hexPolls: 0, backfilled: 0, listPolls: { ladd: 0, mil: 0, pia: 0, fi: 0, fiArea: 0, adsbx: 0, osky: 0, tat: 0 } };
// (readsb answers: adsb.lol's "ac" and "now" in ms; adsb.fi's "aircraft", its "now" in ms or s)
const acOf = j => Array.isArray(j && j.ac) ? j.ac : Array.isArray(j && j.aircraft) ? j.aircraft : [];
const nowMsOf = j => { const n = +(j && j.now); return n > 1e12 ? n : n > 1e9 ? n * 1000 : Date.now(); };
async function pollOnce(url, kind, headers) {
  try {
    const j = await getJson(url, headers), nowS = nowMsOf(j) / 1000, list = acOf(j);
    for (const a of list) ingest(a, nowS);
    tel.add(list, nowS);
    if (kind === 'ladd') { lastLadd = { at: Date.now(), ac: list }; laddNow = new Set(list.map(a => String(a.hex || '').toLowerCase().replace(/^~/, ''))); noteWatch('ladd', Date.now() / 1000); }
    lastOk[kind] = Date.now();
    if (kind === 'hex') stats.hexPolls++; else stats.polls++;
    if (stats.listPolls[kind] != null) stats.listPolls[kind]++;
    return true;
  } catch (e) { if (!/paused/.test(String(e))) { stats.fails++; stats.lastErr = String(e.message || e); } return false; }
}
// ---- the backups, while adsb.lol rate-limits or fails ------------------------------------------------------------------
// adsb.fi (opendata, no key, 1 request a second): its military list and its area query. ADS-B Exchange (its official API
// on RapidAPI - only with the user's own key, MON_ADSBX_KEY; a paid quota, so at most adsbxDaily requests a day): the
// same two, when adsb.fi fails too. OpenSky Network (anonymous: about 100 world-wide snapshots a day): every aircraft it
// hears, of which the blocked ones known here are kept - only while adsb.lol's LADD list has not answered for 3 minutes,
// at most every openskyEvery seconds. (airplanes.live's API needs its approval; ADSB One is gone; ADSBHub takes feeds but
// answers no queries: not used. TheAirTraffic: below - its map's whole-world file.)
const ADSBX_HOST = 'adsbexchange-com1.p.rapidapi.com';
let fiLast = 0; const adsbxUse = { day: '', n: 0 };
async function fiWait() { const w = fiLast + 1100 - Date.now(); fiLast = Math.max(Date.now(), fiLast + 1100); if (w > 0) await sleep(w); }
async function fiPoll(url, kind) { await fiWait(); return pollOnce(url, kind); }
async function adsbxPoll(path) {
  const d = dayOf(Date.now() / 1000); if (adsbxUse.day !== d) { adsbxUse.day = d; adsbxUse.n = 0; }
  if (!CFG.adsbxKey || adsbxUse.n >= CFG.adsbxDaily) return false;
  adsbxUse.n++;
  return pollOnce(`https://${ADSBX_HOST}${path}`, 'adsbx', { 'X-RapidAPI-Key': CFG.adsbxKey, 'X-RapidAPI-Host': ADSBX_HOST });
}
// (1.3.8) With the owner's OpenSky API client (MON_OPENSKY_CLIENT_ID / MON_OPENSKY_CLIENT_SECRET, opensky.cjs): as a
// registered user - 4,000 credits a day, a whole-world view 4 - asked on its own every openskyAuthEvery seconds (120: 2,880 a
// day), whatever adsb.lol does: the blocked aircraft it hears where adsb.lol does not (its own receivers) - their take-offs
// among them - into their tracks; a position older than one already kept is not taken (ingest)
const OS = createOpenSky({ fetch: (u, o) => fetch(u, o), clientId: process.env.MON_OPENSKY_CLIENT_ID, clientSecret: process.env.MON_OPENSKY_CLIENT_SECRET });
const OSK = { polls: 0, taken: 0, lastAt: 0 };
// (1.3.8) and the ends of the blocked aircraft's flights not heard here - from OpenSky's flights of the day before (opensky.cjs
// createOskyEnds): the days to ask for are the blocked aircraft's of yesterday and the day before whose flights heard here
// have an end missing or only guessed, those with most first; one request every half minute at most, 120 a day ("openskyFlightsDaily")
const OSE = createOskyEnds({ os: OS, byIcao: c => E.byIcao(c), perDay: +CFG.openskyFlightsDaily || 120 });
const OSE_FILE = () => path.join(STORE, 'opensky.json');
function oskyWants(nowS) {
  const out = [], weakEnd = e => !e || e.conf === 'near' || e.conf === 'chain';
  for (const k of [1, 2]) {
    const d = dayOf(nowS - k * 86400), s = flew.get(d); if (!s) continue;
    for (const hex of s) {
      const m = blocked.has(hex) ? legs.get(hex) : null; if (!m) continue;
      let n = 0; for (const l of m.values()) if (!l.open && dayOf(l.tStart) === d) n += (weakEnd(l.from) && !l.startedOnGround ? 1 : 0) + (weakEnd(l.to) ? 1 : 0);
      if (n) out.push({ hex, day: d, n });
    }
  }
  return out;
}
async function oskyEndsLoop() {
  let k = 0;
  for (;;) {
    try { if (k++ % 20 === 0) OSE.want(oskyWants(Date.now() / 1000)); await OSE.round(); } catch (e) { log('OpenSky flights', String(e && e.message || e)); }
    await sleep(30000);
  }
}
function oskySave() { try { if (!OSE.days.size && !OSE.asked.size) return; const f = OSE_FILE(); fs.writeFileSync(f + '.tmp', JSON.stringify(OSE.toJSON())); fs.renameSync(f + '.tmp', f); } catch (e) { log('OpenSky flights: not saved', String(e && e.message || e)); } }
async function pollOpenSky() {
  const host = 'opensky-network.org';
  if (Date.now() < (pause[host] || 0)) return false;
  try {
    let j;
    if (OS.on) {
      // (the client's own pauses: a kind out of credits; a token refused - its id or secret wrong - left alone half an hour)
      let a; try { a = await OS.get('/states/all'); } catch (e) { if (/token/i.test(String(e && e.message))) pause[host] = Date.now() + 1800e3; throw e; }
      if (!a) return false;
      if (a.status !== 200 || !a.json) throw new Error('OpenSky: no states');
      j = a.json;
    } else {
      const r = await fetch(`https://${host}/api/states/all`, { headers: UA, signal: AbortSignal.timeout(30000) });
      // (refused or out of credits: left alone six hours)
      if (r.status === 401 || r.status === 403 || r.status === 429) { pause[host] = Date.now() + 6 * 3600e3; throw new Error('OpenSky HTTP ' + r.status); }
      if (r.status !== 200) throw new Error('OpenSky HTTP ' + r.status);
      j = JSON.parse(await r.text());
    }
    const nowS = +j.time || Date.now() / 1000; let taken = 0;
    // (its state vectors: [icao24, callsign, country, time_position, last_contact, lon, lat, baro m, on_ground, velocity m/s,
    // track, vertical rate m/s, sensors, geo m, squawk, spi, source] - as readsb's units; the LADD flag is not OpenSky's to
    // give: an aircraft of the FAA list is marked so in the live list only, never as "seen with the flag")
    for (const v of Array.isArray(j.states) ? j.states : []) {
      const hex = String(v[0] || '').trim().toLowerCase(), b = blocked.get(hex);
      if (!b || v[5] == null || v[6] == null) continue;
      const fin = x => x != null && isFinite(x);
      ingest({ hex, flight: v[1] || '', r: b.reg || undefined, t: b.type || undefined, lat: v[6], lon: v[5], alt_baro: v[8] ? 'ground' : fin(v[7]) ? Math.round(v[7] * 3.28084) : undefined, alt_geom: fin(v[13]) ? Math.round(v[13] * 3.28084) : undefined, gs: fin(v[9]) ? Math.round(v[9] * 1.94384) : undefined, track: fin(v[10]) ? v[10] : undefined, baro_rate: fin(v[11]) ? Math.round(v[11] * 196.85) : undefined, squawk: v[14] || undefined, seen_pos: Math.max(0, nowS - (v[3] || nowS)) }, nowS);
      const l = live.get(hex); if (l && b.faa && l.a.dbFlags == null) l.a.dbFlags = 8;
      taken++;
    }
    lastOk.osky = Date.now(); stats.listPolls.osky++; stats.polls++; OSK.polls++; OSK.taken += taken; OSK.lastAt = Date.now();
    return true;
  } catch (e) { stats.fails++; stats.lastErr = String(e.message || e); return false; }
}
// ---- TheAirTraffic (globe.theairtraffic.com, 1.0.1): a community aggregator with feeders of its own - it heard N811MK
// further out over the Atlantic than adsb.lol did. No query API (its re-api refuses), but its map's whole-world file
// (/data/aircraft.json: every aircraft it hears, in readsb's format with the LADD flags, ~1 MB compressed) can be read.
// Once every tatEvery seconds, on its own (another host than adsb.lol's gate): its LADD, military, PIA and blocked
// aircraft taken in as the lists' are (positions, flights, the live list); every aircraft in it a candidate for naming
// FR24's blocked flights (ident's lookups: TC-MAA), for /near and for the padlocked figures (/tel). Refused or a
// verification page: left alone ten minutes, an hour after three in a row. tatEvery 0: not asked.
const TAT_HOST = 'globe.theairtraffic.com', TAT = { polls: 0, fails: 0, inARow: 0, last: '', lastAt: 0, aircraft: 0, taken: 0 };
async function pollTat(io) {
  if (!(+CFG.tatEvery > 0) || Date.now() < (pause[TAT_HOST] || 0)) return false;
  const get = (io && io.get) || (url => fetch(url, { headers: Object.assign({}, UA, { 'Accept-Encoding': 'gzip' }), signal: AbortSignal.timeout(45000) }).then(async r => ({ status: r.status, text: await r.text() })));
  TAT.lastAt = Date.now();
  try {
    const r = await get(`https://${TAT_HOST}/data/aircraft.json`);
    if (r.status !== 200) { const wall = WALL_RE.test(String(r.text || '').slice(0, 30000)); throw Object.assign(new Error((wall ? 'verification page' : 'refused') + ' (HTTP ' + r.status + ')'), { pauseIt: wall || r.status === 403 || r.status === 429 }); }
    const j = JSON.parse(r.text), nowS = nowMsOf(j) / 1000, list = acOf(j).filter(a => a && a.lat != null && a.lon != null);
    let n = 0;
    for (const a of list) { const hex = String(a.hex || '').toLowerCase().replace(/^~/, ''); if ((a.dbFlags & 13) || blocked.has(hex)) { ingest(a, nowS); n++; } }
    ident.addLookup(list, nowS); tel.add(list, nowS); nearMemo.at = 0;
    lastOk.tat = Date.now(); stats.listPolls.tat++; stats.polls++;
    Object.assign(TAT, { polls: TAT.polls + 1, inARow: 0, last: 'ok', aircraft: list.length, taken: n });
    return true;
  } catch (e) {
    TAT.fails++; TAT.inARow++; TAT.last = String(e.message || e).slice(0, 120);
    if (e.pauseIt) { pause[TAT_HOST] = Date.now() + (TAT.inARow >= 3 ? 3600e3 : 600e3); pauseWhy[TAT_HOST] = 'wall'; }
    return false;
  }
}
async function tatLoop() { for (;;) { await pollTat().catch(() => false); await sleep(Math.max(30, +CFG.tatEvery || 60) * 1000); } }
// (1.3.8: OpenSky as a registered user - its own loop, as TheAirTraffic's; "openskyAuthEvery": 0 in monitor.json leaves it off)
async function oskyLoop() { for (;;) { await pollOpenSky().catch(() => false); await sleep(Math.max(90, +CFG.openskyAuthEvery || 120) * 1000); } }
// One request at a time: the LADD list when due, then the military and PIA lists, else the next area, else the next
// hundred blocked aircraft not on the LADD list (asked for by address - the FAA's own come with the list whenever they
// fly), the most recently heard first
const piaState = { miss: 0, off: false };
const P = { tL: 0, tM: 0, tP: 0, tA: 0, tH: 0, tC: 0, tO: 0, coldQ: [], areaQ: [], hexQ: [], hexRoundOk: true };
// (one request - or none due: false)
async function step() {
  const n = Date.now(), lolPaused = n < (pause['api.adsb.lol'] || 0);
  if (n - P.tA >= CFG.areaEvery * 1000) { P.tA = n; P.areaQ = CFG.areas.concat(userAreas).slice(); }
  // (by address, the blocked aircraft not on the LADD list: those heard in the last 45 minutes - flying, about to - every
  // 30 s; the parked rest every 10 minutes. The day watch counts the slow round: a day is no longer "watched throughout"
  // for them, and the userscript reads their days itself - the price of their being followed as fast as the LADD list)
  const byAddr = hot => [...blocked].filter(([h, b]) => !b.faa && !laddNow.has(h) && (n / 1000 - (b.heard || 0) < CFG.hotWindow) === hot).sort((a, b) => b[1].heard - a[1].heard).map(([h]) => h);
  if (n - P.tH >= CFG.hexEvery * 1000 && !P.hexQ.length) { P.tH = n; P.hexQ = byAddr(true); }
  if (n - P.tC >= CFG.coldEvery * 1000 && !P.coldQ.length) { P.tC = n; P.coldQ = byAddr(false); P.hexRoundOk = true; if (!P.coldQ.length) noteWatch('hex', n / 1000); }
  if (n - P.tL >= CFG.laddEvery * 1000) { P.tL = n; await pollOnce('https://api.adsb.lol/v2/ladd', 'ladd'); }
  else if (n - P.tM >= CFG.milEvery * 1000) {
    // (adsb.lol rate-limiting or failing: adsb.fi's military list instead - and that failing too, ADS-B Exchange's)
    P.tM = n; if (lolPaused || !(await pollOnce('https://api.adsb.lol/v2/mil', 'mil'))) { if (!(await fiPoll('https://opendata.adsb.fi/api/v2/mil', 'fi'))) await adsbxPoll('/v2/mil/'); }
  }
  else if (n - P.tP >= (piaState.off ? 3600 : CFG.piaEvery) * 1000) {
    P.tP = n;
    // (an endpoint adsb.lol no longer has: asked once an hour, not every two minutes)
    if (await pollOnce('https://api.adsb.lol/v2/pia', 'pia')) { piaState.miss = 0; piaState.off = false; }
    else if (/HTTP 404/.test(stats.lastErr) && ++piaState.miss >= 3 && !piaState.off) { piaState.off = true; log('PIA list: no such endpoint, asked hourly'); }
  }
  // (adsb.lol's LADD list silent 3 minutes - rate-limited, down: OpenSky's view of the world, the blocked aircraft in it)
  else if (!OS.on && n - stats.since > 180000 && (!lastOk.ladd || n - lastOk.ladd > 180000) && n - P.tO >= CFG.openskyEvery * 1000) { P.tO = n; await pollOpenSky(); }
  else if (P.hexQ.length) await pollOnce('https://api.adsb.lol/v2/hex/' + P.hexQ.splice(0, CFG.hexBatch).join(','), 'hex');
  else if (P.areaQ.length) {
    // (every other area from adsb.fi first: each network asked half as often - the other the fallback)
    const [la, lo, r] = P.areaQ.shift(), lol = () => !lolPaused && pollOnce(`https://api.adsb.lol/v2/point/${la}/${lo}/${r}`, 'area'), fi = () => fiPoll(`https://opendata.adsb.fi/api/v3/lat/${la}/lon/${lo}/dist/${r}`, 'fiArea');
    const fiFirst = (P.areaN = (P.areaN || 0) + 1) % 2 === 0;
    if (!(await (fiFirst ? fi() : lol())) && !(await (fiFirst ? lol() : fi()))) await adsbxPoll(`/v2/lat/${la}/lon/${lo}/dist/${r}/`);
  }
  else if (P.coldQ.length) {
    if (!(await pollOnce('https://api.adsb.lol/v2/hex/' + P.coldQ.splice(0, CFG.hexBatch).join(','), 'hex'))) P.hexRoundOk = false;
    if (!P.coldQ.length && P.hexRoundOk) noteWatch('hex', Date.now() / 1000);
  }
  else return false;
  return true;
}
async function loop() { for (;;) if (!(await step())) await sleep(1000); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
// ---- FR24: every flight it draws without callsign or registration, worldwide, named -------------------------------------
const fr24 = FR.createClient();
// (1.4.3) FR24's whole track of the flights it can get - as they come down, FR24's playback of those browsers ask about,
// and FR24's tracks browsers read - kept with the scans' positions (fr24scan: its disk guard): fr24keep.cjs
const { createFr24Keep, playbackPts } = require('./fr24keep.cjs');
const KEEP = createFr24Keep({
  cfg: CFG.fr24Keep, log: (...a) => log('fr24keep', ...a),
  follow: id => fr24.followTrail(id),
  playback: (fid, t) => fr24Playback(fid, t),
  put: (id, meta, pts) => fr24scan.put(id, meta, pts),
  own: (fid, t) => rawOf(fid, t),
  meta: f => fr24Meta(f),
  prio: f => keepPrio(f)
});
// (light aircraft, helicopters, business jets and every flight in the monitor's areas first: those the log pages and
// boards here are about)
function keepPrio(f) {
  // (1.4.3: a flight FR24 hides - named here as a blocked aircraft's - first, with those browsers asked about: their logs
  // are what this is for, and FR24 keeps no track of them a browser could read)
  if (f && ident.ids.has(f.id)) return 0;
  // (1.4.4: one being named - most of them FR24's own, not hidden - with the light aircraft)
  if (f && ident.flights.has(f.id)) return 1;
  let cls = ''; try { cls = E.classify({ type: f.type || '' }); } catch (e) { cls = ''; }
  if (/^(heli|piston|glider|turboprop|bizjet|heavybiz)$/.test(cls)) return 1;
  for (const a of CFG.areas || []) if (Array.isArray(a) && Number.isFinite(f.lat) && Number.isFinite(f.lon) && E.dist(a[0], a[1], f.lat, f.lon) <= (a[2] || 250)) return 1;
  return 2;
}
// (FR24's playback of a flight of its week, as a browser asks for it)
async function fr24Playback(fid, t) {
  const url = `https://api.flightradar24.com/common/v1/flight-playback.json?flightId=${encodeURIComponent(fid)}&timestamp=${Math.round(t || Date.now() / 1000)}`;
  const r = await global.fetch(url, { headers: Object.assign({ accept: 'application/json', 'accept-language': 'en-GB,en;q=0.9', origin: 'https://www.flightradar24.com', referer: 'https://www.flightradar24.com/' }, fr24.st.ua ? { 'user-agent': fr24.st.ua } : {}), signal: AbortSignal.timeout(20000) });
  const txt = await r.text();
  if (r.status !== 200 || !/^\s*[{[]/.test(txt)) { const e = new Error('HTTP ' + r.status + (/^\s*</.test(txt) ? ' (a page, not data)' : '')); e.refused = r.status === 403 || r.status === 429 || r.status === 401 || /^\s*</.test(txt); throw e; }
  return playbackPts(JSON.parse(txt));
}
// (named from public ADS-B and hidden by FR24: a blocked aircraft - followed from now on, its days rebuilt. Not military or
// privacy addresses: those come with their lists, and a PIA address changes)
// Every name given, kept for good (names.cjs): FR24's playback names a flight as it was named live
const names = createNames({ store: STORE, log: (...a) => log('names', ...a) });
const flagsOfInfo = info => (info.ladd ? 1 : 0) | (info.mil ? 2 : 0) | (info.pia ? 4 : 0);
const ident = createIdent({ E, cfg: CFG.ident, live, ac, blocked, legs, ownerOf: hex => owners.short(hex),
  // (1.2.3) FR24's own type for the aircraft kept with it (ft) - boards and names say what FR24's panel says (N999YX: FR24's
  // GLF6, the public databases' GLEX)
  onIdentified: (hex, info, F) => { const ft = F && /^[A-Z][A-Z0-9]{1,3}$/.test(F.type || '') ? F.type : ''; if (!info.mil && !info.pia) { const b = markBlocked(hex, { reg: info.reg, type: info.type }, Date.now() / 1000), t = Math.round(Date.now() / 1000); if (t - (b.fr || 0) > 3600) { b.fr = t; stateDirty = true; } if (ft && b.ft !== ft) { b.ft = ft; stateDirty = true; } } owners.want(hex, info.reg, true); if (F) names.add(F.id, { hex, reg: info.reg, type: ft || info.type, cs: info.cs, flags: flagsOfInfo(info) }, Date.now() / 1000); },
  // (a name withdrawn - the aircraft turned out elsewhere, or another took its place: not served to a playback; a flight
  // that simply ended keeps its name)
  onUnassign: (id, R, why) => {
    if (why === 'expired') return;
    names.drop(id, Date.now() / 1000);
    // (a name found wrong - another aircraft's after all, or its positions parted from the flight's: FR24's positions of it
    // put into that aircraft's track taken out again; not a flight FR24 numbered afresh - the same aircraft)
    const F = (why === 'replaced' || why === 'diverged') && ident.flights.get(id); if (F && F.trkPts && F.trkPts.length && F.trkHex === R.hex) { F24T.dropped += tracks.drop(R.hex, F.trkPts); F.trkPts = []; F.trkPut = 0; F.trkTrailAt = 0; F.trkHex = ''; }
  } });
// The owners and operators of the blocked aircraft (owners.cjs): looked up once, kept for good; a name in the names table
// whose owner is newly known goes to the browsers again
const owners = createOwners({ createRegistry, cfg: CFG.owners, fetch: (u, o) => global.fetch(u, o), log: (...a) => log('owners', ...a), onChange: hex => ident.touch(hex), bulk: hex => AC.lookup(hex) });
// (1.1.1) Every aircraft in the world: the open aircraft databases and registers merged, rebuilt once a week (acdb.cjs) -
// any aircraft's serial number, age and owner at once; and every aircraft they leave something out of, looked up here in
// turn: the ones browsers open first, then each day's aircraft of the world log
const { createAcdb } = require('./acdb.cjs');
const AC = createAcdb({ store: STORE, worker: true, log: (...a) => log('aircraft', ...a), cfg: CFG.acdb && typeof CFG.acdb === 'object' ? CFG.acdb : {} });
const ACS = { at: 0, day: '', queued: 0 };
// (1.2.1: every aircraft's age, worked out here - ages.cjs: the age table, the aircraft database's own years, serial
// numbers either side, its operator's fleet, its type)
const { createAges } = require('./ages.cjs');
const AGES = createAges({ file: path.join(DIR, '..', 'src', 'agetable.json'), log: (...a) => log('ages', ...a) });
const AGS = { learnedFrom: 0, n: 0, running: false };
// (1.3.5) FR24's aircraft directory: every type of aircraft of the database, in families, with each one's aircraft
const { createAcTypes } = require('./actypes.cjs');
const ACT = createAcTypes({ store: STORE, log: (...a) => log('aircraft', ...a), pause: () => new Promise(res => setImmediate(res)) });
async function acTypesBuild() {
  if (!AC.stats.at || !ACT.due(AC.stats.at)) return false;
  // (1.3.6: about 100 MB while it builds - built when that is free, looked at again every 10 minutes until it is: 1.3.5
  // waited for the aircraft database's next round, six hours, when the monitor started with too little free)
  const freeMb = +((CFG.acdb && CFG.acdb.typesFreeMb) || 160);
  if (memAvail() < freeMb * 1048576) { log('aircraft', `types not rebuilt: under ${freeMb} MB of memory free`); return false; }
  return ACT.build(AC.each, AC.stats.at, o => AGES.of({ type: o.type, msn: o.msn, op: o.op || o.owner }));
}
async function agesLearn() {
  if (AGS.running || !AC.stats.at || AGS.learnedFrom === AC.stats.at) return 0;
  AGS.running = true;
  try { const n = await AC.each(r => AGES.learn(r), () => new Promise(res => setImmediate(res))); AGS.learnedFrom = AC.stats.at; AGS.n = n; log('ages', `learned from ${n} aircraft: ${AGES.status().airframes} airframes dated, ${AGES.status().fleets} operators' fleets`); return n; }
  catch (e) { log('ages', String(e && e.message || e)); return 0; }
  finally { AGS.running = false; }
}
// (a row of /owners with no year: its age worked out - [16] 1 where that is an estimate, [17] how)
function withAge(r) {
  if (!(r[9] > 1900)) { const a = AGES.of({ type: r[2], msn: r[8], op: r[12] }); if (a) { r[9] = a.year; r[16] = a.est ? 1 : 0; r[17] = a.how; } }
  return r;
}
async function acdbSweep() {
  const days = [...WORLD.days.keys()].sort(), d = days[days.length - 1];
  if (!AC.stats.n || !d || d === ACS.day) return 0;
  ACS.day = d; ACS.at = Date.now(); let n = 0;
  await WORLD.each(d, hex => {
    if (owners.q.length >= owners.C.queueMax - 1000) return;
    const b = AC.lookup(hex), r = owners.db.get(hex);
    if ((b && b.msn && b.year && b.owner) || (r && r.at)) return;
    if (owners.want(hex, b && b.reg)) n++;
  }, () => new Promise(res => setImmediate(res)));
  ACS.queued += n; return n;
}
async function acTypesLoop() {
  await sleep(60e3);
  for (;;) {
    try { if (CFG.acdb !== false && !WS.full) await acTypesBuild(); } catch (e) { log('aircraft', String(e && e.stack || e)); }
    await sleep(10 * 60e3);
  }
}
async function acdbLoop() {
  for (;;) {
    // (built in a worker thread - about 250 MB for a minute or two - only with that much memory free on the machine)
    try {
      const freeMb = +((CFG.acdb && CFG.acdb.freeMb) || 300);
      if (CFG.acdb !== false && AC.due() && !WS.full) { if (memAvail() > freeMb * 1048576) await AC.build(); else log('aircraft', `database not rebuilt: under ${freeMb} MB of memory free - again in 6 hours`); }
      await agesLearn();
      await acdbSweep();
    } catch (e) { log('aircraft', String(e && e.stack || e)); }
    await sleep(6 * 3600e3);
  }
}
// (1.1.3) The owner's console and file browser for the dashboard (console.cjs): the monitor's own commands, the store read
const { createConsole } = require('./console.cjs');
const CON = createConsole({
  store: STORE, data: DATA, version: () => MON_VER, lag: () => lagStats(),
  status: () => monStatus(), logLines: () => logRing.slice(), save: () => save(), profPause: () => PROF.stop(), profResume: () => (CFG.prof !== false ? PROF.start() : null), acdb: AC, sweep: () => acdbSweep(),
  control: p => adminAnswer(p, 'POST', () => null, ''),
  hexOfReg: reg => { for (const [h, b] of blocked) if (b && String(b.reg || '').toUpperCase() === reg) return h; for (const [h, r] of owners.db) if (r && String(r.reg || '').toUpperCase() === reg) return h; return ''; },
  airport: code => { const c = String(code || '').trim().toUpperCase(); if (!c) return null; if (/^\d+$/.test(c)) return E.byId(+c) || null; return E.byIcao(c) || E.airports.find(a => a.iata === c) || null; },
  airportAnswer: id => airportAnswer(id, Date.now() / 1000, 7, 14),
  board: (id, kind, n) => { const t = Date.now() / 1000, r = BD.rows(id, t - 7 * 86400, t + 7 * 86400), list = (r[kind] || []).slice().sort((a, b) => a.t - b.t), next = list.filter(x => x.t >= t - 900).slice(0, n);
    return `${kind}: ${list.length} kept (a week each way); FR24's schedule read ${r.fr24At ? new Date(r.fr24At * 1000).toISOString() : 'never'}\n` + next.map(x => [new Date(x.t * 1000).toISOString().slice(5, 16).replace('T', ' '), (x.cs || x.num || '').padEnd(9), (x.reg || '').padEnd(8), (x.ty || '').padEnd(5), x.st || '', x.ap ? (E.byId(x.ap) || {}).iata || x.ap : ''].join('  ')).join('\n'); },
  route: hex => { for (const [id, F] of central.flights) if (F && F.hex === hex && F.route) return Object.assign({ id, at: new Date(F.routeAt).toISOString() }, F.route); return null; },
  aircraft: hex => ({ hex, database: AC.lookup(hex), owner: (owners.rows([hex], { public: false })[0]) || null, blocked: blocked.get(hex) || null, inView: live.has(hex) ? live.get(hex).a : null })
});
async function ownersLoop() { for (;;) { await sleep(owners.C.every); try { await owners.pumpOne(); } catch (e) { log('owners', String(e && e.stack || e)); } } }
const dest = createDest({ E, cfg: CFG.dest, ac, legs, surge: () => surgeNow().map, fromCentral: id => centralFor(id) });
// (a named flight's route as central calculation has it, worked out in the last two minutes - in the rough destinations'
// form, for the table every browser gets as FR24 opens: the same answer from the first moment)
// (1.0.2) Every flight named here, in the air, worked out by central calculation all the time - not only when a browser
// asks: LADD aircraft first, then the rest, the answer worked out longest ago first - within its minute's allowance (the
// rest wait for the next round), the server answering between flights. Each one's route is there from its first ping,
// the same for every browser that opens it.
const CR = { rounds: 0, named: 0, browsers: 0, noRoute: 0, asked: 0, ms: 0, surgeAt: 0 };
// (1.1.0) And every flight a browser has shown lately - not only while one asks: with worker threads, each is worked out
// again on its own thread as soon as it is due; on the main thread alone, within its minute's allowance
async function centralRound(nowMs) {
  if (!central.stats.on) return 0;
  nowMs = nowMs || Date.now();
  // (the surges as they are worked out here - an hour apart - to the workers too)
  try { const sc = surgeNow(); if (sc && sc.at && sc.at !== CR.surgeAt) { CR.surgeAt = sc.at; central.surgeChanged(sc.map); } } catch (e) { log('central round', String(e && e.message || e)); }
  const list = [], seen = new Set();
  for (const [id, R] of ident.ids) {
    const F = ident.flights.get(id); if (!F || F.gnd || !R.hex || nowMs - F.seen > 10 * 60000) continue;
    const c = central.flights.get(id); list.push([id, R.flags & 1 ? 0 : 1, c ? c.routeAt : 0]); seen.add(id);
  }
  CR.named = list.length; let nb = 0;
  for (const [id, F] of central.flights) if (!seen.has(id) && !naF.has(id) && nowMs - F.at < 10 * 60000 && F.pos && !F.pos.gnd) { list.push([id, F.kind === 'live' ? 0 : 2, F.routeAt]); seen.add(id); nb++; }
  CR.browsers = nb;
  // (and every flight FR24 draws without a destination)
  for (const [id] of naF) if (!seen.has(id)) { const c = central.flights.get(id); list.push([id, 3, c ? c.routeAt : 0]); seen.add(id); }
  CR.noRoute = naF.size;
  list.sort((a, b) => a[1] - b[1] || a[2] - b[2]);
  const t0 = Date.now(); let n = 0, slice = Date.now();
  for (const [id] of list) {
    if (Date.now() - t0 > 20000 || central.overBudget()) break;
    try {
      if (central.pool) { const F = central.self(id); if (central.due(F)) { central.computeAsync(F); n++; } }
      else { central.routeOf(id); n++; }
    } catch (e) { log('central round', String(e && e.message || e)); }
    if (Date.now() - slice > 30) { await new Promise(r => setImmediate(r)); slice = Date.now(); }
  }
  CR.rounds++; CR.asked += n; CR.ms += Date.now() - t0;
  return n;
}
function centralFor(id) {
  const F = central.flights.get(id), r = F && F.route;
  if (!r || Date.now() - F.routeAt > 120000 || r.onGround || r.landed) return null;
  return { dest: r.destId ? { id: r.destId, p: Math.min(0.99, (r.destP || 0) / 100), at: Math.round(F.routeAt / 1000), eta: r.eta || 0, why: String(r.destReason || '').slice(0, 200) } : null,
    origin: r.originId ? { id: r.originId, conf: r.originConf || '', t: Math.round(r.departedAt || 0) } : null, lostAt: 0, central: true };
}
// (22.25) The flights not named yet - FR24's playback ones a browser asked about, the monitor's own live ones - tried
// again and again against the tracks until one aircraft fits (waiting.cjs); the days whose tracks grew (a day rebuilt,
// FR24's trail of a flight) bring theirs forward
const waitDays = new Set(), waitClaims = new Map();   // hex -> [{ id, t0, t1, at }] named from the waiting list
tracks.onChange = (hex, ds) => { const today = dayOf(Date.now() / 1000); for (const d of ds) if (d < today) waitDays.add(d); };
const typeAt = (hex, t) => { const l = legAt(hex, t), b = blocked.get(hex), x = ac.get(hex); return (l && l.type) || (b && b.type) || (x && x.meta && x.meta.type) || ''; };
const waiting = createWaiting({ tracks, cfg: CFG.waiting, typeOf: typeAt, typeFamily: t => E.typeFamily(t),
  // (carried on from a track's end over open ocean or empty desert only - the engine's rule for the live reckoning)
  est: { remote: (lat, lon, trk, kt, secs) => E.airports.length > 1000 && E.remotePath({ lat, lon, gs: kt, trk }, secs, trk, kt) },
  named: (id, t) => ident.ids.has(id) || !!names.peek(id, t),
  // (one aircraft, one flight: not one FR24 draws as another flight at the time, nor one already given to another here)
  taken: (hex, id, t0, t1) => {
    const o = ident.byHex.get(hex), F = o != null && o !== id ? ident.flights.get(o) : null;
    if (F && F.seen / 1000 >= t0 - 600 && (F.first || F.seen) / 1000 <= t1 + 600) return true;
    return (waitClaims.get(hex) || []).some(c => c.id !== id && c.t0 <= t1 + 600 && c.t1 >= t0 - 600);
  } });
// A flight from the waiting list named: still drawn by FR24 and unnamed, named live (every browser has it with the next
// /fr24ids); otherwise kept with the names for playback, with the day of its flight
function waitNamed(w, m, nowMs) {
  const hex = m.hex, l = legAt(hex, m.t), b = blocked.get(hex), x = ac.get(hex), meta = (x && x.meta) || {};
  const info = { reg: (l && l.reg) || (b && b.reg) || meta.reg || '', type: (l && l.type) || (b && b.type) || meta.type || '', cs: (l && l.cs) || '', ladd: !!b, mil: !!meta.mil, pia: !!meta.pia };
  const F = ident.flights.get(w.id);
  if (F && !ident.ids.has(w.id) && nowMs - F.seen < 10 * 60000) ident.assign(F, hex, info, 'path', nowMs);
  else names.add(w.id, { hex, reg: info.reg, type: info.type, cs: info.cs, flags: flagsOfInfo(info), how: m.how }, m.t);
  const c = waitClaims.get(hex) || []; c.push({ id: w.id, t0: w.pts[0][0], t1: w.pts[w.pts.length - 1][0], at: nowMs }); waitClaims.set(hex, c.filter(x2 => nowMs - x2.at < 4 * 86400e3).slice(-20));
  if (waitClaims.size > 50000) waitClaims.delete(waitClaims.keys().next().value);
  return true;
}
// (the monitor's own callsign-less flights it has had five minutes and more without a name: their positions so far)
function waitLive(nowMs) {
  let n = 0;
  for (const F of ident.flights.values()) {
    if (ident.ids.has(F.id) || F.src === 4 || nowMs - F.seen > 10 * 60000 || nowMs - (F.first || nowMs) < 5 * 60000 || !F.pts || F.pts.length < 2) continue;
    const w = waiting.W.get(F.id), lastT = w && w.pts.length ? w.pts[w.pts.length - 1][0] : 0;
    for (const p of F.pts) if (p.t > lastT + 20) { waiting.note(F.id, [p.t, p.lat, p.lon, p.gnd ? 0 : p.alt, p.gnd], { type: F.type, src: 'live' }, nowMs); n++; }
  }
  return n;
}
const WAIT = { rounds: 0, named: 0, lastMs: 0 };
function waitRound(nowMs, maxMs) {
  const t0 = Date.now();
  waitLive(nowMs);
  if (waitDays.size) { waiting.kick(waitDays, nowMs); waitDays.clear(); }
  const n = waiting.round(nowMs, maxMs, (w, m) => waitNamed(w, m, nowMs));
  WAIT.rounds++; WAIT.named += n; WAIT.lastMs = Date.now() - t0;
  return n;
}
async function waitLoop() { for (;;) { await sleep(15000); try { waitRound(Date.now(), +CFG.waitMs || 400); } catch (e) { log('waiting', String(e && e.stack || e)); } } }
function saveWaiting() { fs.mkdirSync(STORE, { recursive: true }); const f = path.join(STORE, 'waiting.json'); fs.writeFileSync(f + '.tmp', JSON.stringify(waiting.dump())); fs.renameSync(f + '.tmp', f); }
function loadWaiting(nowMs) { try { return waiting.restore(JSON.parse(fs.readFileSync(path.join(STORE, 'waiting.json'), 'utf8')), nowMs); } catch (e) { return 0; } }
const F24 = { scans: 0, last: null, rounds: 0, busy: false, logged: 0, mask: 0, routeOk: false, hexOk: false, noRoute: 0 };
// One round: the flights still unnamed within public coverage looked up around them (adsb.fi, one area per 220 nm), then
// matched again; the names kept tidy; the rough destinations of the oldest
async function identRound() {
  if (F24.busy) return; F24.busy = true;
  try {
    const unmatched = ident.match(Date.now()), areas = ident.lookupAreas(unmatched, Date.now());
    for (const a of areas) {
      let j = null;
      try { await fiWait(); j = await getJson(`https://opendata.adsb.fi/api/v3/lat/${a.lat.toFixed(3)}/lon/${a.lon.toFixed(3)}/dist/${CFG.lookupRadius}`); }
      catch (e) { if (/paused|429/.test(String(e))) break; continue; }
      const nowS = nowMsOf(j) / 1000, list = acOf(j);
      ident.addLookup(list, nowS); tel.add(list, nowS);
      // (blocked and flagged aircraft among them: kept as traffic like the lists' - their flights, their live rows)
      for (const x of list) if ((x.dbFlags & 13) || blocked.has(String(x.hex || '').toLowerCase().replace(/^~/, ''))) ingest(x, nowS);
    }
    if (areas.length) ident.match(Date.now());
    fr24Track(Date.now());
    fr24RawRound();
    fr24Legs(Date.now());
    ident.prune(Date.now());
    dest.round(ident, Date.now());
    F24.rounds++;
  } finally { F24.busy = false; }
}
// ---- blocked flights only FR24 sees ----------------------------------------------------------------------------------
// A blocked flight FR24 draws that no public ADS-B receiver hears (FR24's own receivers, satellites, multilateration) is
// logged too, departure and arrival, for the airports' boards and the learning rows: once FR24 has stopped drawing it for
// 15 minutes (landed - FR24 drops a flight a few minutes after), or has had it on the ground 15 minutes, its track as FR24
// had it - the whole trail asked for as it came down, the positions of every scan - read by the same engine as an ADS-B
// trace. Kept only when it reads as a
// landing at an airport, and only where ADS-B has nothing of that flight (its own record is the better one: it replaces
// this one when it comes; a finished ADS-B record missing an end gets it from here).
function fr24Legs(nowMs) {
  const nowS = nowMs / 1000; let n = 0;
  for (const [id, R] of ident.ids) {
    const F = ident.flights.get(id); if (!F || !F.pts) continue;
    let la = 0; for (let i = F.pts.length - 1; i >= 0; i--) if (!F.pts[i].gnd) { la = F.pts[i].t; break; }
    if (!la || F.loggedAir === la) continue;
    if (!(nowMs - F.seen >= 15 * 60000 || (F.gnd && nowS - la >= 900 && F.logTrail !== 1))) continue;
    F.loggedAir = la;
    const leg = fr24Leg(R, F, nowS); if (!leg) continue;
    let m = legs.get(R.hex); if (!m) legs.set(R.hex, m = new Map());
    const over = o => o.tStart < leg.tEnd + 600 && (o.tEnd || o.tStart) > leg.tStart - 600;
    const adsb = [...m.values()].find(o => o.via !== 'fr24' && over(o));
    if (adsb) {
      if (adsb.open) continue;
      let fill = false;
      if (!adsb.from && leg.from) { adsb.from = leg.from; adsb.tOff = adsb.tOff || leg.tOff; fill = true; }
      if (!adsb.to && leg.to) { adsb.to = leg.to; adsb.tOn = adsb.tOn || leg.tOn; fill = true; }
      if (fill) { adsb.fr24Fill = true; dirtyDays.add(dayOf(adsb.tOff || adsb.tStart)); n++; }
      continue;
    }
    for (const [k, o] of m) if (o.via === 'fr24' && over(o)) { m.delete(k); dirtyDays.add(dayOf(o.tOff || o.tStart)); }
    m.set(legKey(leg), leg); dirtyDays.add(dayOf(leg.tOff || leg.tStart)); n++;
    // (and, from airport to airport both seen, a learning row of that day - the browsers' destination engine learns it)
    const lr = learnRow(R.hex, leg, null, leg.cls, { mil: !!(R.flags & 2), type: leg.type });
    if (lr) { try { learnWrite(dayOf(leg.tStart), [lr]); } catch (e) { log('learn', String(e)); } }
    delete leg.cls;
  }
  F24.logged += n;
  return n;
}
// (1.0.2) FR24's positions of every flight named here, into its aircraft's track as they come - its whole trail since
// take-off too, once asked for - wherever ADS-B has nothing of the aircraft within two minutes: the logs are built from
// FR24's track, ADS-B filling in between (FR24 hears what the public networks do not - satellite, its own receivers over
// Africa: N162GB's Lagos - Farnborough of 25 Oct, heard by ADS-B from Algeria on, was "- Farnborough" in its log). A name
// held a quarter of an hour first (a wrong one is let go by then, as a rule); its points taken out again should the name
// be withdrawn after all (onUnassign).
const F24T = { put: 0, dropped: 0, flights: 0 };
function fr24Track(nowMs) {
  const nowS = nowMs / 1000;
  for (const [id, R] of ident.ids) {
    const F = ident.flights.get(id); if (!F || !R.hex || !(nowS - (R.at || nowS) >= 900)) continue;
    // (the scans' positions newer than those put already; a trail fetched since the last time, whole - it goes back to
    // the take-off, before the positions the scans had put)
    const from = F.trkPut || 0, src = [], trailNew = !!(F.trail && F.trail.length && (F.trailAt || 0) > (F.trkTrailAt || 0));
    if (trailNew) { for (const p of F.trail) src.push({ t: p.t, lat: p.lat, lon: p.lon, alt: p.alt, gnd: !(p.alt > 0) && !(p.gs > 50) }); F.trkTrailAt = F.trailAt; }
    for (const p of F.pts || []) if (p.t > from) src.push({ t: p.t, lat: p.lat, lon: p.lon, alt: p.alt, gnd: !!p.gnd });
    if (!src.length) continue;
    src.sort((a, b) => a.t - b.t); F.trkPut = Math.max(from, src[src.length - 1].t);
    const kept = new Map(), timesOf = d => { if (!kept.has(d)) kept.set(d, tracks.of(R.hex, d).map(p => p[0])); return kept.get(d); };
    const near = (ts, t) => { let lo = 0, hi = ts.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ts[m] < t) lo = m + 1; else hi = m; } return (lo < ts.length && ts[lo] - t < 120) || (lo > 0 && t - ts[lo - 1] < 120); };
    const add = src.filter(p => typeof p.t === 'number' && isFinite(p.t) && !near(timesOf(dayOf(p.t)), p.t));
    if (!add.length) continue;
    tracks.put(R.hex, add);
    (F.trkPts || (F.trkPts = [])).push(...add.map(p => Math.round(p.t))); if (F.trkPts.length > 3000) F.trkPts.splice(0, F.trkPts.length - 3000);
    F.trkHex = R.hex; F24T.put += add.length; F24T.flights++;
  }
}
// (1.2.4) Every unnamed flight's FR24 positions as they came, to fr24raw - named yet or not (its name with them once
// known): its trail when one came since the last time (whole - it goes back to the take-off), the scans' since then
function fr24RawRound() {
  for (const [id, F] of ident.flights) {
    const R = ident.ids.get(id), meta = R ? { hex: R.hex, reg: R.reg, cs: R.cs, type: R.type || F.type } : { type: F.type };
    if (F.trail && F.trail.length && (F.trailAt || 0) > (F.rawTrailAt || 0)) { fr24raw.put(id, meta, F.trail); F.rawTrailAt = F.trailAt; try { RL.fromTrack(Number(id).toString(16), F.trail, 'trail'); } catch (e) { /* none */ } }
    const from = F.rawPut || 0, ps = F.pts || [];
    if (ps.length && ps[ps.length - 1].t > from) { const nw = ps.filter(p => p.t > from); fr24raw.put(id, meta, nw); F.rawPut = nw[nw.length - 1].t; }
  }
}
// (one flight's track from FR24 - its trail, then the scans' positions - as a trace; its flight read from it)
function fr24Leg(R, F, nowS) {
  const fin = v => typeof v === 'number' && isFinite(v), rows = [];
  const add = (t, lat, lon, alt, gs, trk, gnd) => { if (fin(t) && fin(lat) && fin(lon)) rows.push([t, lat, lon, gnd ? 'ground' : fin(alt) && alt > 0 ? alt : null, fin(gs) ? gs : null, fin(trk) ? trk : null, 0, null, null, null, null]); };
  const tr = F.trail || [], t0 = tr.length ? tr[0].t : Infinity, t1 = tr.length ? tr[tr.length - 1].t : -Infinity;
  for (const p of tr) add(p.t, p.lat, p.lon, p.alt, p.gs, p.trk, !(p.alt > 0) && !(p.gs > 50));
  for (const p of F.pts || []) if (p.t < t0 - 5 || p.t > t1 + 5) add(p.t, p.lat, p.lon, p.alt, p.gs, p.trk, !!p.gnd);
  rows.sort((a, b) => a[0] - b[0]);
  if (rows.length < 3) return null;
  const x = ac.get(R.hex), meta = (x && x.meta) || {};
  const info = { hex: R.hex, type: R.type || meta.type || F.type || '', reg: R.reg || meta.reg || '', cs: R.cs || meta.cs || '', mil: !!(R.flags & 2) || !!meta.mil, cat: meta.cat || '' }, cls = E.classify(info);
  let ls; try { ls = E.legsFromPoints(E.parseTrace({ timestamp: 0, trace: rows }), { heli: cls === 'heli', patrol: cls === 'fighter' || cls === 'milheavy', cls, type: info.type, rangeKm: E.typeRangeKm(info) }); } catch (e) { return null; }
  // (its last flight - the one FR24 drew - airborne, and down at an airport)
  const l = [...ls].reverse().find(q => q.pts.some(p => !p.gnd)); if (!l) return null;
  let s; try { s = E.summarizeLeg(l, { cls, type: info.type, grp: E.groupOf(cls), mil: info.mil }); } catch (e) { return null; }
  if (!s.to || !/^(ground|low)$/.test(s.to.conf || '') || s.tEnd - s.tStart < 300) return null;
  // (down where it took off without a real flight - a taxi with the transponder saying "airborne": none)
  if (E.localFlew && !E.localFlew(s, cls)) return null;
  // (first seen already up and not climbing: where it came from is the one worked out for its rough destination, if sure)
  const f = l.pts[0], g = l.pts.find(p => p.t - f.t >= 60), climbing = !!(g && f.alt != null && g.alt != null && g.alt - f.alt > 200);
  if (!s.startedOnGround && !climbing) s.from = null;
  if (!s.from && R.origin && /^(ground|low)$/.test(R.origin.conf || '')) { const a = E.byId(R.origin.id); if (a && a.id !== s.to.id) s.from = { id: a.id, code: a.code, conf: R.origin.conf }; if (a && !s.tOff && R.origin.t) s.tOff = R.origin.t; }
  const leg = { hex: R.hex, reg: info.reg, type: info.type, cs: s.cs || info.cs, ladd: true, from: s.from, to: s.to, tStart: s.tStart, tEnd: s.tEnd, tOff: s.tOff, tOn: s.tOn, ended: true, open: false, startedOnGround: s.startedOnGround, startLat: s.startLat, startLon: s.startLon, endLat: s.endLat, endLon: s.endLon, maxAlt: s.maxAlt || 0, pathKm: s.pathKm || 0, via: 'fr24', cls };
  legRunways(leg, l);
  tracks.put(R.hex, rows);   // (its track: FR24's positions, until an ADS-B record of the day fills it in)
  return leg;
}
async function fr24Round() {
  if (CFG.fr24Scan && Date.now() >= fr24.st.pauseUntil) {
    const mask = FR.MASKS[Math.min(F24.mask, FR.MASKS.length - 1)];
    const res = await FR.scanWorld(fr24, { gapMs: CFG.fr24Gap, mask });
    F24.scans++; F24.last = { at: Date.now(), requests: res.requests, failed: res.failed, err: res.err, flights: res.flights.length };
    // (1.1.0) the fields asked for refused: the next step down (FR.MASKS); asked and answered - the route in a twentieth of
    // the records at least: the flights FR24 draws with no destination are known
    if (!res.requests && /grpc 3\b/.test(res.err) && F24.mask < FR.MASKS.length - 1) { F24.mask++; log('fr24', 'fields', mask.join(','), 'refused - asking for', FR.MASKS[F24.mask].join(',')); }
    else if (res.flights.length >= 50) { const withRoute = res.flights.filter(f => f.from || f.to).length; F24.routeOk = mask.includes('route') && withRoute >= res.flights.length * 0.05; F24.hexOk = mask.includes('icao_address') && res.flights.filter(f => f.hex).length >= res.flights.length * 0.5; }
    ident.observe(res.flights, Date.now(), 'scan');
    naTrack(res.flights, Date.now());
    // (1.2.7: each flight near an airport - its positions there kept, its runway logged as it climbs out or comes in)
    try { RL.observe(res.flights, Date.now() / 1000, (f, p) => fr24apt.put(f.id, fr24Meta(f), [p])); } catch (e) { log('runways', String(e && e.stack || e)); }
    try { OG.observe(res.flights, Date.now() / 1000); } catch (e) { log('onground', String(e && e.stack || e)); }
    try { scanPut(res.flights, Date.now()); } catch (e) { log('fr24scan', String(e && e.stack || e)); }
  }
  await identRound();
}
// (1.1.0) The flights FR24 draws without a destination - a callsign or registration of their own, not one FR24 hides -
// kept here as the scans see them, their position each minute at most: every one of them worked out by central
// calculation with the rest. Only when FR24 says where its flights go (the route in its records) and which aircraft each is
const naF = new Map();   // FR24 id -> { id, hex, reg, type, cs, from, pts, seen }
function naTrack(list, nowMs) {
  if (F24.routeOk && F24.hexOk) for (const f of list) {
    if (!f || f.gnd || !(f.alt > 500) || f.to || !(f.cs || f.reg) || !/^[0-9a-f]{6}$/.test(f.hex || '') || !Number.isFinite(f.lat) || !Number.isFinite(f.lon)) continue;
    let x = naF.get(f.id); if (!x) { if (naF.size >= 20000) continue; x = { id: f.id, hex: f.hex, pts: [] }; naF.set(f.id, x); }
    Object.assign(x, { reg: f.reg || '', type: f.type || '', cs: f.cs || '', from: f.from || '', seen: nowMs });
    const last = x.pts[x.pts.length - 1];
    if (!last || f.ts - last.t >= 60) { x.pts.push({ t: f.ts, lat: f.lat, lon: f.lon, alt: f.alt, gs: f.spd, trk: f.trk, gnd: false }); if (x.pts.length > 400) x.pts.splice(0, x.pts.length - 400); }
    // (1.2.4: each scan's position of it, as FR24 gave it, kept - fr24raw)
    if (!(last && last.t === f.ts)) fr24raw.put(f.id, Object.assign(fr24Meta(f), { hex: f.hex, reg: x.reg, cs: x.cs, type: x.type }), [{ t: f.ts, lat: f.lat, lon: f.lon, alt: f.alt, gs: f.spd, trk: f.trk, gnd: false }]);
  }
  for (const [id, x] of naF) if (nowMs - x.seen > 15 * 60000) naF.delete(id);
  F24.noRoute = naF.size;
}
// (1.3.9) Every flight a scan sees: its position into fr24scan, each once (the same report in two scans kept once)
const SCN = { rounds: 0, points: 0, estimated: 0, freed: 0, freedDay: '', prunedAt: 0, guardAt: 0, cruise: { rounds: 0, requests: 0, failed: 0, err: '', flights: 0, ms: 0, at: 0, off: '' } };
const scanLast = new Map();   // FR24 id -> { t: the time of its last position kept, at: when last seen }
// (1.4.1: what FR24 says of a flight, kept with its positions - its flight number and route among it)
const fr24Meta = f => ({ hex: f.hex || '', reg: f.reg || '', cs: f.cs || '', type: f.type || '', fn: f.fn || '', from: f.from || '', to: f.to || '' });
function scanPut(list, nowMs) {
  // (1.4.1: every flight a scan sees, by its flight number - fr24fn.cjs)
  try { FN.observe(list, nowMs / 1000); } catch (e) { log('fr24fn', String(e && e.stack || e)); }
  // (1.4.3: and each one coming down - its whole track asked of FR24 once it is down)
  try { KEEP.watch(list, nowMs); } catch (e) { log('fr24keep', String(e && e.stack || e)); }
  if (+CFG.fr24ScanDays === 0 || CFG.fr24ScanDays === false) return 0;
  let n = 0;
  for (const f of list || []) {
    if (!f || !(f.id > 0) || !Number.isFinite(f.lat) || !Number.isFinite(f.lon) || !(f.ts > 0)) continue;
    if (f.src === 4) { SCN.estimated++; continue; }
    const last = scanLast.get(f.id); if (last && last.t >= f.ts) { last.at = nowMs; continue; }
    scanLast.set(f.id, { t: f.ts, at: nowMs });
    n += fr24scan.put(f.id, fr24Meta(f), [{ t: f.ts, lat: f.lat, lon: f.lon, alt: f.alt, gs: f.spd, trk: f.trk, gnd: !!f.gnd, src: f.src }]);
  }
  SCN.rounds++; SCN.points += n;
  if (nowMs - SCN.prunedAt > 600000) { SCN.prunedAt = nowMs; for (const [id, x] of scanLast) if (nowMs - x.at > 30 * 60000) scanLast.delete(id); }
  return n;
}
// (1.3.9) A flight's FR24 positions from every store - its trails and the N/A scans' (fr24raw), every scan's (fr24scan),
// those near airports (fr24apt) - each second once: the report with more figures, those it lacks from the other
function rawOf(id, t) {
  const rs = [fr24raw.of(id, t), fr24scan.of(id, t), fr24apt.of(id, t)].filter(Boolean); if (rs.length < 2) return rs[0] || null;
  const m = {}, by = new Map(), filled = r => r.reduce((n, v) => n + (v === null ? 0 : 1), 0);
  for (const r of rs) {
    for (const [k, v] of Object.entries(r.m || {})) if (v && !m[k]) m[k] = v;
    for (const p of r.p) {
      const o = by.get(p[0]); if (!o) { by.set(p[0], p); continue; }
      const [hi, lo] = filled(p) > filled(o) ? [p, o] : [o, p], x = hi.slice();
      while (x.length < lo.length) x.push(null);
      for (let k = 0; k < lo.length; k++) if (x[k] === null && lo[k] !== null) x[k] = lo[k];
      by.set(p[0], x);
    }
  }
  return { fid: rs[0].fid, m, cols: rs[0].cols, p: [...by.values()].sort((a, b) => a[0] - b[0]) };
}
// (1.4.1) FR24's flights' first and last positions, many at once ("<fid>[:<t>],..." - forty at most): { <fid>: { s, e } },
// each [t, lat, lon, alt, gs, gnd] (null where not known; gnd 1 on the ground, 0 in the air)
function fr24Ends(spec) {
  const out = {};
  for (const x of String(spec || '').split(',').slice(0, 40)) {
    const [id, ts] = x.split(':'), fid = String(id || '').toLowerCase(); if (!/^[0-9a-f]{1,12}$/.test(fid) || out[fid]) continue;
    let r = null; try { r = rawOf(fid, +ts > 1e9 ? +ts : 0); } catch (e) { r = null; }
    if (!r || !Array.isArray(r.p) || !r.p.length) continue;
    const C = r.cols || [], at = k => C.indexOf(k), v = (row, k) => { const i = at(k); return i >= 0 && row[i] !== undefined && row[i] !== null ? row[i] : null; };
    const pt = row => [row[0], row[1], row[2], v(row, 'alt'), v(row, 'gs'), v(row, 'gnd')];
    // (1.4.3: how many points are kept of it, and whether FR24's whole track is among them - sparse: the scans' alone. Such a
    // flight of FR24's week: its playback asked of FR24 here, and by the browser showing it, which sends it - /fr24track)
    const sp = KEEP.sparse(r);
    out[fid] = { s: pt(r.p[0]), e: pt(r.p[r.p.length - 1]), n: r.p.length, sp: sp ? 1 : 0 };
    if (sp) try { KEEP.want(fid, +ts > 1e9 ? +ts : 0, r); } catch (e) { /* not asked */ }
  }
  return out;
}
// (1.3.9) The flights the world scan leaves out - passenger and cargo, balloons, gliders, drones - at every height, every
// CFG.fr24CruiseEvery seconds (180; 0: none), for fr24scan only. FR24 pushing back on any scan in the last day: none (the
// scans that name blocked flights come first)
const CRUISE_SERVICES = [0, 1, 6, 7, 8];
const cruiseEvery = () => CFG.fr24CruiseEvery === undefined || CFG.fr24CruiseEvery === null ? 180 : +CFG.fr24CruiseEvery || 0;
async function cruiseRound() {
  const C = SCN.cruise, now = Date.now();
  if (!CFG.fr24Scan || !(cruiseEvery() > 0) || +CFG.fr24ScanDays === 0 || CFG.fr24ScanDays === false) { C.off = 'off'; return 0; }
  if (fr24.st.pauseUntil && now - fr24.st.pauseUntil < 24 * 3600e3) { C.off = 'FR24 pushed back in the last day'; return 0; }
  C.off = '';
  const mask = FR.MASKS[Math.min(F24.mask, FR.MASKS.length - 1)];
  const res = await FR.scanWorld(fr24, { services: CRUISE_SERVICES, traffic: 2, maxage: 600, gapMs: CFG.fr24Gap, mask, depth: 3, maxRequests: +CFG.fr24CruiseMax || 60 });
  Object.assign(C, { requests: res.requests, failed: res.failed, err: res.err, capped: !!res.capped, flights: res.flights.length, ms: Date.now() - now, at: Date.now() }); C.rounds++;
  return scanPut(res.flights, Date.now());
}
// (1.2.9) The airports people are looking at - a board, its panel, a card asked for in the last half hour: every flight
// round each (some 40 km, all of FR24's services - airliners too, which the world scan leaves out), every 40 s, into the
// runway log: each one's runway as it takes off or comes in, there when its card is opened. Four at a time at most, the
// latest asked for first; FR24 pushing back pauses it as it pauses the world scan
async function rwyHotRound() {
  if (!CFG.fr24Scan || Date.now() < fr24.st.pauseUntil) return 0;
  // (an airport whose board or panel is open asks every minute: the most asked for first - a card's other end, asked
  // once, after them)
  const cut = Date.now() - 30 * 60000, hits = ap => (rwyApHits.get(ap) || []).filter(t => t >= cut).length;
  const hot = [...rwyApHot].filter(x => x[1] >= cut).sort((a, b) => hits(b[0]) - hits(a[0]) || b[1] - a[1]).slice(0, +CFG.rwyHotMax || 4);
  const mask = FR.MASKS[Math.min(F24.mask, FR.MASKS.length - 1)];
  let n = 0;
  for (const [apId] of hot) {
    const a = E.byId(apId); if (!a || !Number.isFinite(a.lat) || !Number.isFinite(a.lon)) continue;
    const dLat = 0.36, dLon = 0.36 / Math.max(0.2, Math.cos(a.lat * Math.PI / 180));
    try {
      const r = await fr24.liveFeed({ n: a.lat + dLat, s: a.lat - dLat, w: a.lon - dLon, e: a.lon + dLon, services: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], traffic: 3, limit: 1500, maxage: 900, mask });
      n += RL.observe(r.flights, Date.now() / 1000, (f, p) => fr24apt.put(f.id, fr24Meta(f), [p]));
      try { OG.observe(r.flights, Date.now() / 1000); } catch (e) { log('onground', String(e && e.stack || e)); }
      RL.stats.hot = (RL.stats.hot || 0) + 1;
      scanPut(r.flights, Date.now());
    } catch (e) { RL.stats.hotErr = String(e && e.message || e).slice(0, 120); if (/paused|429|grpc (8|14)\b|HTTP 40[13]/.test(RL.stats.hotErr)) break; }
    await sleep(CFG.fr24Gap || 400);
  }
  return n;
}
// (1.2.10) Every flight low over the world - all of FR24's services, airliners too, only those in the air below the
// height their region's airports need (FR's LOW_REGIONS: FR24's own altitude filter) - every 30 s, into the runway log:
// each take-off's and landing's runway at every airport, whether anyone is looking at it or not, so a board opens with
// the day's runways already in. Some 5,000 flights in eight requests. Its flights without a callsign also go to the
// identification (a blocked flight seen every half minute as it takes off and comes in)
const LOW = { rounds: 0, requests: 0, failed: 0, err: '', flights: 0, ms: 0, at: 0, logged: 0 };
async function rwyLowRound() {
  if (!CFG.fr24Scan || CFG.rwyLow === false || Date.now() < fr24.st.pauseUntil) return 0;
  const mask = FR.MASKS[Math.min(F24.mask, FR.MASKS.length - 1)], t0 = Date.now();
  const res = await FR.scanWorld(fr24, { services: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], traffic: 2, maxage: 120, regions: FR.LOW_REGIONS, gapMs: CFG.fr24Gap, mask, depth: 3 });
  Object.assign(LOW, { requests: res.requests, failed: res.failed, err: res.err, flights: res.flights.length, ms: Date.now() - t0, at: Date.now() }); LOW.rounds++;
  const nowMs = Date.now(); let n = 0;
  try { n = RL.observe(res.flights, nowMs / 1000); LOW.logged += n; } catch (e) { log('runways', String(e && e.stack || e)); }
  try { OG.observe(res.flights, nowMs / 1000); } catch (e) { log('onground', String(e && e.stack || e)); }
  try { ident.observe(res.flights, nowMs, 'low'); } catch (e) { log('ident', String(e && e.stack || e)); }
  try { scanPut(res.flights, nowMs); } catch (e) { log('fr24scan', String(e && e.stack || e)); }
  return n;
}
// (1.2.10) FR24 pushing back slows every scan of its map: twice as slow for six hours after a pushback (on top of the
// pause itself), four times after another within them; full speed again six hours after the last
const PACE = { factor: 1, until: 0, seen: 0 };
function pace() {
  const pu = fr24.st.pauseUntil, now = Date.now();
  if (pu > PACE.seen && pu > now) { PACE.seen = pu; PACE.factor = Math.min(4, PACE.factor * 2); PACE.until = now + 6 * 3600e3; }
  if (PACE.factor > 1 && now > PACE.until) PACE.factor = 1;
  return PACE.factor;
}
const paced = (s, t0) => sleep(Math.max(5000, s * 1000 * pace() - (Date.now() - t0)));
async function rwyLowLoop() { for (;;) { const t0 = Date.now(); try { await rwyLowRound(); } catch (e) { log('runways', String(e && e.stack || e)); } await paced(+CFG.rwyLowEvery || 30, t0); } }
async function rwyHotLoop() { for (;;) { const t0 = Date.now(); try { await rwyHotRound(); } catch (e) { log('runways', String(e && e.stack || e)); } await paced(+CFG.rwyHotEvery || 40, t0); } }
// (1.2.10: the world scan every minute - every two before)
async function fr24Loop() { for (;;) { const t0 = Date.now(); try { await fr24Round(); } catch (e) { log('fr24', String(e && e.stack || e)); } await paced(+CFG.fr24Every || 60, t0); } }
async function cruiseLoop() { await sleep(90000); for (;;) { const t0 = Date.now(); try { await cruiseRound(); } catch (e) { log('fr24scan', String(e && e.stack || e)); } await paced(Math.max(60, cruiseEvery() || 180), t0); } }
// (between scans: the browsers' reports matched as they come, every 30 s)
async function identLoop() { for (;;) { await sleep(30000); try { await identRound(); } catch (e) { log('ident', String(e && e.stack || e)); } } }
// (1.4.3: the whole tracks of flights come down, and FR24's playback of those asked about - a few a minute, FR24's pushback
// pausing them with the scans)
// (1.4.4: at the pace the keeper sets - rising to what FR24 allows - and up to four asked at once, each answered in its
// own time)
async function keepLoop() {
  await sleep(120000);
  for (;;) {
    const t0 = Date.now();
    if (CFG.fr24Scan && (CFG.fr24Keep || {}).on !== false && Date.now() >= fr24.st.pauseUntil && KEEP.canFollow()) KEEP.followOne().catch(e => log('fr24keep', String(e && e.stack || e)));
    await sleep(Math.max(300, 60000 / Math.max(1, KEEP.rate()) * pace() - (Date.now() - t0)));
  }
}
async function keepPbLoop() {
  await sleep(150000);
  const every = () => Math.max(5, 60 / Math.max(0.1, +((CFG.fr24Keep || {}).pbPerMin) || 3)) * 1000;
  for (;;) { const t0 = Date.now(); if ((CFG.fr24Keep || {}).on !== false) { try { await KEEP.playbackOne(); } catch (e) { log('fr24keep', String(e && e.stack || e)); } } await sleep(Math.max(1000, every() - (Date.now() - t0))); }
}
// (FR24's trail of an unnamed flight out of coverage: one every 20 s at most)
async function trailLoop() {
  for (;;) {
    await sleep((CFG.ident.trailEvery || 20) * 1000);
    const F = ident.nextTrail(); if (!F) continue;
    try { ident.setTrail(F.id, await fr24.followTrail(F.id), Date.now()); ident.match(Date.now()); }
    catch (e) { if (/paused/.test(String(e))) ident.trailQ.unshift(F.id); else ident.setTrail(F.id, [], Date.now()); }
  }
}
// (1.4.2) A flight number's flights before the monitor's own index of them (fr24fn.cjs, from 1.4.1 on): in the world log -
// the callsigns FR24 has shown for it (EZY327L for U2414: its scans, FR24's airport schedules, browsers' pages), each day's
// aircraft of them (world.cjs csiLookup), and their flights of that day by that callsign. None the index has already (the
// same aircraft within an hour). No FR24 id: the browser plays them from public ADS-B, as its rebuilt rows. From `to` back
// as far as the index keeps flights (a year, 1.4.3); eight seconds of work at most (each day yields), 900 rows.
async function fnWorldRows(fnIn, from, to, have) {
  const fn = String(fnIn || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), css = FN.csOf(fn); if (!fn || !css.length) return [];
  const nowS = Date.now() / 1000, keep = (+CFG.fnDays || 365) * 86400;
  to = to > 0 ? Math.min(to, nowS) : nowS; from = Math.max(from > 0 ? from : 0, to - keep); if (!(to > from)) return [];
  const out = [], t0w = Date.now(), seen = (have || []).filter(x => x && x.hex), hexOk = /^[0-9a-f]{6}$/;
  for (let t = Math.floor(to / 86400) * 86400; t >= Math.floor(from / 86400) * 86400; t -= 86400) {
    if (out.length >= 900 || Date.now() - t0w > 8000) break;
    const day = new Date(t * 1000).toISOString().slice(0, 10); if (!WORLD.has(day) || !WORLD.hasCsi(day)) continue;
    const m = WORLD.csiLookup(day, css); if (!m || !m.size) continue;
    for (const [c, hexes] of m) for (const hex of hexes.slice(0, 20)) {
      if (!hexOk.test(hex)) continue;
      for (const l of WORLD.lookup(day, hex) || []) {
        if (String(l.cs || '').toUpperCase() !== c) continue;
        const a = Number.isFinite(l.tOff) ? l.tOff : l.tStart, b = Number.isFinite(l.tOn) ? l.tOn : l.tEnd;
        if (!(a >= from && a <= to) || !(b - a >= 300)) continue;
        if (seen.some(x => x.hex === hex && Math.abs(x.t0 - a) < 3600) || out.some(x => x.hex === hex && Math.abs(x.t0 - a) < 600)) continue;
        const fa = l.from && l.from.id ? E.byId(l.from.id) : null, ta = l.to && l.to.id ? E.byId(l.to.id) : null;
        out.push({ fid: '', w: 1, fn, cs: c, hex, reg: '', type: '', from: (fa && fa.iata) || '', to: (ta && ta.iata) || '', fromId: fa ? fa.id : 0, toId: ta ? ta.id : 0, t0: Math.round(a), t1: Math.round(b) });
      }
    }
    await new Promise(r => setImmediate(r));
  }
  // (their registrations and types, as the monitor has them)
  if (out.length) { const by = new Map(owners.rows([...new Set(out.map(x => x.hex))]).map(r => [r[0], r])); for (const x of out) { const r = by.get(x.hex); if (r) { x.reg = String(r[1] || '').slice(0, 12); x.type = String(r[2] || '').slice(0, 6); } } }
  return out;
}
// A browser's report: FR24's feed headers as its page sends them (never an authorization), the callsign-less flights it
// sees (rows [id, lat, lon, alt, track, speed, ts, ground, source, type, reg, icon]), the ones it named itself ([id, hex, how])
// (ctx: who sent it - the owner (with the secret, or no secret set), or anyone's browser on a public monitor, by address.
// From anyone: FR24's headers only while this side's own scan is not working, never a flight's position over the scan's,
// a name only when it can be checked or two browsers agree, owners only when two agree)
function report(d, nowMs, ctx) {
  const crowd = !!(ctx && !ctx.admin && PUBLIC), who = crowd ? String(ctx.ip || '?') : '';
  let hdr = false, n = 0, named = 0;
  if (d && d.hdr && typeof d.hdr === 'object' && !Array.isArray(d.hdr)) {
    const working = !!fr24.st.lastOkAt && nowMs - fr24.st.lastOkAt < 300000;
    const sane = Object.fromEntries(Object.entries(d.hdr).filter(([k, v]) => typeof v === 'string' && v.length <= 200 && /^[\x20-\x7e]*$/.test(v) && /^[\w-]{1,40}$/.test(k)));
    if (!crowd || !working || !fr24.st.hdr) { hdr = fr24.setHeaders(sane, typeof d.ua === 'string' && d.ua.length <= 300 ? d.ua : ''); if (hdr) { stateDirty = true; if (fr24.st.lastErr && /HTTP 40[13]/.test(fr24.st.lastErr)) fr24.st.pauseUntil = 0; } }
  }
  if (d && Array.isArray(d.flights)) {
    let rows = d.flights.slice(0, 20000).filter(Array.isArray).map(r => ({ id: +r[0], lat: +r[1], lon: +r[2], alt: +r[3], trk: +r[4], spd: +r[5], ts: +r[6], gnd: !!r[7], src: +r[8] || 0, type: String(r[9] || '').slice(0, 8), reg: String(r[10] || '').slice(0, 12), icon: +r[11] || 0, cs: '' }));
    if (crowd) rows = rows.filter(f => { const F = ident.flights.get(f.id); return !(F && F.via === 'scan' && nowMs - F.seen < 300000) && Math.abs(f.lat) <= 90 && Math.abs(f.lon) <= 180; });
    n = ident.observe(rows, nowMs, 'client');
  }
  if (d && Array.isArray(d.ids)) for (const r of d.ids.slice(0, 5000)) if (Array.isArray(r) && ident.clientId(+r[0], r[1], r[2], nowMs, who, CFG.crowdNeed)) named++;
  const own = d && Array.isArray(d.owners) ? owners.fromClient(d.owners, who, CFG.crowdNeed) : 0;
  // (what the browser's own polls of the networks found: every other browser's at once - tel.cjs checks it)
  const tl = d && Array.isArray(d.tel) ? tel.addCrowd(d.tel, nowMs / 1000) : 0;
  const pbn = d && Array.isArray(d.pbIds) ? pbNames(d.pbIds, who, nowMs) : 0;
  // (1.4.2) callsigns' flight numbers FR24's own rows showed the browser - its log pages': [callsign, flight number, time]
  // (never over one the scans or FR24's schedules gave in the last three days - fr24fn.cjs noteCs)
  let csn = 0;
  if (d && Array.isArray(d.csfn)) {
    const ok = crowd ? allowance('csfn', who, +CFG.csfnPerHour || 3000) : null;
    for (const r of d.csfn.slice(0, 500)) if (Array.isArray(r) && typeof r[0] === 'string' && typeof r[1] === 'string' && (!ok || ok()) && FN.noteCs(r[0], r[1], +r[2], crowd)) csn++;
  }
  // (22.25) the routes it worked out for flights named here - [id, hex, origin id, its word, destination id, its chance,
  // its word, ETA, departed] - every other browser has them with the names; and the flights it learned from
  let rt = 0;
  if (d && Array.isArray(d.routes)) {
    const ok = crowd ? allowance('route', who, +CFG.routesPerHour || 600) : null;
    for (const r of d.routes.slice(0, 500)) if (Array.isArray(r) && (!ok || ok()) && ident.crowdRoute(+r[0], r[1], { o: +r[2], oc: r[3], d: +r[4], p: +r[5], dc: r[6], eta: +r[7], atd: +r[8] }, who, nowMs)) {
      rt++;
      // (1.1.0: a destination confirmed there, or taken back - in central calculation's next answer for the flight, to every
      // browser)
      if (r[6] === 'confirmed' || r[6] === 'withdrawn') central.again(+r[0]);
    }
  }
  const lr = d && Array.isArray(d.learn) ? learnFromCrowd(d.learn, who, nowMs) : null;
  // (the pictures of blocked aircraft it found: every other browser's panel has them at once - photos.cjs)
  const ph = d && Array.isArray(d.photos) ? photos.put(d.photos, nowMs, crowd ? allowance('photo', who, +CFG.photosPerHour || 300) : null) : 0;
  return { ok: true, hdr, flights: n, named, owners: own, tel: tl, pbNamed: pbn, routes: rt, csfn: csn, learned: lr ? lr.n : 0, learnNot: lr && lr.not.length ? lr.not : undefined, learnSeq: lr ? lr.seq : undefined, photos: ph };
}
// Names a browser found in FR24's playback (its unnamed flights matched against adsb.lol's heatmap of that half hour),
// kept for good with the day of the flight - any later playback of it named at once, for everyone. Taken from one browser
// when this side's own log has that aircraft in the air then; otherwise when a second browser finds the same (and no
// other aircraft for that flight has as many). The owner's own browser: taken as it comes.
const pbClaims = new Map();   // FR24 flight id -> { at, by: Map(hex -> Set(reporter)) }
function pbNames(list, who, nowMs) {
  let n = 0;
  for (const r of list.slice(0, 2000)) {
    if (!Array.isArray(r)) continue;
    const id = +r[0], hex = String(r[1] || '').toLowerCase(), ts = +r[6];
    if (!(id > 0 && id < 2 ** 40) || !/^[0-9a-f]{6}$/.test(hex) || !(ts > 1e9 && ts < nowMs / 1000 + 600)) continue;
    const rec = { hex, reg: String(r[2] || '').toUpperCase().slice(0, 12), type: String(r[3] || '').toUpperCase().slice(0, 6), cs: String(r[4] || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8), flags: (+r[5] || 0) & 7 };
    // (a flight already named otherwise - by this side, live, or by browsers before: left as it is; the owner's word goes)
    { const cur = names.peek(id, ts); if (cur && cur[1] !== hex && who) continue; }
    let ok = !who;
    if (!ok) { const m = legs.get(hex); ok = !!m && [...m.values()].some(l => (l.tOff || l.tStart) - 900 <= ts && ts <= (l.tOn || l.tEnd || l.tStart) + 900); }
    if (!ok) {
      let k = pbClaims.get(id); if (!k) { k = { at: nowMs, by: new Map() }; pbClaims.set(id, k); if (pbClaims.size > 20000) pbClaims.delete(pbClaims.keys().next().value); }
      k.at = nowMs; let set = k.by.get(hex); if (!set) k.by.set(hex, set = new Set()); set.add(who);
      const best = Math.max(0, ...[...k.by.entries()].filter(([h]) => h !== hex).map(([, x]) => x.size));
      ok = set.size >= CFG.crowdNeed && best < set.size;
      if (ok) pbClaims.delete(id);
    }
    if (ok && names.add(id, rec, ts)) n++;
  }
  for (const [id, k] of pbClaims) if (nowMs - k.at > 6 * 3600e3) pbClaims.delete(id);
  return n;
}
// /near: every aircraft heard within r km of a point in the last two minutes - every report of every list, area poll
// and lookup (tel.cjs: with the figures FR24 padlocks), and the blocked aircraft's positions kept - for a browser
// naming a flight there and for the view it shows (polled from here every other time: the browsers' own requests to
// adsb.lol and adsb.fi halved). Nothing heard there lately: one adsb.fi lookup of the area first (each 1-degree cell
// once a minute, CFG.nearPerMin for all browsers together)
const nearCells = new Map(); let nearBudget = { min: 0, n: 0 }, nearMemo = { at: 0, m: null };
async function nearLookup(lat, lon, rKm) {
  const t = Date.now(), cell = Math.round(lat) + ':' + Math.round(lon), m = Math.floor(t / 60000);
  if (nearBudget.min !== m) nearBudget = { min: m, n: 0 };
  if (!(t - (nearCells.get(cell) || 0) > 60000 && nearBudget.n < CFG.nearPerMin)) return false;
  nearCells.set(cell, t); nearBudget.n++; if (nearCells.size > 5000) nearCells.clear();
  try {
    await fiWait();
    const j = await getJson(`https://opendata.adsb.fi/api/v3/lat/${lat.toFixed(3)}/lon/${lon.toFixed(3)}/dist/${Math.round(Math.min(250, rKm / 1.852))}`);
    const ns = nowMsOf(j) / 1000, list = acOf(j); ident.addLookup(list, ns); tel.add(list, ns); nearMemo.at = 0;
    for (const x of list) if ((x.dbFlags & 13) || blocked.has(String(x.hex || '').toLowerCase().replace(/^~/, ''))) ingest(x, ns);
    return true;
  } catch (e) { return false; }   // (refused or paused: what is here already)
}
async function nearAnswer(lat, lon, rKm) {
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) return { ac: [] };
  rKm = Math.min(470, Math.max(10, isFinite(rKm) && rKm > 0 ? rKm : 120));
  const t0 = Date.now(), have = tel.near(lat, lon, rKm, t0 / 1000, 2000);
  // (a place this side has heard little of lately - not one of its areas: looked up first)
  const looked = have.length < 5 || !have.some(r => r.seen_pos < 30) ? await nearLookup(lat, lon, rKm) : false;
  const t = Date.now(), nowS = t / 1000, out = looked ? tel.near(lat, lon, rKm, nowS, 2000) : have, seen = new Set(out.map(r => String(r.hex).replace(/^~/, '')));
  if (t - nearMemo.at > 5000) nearMemo = { at: t, m: ident.candidates(nowS) };
  for (const c of nearMemo.m.values()) {
    if (seen.has(c.hex) || nowS - c.t > 120 || E.dist(lat, lon, c.lat, c.lon) > rKm) continue;
    out.push({ hex: c.nonIcao ? '~' + c.hex : c.hex, r: c.reg || undefined, t: c.type || undefined, flight: c.cs || undefined, lat: c.lat, lon: c.lon, alt_baro: c.gnd ? 'ground' : c.alt, gs: c.gs, track: c.trk, seen_pos: Math.max(0, Math.round(nowS - c.t)), dbFlags: (c.ladd ? 8 : 0) | (c.pia ? 4 : 0) | (c.mil ? 1 : 0) });
    if (out.length >= 2000) break;
  }
  return { v: 1, now: t, looked, ac: out.map(r => wx.fill(r, nowS)) };
}
// /tel: the newest report of these addresses (a panel just opened); one this side has nothing fresh of, with where FR24
// draws it: looked up there first (the same budget)
async function telAnswer(hexes, lat, lon) {
  let nowS = Date.now() / 1000;
  if (hexes.some(h => !tel.has(h, nowS)) && isFinite(lat) && isFinite(lon) && Math.abs(lat) <= 85 && Math.abs(lon) <= 180) { await nearLookup(lat, lon, 120); nowS = Date.now() / 1000; }
  return { v: 1, now: Math.round(nowS * 1000), ac: tel.get(hexes, nowS).map(r => wx.fill(r, nowS)), last: tel.lastSq(hexes, nowS) };
}
function saveIdent() { fs.mkdirSync(STORE, { recursive: true }); const f = path.join(STORE, 'ident.json'); fs.writeFileSync(f + '.tmp', JSON.stringify(ident.dump())); fs.renameSync(f + '.tmp', f); }
function loadIdent(nowMs) { try { return ident.restore(JSON.parse(fs.readFileSync(path.join(STORE, 'ident.json'), 'utf8')), nowMs); } catch (e) { return 0; } }
// (an aircraft gone quiet - landed, transponder off at the stand - sends nothing that would make it looked at again: its
// open flight looked at once more 20 minutes on, and closed as landed. OK-FLN, down at Luton at 15:26, was still open)
function wakeQuiet(nowS) { for (const x of ac.values()) if (!x.dirty && x.rows.length >= 2 && nowS - x.last > 1200 && x.quietDone !== x.last) { x.dirty = true; x.quietDone = x.last; } }
let tracksSaved = 0, tracksPruned = '', rawSaved = Date.now() / 1000;
// (1.3.1) The two-minute round, a step at a time. It was one go - every aircraft heard since the last round had its
// flights worked out again, every changed day written, every table saved - seconds in which the server answered nothing,
// every two minutes: the reason an answer took 0.2 s one moment and several seconds the next. Now the round's steps are
// the same and in the same order, with the server answering between them and, inside the two long ones (the aircraft,
// the days), every 15 ms. On stop (`final`) it is still one go: everything written before the process ends.
function workTail(nowS, final) {
  // (each address's hourly counts: gone with their hour)
  for (const [k, a] of adds) if (a.t !== Math.floor(nowS / 3600)) adds.delete(k);
  // (the tracks: written every ten minutes - a day's file is a few MB - and on stop; the old days removed once a day)
  if (final || nowS - tracksSaved >= 600) { tracksSaved = nowS; tracks.save(); }
  // (1.2.4: FR24's positions as they came - written every quarter of an hour and on stop, while the disk has room for the
  // world log's margin; the runways worked out, with them)
  if (final || nowS - rawSaved >= 900) {
    rawSaved = nowS;
    if (!worldRoom()) { fr24raw.drop(); fr24apt.drop(); fr24scan.drop(); } else { fr24raw.flush(nowS); fr24apt.flush(nowS); fr24scan.flush(nowS); }
    rwySave();
  }
  // (1.2.7: the runway log - each day's file written every five minutes and on stop)
  if (final || nowS - (RL.savedAt || 0) >= 300) {
    RL.savedAt = nowS;
    try { RL.save(nowS, !!final); } catch (e) { log('runways', String(e && e.message || e)); }
  }
  // (1.4.0: the aircraft on the ground - written every quarter of an hour and on stop)
  if (final || nowS - (OG.savedAt || 0) >= 900) { OG.savedAt = nowS; try { OG.save(nowS); } catch (e) { log('onground', String(e && e.message || e)); } }
  // (1.4.1: the flights by flight number written as they end, and the callsigns' flight numbers kept)
  if (final || nowS - (FN.savedAt || 0) >= 900) { FN.savedAt = nowS; try { FN.save(nowS); } catch (e) { log('fr24fn', String(e && e.message || e)); } }
  try { BD.save(nowS); } catch (e) { log('boards', String(e && e.message || e)); }
  if (tracksPruned !== dayOf(nowS)) { tracksPruned = dayOf(nowS); tracks.prune(nowS); fr24raw.prune(nowS); fr24apt.prune(nowS); fr24scan.prune(nowS); try { FN.prune(nowS); } catch (e) { log('fr24fn', String(e && e.message || e)); } }
  // (1.3.9: the scans' store gives way first - its oldest day removed, one each ten minutes, while the disk has less than
  // CFG.fr24ScanFreeGb free; yesterday's and today's never)
  if (!final && nowS - SCN.guardAt >= 600) {
    SCN.guardAt = nowS; const free = W.freeBytes(STORE);
    if (isFinite(free) && free < (+CFG.fr24ScanFreeGb || 30) * 1e9) { const d = fr24scan.pruneOldest(dayOf(nowS - 86400)); if (d) { SCN.freed++; SCN.freedDay = d; log('fr24scan', 'disk has', Math.round(free / 1e8) / 10, 'GB free: the scans of', d, 'removed'); } }
  }
  // (the installs counted: written at most once a minute when changed - its own timer too - and on stop)
  try { installs.save(final); } catch (e) { log('installs', String(e && e.message || e)); }
  if (!final) learnedDue(nowS);
}
function work(final) {
  const nowS = Date.now() / 1000;
  wakeQuiet(nowS);
  for (const hex of ac.keys()) buildLegs(hex, nowS);
  prune(nowS); save(); closeDays(nowS);
  lastRun = Math.round(nowS); saveState(); saveIdent(); saveWaiting(); crowdLearnSave(); owners.save(STORE); photos.save(STORE); OSE.prune(nowS); oskySave(); names.prune(nowS); tel.prune(nowS);
  workTail(nowS, final);
}
let workBusy = false;
async function workSlow() {
  if (workBusy) return false;                   // (the round before still going: not two at once)
  workBusy = true;
  try {
    const nowS = Date.now() / 1000;
    wakeQuiet(nowS);
    let t = Date.now();
    for (const hex of ac.keys()) { buildLegs(hex, nowS); if (Date.now() - t >= 15) { await breathe(); t = Date.now(); } }
    await breathe(); prune(nowS);
    await breathe(); await saveSlow();
    closeDays(nowS);
    for (const step of [() => { lastRun = Math.round(nowS); saveState(); }, saveIdent, saveWaiting, crowdLearnSave, () => owners.save(STORE), () => photos.save(STORE), () => { OSE.prune(nowS); oskySave(); }, () => names.prune(nowS), () => tel.prune(nowS)]) { await breathe(); step(); }
    await breathe(); workTail(nowS, false);
  } finally { workBusy = false; }
  return true;
}
// (a place the userscript is looking at, to the nearest degree: the most recent few polled with the default areas)
function addArea(lat, lon, nowS, allow) {
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 85) return false;
  const la = Math.round(lat), lo = Math.round(lon);
  if (CFG.areas.concat(userAreas).some(a => E.dist(a[0], a[1], la, lo) < 150)) { const u = userAreas.find(a => E.dist(a[0], a[1], la, lo) < 150); if (u) u[3] = Math.round(nowS); return false; }
  if (allow && !allow()) return false;
  userAreas.push([la, lo, 250, Math.round(nowS)]); userAreas.sort((a, b) => b[3] - a[3]); userAreas.splice(CFG.userAreas);
  stateDirty = true; return true;
}

// What one address that is not the owner's may add to the monitor's own work on a public monitor, an hour at a time:
// places to poll (/area - one browser looks at a few) and aircraft to follow (/seed - those it has not followed yet);
// beyond it the request is answered, nothing added. (CFG.areaPerHour, CFG.seedPerHour)
const adds = new Map();   // 'kind ip' -> { t: hour, n }
function allowance(kind, ip, cap) {
  return () => {
    const t = Math.floor(Date.now() / 3600e3), k = kind + ' ' + ip, a = adds.get(k);
    if (!a || a.t !== t) { if (adds.size > 20000) adds.clear(); adds.set(k, { t, n: 1 }); return cap >= 1; }
    return ++a.n <= cap;
  };
}

// ---- (22.23) a moment of FR24's playback, named at once: POST /pbmatch {t, f: [[FR24 id, lat, lon, alt ft, type, on the
// ground], ...]} - the flights FR24 shows there without a name. Each is named as the monitor named it live (names.cjs),
// else from the blocked aircraft's tracks: the one kept aircraft where FR24 draws the flight at that moment, at its height,
// of its type, with no other near it, and no other flight of the moment claiming it. With the flight as the monitor logged
// it (take-off and landing), so the browser needs neither adsb.lol's heatmap nor the aircraft's day trace.
const PB = { asked: 0, flights: 0, live: 0, track: 0, reckon: 0, later: 0, waiting: 0 };
const typeFits = (a, b) => { a = String(a || '').toUpperCase(); b = String(b || '').toUpperCase(); return !a || !b || a === b || a.slice(0, 3) === b.slice(0, 3); };
function legAt(hex, t) {
  const m = legs.get(hex); if (!m) return null;
  const ls = [...m.values()].sort((a, b) => a.tStart - b.tStart);
  return ls.find(l => t >= l.tStart - 300 && t <= (l.tEnd || l.tStart) + 300) || ls.find(l => l.tStart > t && l.tStart - t < 3 * 3600) || null;
}
const legOut = l => l ? { from: l.from ? { id: l.from.id, code: l.from.code || '', conf: l.from.conf || '' } : null, to: l.to ? { id: l.to.id, code: l.to.code || '', conf: l.to.conf || '' } : null, tStart: l.tStart, tEnd: l.tEnd, tOff: l.tOff || 0, tOn: l.tOn || 0, ended: !!l.ended, open: !!l.open, startedOnGround: !!l.startedOnGround, startLat: l.startLat, startLon: l.startLon, endLat: l.endLat, endLon: l.endLon } : null;
function pbMatch(t, list) {
  PB.asked++;
  const fl = (Array.isArray(list) ? list : []).filter(f => Array.isArray(f) && Number(f[0]) > 0 && isFinite(f[1]) && isFinite(f[2]) && Math.abs(f[1]) <= 90 && Math.abs(f[2]) <= 180).slice(0, 2000);
  PB.flights += fl.length;
  if (!(t > 1e9) || !fl.length) return [];
  const out = [], done = new Set();
  const row = (id, hex, how) => {
    const b = blocked.get(hex), l = legAt(hex, t), x = ac.get(hex), meta = (x && x.meta) || {};
    const reg = (l && l.reg) || (b && b.reg) || meta.reg || '', type = (l && l.type) || (b && b.type) || meta.type || '', cs = (l && l.cs) || '';
    return [id, hex, reg, type, cs, b ? 1 : meta.mil ? 2 : meta.pia ? 4 : 0, how, legOut(l)];
  };
  // (named live: as it was then - or worked out since, from its path against the tracks)
  for (const r of names.get(fl.map(f => f[0]), t)) { const l = legAt(r[1], t); out.push([r[0], r[1], r[2], r[3], r[4], r[5], r[7] || 'live', legOut(l)]); done.add(Number(r[0])); if (r[7]) PB.later++; else PB.live++; }
  const rest = fl.filter(f => !done.has(Number(f[0])));
  if (!rest.length) return out;
  // (where every kept aircraft was at that moment, by whole degree)
  const grid = new Map();
  for (const p of tracks.at(t)) { const k = Math.floor(p[1]) + ',' + Math.floor(p[2]); (grid.get(k) || grid.set(k, []).get(k)).push(p); }
  const near = (lat, lon) => { const out2 = []; for (let a = -1; a <= 1; a++) for (let o = -1; o <= 1; o++) { const g = grid.get((Math.floor(lat) + a) + ',' + (((Math.floor(lon) + o + 180) % 360 + 360) % 360 - 180)); if (g) out2.push(...g); } return out2; };
  const pick = new Map();   // FR24 id -> hex
  for (const f of rest) {
    const [id, lat, lon, alt, type, gnd] = f;
    const R = gnd ? 3 : 15;
    const c = near(lat, lon).map(p => ({ p, d: E.dist(lat, lon, p[1], p[2]) })).filter(({ p, d }) => {
      if (d > R * 2.5) return false;
      if (!!gnd !== !!p[4] && !(gnd && p[3] != null && p[3] < 1500) && !(p[4] && alt < 1500)) return false;
      if (!gnd && !p[4] && isFinite(alt) && alt > 0 && p[3] != null && Math.abs(alt - p[3]) > 3000) return false;
      const b = blocked.get(p[0]), x = ac.get(p[0]), l = legAt(p[0], t), ty = (l && l.type) || (b && b.type) || (x && x.meta.type) || '';
      return typeFits(type, ty);
    }).sort((a, b) => a.d - b.d);
    if (!c.length || c[0].d > R) continue;
    // (another kept aircraft about as near: not told apart here - left to the browser's own ways)
    if (c[1] && c[1].d < Math.max(2 * c[0].d, c[0].d + 5)) continue;
    pick.set(Number(id), c[0].p[0]);
  }
  // (one aircraft, one flight)
  const n = new Map(); for (const h of pick.values()) n.set(h, (n.get(h) || 0) + 1);
  for (const [id, hex] of pick) if (n.get(hex) === 1 && !out.some(r => r[1] === hex)) { out.push(row(id, hex, 'track')); done.add(Number(id)); PB.track++; }
  // (22.25) The rest: kept waiting - each moment asked about adds where FR24 drew it then - and tried now, its path so
  // far against the tracks carried across their holes (dead reckoning); then again and again in the background
  // (waitLoop) until one aircraft fits. A name found then is in the names: the browser's next ask has it.
  // (all of the moment's noted first: two of them where one aircraft could be - neither, waiting.cjs rival)
  const nowMs = Date.now(), t0 = Date.now(), cache = new Map(), ws = [];
  for (const f of rest) {
    if (done.has(Number(f[0]))) continue;
    const w = waiting.note(f[0], [t, f[1], f[2], f[3], f[5]], { type: f[4], src: 'pb' }, nowMs); if (w) { ws.push(w); PB.waiting++; }
  }
  // (every browser's asks together: a fifth of the monitor's time at most - what is not tried now is in the background's next round)
  if (nowMs - pbSpend.at > 5000) { pbSpend.at = nowMs; pbSpend.ms = 0; }
  const budget = Math.min(+CFG.pbReckonMs || 400, 1000 - pbSpend.ms);
  for (const w of ws) {
    if (Date.now() - t0 > budget) break;
    const m = waiting.tryOne(w, nowMs, cache);
    if (m && !out.some(r => r[1] === m.hex) && waitNamed(w, m, nowMs)) { waiting.forget(w.id); out.push(row(w.id, m.hex, m.how)); PB[m.how === 'track' ? 'track' : 'reckon']++; }
    else { w.tries++; w.next = nowMs + 60000; }
  }
  pbSpend.ms += Date.now() - t0;
  return out;
}
const pbSpend = { at: 0, ms: 0 };

// ---- (22.23) what the engine learns from the last 90 days of every blocked aircraft's flights (the /learn rows), learned
// here into one list of increments to its tables, a few times a day - and handed to the browsers whole (GET /learned):
// each adds it to the tables it was shipped with as the page opens, instead of replaying two weeks of flights itself
const LEARNED_FILE = path.join(STORE, 'learned.json');
let learnedOut = null, learnedBusy = false;   // { ver, asOf, from, days, flights, ops: n, json }
function learnedLoad() {
  try { const j = fs.readFileSync(LEARNED_FILE, 'utf8'), o = JSON.parse(j); if (o && o.ver && Array.isArray(o.ops)) learnedOut = { ver: o.ver, asOf: o.asOf, from: o.from, days: o.days, flights: o.flights, crowd: o.crowd || 0, ops: o.ops.length, builtAt: o.builtAt || 0, builtSeq: o.builtSeq || 0, json: j }; }
  catch (e) { /* none yet */ }
}
async function learnedBuild(nowS) {
  if (learnedBusy) return null; learnedBusy = true;
  try {
    const today = dayOf(nowS), floor = dayOf(nowS - CFG.learnDays * 86400);
    // (the browsers' flights taken so far written first: every one numbered up to now is in this build)
    crowdLearnSave(); const upTo = learnSeq;
    const dayList = dir => fs.existsSync(dir) ? fs.readdirSync(dir).map(f => (/^(\d{4}-\d\d-\d\d)\.json$/.exec(f) || [])[1]).filter(d => d && d >= floor && d < today) : [];
    const days = [...new Set(dayList(LEARN_DIR).concat(dayList(LEARN_CROWD_DIR)))].sort();
    if (!days.length) return null;
    const col = E.learnCollector(), t0 = Date.now(); let crowd = 0;
    // (a day at a time, in slices: the monitor answers the browsers meanwhile; the browsers' flights of the day with it)
    for (const d of days) {
      let rows = []; try { rows = JSON.parse(fs.readFileSync(path.join(LEARN_DIR, d + '.json'), 'utf8')); } catch (e) { rows = []; }
      const more = crowdRows(d, rows, upTo); crowd += more.length; rows = rows.concat(more);
      for (let i = 0; i < rows.length; i += 2000) { col.add(rows.slice(i, i + 2000)); await new Promise(r => setImmediate(r)); }
    }
    const ops = col.ops(), o = { v: 1, ver: days[days.length - 1] + '.' + Math.round(nowS), asOf: days[days.length - 1], from: days[0], days: days.length, flights: col.flights, crowd, builtAt: Math.round(nowS), builtSeq: upTo, ops };
    const json = JSON.stringify(o);
    fs.mkdirSync(STORE, { recursive: true }); fs.writeFileSync(LEARNED_FILE + '.tmp', json); fs.renameSync(LEARNED_FILE + '.tmp', LEARNED_FILE);
    learnedOut = { ver: o.ver, asOf: o.asOf, from: o.from, days: o.days, flights: o.flights, crowd, ops: ops.length, builtAt: o.builtAt, builtSeq: upTo, json };
    log('learned', o.flights, 'flights of', o.days, 'days into', ops.length, 'increments,', Math.round(json.length / 1e5) / 10, 'MB in', Date.now() - t0, 'ms');
    return learnedOut;
  } finally { learnedBusy = false; }
}
// (built again every six hours - and after midnight's rebuilds have gone through: no day left to rebuild)
function learnedDue(nowS) {
  if (learnedBusy) return;
  const stale = !learnedOut || nowS - (learnedOut.builtAt || 0) >= 6 * 3600 || (learnedOut.asOf < dayOf(nowS - 86400) && !histQ.length && nowS - (learnedOut.builtAt || 0) >= 1800);
  if (stale) learnedBuild(nowS).catch(e => log('learned', String(e && e.stack || e)));
}

// ---- answers -------------------------------------------------------------------------------------------------------
// (an aircraft's flights as its log shows them: a part-copy dropped, a missing end taken from the next take-off - the
// same post-pass as the userscript's logs; on copies, the kept flights stay as seen)
const chained = m => E.chainLegs(E.stitchLegs([...m.values()].map(l => Object.assign({}, l))));
// (the days older than those held in memory: from their files on disk, the last few read kept)
const diskDays = new Map();
function diskLegs(day) {
  if (diskDays.has(day)) return diskDays.get(day);
  let list = []; try { list = JSON.parse(fs.readFileSync(path.join(STORE, 'legs-' + day + '.json'), 'utf8')); } catch (e) { list = []; }
  diskDays.set(day, list); if (diskDays.size > 20) diskDays.delete(diskDays.keys().next().value);
  return list;
}
// (back down where it took off without having flown - a taxi with the transponder saying "airborne", a take-off seen in
// two pieces: not a flight on any board)
const flewOk = l => !E.localFlew || E.localFlew(l, E.classify({ hex: l.hex || '', type: l.type || '', reg: l.reg || '', cs: l.cs || '' }));
// (1.1.0) Each airport's flights in the live log, gathered once a minute - an airport's answer reads its own, not every
// aircraft's (Heathrow's took over a second)
let apIdx = { at: 0, m: new Map() };
// (1.3.1: the flights by airport, made again a slice at a time while the one before goes on answering - it was made in one
// go, every flight held gone through, on whichever request came first after a minute; only the very first is made at once)
let apIdxBusy = false;
function apIdxMake(sync) {
  const m = new Map(), add = (id, l) => { if (id) (m.get(id) || m.set(id, []).get(id)).push(l); };
  const one = lm => { for (const l of lm.values()) { const a = l.from && l.from.id, b = l.to && l.to.id; add(a, l); if (b !== a) add(b, l); } };
  if (sync) { for (const lm of legs.values()) one(lm); apIdx = { at: Date.now(), m }; return null; }
  return (async () => {
    let t = Date.now();
    for (const lm of legs.values()) { one(lm); if (Date.now() - t >= 12) { await new Promise(r => setImmediate(r)); t = Date.now(); } }
    apIdx = { at: Date.now(), m };
  })();
}
function apLegs(apId) {
  if (!apIdx.at) apIdxMake(true);
  else if (Date.now() - apIdx.at > 60000 && !apIdxBusy) { apIdxBusy = true; apIdxMake(false).catch(e => log('airport index', String(e && e.message || e))).finally(() => { apIdxBusy = false; }); }
  return apIdx.m.get(apId) || [];
}
// /airport: its runways and frequencies, runway use and each day's movements (airport.cjs answer, apstats.cjs counts) - a
// day's take-offs and landings the more of public ADS-B's count and FR24's own rows of it (boards.cjs: Portimao, out of
// public receivers' reach, had none). Worked out at most once a minute an airport; asked for, its board is wanted here
const apAnswers = new Map();
function airportAnswer(apId, nowS, days, hist) {
  if (apId < 1e7) BD.want(apId);   // (FR24 keeps no board of an airport it does not list)
  const key = apId + ':' + days + ':' + hist, c = apAnswers.get(key);
  if (c && Date.now() - c.at < 60000) return c.v;
  const v = APT.answer(apId, apLegs(apId), nowS, days, AS, hist);
  // (1.3.4: an OurAirports airport's kind - a heliport's window lists its pads, not runways)
  if (v && v.known && apId >= 1e7) { const o = OAAP.get(apId); if (o) v.kind = o.kind || ''; }
  // (1.3) the runways of the window as the runway log has them - every flight's, from FR24's own tracks (1.2.10-1.2.12's
  // rules) - over what the day files and the ADS-B legs counted: each runway's take-offs and landings, the larger of the two
  if (v && v.known && Array.isArray(v.usage)) {
    const rl = RL.movements(apId, nowS - days * 86400, nowS);
    if (rl.length) {
      const m = new Map(v.usage.map(u => [u[0], [u[1] || 0, u[2] || 0]])), c = new Map();
      for (const x of rl) { const u = c.get(x[0]) || c.set(x[0], [0, 0]).get(x[0]); u[x[1] ? 1 : 0]++; }
      for (const [r, u] of c) { const o = m.get(r) || [0, 0]; m.set(r, [Math.max(o[0], u[0]), Math.max(o[1], u[1])]); }
      v.usage = [...m].map(([r, u]) => [r, u[0], u[1]]).sort((x, y) => (y[1] + y[2]) - (x[1] + x[2]) || x[0].localeCompare(y[0]));
      v.withRunway = v.usage.reduce((n, u) => n + u[1] + u[2], 0); v.rwyLog = rl.length;
    }
  }
  if (v && v.known && Array.isArray(v.daily)) {
    // (FR24's own count of a day: its rows, and the blocked aircraft's take-offs and landings there it does not show -
    // seen here)
    const fc = BD.counts(apId), bl = new Map(), sure = e => !!e && (e.conf === 'ground' || e.conf === 'low');
    for (const l of apLegs(apId)) {
      if (!(l.ladd || blocked.has(l.hex))) continue;
      const tO = l.tOff || l.tStart, tL = l.tOn || l.tEnd;
      if (l.from && l.from.id === apId && sure(l.from) && tO <= nowS) { const c = bl.get(dayOf(tO)) || bl.set(dayOf(tO), [0, 0]).get(dayOf(tO)); c[0]++; }
      if (l.to && l.to.id === apId && sure(l.to) && !l.open && tL <= nowS) { const c = bl.get(dayOf(tL)) || bl.set(dayOf(tL), [0, 0]).get(dayOf(tL)); c[1]++; }
    }
    const fr = d => { const f = fc.get(d); if (!f) return null; const b = bl.get(d) || [0, 0]; return [f[0] + b[0], f[1] + b[1]]; };
    v.daily = v.daily.map(x => { const f = fr(x[0]); return f && (f[0] > x[1] || f[1] > x[2]) ? [x[0], Math.max(x[1], f[0]), Math.max(x[2], f[1]), x[3], 1] : x; });
    // (a day FR24's rows have and ADS-B's count has not: added)
    const have = new Set(v.daily.map(x => x[0]));
    for (let k = 0; k < hist; k++) { const d = dayOf(nowS - k * 86400), f = fr(d); if (f && !have.has(d)) v.daily.push([d, f[0], f[1], 'live', 1]); }
    v.daily.sort((a, b) => b[0].localeCompare(a[0]));
  }
  apAnswers.set(key, { at: Date.now(), v }); if (apAnswers.size > 2000) apAnswers.delete(apAnswers.keys().next().value);
  return v;
}
// POST /boardrows: FR24's own rows of airport boards a browser read - { list: [{ ap, kind, rows }] } - kept for every browser
// (boards.cjs; only FR24's data, every field checked; 60,000 rows an hour from one address at most)
const bdHits = new Map();
function boardRows(d, ctx) {
  const list = d && Array.isArray(d.list) ? d.list.slice(0, 40) : [], h = Math.floor(Date.now() / 3600e3), key = ctx && ctx.ip || '';
  let c = bdHits.get(key); if (!c || c.h !== h) { c = { h, n: 0 }; bdHits.set(key, c); if (bdHits.size > 5000) bdHits.delete(bdHits.keys().next().value); }
  let taken = 0;
  for (const x of list) {
    if (!x || !Array.isArray(x.rows) || (!(ctx && ctx.admin) && c.n >= 60000)) continue;
    c.n += x.rows.length; taken += BD.put(+x.ap, x.kind, x.rows, ctx && ctx.admin ? 'owner' : 'crowd');
  }
  return { v: 1, taken };
}
function boardLegs(apId, lo, hi) {
  const out = [], memFrom = Date.now() / 1000 - KEEP_LADD;
  if (lo < memFrom) {
    const byHex = new Map();
    for (const d of daysBetween(Math.max(lo - 86400, Date.parse('2020-01-01') / 1000), Math.min(hi, memFrom))) for (const l of diskLegs(d)) if (l && l.hex && l.ladd) (byHex.get(l.hex) || byHex.set(l.hex, []).get(l.hex)).push(l);
    for (const [hex, list] of byHex) {
      const hit = E.chainLegs(E.stitchLegs(list.map(l => Object.assign({}, l)))).filter(l => ((l.from && l.from.id === apId) || (l.to && l.to.id === apId)) && (l.tEnd || l.tStart) >= lo && (l.tOff || l.tStart) <= Math.min(hi, memFrom) && flewOk(Object.assign({ hex }, l)));
      if (hit.length) out.push({ hex, reg: hit[0].reg, type: ((blocked.get(hex) || {}).ft) || hit[0].type, ladd: true, legs: hit });
    }
    if (hi < memFrom) return out;
  }
  const touches = l => (l.from && l.from.id === apId) || (l.to && l.to.id === apId);
  for (const [hex, m] of legs) {
    // (a missing end is only ever taken from a neighbouring flight's: an aircraft none of whose flights touch the airport has
    // none there after the post-pass either)
    // (its log read only for an aircraft at the airport, or with a flight of the time asked whose end is not known - one
    // lost into or out of it, maybe)
    const mine = [...m.values()].some(touches);
    if (!mine && ![...m.values()].some(l => (!l.from || !l.to) && !l.open && (l.tEnd || l.tStart) >= lo - 86400 && (l.tOff || l.tStart) <= hi + 86400)) continue;
    const hd = histBoardOf(hex);
    if (!mine && !(hd && hd.legs.some(touches))) continue;
    const hit = boardChain(hex, m, hd).filter(l => touches(l) && (l.tEnd || l.tStart) >= lo && (l.tOff || l.tStart) <= hi && flewOk(Object.assign({ hex }, l)));
    if (hit.length) {
      const o = out.find(x => x.hex === hex); if (o) { o.legs = o.legs.concat(hit.filter(l => !o.legs.some(k => Math.abs(k.tStart - l.tStart) < 60))); continue; }
      const x = ac.get(hex), b = blocked.get(hex), r = hit.find(l => l.reg) || {}, t = hit.find(l => l.type) || {};
      out.push({ hex, reg: r.reg || (x && x.meta && x.meta.reg) || (b && b.reg) || '', type: (b && b.ft) || t.type || (x && x.meta && x.meta.type) || (b && b.type) || '', ladd: isBlocked(hex) || !!hit[0].ladd, legs: hit });
    }
  }
  return out;
}
// (1.2.3) A blocked aircraft's days rebuilt from the ADS-B archives - its log, as /hist serves it - beside its live record:
// a flight the live record holds without an end, the monitor restarted while it flew (N609WB and N650TJ out of Teterboro
// on 31 Oct, both cut at the 1.2.1 restart: "N/A" on the board while their logs had Burbank and Peachtree), is on the
// boards as its log has it. The file read again only when it changes - looked at once a minute at most
const histBoard = new Map();
function histBoardOf(hex) {
  if (!blocked.has(hex)) return null;
  const now = Date.now(), c = histBoard.get(hex);
  if (c && now - c.at < 60000) return c.v;
  let mt = 0; try { mt = fs.statSync(histFile(hex)).mtimeMs; } catch (e) { mt = 0; }
  let v = c && c.m === mt ? c.v : null;
  if (!v && mt) {
    const h = histRead(hex), cut = now / 1000 - KEEP_LADD - 86400;
    v = { days: new Set(Object.keys(h.days).filter(d => h.days[d] >= 0 && !(h.part && h.part[d]))), legs: h.legs.filter(l => l && (l.tEnd || l.tStart) >= cut && (l.from || l.to)) };
  }
  histBoard.set(hex, { at: now, m: mt, v }); if (histBoard.size > 20000) histBoard.delete(histBoard.keys().next().value);
  return v;
}
// (its flights for the boards: the rebuilt days' own, the live record's of the days not rebuilt yet, and a live one a rebuilt
// day has nothing of at its time - as its log puts them together, logOf)
function boardChain(hex, m, hd) {
  if (!hd || !hd.legs.length) return chained(m);
  const live = [...m.values()].filter(l => !hd.days.has(slashDay(dayOf(l.tStart))) || !hd.legs.some(k => k.tStart < (l.tEnd || l.tStart) + 600 && (k.tEnd || k.tStart) > l.tStart - 600));
  return E.chainLegs(E.stitchLegs(hd.legs.concat(live).map(l => Object.assign({}, l))));
}
// (the aircraft of a type whose last flight - the latest of all kept - ended at an airport in the last 14 days: parked
// there since, as far as anyone heard. For a blocked aircraft on an apron the public networks do not hear)
function parkedAt(apId, type, nowS) {
  const out = [];
  for (const [hex, m] of legs) {
    let last = null; for (const l of m.values()) if (!last || (l.tOff || l.tStart) > (last.tOff || last.tStart)) last = l;
    if (!last || last.open || !last.ended || !last.to || last.to.id !== apId || nowS - (last.tEnd || 0) > 14 * 86400) continue;
    if (type && last.type !== type) continue;
    out.push({ hex, reg: last.reg || '', type: last.type || '', ladd: isBlocked(hex) || !!last.ladd, last });
  }
  return out;
}
// (the blocked jets - and every other business jet, or jet of a type no database names yet, last heard cruising: a
// brand-new airframe has no LADD flag anywhere yet - N88RZ, a 2026 G500, left Ireland for the Atlantic unknown)
function lastHeard(nowS) {
  const out = [];
  for (const [hex, x] of ac) {
    const p = x.meta.lastPos; if (!p || nowS - p.t > 14 * 3600 || p.alt === 'ground') continue;
    const bl = isBlocked(hex), cruising = p.alt > 15000 && p.gs > 200 && nowS - p.t < 6 * 3600;
    if (!bl && !(cruising && (!x.meta.type || /bizjet|heavybiz/.test(E.classify({ hex, type: x.meta.type, reg: x.meta.reg || '', cs: x.meta.cs || '' }))))) continue;
    out.push({ hex, reg: x.meta.reg || '', type: x.meta.type || '', cs: x.meta.cs || '', ladd: bl, t: p.t, lat: p.lat, lon: p.lon, alt: p.alt, gs: p.gs, trk: p.trk });
  }
  return out;
}
// The live list: every LADD / military / PIA / blocked aircraft with a position in the last few minutes, each as its
// newest report with seen_pos counted to now - plus, where a flight is under way, where it took off (_from: [FR24
// airport id, how sure], _off: take-off time). age: seconds since each list last answered (null: never)
function liveList(nowMs, since) {
  const nowS = nowMs / 1000, out = [];
  for (const [hex, l] of live) {
    if (nowS - l.t > CFG.liveMaxAge || (since && !(l.upd > since))) continue;
    const o = Object.assign({}, l.a, { seen_pos: Math.max(0, Math.round((nowS - l.t) * 10) / 10) });
    const m = legs.get(hex); let open = null; if (m) for (const g of m.values()) if (g.open && (!open || g.tStart > open.tStart)) open = g;
    if (open && open.from) o._from = [open.from.id, open.from.conf]; if (open && open.tOff) o._off = open.tOff;
    out.push(o);
  }
  const age = k => lastOk[k] ? Math.round((nowMs - lastOk[k]) / 1000) : null;
  const mil = [age('mil'), age('fi'), age('adsbx')].filter(x => x != null);
  return { v: 1, now: nowMs, full: !since, age: { ladd: age('ladd'), mil: mil.length ? Math.min(...mil) : null, pia: age('pia'), hex: age('hex') }, ac: out };
}
// Every flight kept under a callsign - a flight number's page on FR24 that has no history of it (VSB96, BAE Systems' PC-24
// shuttle Barrow - Farnborough): newest first, 200 at most
// (1.0.1: the aircraft's whole log - logOf - as its log page has it: the days rebuilt from adsb.lol's archive with the live
// log's flights, each flight once and whole - not the live log alone, cut where the monitor's memory of a flight began:
// N811MK's page had "Naples -> -" and "- -> Trenton" for one flight, and missed days its log had)
function flightsOfCs(cs) {
  cs = String(cs || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); const out = []; if (!cs) return out;
  const same = l => String(l.cs || '').toUpperCase().replace(/[^A-Z0-9]/g, '') === cs;
  for (const [hex, m] of legs) {
    if (![...m.values()].some(same)) continue;
    const meta = [...m.values()].pop() || {}, list = blocked.has(hex) ? logOf(hex) : chained(m);
    for (const l of list) if (same(l)) out.push(Object.assign({}, l, { hex, reg: l.reg || meta.reg || (blocked.get(hex) || {}).reg || '', type: l.type || meta.type || '', ladd: isBlocked(hex) || !!l.ladd }));
  }
  return out.sort((a, b) => b.tStart - a.tStart).slice(0, 200);
}
const hexList = (s, max) => String(s || '').toLowerCase().split(',').map(h => h.trim()).filter(h => /^[0-9a-f]{6}$/.test(h)).slice(0, max);
// ---- who asked for what: the dashboard (/dash, a page; /stats, its numbers - behind the secret like the rest) ----------
const reqs = [], byPath = {}, byClient = new Map();
const reqTotals = { total: 0, unauthorized: 0, limited: 0, errors: 0 };
function noteReq(ip, path, status, ms) {
  const t = Date.now(), p = path.split('?')[0];
  // (a public monitor keeps no query: where a browser's map is, which aircraft it opened, are not kept against its address)
  reqs.push({ t, ip, path: (PUBLIC ? p : path).slice(0, 120), status, ms }); if (reqs.length > 2000) reqs.splice(0, reqs.length - 2000);
  reqTotals.total++; if (status === 401) reqTotals.unauthorized++; else if (status === 429) reqTotals.limited++; else if (status >= 500) reqTotals.errors++;
  const e = byPath[p] || (byPath[p] = { n: 0, ms: 0, errors: 0 }); e.n++; e.ms += ms; if (status >= 400) e.errors++;
  let c = byClient.get(ip); if (!c) { c = { n: 0, first: t, last: t, paths: {}, denied: [0, 0] }; byClient.set(ip, c); if (byClient.size > 2000) byClient.delete(byClient.keys().next().value); }
  c.n++; c.last = t; c.paths[p] = (c.paths[p] || 0) + 1; if (status === 401) c.denied[0]++; else if (status === 429) c.denied[1]++;
}
function monStatus() {
  const now = Date.now(), age = k => lastOk[k] ? Math.round((now - lastOk[k]) / 1000) : null;
  return { polls: stats.polls, hexPolls: stats.hexPolls, fails: stats.fails, lastErr: stats.lastErr, laddAt: lastLadd.at, aircraft: ac.size, blocked: blocked.size, withLegs: legs.size, legs: [...legs.values()].reduce((n, m) => n + m.size, 0), backfillQueue: backQ.length,
    live: live.size, listAge: { ladd: age('ladd'), mil: age('mil'), fi: age('fi'), pia: age('pia'), hex: age('hex'), area: age('area'), fiArea: age('fiArea'), adsbx: age('adsbx'), osky: age('osky'), tat: age('tat') }, tat: { polls: TAT.polls, fails: TAT.fails, last: TAT.last, aircraft: TAT.aircraft, taken: TAT.taken, every: +CFG.tatEvery || 0 }, listPolls: stats.listPolls, adsbx: { key: !!CFG.adsbxKey, today: adsbxUse.n, cap: CFG.adsbxDaily }, apiLastMin: gate.sent.filter(t => now - t < 60000).length,
    hist: Object.assign({ queue: histQ.length, closed }, histStats),
    central: Object.assign({}, central.stats, { round: CR }), scores: SC.summary(), boards: Object.assign({}, BD.stats, { wanted: BD.wanted.size }), nets: netSt, archive: Object.assign({ on: +CFG.archiveDays || 0, have: archHave(), idx: idxHave(), atrace: ARC }, AR, { world: worldStatus() }),
    datalink: Object.assign({ on: !!CFG.datalink, aircraft: datalink.byReg.size, byAddress: datalink.byHex.size }, datalink.stats),
    oaap: Object.assign({}, OAAP.stats, { at: OAAP.at, store: OAAP.file !== path.join(DATA, 'oa_airports.csv') }), oarwy: Object.assign({}, OARW.stats, { known: APT.size }),
    airframes: Object.assign({}, AF.stats, { on: !!CFG.airframes && !!CFG.datalink, aircraft: AF.tails.size, stations: AF.stations.size }),
    csRoute: Object.assign({}, CSR.stats, { on: !!CFG.datalink && CFG.csRoute !== false, callsigns: CSR.cache.size }),
    opensky: Object.assign({}, OS.stats, OSK, { ends: OSE.stats }),
    tracks: Object.assign({ days: tracks.days }, tracks.stats), playback: PB,
    waiting: { flights: waiting.size, playback: waiting.count('pb'), live: waiting.count('live'), named: waiting.stats.named, tries: waiting.stats.tries, expired: waiting.stats.expired, rounds: WAIT.rounds, lastMs: WAIT.lastMs },
    learned: learnedOut ? { ver: learnedOut.ver, from: learnedOut.from, asOf: learnedOut.asOf, days: learnedOut.days, flights: learnedOut.flights, fromBrowsers: learnedOut.crowd || 0, ops: learnedOut.ops, mb: Math.round(learnedOut.json.length / 1e5) / 10 } : null, backfillWaits: backWaits.n,
    shared: { routes: ident.stats.routes || 0, routesRefused: ident.stats.routeRefused || 0, confirmationsWithdrawn: ident.stats.routeWithdrawn || 0, routesShown: [...ident.ids.values()].filter(R => R.crowd).length, destsDropped: (ident.stats.routeAged || 0) + (ident.stats.routeContra || 0), learnRows: LC },
    onground: { aircraft: OG.size, airports: OG.airports, ground: OG.stats.ground, landed: OG.stats.landed, left: OG.stats.left, saved: OG.stats.saved, loaded: OG.stats.loaded, err: OG.stats.err || '' },
    fr24fix: Object.assign({ at: fixAt ? Math.round(fixAt) : 0 }, F24FIX),
    fr24fn: { following: FN.open, callsigns: FN.callsigns, seen: FN.stats.seen, flights: FN.stats.flights, written: FN.stats.written, queries: FN.stats.queries, sched: { held: FN.scheduled, noted: FN.stats.sched, written: FN.stats.schedWritten, asked: FN.stats.schedAsked }, err: FN.stats.err },
    runways: { logged: RL.stats.logged, live: RL.stats.live, trail: RL.stats.trail, fit: RL.stats.fit, flights: RL.stats.flights, hot: RL.stats.hot || 0, hotErr: RL.stats.hotErr || '', err: RL.stats.err, low: LOW, pace: PACE.factor, paceUntil: PACE.factor > 1 ? Math.round((PACE.until - now) / 1000) : 0 },
    fr24: { scanning: !!CFG.fr24Scan, headersFrom: fr24.st.hdr ? 'browser' : 'default', ok: fr24.st.ok, fails: fr24.st.fails, lastErr: fr24.st.lastErr, lastOkAgo: fr24.st.lastOkAt ? Math.round((now - fr24.st.lastOkAt) / 1000) : null, paused: fr24.st.pauseUntil > now ? Math.round((fr24.st.pauseUntil - now) / 1000) : 0, scans: F24.scans, last: F24.last, fields: FR.MASKS[Math.min(F24.mask, FR.MASKS.length - 1)].join(','), routeOk: F24.routeOk, hexOk: F24.hexOk, noRoute: naF.size,
      flights: ident.flights.size, named: ident.ids.size, unnamed: [...ident.flights.values()].filter(F => !ident.ids.has(F.id) && now - F.seen < 600000).length, matched: ident.stats.matched, revoked: ident.stats.revoked, lookups: ident.stats.lookups, trails: ident.stats.trails, trailQueue: ident.trailQ.length, dest: dest.stats, logged: F24.logged, fr24Track: F24T, fr24Raw: Object.assign({ pending: fr24raw.pending, held: fr24raw.held, runwaysKnown: rwyKnown.size }, fr24raw.stats), fr24Scan: Object.assign({ keepDays: +CFG.fr24ScanDays === 0 ? 0 : +CFG.fr24ScanDays || 365, minFreeGb: +CFG.fr24ScanFreeGb || 30, pending: fr24scan.pending, held: fr24scan.held, following: scanLast.size }, fr24scan.stats, { rounds: SCN.rounds, kept: SCN.points, estimated: SCN.estimated, freedDays: SCN.freed, freedDay: SCN.freedDay, cruise: Object.assign({ every: cruiseEvery() }, SCN.cruise) }), fr24Keep: KEEP.stats(),
      archive: { names: names.size, added: names.stats.added, withdrawn: names.stats.dropped, servedToPlayback: names.stats.served }, crowd: { public: PUBLIC, refused: ident.stats.crowdRefused || 0, waiting: ident.stats.crowdPending || 0 } },
    wx: { cells: wx.stats.cells, requests: wx.stats.requests, today: wx.stats.used, fails: wx.stats.fails, lastErr: wx.stats.lastErr, estimated: wx.stats.estimated, waiting: wx.want.size },
    wxmap: WXMAP_ON ? wxmap.status() : { off: true },
    apwx: APWX.stats,
    tel: { aircraft: tel.size, added: tel.stats.added, fromBrowsers: tel.stats.crowd || 0, refused: tel.stats.crowdBad || 0, served: tel.stats.served, asked: tel.stats.asked, missed: tel.stats.missed },
    owners: owners.status(), acdb: Object.assign(AC.status(), { sweptDay: ACS.day, sweptQueued: ACS.queued }), actypes: ACT.status(), ages: Object.assign(AGES.status(), { learnedFrom: AGS.n }), loop: Object.assign(lagStats(), heapStats(), { prof: PROF.stats, dayMemo: { aircraft: dayMemo.size, mb: Math.round(dayMemoChars / 1e5) / 10, hits: DM.hits, misses: DM.misses } }),
    areas: CFG.areas.concat(userAreas).map(a => a.slice(0, 2)), paused: Object.fromEntries(Object.entries(pause).filter(([, t]) => t > now).map(([h, t]) => [h, Math.round((t - now) / 1000)])) };
}
function dashStats() {
  const now = Date.now(), minAgo = now - 60000, os = require('os'), mem = process.memoryUsage(), recent = reqs.filter(r => r.t > minAgo);
  const lastMin = (key, v) => recent.filter(r => r[key] === v).length;
  return {
    uptimeS: process.uptime(), ver: MON_VER, commit: MON_COMMIT, controls: TOKEN ? controls() : null,
    // (the installs counted, in short - /admin/installs has the rest; the versions; the store on disk)
    installs: (s => ({ people: s.people, installs: s.installs, active: s.active, outdated: s.outdated, counting: opts.counting }))(instSummary()),
    versions: verInfo(), disk: diskNow(), options: { public: PUBLIC, rate: RATE, counting: opts.counting, notice: !!opts.notice, minVer: opts.minVer },
    mon: monStatus(),
    srv: { rss: mem.rss, heap: mem.heapUsed, totalMem: os.totalmem(), freeMem: os.freemem(), load: os.loadavg(), cpus: os.cpus().length },
    req: { total: reqTotals.total, lastMin: recent.length, clients: byClient.size, unauthorized: reqTotals.unauthorized, limited: reqTotals.limited, errors: reqTotals.errors },
    endpoints: Object.entries(byPath).map(([path, e]) => ({ path, n: e.n, lastMin: lastMin('path', path) + recent.filter(r => r.path.startsWith(path + '?')).length, avgMs: Math.round(e.ms / e.n), errors: e.errors })).sort((a, b) => b.n - a.n),
    clients: [...byClient].map(([ip, c]) => ({ ip, n: c.n, lastMin: lastMin('ip', ip), first: c.first, last: c.last, top: Object.entries(c.paths).sort((a, b) => b[1] - a[1])[0][0], denied: c.denied[0] + ' / ' + c.denied[1] })).sort((a, b) => b.last - a.last).slice(0, 100),
    recent: reqs.slice(-80).reverse()
  };
}
// ---- the owner's controls: what the LADD Unblock window does in place of a terminal on the server -------------------
// Only with the secret (never on a monitor with none set). /admin/update runs deploy.sh - the newest commit of the branch,
// checked, restarted, rolled back if it does not answer - as a unit of its own (systemd-run), so restarting this service
// does not stop it half way; its output is kept in the store (deploy-last.log). /admin/restart saves and exits, and systemd
// starts it again. Neither is offered where they cannot work: not under systemd, not a git checkout.
const MON_VER = (() => { try { return JSON.parse(fs.readFileSync(path.join(DIR, '..', 'package.json'), 'utf8')).version || ''; } catch (e) { return ''; } })();
const MON_COMMIT = (() => { try { return require('child_process').execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: DIR, timeout: 5000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (e) { return ''; } })();
const UNDER_SYSTEMD = !!process.env.INVOCATION_ID;
const CAN_DEPLOY = process.platform === 'linux' && UNDER_SYSTEMD && fs.existsSync(path.join(DIR, 'deploy.sh')) && fs.existsSync(path.join(DIR, '..', '.git'));
const DEPLOY_LOG = path.join(STORE, 'deploy-last.log');
const ctl = { deployAt: 0, restartAt: 0, stop: null };
const controls = () => ({ update: CAN_DEPLOY, restart: UNDER_SYSTEMD, reset: true });
function deployLogTail() {
  try { const st = fs.statSync(DEPLOY_LOG); const txt = fs.readFileSync(DEPLOY_LOG, 'utf8'); return { at: st.mtimeMs, text: scrub(txt.split('\n').slice(-40).join('\n')).slice(-6000) }; } catch (e) { return null; }
}
// ---- installs counted (POST /hello - installs.cjs), the owner's options, the newest version, the store's size ---------
const INST = require('./installs.cjs');
const installs = INST.createInstalls({ store: STORE });
// The owner's options (GET / POST /admin/options), kept in STORE/admin-options.json: notice - a word to every copy of the
// script (500 characters at most); minVer - the oldest version it should still run ('' none); counting - installs counted
// (off: /hello still answers, nothing is kept); public / rate - over MON_PUBLIC / MON_RATE / monitor.json while set (null:
// back to those)
const OPT_FILE = path.join(STORE, 'admin-options.json');
const opts = { notice: '', minVer: '', counting: true };
function applyOptions() { PUBLIC = typeof opts.public === 'boolean' ? opts.public : PUBLIC0; RATE = Number.isInteger(opts.rate) ? opts.rate : rateFor(PUBLIC); }
const optionsOut = () => ({ notice: opts.notice, minVer: opts.minVer, counting: opts.counting, public: PUBLIC, rate: RATE, startup: { public: PUBLIC0, rate: rateFor(PUBLIC0) }, overridden: { public: 'public' in opts, rate: 'rate' in opts } });
// (a change: checked whole before any of it is taken - a string: why it was refused)
function optionsSet(b, save) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return 'a JSON object of options';
  const o = {};
  for (const [k, v] of Object.entries(b)) {
    if (k === 'notice') { if (typeof v !== 'string' || v.length > 500) return 'notice: text of 500 characters at most'; o.notice = v.replace(/[\x00-\x09\x0b-\x1f\x7f]/g, '').trim(); }
    else if (k === 'minVer') { if (typeof v !== 'string' || (v && !/^\d{1,4}\.\d{1,4}\.\d{1,6}$/.test(v))) return 'minVer: empty or a version x.y.z'; o.minVer = v; }
    else if (k === 'counting') { if (typeof v !== 'boolean') return 'counting: true or false'; o.counting = v; }
    else if (k === 'public') { if (v !== null && typeof v !== 'boolean') return 'public: true, false or null'; o.public = v; }
    else if (k === 'rate') { if (v !== null && !(Number.isInteger(v) && v >= 0 && v <= 10000)) return 'rate: a whole number from 0 to 10000, or null'; o.rate = v; }
    else return 'no option ' + String(k).slice(0, 40);
  }
  for (const [k, v] of Object.entries(o)) if (v === null) delete opts[k]; else opts[k] = v;
  applyOptions();
  if (save !== false) { fs.mkdirSync(STORE, { recursive: true }); fs.writeFileSync(OPT_FILE + '.tmp', JSON.stringify(opts, null, 1)); fs.renameSync(OPT_FILE + '.tmp', OPT_FILE); }
  return null;
}
function optionsLoad() {
  let o; try { o = JSON.parse(fs.readFileSync(OPT_FILE, 'utf8')); } catch (e) { return false; }
  const err = optionsSet(o, false); if (err) log('admin-options.json not taken:', err);
  return !err;
}
// (the newest version: the repository's package.json on GitHub, at start and hourly; while it cannot be read, the last one
// read - or this monitor's own)
const VER_URL = 'https://raw.githubusercontent.com/FinlayC1/fr24-ladd-unblocker/main/package.json';
const latest = { ver: '', at: 0, err: '' };
const latestVer = () => latest.ver || MON_VER;
async function latestCheck() {
  try {
    const r = await global.fetch(VER_URL, { headers: { 'User-Agent': 'fr24-ladd-unblocker-monitor' }, signal: AbortSignal.timeout(15000) });
    if (r.status !== 200) throw new Error('HTTP ' + r.status);
    const v = String(JSON.parse(await r.text()).version || '');
    if (!/^\d{1,4}\.\d{1,4}\.\d{1,6}$/.test(v)) throw new Error('no version in it');
    Object.assign(latest, { ver: v, at: Date.now(), err: '' });
  } catch (e) { latest.err = String(e && e.message || e).slice(0, 200); }
  instCache = null;
  return latestVer();
}
const verInfo = () => ({ monitor: MON_VER, latest: latestVer(), fromGitHub: latest.at || null, err: latest.err, monitorBehind: !!MON_VER && INST.cmpVer(MON_VER, latestVer()) < 0 });
// (what the store takes on disk - walked at most every 10 minutes, in the background - and the disk's free space)
const disk = { at: 0, bytes: 0, files: 0, free: null, total: null, busy: false };
async function diskScan() {
  if (disk.busy) return; disk.busy = true;
  let bytes = 0, files = 0;
  const walk = async d => { let es; try { es = await fs.promises.readdir(d, { withFileTypes: true }); } catch (e) { return; } for (const e of es) { const p = path.join(d, e.name); if (e.isDirectory()) await walk(p); else if (e.isFile()) { try { bytes += (await fs.promises.stat(p)).size; files++; } catch (e2) { /* gone */ } } } };
  try {
    await walk(STORE);
    if (fs.promises.statfs) { try { const s = await fs.promises.statfs(fs.existsSync(STORE) ? STORE : DIR); disk.free = s.bavail * s.bsize; disk.total = s.blocks * s.bsize; } catch (e) { /* not here */ } }
    Object.assign(disk, { at: Date.now(), bytes, files });
  } finally { disk.busy = false; }
}
const diskNow = () => { if (Date.now() - disk.at > 600000) diskScan().catch(() => {}); return disk.at ? { bytes: disk.bytes, files: disk.files, free: disk.free, total: disk.total, at: disk.at } : null; };
// (the counts, worked out at most every 15 s - the dashboard asks every 5 - and again after a hello or a new `latest`)
let instCache = null;
const instSummary = () => { const now = Date.now(); if (!instCache || now - instCache.at > 15000) instCache = { at: now, s: installs.summary(now, latestVer()) }; return instCache.s; };
// GET /badge: shields.io's endpoint format - the people counted, worked out every 10 minutes
let badgeOut = null;
function badge() {
  if (!badgeOut || Date.now() - badgeOut.at > 600000) badgeOut = { at: Date.now(), body: JSON.stringify({ schemaVersion: 1, label: 'users', message: String(new Set(installs.groups().values()).size), color: '1f6feb' }) };
  return badgeOut.body;
}
// POST /hello: one install saying it is there (installs.cjs) - kept unless counting is off; the answer: the newest version,
// the owner's notice and the oldest version it should run. null: refused. (Never logged: neither the hello nor the address)
function helloAnswer(d, ip) {
  const h = INST.valid(d); if (!h) return null;
  if (opts.counting) { try { installs.hello(h, ip, Date.now()); instCache = null; } catch (e) { log('installs', String(e && e.message || e)); } }
  return { ok: 1, latest: latestVer(), notice: opts.notice, minVer: opts.minVer };
}
// (body: what a POST sent, as text - read for /admin/options only)
function adminAnswer(p, method, q, body) {
  if (p === '/admin/log') return { lines: logRing.slice(-Math.min(300, Math.max(1, +q('n') || 80))), deploy: deployLogTail(), controls: controls() };
  // (the installs counted: the counts, and the 500 most recently seen - ids cut short, no address, no network)
  if (p === '/admin/installs' && method === 'GET') return Object.assign({}, instSummary(), { counting: opts.counting, versions: verInfo(), disk: diskNow(), recent: installs.recent(500) });
  if (p === '/admin/options') {
    if (method === 'GET') return optionsOut();
    if (method !== 'POST') return null;
    let b; try { b = JSON.parse(body || ''); } catch (e) { return { _http: 400, ok: false, err: 'not JSON' }; }
    const err = optionsSet(b); if (err) return { _http: 400, ok: false, err };
    log('options changed from the dashboard:', Object.keys(b).join(', '));
    instCache = null;
    return Object.assign({ ok: true }, optionsOut());
  }
  // (1.1.3: the store and data folders, read-only - a folder's entries or a file's start)
  if (p === '/admin/files' && method === 'GET') return CON.files(q('path') || '');
  if (method !== 'POST') return null;
  if (p === '/admin/cmd') {
    let b; try { b = JSON.parse(body || ''); } catch (e) { return { _http: 400, ok: false, err: 'not JSON' }; }
    const line = String(b && b.line || '').slice(0, 2000);
    if (line.trim()) log('console:', line.slice(0, 200));
    return CON.run(line);
  }
  if (p === '/admin/restart') {
    if (!UNDER_SYSTEMD) return { ok: false, err: 'not run by systemd here: stopping it would leave it stopped' };
    if (Date.now() - ctl.restartAt < 60000) return { ok: false, err: 'already restarting' };
    ctl.restartAt = Date.now(); log('restart asked for from the LADD Unblock window');
    setTimeout(() => { if (ctl.stop) ctl.stop(); else process.exit(0); }, 500);
    return { ok: true };
  }
  if (p === '/admin/reset-logs') {
    const n = resetHistLogs(); fillAsked.clear();
    for (let i = histQ.length - 1; i >= 0; i--) if (histQ[i].fill) { histPend.delete(histQ[i].hex + '|' + histQ[i].day); histQ.splice(i, 1); }
    log('every saved flight log deleted from the LADD Unblock window:', n, 'files');
    return { ok: true, deleted: n };
  }
  if (p === '/admin/update') {
    if (!CAN_DEPLOY) return { ok: false, err: 'not a git checkout run by systemd: update it on the server' };
    if (Date.now() - ctl.deployAt < 5 * 60000) return { ok: false, err: 'an update is already running' };
    ctl.deployAt = Date.now(); log('update asked for from the LADD Unblock window');
    const uid = process.getuid ? String(process.getuid()) : '';
    const args = ['-n', 'systemd-run', '--unit', 'fr24-deploy-' + Date.now(), '--collect', '--quiet', ...(uid ? ['--uid', uid] : []), '--property', 'WorkingDirectory=' + path.join(DIR, '..'),
      '--property', 'StandardOutput=truncate:' + DEPLOY_LOG, '--property', 'StandardError=inherit', '/bin/bash', path.join(DIR, 'deploy.sh')];
    return new Promise(res => {
      require('child_process').execFile('sudo', args, { timeout: 20000 }, (e, out, err) => {
        if (e) { ctl.deployAt = 0; const why = scrub(String(err || e.message || e)).trim().slice(0, 300); log('update could not start', why); return res({ ok: false, err: why || 'could not start' }); }
        res({ ok: true });
      });
    });
  }
  return null;
}
// One request's answer (null: no such path)
// (ctx.admin: the owner - the full answers; anyone else on a public monitor: no places browsers looked at, no private
// person's name)
function answer(u, nowS, ctx) {
  const p = u.pathname, q = k => u.searchParams.get(k), admin = !ctx || !!ctx.admin;
  if (p === '/stats') return admin ? dashStats() : null;
  if (p === '/status') { const st = Object.assign({ v: 3, data: 'adsb.lol (ODbL)', since: stats.since, public: PUBLIC, ver: MON_VER, commit: MON_COMMIT }, monStatus()); if (!admin) delete st.areas; else if (TOKEN) st.controls = controls(); return st; }
  if (p === '/near') return nearAnswer(+q('lat'), +q('lon'), +q('r'));
  // (1.3.5) a page of a type's aircraft (type=GLEX) or of a family's (family=GLOBAL), for FR24's aircraft directory
  if (p === '/actype') return ACT.page({ type: q('type'), family: q('family'), page: q('page'), per: q('per'), regs: q('regs') });
  if (p === '/tel') return telAnswer(hexList(q('hex'), 100), +(q('lat') || NaN), +(q('lon') || NaN));
  if (p === '/names') return { list: names.get(String(q('ids') || '').split(',').slice(0, 2000), +q('t') || 0) };
  // (the flights of a day, as kept: derived from adsb.lol's data, offered under the same licence - the ODbL)
  if (p === '/export/legs') { const d = String(q('day') || ''); if (!/^\d{4}-\d\d-\d\d$/.test(d)) return null; let list = []; try { list = JSON.parse(fs.readFileSync(path.join(STORE, 'legs-' + d + '.json'), 'utf8')); } catch (e) { list = []; } return { day: d, licence: 'ODbL-1.0 - derived from adsb.lol data (https://opendatacommons.org/licenses/odbl/1-0/)', legs: list }; }
  // (with since - the "now" of the last answer: only the aircraft heard again since; a minute or older: everything)
  if (p === '/live') { const now = Date.now(), since = +(q('since') || 0); return liveList(now, since > 0 && now - since < 60000 ? since : 0); }
  // (every name, or - with since, the time of the last answer - what changed since; a very old "since" gets everything)
  if (p === '/fr24ids') { const now = Date.now(), since = +(q('since') || 0), full = !(since > 0) || now - since > 6 * 3600e3; return Object.assign({ v: 1, now, full, scanOk: !!fr24.st.lastOkAt && now - fr24.st.lastOkAt < 300000 }, ident.table(full ? 0 : since)); }
  // (1.1.0) and FR24's own rows of the airport's board kept here - those changed since `since` only, when given - with
  // when FR24's data of it last came in (fr24At). Asked for: the monitor reads its schedule from FR24 too while wanted.
  if (p === '/board') {
    const ap = +q('ap'), from = +(q('from') || nowS - 3 * 86400), to = +(q('to') || nowS); if (ap < 1e7) BD.want(ap);
    const out = { v: 2, aircraft: boardLegs(ap, from, Math.min(to, nowS)) };
    // (1.4.2: FR24's rows of a flight set right here as down at another airport - F24ENDS - left out)
    const here = (x, k) => { const e = x && x.fid && !/divert/i.test(String(x.st || '')) ? F24ENDS.get(String(x.fid)) : null; return !e || !e[k] || e[k] === ap; };
    if (q('rows') === '1') { const r = BD.rows(ap, from, to, +(q('since') || 0)); out.rows = { arrivals: r.arrivals.filter(x => here(x, 'd')), departures: r.departures.filter(x => here(x, 'o')) }; out.fr24At = r.fr24At; out.now = Math.round(nowS); }
    return out;
  }
  if (p === '/flights') return { list: flightsOfCs(q('cs')) };
  if (p === '/legs') {
    const hs = hexList(q('hex'), 50), one = h => { const m = legs.get(h); return { hex: h, legs: m ? chained(m) : [] }; };
    return hs.length > 1 ? { list: hs.map(one) } : one(hs[0] || String(q('hex') || '').toLowerCase());
  }
  // (1.3) an airport's weather now, for one FR24 shows none for
  if (p === '/apwx') { const ap = +q('ap') || 0; return ap > 0 ? APWX.answer(ap).then(v => v || { v: 1, ap, none: true }) : null; }
  if (p === '/airport') return airportAnswer(+q('ap'), nowS, Math.min(14, Math.max(1, +(q('days') || 7))), Math.min(31, Math.max(0, +(q('hist') || 0))));
  if (p === '/owners') {
    const hx = hexList(q('hex'), 500), list = owners.rows(hx, { public: !admin && PUBLIC }).map(withAge), got = new Map(list.map(r => [r[0], r]));
    // (1.1.1: one asked about with its serial number, age or owner not known: looked up here next - the registers, hexdb,
    // adsbdb - for the next browser to open it)
    for (const h of hx) { const r = got.get(h); if (!r || !r[8] || !r[9] || (!r[4] && !r[15])) owners.want(h, r && r[1], true); }
    return { list };
  }
  // (1.2.1: ages for what a browser holds itself - "type~serial~operator" each, ";" between, 200 at most)
  if (p === '/age') {
    const list = String(q('q') || '').split(';').slice(0, 200).map(x => { const f = x.split('~').map(v => { try { return decodeURIComponent(v).slice(0, 60); } catch (e) { return ''; } }); const a = AGES.of({ type: f[0], msn: f[1], op: f[2] }); return a ? [a.year, a.est ? 1 : 0, a.how] : null; });
    return { v: 1, list };
  }
  if (p === '/learn') return Object.assign({ v: 1 }, learnSince(String(q('from') || '')));
  if (p === '/surge') { const sc = surgeNow(nowS); return { v: 1, day: sc.day, list: sc.list }; }
  // (the same increments the browser already has: only that it has them)
  if (p === '/learned') { if (!learnedOut) return { v: 1, ver: '', none: true }; return q('have') === learnedOut.ver ? { v: 1, ver: learnedOut.ver, same: true } : { raw: learnedOut.json }; }
  if (p === '/hist') { const hs = hexList(q('hex'), 20), since = /^\d{4}[-/]\d\d[-/]\d\d$/.test(q('since') || '') ? q('since') : ''; for (const h of hs.slice(0, 5)) fillHist(h, nowS); return { hv: HIST_V, list: hs.map(h => histOf(h, since)) }; }
  if (p === '/trace') { const hex = hexList(q('hex'), 1)[0]; return hex ? traceOf(hex, nowS) : null; }
  // (any aircraft's file of a past day, from that day's archive - archTrace)
  if (p === '/atrace') return archTrace(q('hex'), q('day'));
  // (1.2.4: the runways of FR24 flights' landings and take-offs worked out here - "<FR24 id>:<1 landing | 0 take-off>", 50 at most)
  if (p === '/rwy') return { v: 1, list: rwyAnswer(String(q('f') || '').split(','), +q('ap') || 0, String(q('ts') || '').split(',').map(Number)) };
  // (1.4.1) a flight's runways at both ends in one answer - by FR24's id, else by the aircraft and its times (rwyOfFlight)
  if (p === '/rwyof') { const end = (k, n) => { const v = String(q(k) || '').split(','); return v.length === 2 ? { end: n, ap: +v[0] || 0, t: +v[1] || 0 } : null; }; const o = rwyOfFlight(String(q('fid') || '').toLowerCase(), String(q('hex') || '').toLowerCase(), [end('off', 0), end('on', 1)].filter(Boolean)); return { v: 1, off: o[0] || '', on: o[1] || '' }; }
  // (1.2.7) an airport's runways of every take-off and landing of a window - its boards opened with them in: by FR24's id
  // of the flight (f), and a blocked flight's by its address and time (h: [hex, 0 | 1, runway, time])
  // (1.4.1) a flight number's flights FR24's map showed - its log page beyond FR24's week - and callsigns' flight numbers
  // (1.4.2: and its flights of the world log before this index of them began - fnWorldRows)
  if (p === '/fr24fn') {
    const fn = String(q('fn') || ''), to0 = +q('to') || 0, from0 = +q('from') || 0;
    return FN.query(fn, from0, to0).then(async list => {
      let w = []; try { w = await fnWorldRows(fn, from0, to0, list); } catch (e) { log('fr24fn', 'world', String(e && e.message || e)); }
      const all = list.concat(w).sort((a, b) => b.t0 - a.t0).slice(0, 1000);
      // (1.4.3: each one's STD and STA as FR24's schedules gave them - by FR24's id, else its number and time)
      if (all.length) { try { await FN.schedFor(all, Math.min(...all.map(x => x.t0)) - 86400, Math.max(...all.map(x => x.t1)) + 86400); } catch (e) { log('fr24fn', 'sched', String(e && e.message || e)); } }
      return { v: 1, fn: fn.toUpperCase().replace(/[^A-Z0-9]/g, ''), keep: +CFG.fnDays || 365, list: all };
    });
  }
  if (p === '/csfn') return { v: 1, list: FN.csFn(String(q('cs') || '').split(',').slice(0, 100)) };
  // (1.4.3) FR24's scheduled times of flight numbers' flights (40 numbers at most) - the log rows older than FR24's week
  // of an aircraft FR24 lists itself: [fn, FR24 id, std, sta, from, to] (airport ids)
  if (p === '/fnsched') {
    const fns = String(q('fn') || '').split(',').slice(0, 40), from = +q('from') || 0, to = +q('to') || 0;
    return FN.sched(fns, from, to).then(list => ({ v: 1, list: list.map(x => [x.fn, x.fid, x.std || 0, x.sta || 0, x.from || 0, x.to || 0]) }));
  }
  if (p === '/onground') { const ap = +q('ap') || 0; return ap > 0 ? { v: 1, ap, at: Math.round(nowS), list: OG.list(ap, nowS).slice(0, 400) } : null; }
  if (p === '/rwyap') { const ap = +q('ap') || 0, to = Math.min(nowS + 3600, +q('to') || nowS), from = Math.max(to - 9 * 86400, +q('from') || nowS - 86400); return ap > 0 ? rwyApAnswer(ap, from, to, q('use') === '1', q('old') === '1', nowS) : null; }
  // (1.2.7) an airport's runways and the take-offs and landings of its last 24 hours with theirs - which runways are in use
  // (the map's airport panel works it out with the wind): ends [name, true heading], runways [end, end, length ft, closed],
  // mv [runway, 0 take-off | 1 landing, time]
  if (p === '/rwyuse') {
    const a = E.byId(+q('ap') || 0); if (!a || !a.icao) return null;
    const from = nowS - 86400, mv = RL.movements(a.id, from, nowS).concat(laddRwys(a.id, from, nowS).map(x => [x[2], x[1], x[3]])).sort((x, y) => x[2] - y[2]);
    return { v: 1, ap: a.id, at: Math.round(nowS), ends: APT.endsOf(a.icao).map(e => [e.id, Math.round(e.hdg)]), runways: APT.runwaysOf(a.icao).map(r => [r[0], r[1], r[2] || 0, r[7] ? 1 : 0]), mv };
  }
  // (1.2.4) a flight's FR24 positions as they came (fr24raw.cjs) - for its KML and CSV, and its playback
  if (p === '/fr24raw') { const r = rawOf(String(q('f') || ''), +q('t') || 0); try { KEEP.want(String(q('f') || ''), +q('t') || 0, r); } catch (e) { /* not asked */ } return r ? Object.assign({ v: 1, sp: KEEP.sparse(r) ? 1 : 0 }, r) : { v: 1, p: [] }; }
  // (1.4.1) where FR24's flights began and ended - their first and last positions kept, forty at once (f=<fid>[:<t>],...):
  // an aircraft's log page reads its rows' real ends in one ask (M-SKTO, 19 Nov: "Blackpool -> Liverpool" in FR24's log,
  // its track down at Axis Business Park's helipad in Gillmoss) - [t, lat, lon, alt, gs, gnd]
  if (p === '/fr24ends') return { v: 1, list: fr24Ends(String(q('f') || '')) };
  // (1.3.12) an aircraft's FR24 flights from t0 to t1 (three days at most), by FR24's ids - from every store: the flights
  // of a log rebuilt from ADS-B played on FR24's own positions (/fr24raw each)
  if (p === '/fr24of') {
    const hex = String(q('hex') || '').toLowerCase(), t0 = +q('t0') || 0, t1 = +q('t1') || 0, by = new Map();
    for (const st of [fr24raw, fr24scan, fr24apt]) for (const x of st.byHex(hex, t0, t1)) { const o = by.get(x.fid); by.set(x.fid, o ? { fid: x.fid, t0: Math.min(o.t0, x.t0), t1: Math.max(o.t1, x.t1) } : x); }
    return { v: 1, list: [...by.values()].sort((x, y) => x.t0 - y.t0).slice(0, 40) };
  }
  // (the routes these registrations sent or were sent over their datalinks, the last 36 hours)
  if (p === '/datalink') { const regs = String(q('reg') || '').toUpperCase().split(',').map(r => r.trim()).filter(r => /^[A-Z0-9-]{2,10}$/.test(r)).slice(0, 50); return { list: datalink.get(regs) }; }
  if (p === '/ladd') return { at: lastLadd.at, ac: lastLadd.ac };
  if (p === '/photos') return { list: photos.get(hexList(q('hex'), 50), Date.now()) };
  if (p === '/last') return { list: lastHeard(nowS) };
  if (p === '/parked') return { list: parkedAt(+q('ap'), String(q('type') || '').toUpperCase(), nowS) };
  const ip = (ctx && ctx.ip) || '';
  if (p === '/seed') return { queued: seed(String(q('hex') || '').split(',').slice(0, 500), q('front') === '1', nowS, admin ? null : allowance('seed', ip, +CFG.seedPerHour || 300)), backfillQueue: backQ.length };
  if (p === '/area') { const added = addArea(+q('lat'), +q('lon'), nowS, admin ? null : allowance('area', ip, +CFG.areaPerHour || 4)); return admin ? { added, areas: CFG.areas.concat(userAreas).map(a => a.slice(0, 2)) } : { added }; }
  return null;
}
function serve() {
  return http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x'), nowS = Date.now() / 1000, t0 = Date.now();
    let body = null;
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    // (the owner's panel asking for its own pages is not traffic)
    res.on('finish', () => { if (u.pathname !== '/dash' && !u.pathname.startsWith('/wx/') && !((u.pathname === '/stats' || (u.pathname.startsWith('/admin/') && req.method === 'GET')) && res.statusCode === 200)) noteReq(ip, u.pathname + u.search, res.statusCode, Date.now() - t0); });
    // (the page itself holds no data - it asks for the numbers with the secret the visitor types in)
    if (u.pathname === '/dash') { try { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(fs.readFileSync(path.join(DIR, 'dash.html'))); } catch (e) { res.writeHead(404); res.end(); } return; }
    // (the owner: the secret, or no secret set; anyone else only on a public monitor, and not the dashboard's numbers)
    const admin = !TOKEN || tokenOk(req.headers['x-monitor-token']), ctx = { admin, ip };
    // (the users badge - shields.io's endpoint format, for a README: open to anyone, any site, even on a private monitor)
    if (u.pathname === '/badge' && req.method === 'GET') {
      if (!admin && limited(ip)) { res.writeHead(429, { 'Retry-After': '30' }); res.end(); return; }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=600', 'Access-Control-Allow-Origin': '*' }); res.end(badge()); return;
    }
    if (!admin && (!PUBLIC || u.pathname === '/stats')) { res.writeHead(401); res.end(); return; }
    // (the weather layers' pictures and figures: many small answers a map view - their own, larger allowance)
    // (1.3) the OurAirports airports FR24 does not list - gzipped, built once
    if (u.pathname === '/oaap' && req.method === 'GET') {
      // (1.3.1: the browser's list the same as this one - a few bytes, not 2 MB)
      if (OAAP.same(u.searchParams.get('have'))) { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify({ v: 1, at: OAAP.at, same: true })); return; }
      try { const b = OAAP.body(); res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip', 'Content-Length': b.length, 'Cache-Control': 'public, max-age=3600' }); res.end(b); }
      catch (e) { res.writeHead(500); res.end(); log('oaap', String(e && e.message || e)); }
      return;
    }
    // (1.3.5) the aircraft directory's families and types - gzipped, built weekly
    if (u.pathname === '/actypes' && req.method === 'GET') {
      const b = ACT.indexBody(); if (!b) { res.writeHead(503, { 'Retry-After': '3600' }); res.end(); return; }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip', 'Content-Length': b.length, 'Cache-Control': 'public, max-age=3600' }); res.end(b); return;
    }
    if (u.pathname.startsWith('/wx/') && req.method === 'GET') {
      if (!WXMAP_ON) { res.writeHead(404); res.end(); return; }
      if (!admin && limitedWx(ip)) { res.writeHead(429, { 'Retry-After': '30' }); res.end(); return; }
      const w = wxmap.handle(u.pathname, /\bgzip\b/.test(String(req.headers['accept-encoding'] || '')));
      if (w) {
        w.then(a => { if (res.headersSent) return; const h = { 'Content-Type': a.type, 'Content-Length': a.body.length, 'Cache-Control': a.cache || 'no-store' }; if (a.enc) h['Content-Encoding'] = a.enc; res.writeHead(a.status, h); res.end(a.body); },
          () => { if (!res.headersSent) { res.writeHead(500); res.end(); } });
        return;
      }
    }
    if (!admin && (u.pathname === '/atrace' ? limitedArc(ip) : limited(ip))) { res.writeHead(429, { 'Retry-After': '30' }); res.end(); return; }
    // (the owner's controls: only with the secret - a monitor with none set offers none)
    if (u.pathname.startsWith('/admin/')) {
      if (!tokenOk(req.headers['x-monitor-token'])) { res.writeHead(401); res.end(); return; }
      // (a file of the store whole: streamed, as a download)
      if (u.pathname === '/admin/download' && req.method === 'GET') {
        const f = CON.download(u.searchParams.get('path') || ''); if (!f) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': String(f.size), 'Content-Disposition': 'attachment; filename="' + f.name.replace(/[^\w.-]/g, '_') + '"', 'Cache-Control': 'no-store' });
        fs.createReadStream(f.abs).on('error', () => res.destroy()).pipe(res); return;
      }
      const send = b => { if (res.headersSent) return; if (!b) { res.writeHead(404); res.end(); return; } const code = b._http || 200; delete b._http; res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(b)); };
      const go = body => { try { Promise.resolve(adminAnswer(u.pathname, req.method, k => u.searchParams.get(k), body)).then(send, e => { if (!res.headersSent) { res.writeHead(500); res.end(); } log('admin', e); }); } catch (e) { res.writeHead(500); res.end(); } };
      if (req.method !== 'POST') { req.resume(); go(null); return; }
      // (a POST's body: read - the options - up to 64 KB)
      const parts = []; let size = 0;
      req.on('data', c => { size += c.length; if (size > 65536) { if (!res.headersSent) { res.writeHead(413); res.end(); } req.destroy(); } else parts.push(c); });
      req.on('end', () => { if (!res.headersSent) go(Buffer.concat(parts).toString('utf8')); });
      return;
    }
    if (req.method === 'POST') {
      if (u.pathname !== '/report' && u.pathname !== '/pbmatch' && u.pathname !== '/hello' && u.pathname !== '/calc' && u.pathname !== '/boardrows' && u.pathname !== '/rwyfit' && u.pathname !== '/fr24track') { res.writeHead(404); res.end(); return; }
      const parts = [], cap = u.pathname === '/hello' ? 4096 : 4e6; let size = 0;
      req.on('data', c => { size += c.length; if (size > cap) { if (!res.headersSent) { res.writeHead(413); res.end(); } req.destroy(); } else parts.push(c); });
      req.on('end', () => {
        if (res.headersSent) return;
        if (u.pathname === '/hello') {
          let h = null; try { h = helloAnswer(JSON.parse(Buffer.concat(parts).toString('utf8')), ip); } catch (e) { h = null; }
          if (!h) { res.writeHead(400); res.end(); return; }
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(h)); return;
        }
        let out; try { const d = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}'); out = u.pathname === '/fr24track' ? KEEP.crowd(d, ip) : u.pathname === '/pbmatch' ? { v: 1, t: +d.t || 0, list: pbMatch(+d.t || 0, d.f) } : u.pathname === '/calc' ? central.answer(d) : u.pathname === '/boardrows' ? boardRows(d, ctx) : u.pathname === '/rwyfit' ? rwyFit(d) : report(d, Date.now(), ctx); } catch (e) { res.writeHead(400); res.end(); return; }
        // (1.1.0: central calculation's answer can wait a moment for its workers)
        Promise.resolve(out).then(o => { if (!res.headersSent) { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); } }, e => { if (!res.headersSent) { res.writeHead(500); res.end(String(e)); } });
      });
      return;
    }
    // (an answer may wait for a lookup - /near)
    try { body = answer(u, nowS, ctx); } catch (e) { res.writeHead(500); res.end(String(e)); return; }
    Promise.resolve(body).then(b => {
      if (res.headersSent) return;
      if (!b) { res.writeHead(404); res.end(); return; }
      // (a file as it is - /atrace: gzipped JSON sent as such, the browser unpacks it)
      if (b._bin) {
        const body = Buffer.isBuffer(b.body) ? b.body : Buffer.from(String(b.body || ''));
        const h = { 'Content-Type': b.type || 'text/plain', 'Content-Length': body.length, 'Cache-Control': b.status === 200 || b.status === 404 ? 'private, max-age=86400' : 'no-store', 'Access-Control-Allow-Origin': 'https://www.flightradar24.com' };
        if (b.gz) h['Content-Encoding'] = 'gzip';
        res.writeHead(b.status, h); res.end(body); return;
      }
      // (1.1.0) a big answer - an airport's board of fifteen days - gzipped where the asker takes it
      const txt = typeof b.raw === 'string' ? b.raw : JSON.stringify(b);
      if (txt.length > 32768 && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) {
        // (1.3.1: packed off the main thread - zlib's own threads; a big answer no longer holds up every other one)
        zlib.gzip(txt, { level: 5 }, (err, z) => {
          if (res.headersSent) return;
          if (err) { res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': 'https://www.flightradar24.com' }); res.end(txt); return; }
          res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip', 'Content-Length': z.length, Vary: 'Accept-Encoding', 'Access-Control-Allow-Origin': 'https://www.flightradar24.com' });
          res.end(z);
        });
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': 'https://www.flightradar24.com' });
      res.end(txt);
    }, e => { if (!res.headersSent) { res.writeHead(500); res.end(String(e)); } });
  }).listen(PORT, HOST, () => log('listening on ' + HOST + ':' + PORT));
}

if (require.main === module) {
  const nowS = Date.now() / 1000;
  loadEngine();
  const st = loadState();
  loadStore(nowS);
  const named = loadIdent(Date.now()); if (named) log('kept names of', named, 'FR24 flights');
  const waits = loadWaiting(Date.now()); if (waits) log(waits, 'flights not named yet, still being worked on');
  const ownersKnown = owners.load(STORE); if (ownersKnown) log('kept owners of', ownersKnown, 'aircraft');
  try { if (fs.existsSync(OSE_FILE())) { const n = OSE.fromJSON(JSON.parse(fs.readFileSync(OSE_FILE(), 'utf8'))); if (n) log('kept OpenSky flights of', n, 'aircraft'); } } catch (e) { log('OpenSky flights: not read', String(e && e.message || e)); }
  const photosKept = photos.load(STORE, Date.now()); if (photosKept) log('kept pictures of', photosKept, 'aircraft');
  learnedLoad();
  // (half a minute after start: the server up and answering first, the memory it then has free the measure)
  setTimeout(() => { centralStart().catch(e => log('central calculation', String(e && e.message || e))); }, 30000);
  // (the last week's scores from their files; flights down found in the logs, old days packed - every five minutes)
  try { const n = SC.load(); if (n) log('scores', n, 'flights of the last week scored'); } catch (e) { log('scores', String(e && e.message || e)); }
  setInterval(() => { SC.sweepSlow().catch(e => log('scores', String(e && e.message || e))); }, 300000);
  // (every flight worked out continuously - five seconds apart, the work on worker threads where there are some)
  (async () => { for (;;) { await sleep(5000); try { await centralRound(Date.now()); } catch (e) { log('central round', String(e && e.message || e)); } } })();
  setInterval(() => central.prune(), 60000);
  // (1.2.8: the airports asked for lately - their runways' answers made ahead, every minute)
  setInterval(rwyApWarm, 60000);
  // (1.4.4) the FR24 position stores' days over, their indexes packed (fr24raw.cjs pack) - a day at a time, the newest
  // first, the work let go of every megabyte; then every ten minutes for the day just over
  (async () => {
    await sleep(30000);
    for (;;) {
      let did = '';
      for (const st of [fr24scan, fr24raw, fr24apt]) { try { did = (await st.packNext(Date.now() / 1000, () => sleep(15))) || did; } catch (e) { log('pack', String(e && e.message || e)); } }
      await sleep(did ? 1000 : 10 * 60000);
    }
  })();
  // (1.4.2: each day of the world log's callsign index - world.cjs buildCsi: the newest day without one, a day at a time,
  // two minutes in, then every half minute while there are days to do; a few ms' pause between its blocks)
  let csiBusy = false;
  const csiTick = () => { if (csiBusy) return; const d = WORLD.csiDue(); if (!d) return; csiBusy = true; WORLD.buildCsi(d, () => sleep(3)).then(n => { if (WORLD.stats.csi <= 3 || WORLD.stats.csi % 30 === 0) log('world', 'callsign index of', d, ':', n, 'callsigns'); }).catch(e => log('world', 'callsign index', d, String(e && e.message || e))).finally(() => { csiBusy = false; }); };
  setTimeout(() => { csiTick(); setInterval(csiTick, 30000); }, 120000);
  // (1.4.2: the callsigns' flight numbers of the boards kept before they were learnt from - read once, a minute in)
  setTimeout(() => { BD.sweep(r => { if (r.cs && r.num) FN.noteCs(r.cs, r.num, r.t); }).then(n => log('fr24fn', 'board rows read for callsigns:', n, '- callsigns known:', FN.callsigns)).catch(e => log('fr24fn', String(e && e.message || e))); }, 60000);
  // (1.4.2: the flights kept before FR24's own flights were looked at - a few at a time, in the background)
  setInterval(() => { try { fr24FixKept(Date.now() / 1000, +CFG.fr24FixMax || 150); } catch (e) { F24FIX.err = String(e && e.message || e).slice(0, 120); } }, 180000);
  const namesKept = names.load(nowS); if (namesKept) log('names of', namesKept, 'FR24 flights of the last two weeks, for playback');
  for (const [id, R] of ident.ids) names.add(id, { hex: R.hex, reg: R.reg, type: R.type, cs: R.cs, flags: R.flags }, R.at || nowS);
  // (the owner's options over the startup settings; the installs counted; the newest version, now and hourly)
  if (optionsLoad()) log('options', JSON.stringify({ public: PUBLIC, rate: RATE, counting: opts.counting, minVer: opts.minVer, notice: !!opts.notice }));
  const counted = installs.load(); if (counted) log('installs counted:', counted);
  latestCheck().then(v => log('newest version', v + (latest.err ? ' (GitHub not read: ' + latest.err + ')' : '')));
  setInterval(latestCheck, 3600e3);
  setInterval(() => { try { installs.save(); } catch (e) { log('installs', String(e && e.message || e)); } }, 60000);
  serve();
  // (blocked aircraft of flights kept before this version kept a state file: from the flights)
  for (const m of legs.values()) for (const l of m.values()) if (l.ladd && !blocked.has(l.hex)) blocked.set(l.hex, { reg: l.reg || '', type: l.type || '', at: Math.round(l.tStart), heard: Math.round(l.tEnd || 0) });
  lastRun = (st && st.lastRun) || 0;
  // (first run of this version: every blocked aircraft's last three days, once)
  if (!st) gapFill(nowS - 3 * 86400, nowS); else if (lastRun && nowS - lastRun > 600) gapFill(lastRun, nowS);
  setInterval(() => { workSlow().catch(e => log('work', e)); }, 120000);
  setInterval(() => log('status', JSON.stringify({ polls: stats.polls, hexPolls: stats.hexPolls, fails: stats.fails, aircraft: ac.size, live: live.size, blocked: blocked.size, legs: [...legs.values()].reduce((n, m) => n + m.size, 0), backfill: backQ.length, hist: histQ.length, rss: Math.round(process.memoryUsage().rss / 1048576), err: stats.lastErr })), 600000);
  // (stopped - Ctrl+C here, systemd's stop or restart on a server: what it has is saved first)
  const stop = () => { try { work(true); } catch (e) { log('save on stop', e); } process.exit(0); };
  ctl.stop = stop;
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
  // (an error anywhere is logged and the monitor goes on; another copy already running is the one exception)
  process.on('uncaughtException', e => { log('error', e && e.stack || e); if (e && e.code === 'EADDRINUSE') process.exit(1); });
  process.on('unhandledRejection', e => log('error', e && e.stack || e));
  loop();
  for (let i = 0; i < CFG.backWorkers; i++) backfillLoop();
  if (CFG.datalink) setTimeout(datalinkLoop, 20000);
  if (CFG.datalink && CFG.airframes) setTimeout(airframesLoop, 45000);
  // (1.3.8: "csRoute": false in monitor.json leaves the callsign databases alone)
  if (CFG.datalink && CFG.csRoute !== false) setTimeout(csRouteLoop, 90000);
  // (1.3.1) the OurAirports airports: worked out a slice at a time a minute after start (not in one go, the first time a
  // browser asks), and OurAirports' own file asked for every day - only what changed - and the list made again from it
  setTimeout(() => { OAAP.rebuild().then(n => { log('OurAirports airports', n); oaHeliports(); }).catch(e => log('OurAirports airports', String(e && e.message || e))); }, 60000);
  // (1.3.2: a minute and a half after the start, then every hour - a few hundred bytes when nothing changed; its runways
  // and frequencies with it, every airport's, and what the airport answers give made again from them)
  if (CFG.oaRefresh !== false) {
    const oaGet = (u, o) => global.fetch(u, o);
    const oaR = async () => {
      try {
        const ch = await OAAP.refresh(oaGet, { everyMs: 50 * 60000 });
        if (ch) { log('OurAirports airports: a new file -', OAAP.stats.rows, 'airports'); oaHeliports(); }
        const rw = await OARW.refresh(oaGet, { everyMs: 50 * 60000 });
        if ((rw || ch) && OARW.have()) { const d = await OARW.build(OAAP.file); if (d) { APT.set(d.info, d.freqs, d.pads); apAnswers.clear(); log('OurAirports runways:', d.runways, 'runways of', d.airports, 'airports'); } }
      } catch (e) { log('OurAirports', String(e && e.message || e)); }
    };
    setTimeout(oaR, 90000); setInterval(oaR, 3600e3);
  }
  if (CFG.prof !== false) PROF.start().then(st => log('prof', st.on ? 'on - what the main thread is busy with, in /status (loop.prof)' : 'off - ' + st.err));
  if (+CFG.tatEvery > 0) setTimeout(tatLoop, 15000);
  if (OS.on && CFG.openskyAuthEvery !== 0) { setTimeout(oskyLoop, 25000); log('OpenSky: as a registered user (API client set)'); }
  if (OS.on && CFG.openskyFlightsDaily !== 0) setTimeout(oskyEndsLoop, 60000);
  if (+CFG.archiveDays > 0) for (let i = 0; i < Math.max(1, Math.min(4, +CFG.archiveJobs || 1)); i++) setTimeout(archiveLoop, i * 3000);
  fr24Loop(); identLoop(); trailLoop(); waitLoop(); rwyHotLoop(); rwyLowLoop(); cruiseLoop(); keepLoop(); keepPbLoop();
  // (every blocked aircraft's owner not known yet: looked up, fifteen a minute at most, those flying now first)
  for (const [hex, b] of blocked) owners.want(hex, b.reg);
  ownersLoop();
  setTimeout(acdbLoop, 60000);
  acTypesLoop();
  setInterval(() => { wx.pump().catch(e => log('wx', String(e))); }, 2000);
  if (WXMAP_ON) setInterval(() => { wxmap.pump().catch(e => log('wxmap', String(e))); }, 15000);
  // (airports' schedules read from FR24 here, for the boards browsers open)
  setInterval(() => { BD.pump().catch(e => log('boards', String(e))); }, 5000);
}
module.exports = { KEEP, keepPrio, fr24Playback, fr24Fix, fr24FixKept, fr24Down, F24FIX, F24ENDS, FN, fnWorldRows, report, keepRunways, OS, OSE, OSK, oskyWants, pollOpenSky, ACT, acTypesBuild, oaHeliports, OAAP, OARW, OADIR, oaFieldsDir, recentLog, dayLook, APWX, AF, PROF, afTargets, CSR, csTargets, datalink, work, workSlow, saveSlow, setLadd: list => { lastLadd = { at: Date.now(), ac: list }; }, boardPlan, rwyFit, rwyKnown, rwyAnswer, rwyOfFlight, fr24Ends, rwySave, RL, rwyApAnswer, rwyApWarm, laddRwys, rwyHotRound, rwyLowRound, LOW, PACE, pace, fr24Client: () => fr24, fr24raw, fr24RawRound, fr24scan, fr24apt, scanPut, scanLast, rawOf, cruiseRound, cruiseEvery, CRUISE_SERVICES, SCN, wxmap, AGES, agesLearn, withAge, AC, acdbSweep, central, centralStart, centralRound, CR, SC, fleetOf, FL, naF, naTrack, selfEvidence, F24ref2: () => F24, WORLD, WS, AS, BD, boardRows, airportAnswer, apLegs, fr24Track, F24T, worldDay, worldWants, worldRoom, worldStatus, worldRecheck: () => { freeAt = 0; }, pollTat, TAT, TAT_HOST, carriesOn, liveExtra, logOf, heardPts, archBreath, memAvail, archTrace, archiveJob, indexDay, idxLookup, idxHave, archIdx, idxFile, ARC, setArcRange: f => { arcRange = f; }, surgeNow, datalink, datalinkRound, dlSeen, classifyTrace, traceGet, netSt, archiveDay, archiveState, archiveNext, archMark, archTried, archDays, archRunning, traceOf, AR, apliveTrace, HIST_V, HIST_RESET, resetHistLogs, histResetMark, get histResetN() { return histResetN; }, adminAnswer, ctl, logRing, log, MON_VER, learnCheck, learnFromCrowd, crowdLearnSave, crowdRows, LC, tracks, waiting, waitRound, waitLive, waitNamed, waitClaims, WAIT, saveWaiting, loadWaiting, pbMatch, learnedBuild, learnedDue, learnedLoad, learnedRef: () => learnedOut, liveBusy, backWaits, E, CFG, loadEngine, ingest, buildLegs, fr24Legs, fr24Leg, F24ref: () => F24, owners, ownersLoop, APT, legRunways, names, nearAnswer, telAnswer, tel, wx, pbNames, get PUBLIC() { return PUBLIC; }, get RATE() { return RATE; }, limited, tokenOk, installs, opts, optionsSet, optionsLoad, latestCheck, latestVer, helloAnswer, badge, wakeQuiet, parkedAt, boardLegs, flightsOfCs, lastHeard, legs, ac, backfillOne, backQ, blocked, markBlocked, seed, gapFill, addArea, userAreas,
  serve, fr24, ident, dest, F24, report, identRound, fr24Round, saveIdent, loadIdent, histUnknown, learnSince, learnWrite, diskLegs, KEEP_LADD, save, loadStore, dirtyDays, pollOpenSky, adsbxUse, live, liveList, answer, step, P, piaState, apiGet, gate, stats, lastOk, noteWatch, watch, watchedAll, flew, closeDays, histQ, histPend, histOne, histDay, histOf, histRead, histWrite, histFile, fillHist, fillAsked, queueHist, photos, nextHist, saveState, loadState, lastW, get closed() { return closed; }, set closed(v) { closed = v; }, pause };
