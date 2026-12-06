// 1.4.6: search on a phone, and the board rows of flights rebuilt here (the BUILT userscript in jsdom, and its page half).
//   - FR24's "visit our blog" note under its search: only the note's own box is hidden. FR24 shows the note before any
//     results - its phone search page as it opens, its dropdown before the first answer - and the box round it then was
//     the results' own box: hidden with the note, the results FR24 drew in it later were never seen (search "not working"
//     on a phone, now and then on a computer). A box hidden before that now holds anything else is shown again
//   - EZY308P at Belfast, 2 Dec (G-UZHB, LADD): its row showed the callsign and its card "Flight N/A", "Scheduled
//     departure N/A", "Scheduled arrival N/A". Its flight number now comes from its callsign (the monitor's /csfn), its
//     scheduled times from FR24's schedules of that number (the monitor's /fnsched), on the row and on its card
//   - FR24's "On ground" note: never hidden with a short list of rows beside it
//   - a rebuilt row is never taken into FR24's row of another flight number of the same airline from the same airport
//     within 45 minutes (that flight was missing from the board); FR24's row of the same number still stands for it
// usage: node test/unit_146.cjs <node_modules dir> <data dir>
const fs = require('fs'), path = require('path');
const NM = process.argv[2], DATA = process.argv[3] || path.join(__dirname, '../monitor/data');
const { JSDOM } = require(path.join(NM, 'jsdom'));
const FIDB = require(path.join(NM, 'fake-indexeddb'));
const SRC = fs.readFileSync(path.join(__dirname, '..', 'dist', 'fr24-ladd-unblocker.user.js'), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms) => { for (let i = 0; i < ms / 100; i++) { const v = await f(); if (v) return v; await sleep(100); } return f(); };
let fails = 0;
const check = (name, ok, extra) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra !== undefined ? '  ' + JSON.stringify(extra) : ''}`); };
const AIRPORTS = fs.readFileSync(path.join(DATA, 'airports.json'), 'utf8'), APS = JSON.parse(AIRPORTS).rows, AP = c => APS.find(a => a.iata === c);
const MON = 'https://143-47-224-210.sslip.io';
const attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const BFS = AP('BFS'), MAN = AP('MAN');
const T = Math.floor(Date.now() / 1000 / 60) * 60 - 2 * 86400;           // EZY308P down at Belfast two days ago
const OFF = T - 2340, STD = OFF - 1500, STA = T - 900;                     // off 25 minutes late, down 15 late

function makeWin(url, pg, o) {
  o = o || {};
  const win = new JSDOM(`<!doctype html><html><head></head><body class="antialiased"><div id="app" data-page="${attr(JSON.stringify(pg))}"></div></body></html>`, { url, runScripts: 'dangerously', pretendToBeVisual: true }).window;
  win.indexedDB = new FIDB.IDBFactory(); win.IDBKeyRange = FIDB.IDBKeyRange; win.Response = Response; win.Headers = Headers; win.AbortController = AbortController;
  win.DecompressionStream = DecompressionStream; win.Blob = Blob; win.BroadcastChannel = function () { return { postMessage() {}, close() {}, addEventListener() {}, set onmessage(f) {} }; };
  win.caches = { open: async () => ({ match: async () => undefined, put: async () => {}, keys: async () => [], delete: async () => false }) };
  const asked = [];
  const answer = u => {
    asked.push(u);
    if (/flightradar24\.com\/mobile\/airports\/format/.test(u)) return [0, 200, AIRPORTS];
    if (u.startsWith(MON + '/status')) return [5, 200, JSON.stringify({ v: 3, ver: 'test' })];
    if (u.startsWith(MON + '/csfn')) return [5, 200, JSON.stringify({ v: 1, list: /EZY308P/.test(u) ? { EZY308P: 'U2308' } : {} })];
    if (u.startsWith(MON + '/fnsched')) return [5, 200, JSON.stringify({ v: 1, list: /fn=U2308/.test(u) ? [['U2308', '4300aa01', STD, STA, MAN.id, BFS.id]] : [] })];
    return [0, 404, ''];
  };
  win.fetch = input => { let u = typeof input === 'string' ? input : input.url; if (u.startsWith('/')) u = 'https://www.flightradar24.com' + u; const a = answer(u); return new Promise(r => setTimeout(() => r(new Response(a[2] || '', { status: a[1] })), a[0])); };
  win.GM_xmlhttpRequest = q => { const a = answer(q.url); setTimeout(() => { q.onload && q.onload({ status: a[1], responseText: a[2], response: a[2] }); }, a[0] || 1); return { abort() {} }; };
  win.unsafeWindow = win; win.GM_notification = () => {};
  win.__posted = [];
  win.postMessage = data => { win.__posted.push(data); setTimeout(() => win.dispatchEvent(new win.MessageEvent('message', { data, origin: 'https://www.flightradar24.com', source: win })), 0); };
  win.console.debug = () => {}; win.console.log = () => {};
  win.localStorage.setItem('tl.mon1', JSON.stringify({ u: MON, at: Date.now() - 60000, d: 1 }));
  win.eval(SRC); win.__asked = asked; return win;
}

(async () => {
  // ======== FR24's search note ===========================================================================================
  {
    const w = makeWin('https://www.flightradar24.com/data/airports/lpl', { component: 'Data/Airport', props: {} });
    await sleep(1500);
    const d = w.document, note = '<p>You can visit our <a href="https://www.flightradar24.com/blog/inside-flightradar24/how-to-search/">blog</a> for a complete guide to using search.</p>';
    // (the phone's search page as it opens: the results' box with the note alone in it - its icon beside it)
    const page = d.createElement('main');
    page.innerHTML = `<header><input type="search"></header><div class="results-box"><div class="note"><span class="i">i</span>${note}</div></div>`;
    d.body.appendChild(page); await sleep(600);
    const box = page.querySelector('.results-box'), nb = page.querySelector('.note');
    check('the note with no results yet: its own box hidden (icon and words)', nb.style.display === 'none', nb.outerHTML.slice(0, 80));
    check('... the results\' box it sits in alone is not', box.style.display !== 'none' && !box.dataset.tlSearchBlog);
    box.insertAdjacentHTML('afterbegin', '<div data-testid="search__results"><div data-testid="search__result-row"><a href="/data/flights/u2308" data-search-result="schedule:EZY308P">EZY308P</a></div></div>');
    await sleep(600);
    const shown = el => { for (let x = el; x && x !== d.body; x = x.parentElement) if (x.style.display === 'none') return false; return true; };
    check('... FR24\'s results drawn in it later: seen', shown(page.querySelector('[data-testid="search__result-row"]')));
    // (the note's words alone in a box: the words hidden, the box left)
    const p2 = d.createElement('section'); p2.className = 'drop'; p2.innerHTML = note; d.body.appendChild(p2); await sleep(600);
    check('the note\'s words alone in a box: the words hidden, never the box', p2.style.display !== 'none' && p2.querySelector('p').style.display === 'none');
    // (a box hidden before - as 1.4.3 to 1.4.5 hid it - that now holds results: shown again)
    const p3 = d.createElement('div'); p3.innerHTML = `<div class="old">${note}</div>`; d.body.appendChild(p3); await sleep(300);
    const old = p3.querySelector('.old'); old.dataset.tlSearchBlog = '1'; old.style.setProperty('display', 'none', 'important');
    old.insertAdjacentHTML('afterbegin', '<div data-testid="search__results"><div data-testid="search__result-row">G-UZHB</div></div>'); await sleep(600);
    check('a box hidden before that FR24 has since put its results in: shown again', old.style.display !== 'none' && !old.dataset.tlSearchBlog, old.getAttribute('style'));
    // (one of FR24's own named parts of the search, the note alone in it: never hidden)
    const p4 = d.createElement('div'); p4.innerHTML = `<div data-testid="search__dropdown"><div class="n"><span>i</span>${note}</div></div>`; d.body.appendChild(p4); await sleep(600);
    check('FR24\'s own named search part with the note alone in it: left; the note\'s box hidden', p4.firstElementChild.style.display !== 'none' && p4.querySelector('.n').style.display === 'none');
    // (FR24's "On ground" promo beside a short list, with no button of its own: the list is never hidden with it)
    const og = d.createElement('div'); og.setAttribute('data-testid', 'airport-panel');
    og.innerHTML = '<div class="wrap"><ul><li><button>G-UZHB</button></li><li><button>EI-ENV</button></li></ul><p><span>To get more than 1 hour of aircraft on ground history, please create a free account.</span></p></div>';
    d.querySelector('main').appendChild(og); await sleep(600);
    check('the "On ground" note beside a short list: the note hidden, the list and its box not', og.querySelector('.wrap').style.display !== 'none' && og.querySelector('ul').style.display !== 'none' && og.querySelector('span').style.display === 'none', og.innerHTML.slice(0, 160));
    w.close();
  }

  // ======== the board rows of flights rebuilt here =======================================================================
  const w = makeWin('https://www.flightradar24.com/54.65,-6.21/10', { component: 'MapPage', props: {} }), L = w.__tweeksLadd;
  await until(() => L && L.engine && L.engine.airports.length > 5000, 60000);
  const X = L.t146, ezy = 9999101;
  L.fr24.byIcao.set('EZY', ezy); L.fr24.airlines = L.fr24.airlines || new Map(); L.fr24.airlines.set(ezy, { id: ezy, name: 'easyJet', icao: 'EZY', iata: 'U2' });
  check('the build has 1.4.6\'s board parts', !!(X && X.rowCsNum && X.rowSchedule && X.boardNums && X.boardSend));
  if (!X) { console.log(`\n${fails} failed`); process.exit(1); }
  await until(() => L.monBase, 10000);
  // EZY308P as the monitor's log of G-UZHB rebuilt it: off Manchester, down at Belfast, both ends on the ground
  const own = { k: 'h406b01:' + OFF, src: 'log', hex: '406b01', reg: 'G-UZHB', cs: 'EZY308P', ty: 'A20N', ap: MAN.id, t: T, t2: OFF, est: T, st: 'landed', col: 'green', oc: 'ground', dc: 'ground' };
  check('no number known for EZY308P yet: none on its row', X.rowCsNum(own) === '');
  const got = await X.csFlightNumbers(['EZY308P']);
  check('EZY308P\'s number from the monitor (/csfn): U2308', got === 1 && X.rowCsNum(own) === 'U2308', X.fnKnown('EZY308P'));
  check('... never a registration flown as a callsign', X.rowCsNum({ cs: 'GUZHB', reg: 'G-UZHB' }) === '' && X.rowCsNum({ cs: 'EZY308P', reg: '' }) === 'U2308');
  let list = L.boardList({ a: own }, new Map(), BFS.id, 'arrivals');
  check('its row on Belfast\'s arrivals: U2308, the callsign kept', list.length === 1 && list[0].num === 'U2308' && list[0].cs === 'EZY308P', list.map(r => [r.num, r.cs]));
  check('... the row kept on disk untouched (the number is added as it is sent)', !own.num);
  // (FR24's row of another of easyJet's numbers from Manchester, 10 minutes later: another flight)
  const nat = (id, fid, num, cs, t) => ({ id, flight: { id: fid, number: num, callsign: cs }, status: { name: 'landed', color: 'green', isAmbiguous: false, live: false }, scheduledTime: t, estimatedTime: t, airportId: MAN.id, divertedToId: null, airlineId: ezy, airline: 'easyJet', aircraftType: 'A320', runway: null });
  const other = { k: 'f4300bb02', src: 'sched', id: 7002, fid: '4300bb02', cs: '', num: 'U2999', t: T + 600, sch: T + 600, est: T + 600, st: 'landed', col: 'green', ap: MAN.id, al: 'easyJet', alId: ezy, ty: 'A320', nat: nat(7002, '4300bb02', 'U2999', null, T + 600) };
  list = L.boardList({ a: own, b: other }, new Map(), BFS.id, 'arrivals');
  check('FR24\'s U2999 from Manchester 10 minutes later: two rows - EZY308P is not taken into it', list.length === 2 && list.some(r => r.num === 'U2308' && r.src === 'log') && list.some(r => r.num === 'U2999'), list.map(r => [r.src, r.num, r.cs]));
  // (FR24's row of U2308 itself, no callsign - FR24's schedule of the number: the one row, with the flight's own times)
  const same = Object.assign({}, other, { k: 'f4300aa01', id: 7001, fid: '4300aa01', num: 'U2308', t: STA, sch: STA, est: STA, st: 'scheduled', col: 'gray', nat: Object.assign(nat(7001, '4300aa01', 'U2308', null, STA), { status: { name: 'scheduled', color: 'gray', isAmbiguous: false, live: false } }) });
  list = L.boardList({ a: own, s: same }, new Map(), BFS.id, 'arrivals');
  check('FR24\'s own U2308 beside it: one row, FR24\'s, landed when EZY308P landed', list.length === 1 && list[0].src === 'sched' && list[0].st === 'landed' && list[0].t === T, list.map(r => [r.src, r.st, r.t - T]));
  // (a callsign whose number is not known: as before, FR24's row of the airline's flight from there within 45 minutes is it)
  const unk = Object.assign({}, own, { k: 'h2', cs: 'EZY77QX', hex: '406b02', reg: 'G-UZHC' });
  list = L.boardList({ a: unk, b: other }, new Map(), BFS.id, 'arrivals');
  check('a callsign with no number known: matched to FR24\'s row of the airline from there, as before', list.length === 1, list.map(r => [r.src, r.num, r.cs]));
  // ---- its scheduled times (FR24's schedule of U2308 as the monitor kept it)
  const row = Object.assign({}, own, { num: 'U2308' });
  check('before FR24\'s schedule of U2308 is asked: no times', X.rowSchedule(row, BFS.id, 'arrivals') === null);
  const n = await L.t143.fnSchedules(['U2308'], T - 86400, T + 86400);
  const s = X.rowSchedule(row, BFS.id, 'arrivals');
  check('... asked of the monitor (/fnsched): STD and STA of that flight', n === 1 && s && s.std === STD && s.sta === STA, s);
  check('FR24\'s own rows keep their own times (no schedule looked up for them)', X.rowSchedule(Object.assign({}, same), BFS.id, 'arrivals') === null);
  const s2 = X.rowSchedule(Object.assign({}, row, { t: T + 86400, t2: OFF + 86400, est: T + 86400 }), BFS.id, 'arrivals');
  check('the same flight a day later: its times from the timetable (the same local time), not this one\'s', s2 && s2.std === STD + 86400 && s2.sta === STA + 86400, s2 && [s2.std - STD, s2.sta - STA]);
  // ---- what the page is sent: the board as it is asked for
  const bm = await L.boardLoad(BFS.id); bm.arr[own.k] = Object.assign({}, own); bm.dep = {};
  L.boardMem.set(BFS.id, bm);
  w.__posted.length = 0;
  X.boardSend(BFS.id, bm);
  const sent = w.__posted.filter(m => m && m.__tweeksLadd === 'boardArch' && m.apId === BFS.id).pop(), r0 = sent && sent.arr[0];
  check('sent to the page: U2308, scheduled 15 minutes before it landed, both scheduled times', r0 && r0.num === 'U2308' && r0.sch === STA && r0.std === STD && r0.sta === STA && r0.t === T && r0.est === T, r0 && [r0.num, r0.sch - T, r0.std - T, r0.sta - T]);
  w.close();

  // ======== the page half: the row and its card ==========================================================================
  {
    const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://www.flightradar24.com/', runScripts: 'dangerously' });
    const pw = dom.window; let H = null; pw.__tlTestHook = h => { H = h; };
    pw.postMessage = () => {}; pw.unsafeWindow = pw; pw.GM_xmlhttpRequest = () => {}; pw.fetch = () => Promise.reject(new Error('offline')); pw.indexedDB = undefined; pw.Response = Response; pw.Headers = Headers;
    const m = SRC.match(/function pageInterceptor\(\) \{[\s\S]*?\n {2}\}\n/);
    pw.eval('(' + m[0] + ')()');
    check('page-world hook', !!(H && H.addArch && H.acceptBoardArch && H.archDetail));
    const kept = Object.assign({}, own, { hex: '', num: 'U2308', sch: STA, std: STD, sta: STA });
    H.acceptBoardArch({ apId: BFS.id, arr: [kept], dep: [] });
    const j = { data: [] }; H.addArch(j, BFS.id, 'arrivals');
    const e = j.data[0];
    check('the board\'s row: flight U2308 (callsign EZY308P), scheduled at its STA, landed at its time', e && e.flight.number === 'U2308' && e.flight.callsign === 'EZY308P' && e.scheduledTime === STA && e.estimatedTime === T, e && [e.flight, e.scheduledTime - T, e.estimatedTime - T]);
    const res = await H.archDetail(H.archById.get(e.id), BFS.id, 'arrivals'), c = (await res.json()).data;
    check('its card: Flight U2308, scheduled departure and arrival, actual departure', c.flight.number === 'U2308' && c.schedule.std === STD && c.schedule.sta === STA && c.schedule.atd === OFF && c.schedule.ata === T, c.schedule);
    // (a row of no number: its card as before - nothing invented)
    H.acceptBoardArch({ apId: BFS.id, arr: [Object.assign({}, own, { hex: '', k: 'x2', cs: 'GUZHB' })], dep: [] });
    const j2 = { data: [] }; H.addArch(j2, BFS.id, 'arrivals');
    const c2 = (await (await H.archDetail(H.archById.get(j2.data[0].id), BFS.id, 'arrivals')).json()).data;
    check('a row with no number: Flight N/A and no scheduled times, as before', c2.flight.number === null && c2.schedule.std === null && c2.schedule.sta === null, [c2.flight, c2.schedule]);
  }
  console.log(`\n${fails ? fails + ' failed' : 'all passed'}`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL  crashed ' + (e && e.stack || e)); process.exit(1); });
