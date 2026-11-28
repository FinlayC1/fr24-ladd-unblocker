
  // ---- aircraft page (/data/aircraft/<reg>): the flight log FR24 hides, rebuilt in FR24's own markup ------------------
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtLocal(ts, offset, withDate) {
    if (!(ts > 0)) return '—';
    const d = new Date((ts + (fin(offset) ? offset : 0)) * 1000);
    if (withDate) return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;   // (FR24's "02 Oct 2026")
    return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  }
  const durStr = s => s > 0 ? `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}` : '—';
  const tzOf = a => a && fin(a.tz) ? a.tz : 0;
  // (a landing or take-off away from any airfield - a helicopter's pad, a farm strip FR24 and OurAirports do not list)
  const SITE_CELLS = { mob: ' Private Site ', desk: ' Private Site', title: 'Away from any listed airfield' };
  // landed away from every airfield: seen down on the ground there (or as good as)
  const landedOff = l => !!l && !l.to && l.ended && (l.how === 'ground' || l.how === 'touch' || l.how === 'final' || (l.how === 'gap-low' && l.endAlt != null && l.endAlt < 1500));
  // a live flight's destination good enough to show where FR24 has none: confirmed / filed, or 60% and more
  const goodPrediction = lv => !!lv && !!lv.destId && (['confirmed', 'filed', 'landed'].includes(lv.destConf) || (lv.destP || 0) >= 60);
  // (the page's part told which of theirs the page links to - once each - so a press on one goes to its page)
  const oaLinked = new Set();
  function oaLinkSoon(code) { const k = String(code).toUpperCase(); if (oaLinked.has(k)) return; oaLinked.add(k); oaIsFor(k); }
  function apCells(a, conf, pct) {
    if (!a) return { mob: ' <span class="text-gray">—</span> ', desk: ' —', title: '' };
    // (1.3.6: one of the OurAirports airports - a field, a heliport - by its code in that list, and its code opening its
    // page on FR24 as FR24's own do: the page made from an FR24 airport's - the page's part told which it is)
    const oaR = oaRowOfAp(a), oaCode = oaR ? String(oaR[1]) : '';
    if (oaCode) oaLinkSoon(oaCode);
    const code = esc((oaCode || a.iata || a.icao).toLowerCase()), CODE = esc(oaCode || a.iata || a.icao), city = esc(a.city || a.name);
    const q = conf === 'pred' ? `<span class="tl-inf" title="predicted destination${pct ? ' (' + pct + '%)' : ''}">?</span>` : conf === 'near' || conf === 'chain' ? `<span class="tl-inf" title="${conf === 'chain' ? 'inferred from the neighbouring flight (no coverage at this end)' : 'inferred from a nearby low pass'}">?</span>` : '';
    // (an airfield FR24 does not list has no page there: its OurAirports page)
    const link = a.field && !oaCode ? `href="https://ourairports.com/airports/${encodeURIComponent(a.icao)}/" target="_blank" rel="noopener noreferrer"` : `href="/data/airports/${code}" target="_self"`;
    return { mob: ` ${city} <a ${link} class="fbold">(${CODE}) </a>${q} `, desk: ` ${city} <a ${link} class="fs-10 fbold">(${CODE})</a>${q}`, title: esc(`${a.name}${a.field ? ' (airfield not in FR24\'s list)' : ''}, ${a.country}`) };
  }
  // one row, exactly as FR24 renders its own (responsive block for phones + the desktop cells)
  function logRowHtml(o) {
    const { t0, tz, tzTo, flight, dur, stdTs, atdTs, staTs, color, statusPrefix, statusTs, statusText, from, to, btn } = o;
    const estT = o.estTitle ? ` title="${esc(o.estTitle)}"` : '', scT = o.schedTitle ? ` title="${esc(o.schedTitle)}"` : '';
    const td = (ts, off) => `data-timestamp="${ts || ''}" data-offset="${ts ? off : ''}"`;
    return `<tr class=" data-row tl-adsb-row${o.cls ? ' ' + o.cls : ''}" data-timestamp="${t0}"><td class="visible-xs visible-sm"><div class="row table-row-responsive"><div class="col-xs-3"><div class="row"><i class="fa fa-plane"></i> ${o.flightMob || flight} </div><div class="row" data-offset="${tz}" data-timestamp="${t0}" data-time-format="DD MMM YYYY" data-prefix="&lt;i class=&quot;fa fa-calendar&quot;&gt;&lt;/i&gt; "><i class="fa fa-calendar"></i> ${fmtLocal(t0, tz, true)}</div><div class="row"><i class="fa fa-clock-o"></i> ${dur} </div><div class="row" ${td(statusTs, tzTo)} data-prefix="${esc(statusPrefix)}">${esc(statusText)}</div></div><div class="col-xs-1 col-state"><div class="state-block ${color}"></div></div><div class="col-xs-8"><div class="row"><div class="col-xs-4"><p><label>STD</label> <span class="details" ${td(stdTs, tz)}${stdTs ? scT : ''}>${stdTs ? fmtLocal(stdTs, tz) : ' — '}</span></p></div><div class="col-xs-4"><p><label>ATD</label> <span class="details" ${td(atdTs, tz)}>${atdTs ? fmtLocal(atdTs, tz) : ' — '}</span></p></div><div class="col-xs-4"><p><label>STA</label> <span class="details" ${td(staTs, tzTo)}${staTs ? scT : ''}>${staTs ? fmtLocal(staTs, tzTo) : ' — '}</span> </p></div></div><p><label>FROM</label> <span class="details">${from.mob}</span></p><p><label>TO</label> <span class="details">${to.mob}</span></p></div></div></td><td class="w40 hidden-xs hidden-sm">&nbsp;</td><td class="hidden-xs hidden-sm" data-offset="${tz}" data-timestamp="${t0}" data-time-format="DD MMM YYYY">${fmtLocal(t0, tz, true)}</td> <td title="${from.title}" class="text-center-sm hidden-xs hidden-sm">${from.desk}</td> <td title="${to.title}" class="text-center-sm hidden-xs hidden-sm">${to.desk}</td> <td class="hidden-xs hidden-sm"> ${flight} </td><td class="hidden-xs hidden-sm">${dur}</td><td class="hidden-xs hidden-sm" ${td(stdTs, tz)}${stdTs ? scT : ''}>${stdTs ? fmtLocal(stdTs, tz) : ' — '}</td><td class="hidden-xs hidden-sm" ${td(atdTs, tz)}${o.atdEst ? estT : ''}>${atdTs ? (o.atdEst ? '~' : '') + fmtLocal(atdTs, tz) : ' — '}</td> <td class="hidden-xs hidden-sm" ${td(staTs, tzTo)}${staTs ? scT : ''}>${staTs ? fmtLocal(staTs, tzTo) : ' — '}</td> <td class="hidden-xs hidden-sm"><div class="state-block ${color}"></div></td><td class="hidden-xs hidden-sm" data-prefix="${esc(statusPrefix)}" ${td(statusTs, tzTo)}${o.onEst ? estT : ''}>${esc(statusText)}</td><td class="text-right hidden-xs hidden-sm"> ${btn} </td><td class="w40 hidden-xs hidden-sm">&nbsp;</td></tr>`;
  }
  // (1.2.4) a leg's Play: FR24's own button, as its own rows have it - FR24's page script plays the flight in place, in the
  // page's own player (map, slider, figures, graph), asking FR24 for it: page.js answers with its track as kept (06-pbpage).
  // Its KML and CSV beside it, as FR24's rows have them. Off its aircraft's page (a flight number's), the button is a link
  // to that page, where it plays
  function playCellHtml(l, hex, reg, flown) {
    // (1.4.1: a flight of FR24's own - a flight number's earlier flights, from the monitor's index - by FR24's id)
    const id = /^[0-9a-f]{1,12}$/.test(l.fid || '') ? l.fid : pbSynId(hex, l.tOff || l.tStart), r = String(reg || '').toLowerCase();
    const href = r ? `/data/aircraft/${encodeURIComponent(r)}#${id}` : `#${id}`;
    const exp = k => `<a class="btn btn-sm btn-white btn-table-action fs-10 ${k.toLowerCase()}Button notranslate tl-export" href="#" data-tl-export="${k}" title="This flight's track as a ${k} file (LADD unblocker)"> ${k} </a>`;
    return `${exp('KML')} ${exp('CSV')}    <a class="btn btn-sm btn-playback btn-table-action text-white bkg-blue fs-10 tl-pbrow" data-flight-duration="${flown || ''}" data-flight-hex="${id}" data-live="false" data-timestamp="${l.tOff || l.tStart}" href="${esc(href)}" id="btn-playback-${id}" title="Show playback of flight"><i class="fa fa-play text-white fs-10"></i> &nbsp;Play </a>`;
  }
  // (ac: the aircraft, for a flight number's page - its column there is the aircraft, not the flight)
  function legRowHtml(l, hex, reg, ac) {
    const from = l.from ? apById(l.from.id) : null, to = l.to ? apById(l.to.id) : null;
    const tz = tzOf(from) || tzOf(to), tzTo = to ? tzOf(to) : tz;
    // (landed: seen down, or a field known and not heard of for an hour since. Times: take-off and touchdown - heard,
    // or reckoned from the nearest point heard and shown "~" when more than three minutes of it were not)
    const siteTo = pageLight && !to && landedOff(l), siteFrom = pageLight && !from && !!l.startedOnGround;
    const landed = (!!to && (l.ended || nowS() - l.tEnd > 3600)) || siteTo;
    const tOn = landed ? (l.tOn || (l.ended ? l.tEnd : 0)) : 0, onEst = !!tOn && (l.tOn ? !!l.tOnEst : !l.ended);
    const tOff = l.tOff || l.tStart, offEst = !!l.tOff && !!l.tOffEst, flown = tOn && tOff && tOn > tOff ? tOn - tOff : 0;
    const cs = l.cs && l.cs !== reg ? l.cs : (l.cs || '');
    const acDesk = ac && ac.reg ? ` ${esc(ac.type || '')} <a class="fbold fs-10" href="/data/aircraft/${esc(ac.reg.toLowerCase())}" title="${esc(ac.desc || ac.type || '')}">(${esc(ac.reg)})</a> ` : '';
    const acMob = ac && ac.reg ? `<a class="fbold" href="/data/aircraft/${esc(ac.reg.toLowerCase())}" title="${esc(ac.desc || ac.type || '')}">${esc(ac.reg)}</a>` : '';
    // (1.4.1: an airline's flight by its flight number, as FR24's own rows - FR24's number of that callsign)
    const fn = !ac && cs ? fnKnown(cs) : '', fnDesk = fn ? ` <a class="fbold" href="/data/flights/${esc(fn.toLowerCase())}" title="${esc(cs)} - its flight number as Flightradar24 shows it (LADD unblocker)">${esc(fn)}</a> ` : '';
    // (1.4.3: FR24's scheduled times of it, kept by the monitor - the leg's own (a flight number's rows), else its number's)
    const sc = l.std || l.sta ? { std: l.std || 0, sta: l.sta || 0 } : schedOfLeg(l, l.fn || fn);
    return logRowHtml({ t0: l.tStart, tz, tzTo, flight: ac ? acDesk || '—' : fnDesk || (cs ? `(${esc(cs)})` : '—'), flightMob: ac ? acMob || '—' : '', dur: (flown ? (onEst || offEst ? '~' : '') + durStr(flown) : '—') + (l.laps > 1 ? ` · ${l.laps} laps` : ''),
      stdTs: (sc && sc.std) || 0, atdTs: tOff, staTs: (sc && sc.sta) || 0, schedTitle: sc && sc.inferred ? `From ${l.fn || fn}'s timetable on Flightradar24 this season (LADD unblocker)` : '', color: landed ? 'green' : 'gray', atdEst: offEst, onEst, estTitle: 'reckoned from the nearest position heard (no receiver heard this part)',
      statusPrefix: landed && tOn ? (onEst ? 'Landed ~' : 'Landed ') : '', statusTs: tOn || 0, statusText: landed ? (tOn ? `Landed ${onEst ? '~' : ''}${fmtLocal(tOn, tzTo)}` : 'Landed · time unknown') : (l.ended ? 'Landed (airport unknown)' : 'Unknown'),
      from: siteFrom ? SITE_CELLS : apCells(from, l.from && l.from.conf), to: siteTo ? SITE_CELLS : apCells(to, l.to && l.to.conf),
      btn: playCellHtml(l, hex, ac && ac.reg ? ac.reg : reg, flown) });
  }
  function liveRowHtml(lv, hex, reg) {
    const from = apById(lv.originId), to = apById(lv.destId);
    const tz = tzOf(from) || tzOf(to), tzTo = to ? tzOf(to) : tz;
    const sure = ['filed', 'confirmed', 'likely'].includes(lv.destConf);
    const toCells = apCells(to, sure ? '' : 'near'); if (to && !sure) toCells.desk = toCells.desk.replace(/<span class="tl-inf"[^>]*>\?<\/span>/, `<span class="tl-inf" title="predicted destination (${lv.destP || '?'}%)">?</span>`);
    const href = lv.fr24Id ? `/${esc(lv.cs || reg)}/${lv.fr24Id.toString(16)}` : `https://globe.airplanes.live/?icao=${esc(hex)}`;
    return logRowHtml({ cls: 'tl-live-row', t0: lv.departedAt || nowS(), tz, tzTo, flight: lv.cs ? `(${esc(lv.cs)})` : '—', dur: lv.departedAt ? durStr(nowS() - lv.departedAt) : '—',
      stdTs: 0, atdTs: lv.departedAt || 0, staTs: lv.eta || 0, color: 'green',
      statusPrefix: 'Estimated arrival ', statusTs: lv.eta || 0, statusText: lv.eta ? `Estimated arrival ${fmtLocal(lv.eta, tzTo)}` : 'Live',
      from: apCells(from, lv.originConf === 'climb' || lv.originConf === 'history' ? 'near' : ''), to: toCells,
      btn: `<a class="btn btn-sm tl-live btn-table-action text-white bkg-blue fs-10" href="${href}" ${lv.fr24Id ? '' : 'target="_blank" rel="noopener noreferrer"'} title="Show the live flight"><i class="fa fa-plane text-white fs-10"></i> &nbsp;Live </a>` });
  }
  // FR24 lists this aircraft's flights itself, but has no airport where it used a field FR24 does not know ("—": N87VS
  // into Woodvale, 1 Oct): those ends are filled in from its ADS-B track, in FR24's own markup - matched by take-off time
  // (FR24's ATD), never over an airport FR24 does show - and a flight FR24 still calls "Scheduled" or "Unknown" that has
  // landed gets its landing time and duration.
  const fr24Flights = new Map();   // FR24 flight id (hex) -> { from, to } cells as filled, for its playback panel
  // Where FR24's own track of a flight began and ended (its playback - what a free account can open): for a row it
  // marks "Landed" whose ends ADS-B could not name. M-SKTO into a field in Wales, 1 Oct: adsb.lol lost it at 1,875 ft,
  // FR24 has it down to the ground. Asked once per flight, while the page is open.
  const fr24EndCells = new Map(), fr24EndAsked = new Set(), fr24ApiAsked = new Set(), fr24MonWait = new Set(), fr24ApiPend = new Set();
  let fr24Refill = null, pageHeli = false, pageLight = false;   // (light: a helicopter or a piston - the only ones that land away from airports)
  let fr24Noted = null;   // (1.4.2: the rows' flights put on their airports' boards again, once they are set right)
  // (1.4.2) The ends of a flight that has ended, as FR24's own track has them, kept on disk (the last 500): a log page opened
  // again has every row's at once - its rows asked FR24's playback one after another, a third of a second apart (FR24
  // counts every request), for each flight the monitor has only short of the ground: M-SKTO's eight held its page 3 s.
  // A flight still in the air (its track's end under half an hour old) is asked each time. One ask at a time per flight.
  const PBE_KEY = 'fr24PbEnds1', PBE_MAX = 500;
  let pbeMem = null;
  const pbeAsk = new Map();
  const pbeOk = v => !!v && ['start', 'end'].every(k => v[k] && fin(v[k].lat) && fin(v[k].lon) && fin(v[k].t));
  function pbeMap() {
    if (pbeMem) return pbeMem; pbeMem = new Map();
    try { const o = store.kvGet(PBE_KEY); if (o && typeof o === 'object') for (const k of Object.keys(o)) if (/^[0-9a-f]{1,12}$/.test(k) && pbeOk(o[k])) pbeMem.set(k, o[k]); } catch (_) { /* none kept */ }
    return pbeMem;
  }
  function pbeKeep(fid, v) {
    const m = pbeMap(); m.delete(fid); m.set(fid, v);
    while (m.size > PBE_MAX) m.delete(m.keys().next().value);
    store.kvSet(PBE_KEY, Object.fromEntries(m));
  }
  function fr24TrackEnds(fid, ts) {
    fid = String(fid || '').toLowerCase();
    if (pbeAsk.has(fid)) return pbeAsk.get(fid);
    const p = Promise.resolve(store.kvReady).catch(() => null).then(() => {
      const c = pbeMap().get(fid); if (c) return { start: Object.assign({}, c.start), end: Object.assign({}, c.end) };
      return fr24PbJson(fid, ts).then(j => {
        const d = j && j.result && j.result.response && j.result.response.data && j.result.response.data.flight, tr = d && d.track;
        if (!Array.isArray(tr) || !tr.length) return null;
        // (1.4.3: FR24's whole track of it - kept by the monitor for good)
        try { fr24TrackSend(fid, fr24PbParse(j)); } catch (e) { /* not sent */ }
        const pt = p => ({ lat: p.latitude, lon: p.longitude, alt: p.altitude ? p.altitude.feet : null, gs: p.speed ? p.speed.kts : null, t: p.timestamp });
        const v = { start: pt(tr[0]), end: pt(tr[tr.length - 1]) };
        if (/^[0-9a-f]{1,12}$/.test(fid) && pbeOk(v) && nowS() - v.end.t > 1800) pbeKeep(fid, { start: Object.assign({}, v.start), end: Object.assign({}, v.end) });
        return v;
      });
    }).catch(() => null);
    pbeAsk.set(fid, p); p.then(() => setTimeout(() => pbeAsk.delete(fid), 60000));
    return p;
  }
  // (1.4.1) FR24's flights' first and last positions as the monitor keeps them - every row of a log in one ask (/fr24ends),
  // there as the page opens: FR24's playback is asked only for a flight the monitor has nothing of
  // (1.4.2: asked for as FR24's page data is read - 06-classic clEarly - and taken from there by the rows)
  const fr24EndsPre = new Map();   // fid -> Promise<{ start, end } | null>
  const fr24EndsTry = new Map();   // (1.4.3) fid -> asks lost so far
  function fr24EndsEarly(items) {
    const want = (items || []).filter(x => x && x.fid && !fr24EndsPre.has(x.fid)); if (!want.length) return;
    const p = fr24EndsAsk(want).catch(() => Object.assign(new Map(), { failed: true }));
    // (1.4.3: an ask that failed - not one the monitor answered without it - leaves the row to ask again: undefined)
    for (const x of want) fr24EndsPre.set(x.fid, p.then(m => m.get(x.fid) || (m.failed ? undefined : null)));
  }
  async function fr24EndsMon(items) {
    const out = new Map(), rest = [];
    for (const x of items) { const p = fr24EndsPre.get(x.fid); if (p) { const v = await p; if (v) out.set(x.fid, v); else if (v === undefined) { fr24EndsPre.delete(x.fid); rest.push(x); } } else rest.push(x); }
    if (rest.length) { const m = await fr24EndsAsk(rest); for (const [k, v] of m) out.set(k, v); if (m.failed) out.failed = true; }
    return out;
  }
  // (1.4.3) A row of FR24's week whose flight the monitor has only its scans' few points of (sp): FR24's whole track of it
  // read in the background - one every two seconds at most, fifteen a page - and sent to the monitor to keep for good, so
  // it plays as FR24's own after FR24's week too
  const fr24KeepAsked = new Set();
  function fr24KeepLater(fid, t) {
    if (fr24KeepAsked.has(fid) || fr24KeepAsked.size >= 15 || !(t > 1e9) || nowS() - t > 7.5 * 86400 || nowS() - t < 1800) return;
    fr24KeepAsked.add(fid);
    fr24PbJson(fid, t, { bg: true, timeout: 20000 }).then(j => { const tr = fr24PbParse(j); if (tr) fr24TrackSend(fid, tr); }).catch(() => {});
  }
  async function fr24EndsAsk(items) {
    const out = new Map(); if (!items.length) return out;
    if (!(await monReady())) { out.failed = true; return out; }
    const pt = a => Array.isArray(a) && fin(a[0]) && fin(a[1]) && fin(a[2]) ? { t: a[0], lat: a[1], lon: a[2], alt: fin(a[3]) ? a[3] : null, gs: fin(a[4]) ? a[4] : null, gnd: a[5] === 1 } : null;
    for (let i = 0; i < items.length; i += 40) {
      try {
        const j = await monGet('/fr24ends?f=' + items.slice(i, i + 40).map(x => x.fid + (x.t > 1e9 ? ':' + Math.round(x.t) : '')).join(','), { timeout: 8000 });
        for (const [fid, v] of Object.entries((j && j.list) || {})) { const a = pt(v && v.s), b = pt(v && v.e); if (a && b && /^[0-9a-f]{1,12}$/.test(fid)) { out.set(fid, { start: a, end: b }); if (v.sp === 1) fr24KeepLater(fid, a.t); } }
      } catch (e) { out.failed = true; /* (1.4.3: asked again - a phone's slow answer was taken for "none kept") */ }
    }
    return out;
  }
  // (1.4.1) FR24's own airport of a row's end - one it names itself, not one of ours
  function fr24ApOfTd(td) {
    if (!td || td.classList.contains('tl-filled')) return null;
    const a = td.querySelector('a[href*="/data/airports/"]'), code = a ? ((a.getAttribute('href') || '').match(/airports\/([a-z0-9]{3,4})(?:[/?#]|$)/i) || [])[1] : '';
    return code ? airports.byIata.get(code.toUpperCase()) || ENGINE.byIcao(code) || null : null;
  }
  // (1.4.1) ...that FR24's own track of the flight never came near: the track down - on the ground, or a helicopter within
  // 500 ft of the field (FR24 has M-SKTO at -375 ft on Axis Business Park's pad), slow - at another field, over 5 km from
  // FR24's and 3 km nearer ours. FR24 names a nearby airport for many a flight with no plan filed (M-SKTO, 19 Nov,
  // "Blackpool -> Liverpool", down in Gillmoss 11 km from Liverpool's airport): the field it came down at is the flight's
  function beatsFr24(td, cells, p, heli) { const fa = fr24ApOfTd(td); return fa && cells && beatsAp(fa, cells.a, p, heli) ? fa : null; }
  // (FR24's airport fa against ours, a, at the track's end p: also FR24's own player - 06-pbpage pbInfo)
  function beatsAp(fa, a, p, heli) {
    if (!fa || !a || a.id === fa.id || !p || !fin(p.lat) || !fin(p.lon) || !fin(fa.lat) || !fin(fa.lon) || !fin(a.lat) || !fin(a.lon)) return false;
    const down = p.gnd === true || (fin(p.alt) && (p.alt <= 0 || p.alt - (fin(a.alt) ? a.alt : 0) < (heli ? 500 : 100)));
    if (!down || (fin(p.gs) && p.gs > (heli ? 60 : 50))) return false;
    const dF = ENGINE.dist(p.lat, p.lon, fa.lat, fa.lon), dA = ENGINE.dist(p.lat, p.lon, a.lat, a.lon);
    return dF > 5 && dF > dA + 3;
  }
  // (1.2.4) FR24's airport flight history: the runways its padlock hides - the monitor's, by the flight's id: logged as each
  // flight took off and came in, else worked out there from its FR24 positions kept (1.4.1: no more each flight's FR24
  // track asked for here and fitted - the monitor has them all)
  async function onRwyWant(d) {
    // (an airport by FR24's id - its flight history - or by its code: a flight's page gives the code alone)
    const code = String((d && d.iata) || '').toUpperCase();
    if (!(Number(d && d.ap) > 0) && /^[A-Z0-9]{3}$/.test(code)) { try { await loadAirports(); } catch (e) { /* none */ } }
    const a = apById(Number(d && d.ap) || 0) || (/^[A-Z0-9]{3}$/.test(code) ? airports.byIata.get(code) : null), ap = a ? a.id : 0;
    if (!a || !(await monReady())) { postToPage('rwyGot', { rid: d && d.rid, list: [], done: true }); return; }
    const keyOf = x => x.fid + ':' + (x.landing ? 1 : 0), items = (Array.isArray(d.items) ? d.items : []).filter(x => x && /^[0-9a-f]{1,12}$/.test(x.fid)).slice(0, 30), out = [];
    // (1.2.4: with the airport and each one's time - the monitor works out those it keeps FR24's positions of, older than
    // FR24's week too)
    try { const j = await monGet('/rwy?f=' + items.map(keyOf).join(',') + '&ap=' + ap + '&ts=' + items.map(x => fin(x.t) ? Math.round(x.t) : 0).join(','), { timeout: 10000 }); for (const [k, v] of Object.entries((j && j.list) || {})) if (typeof v === 'string' && v) out.push({ k, rwy: v }); } catch (e) { /* the monitor's answer later */ }
    // (1.4.1: the monitor's answer is all: every take-off and landing is logged there as it happens, and one it has not
    // logged it works out from the positions it keeps - nothing more asked of FR24 here, nothing worked out in the browser)
    postToPage('rwyGot', { rid: d.rid, list: out, done: true });
  }
  // (1.2.7) An airport's runways all at once - every take-off and landing of a window, logged on the monitor as it
  // happened from FR24's tracks (monitor/rwylog.cjs), and the blocked flights' from their ADS-B tracks - for its board
  async function onRwyAp(d) {
    const ap = Number(d && d.ap) || 0, rid = d && d.rid; if (!(ap > 0) || !(await monReady())) { postToPage('rwyApGot', { rid, ap, f: {}, h: [] }); return; }
    // (1.2.8: the boards' window - yesterday and today, the monitor's days in memory - and, in the same answer, the
    // airport's runways and its last day's movements by runway: the runway in use; one request for all of it)
    const to = nowS() + 3600, from = Math.max(to - 9 * 86400, Number(d.from) || to - 36 * 3600), old = from < to - 2 * 86400 ? '&old=1' : '';
    let j = null; try { j = await monGet(`/rwyap?ap=${ap}&from=${Math.round(from)}&to=${Math.round(to)}&use=1${old}`, { timeout: 8000 }); } catch (e) { j = null; }
    const f = {}; for (const [k, v] of Object.entries((j && j.f) || {})) if (/^[0-9a-f]{1,12}:[01]$/.test(k) && typeof v === 'string' && v) f[k] = v.slice(0, 8);
    const h = ((j && Array.isArray(j.h)) ? j.h : []).filter(x => Array.isArray(x) && /^[0-9a-f]{6}$/.test(x[0]) && (x[1] === 0 || x[1] === 1) && typeof x[2] === 'string' && x[2] && fin(x[3])).map(x => [x[0], x[1], x[2].slice(0, 8), x[3]]);
    const use = j && Array.isArray(j.ends) ? { ends: j.ends.filter(e => Array.isArray(e) && typeof e[0] === 'string' && fin(e[1])), runways: Array.isArray(j.runways) ? j.runways.filter(Array.isArray) : [],
      mv: Array.isArray(j.mv) ? j.mv.filter(m => Array.isArray(m) && typeof m[0] === 'string' && (m[1] === 0 || m[1] === 1) && fin(m[2])) : [], at: j.at || nowS() } : null;
    postToPage('rwyApGot', { rid, ap, f, h, ok: !!j, use });
  }
  // (1.2.7) An airport's runways and its last day's take-offs and landings by runway: which are in use (the page works it
  // out with the wind it shows)
  async function onRwyUse(d) {
    const ap = Number(d && d.ap) || 0, rid = d && d.rid; let j = null;
    if (ap > 0 && await monReady()) { try { j = await monGet(`/rwyuse?ap=${ap}`, { timeout: 8000 }); } catch (e) { j = null; } }
    const ok = !!(j && Array.isArray(j.ends));
    postToPage('rwyUseGot', { rid, ap, ok, ends: ok ? j.ends.filter(e => Array.isArray(e) && typeof e[0] === 'string' && fin(e[1])) : [], runways: ok && Array.isArray(j.runways) ? j.runways.filter(Array.isArray) : [],
      mv: ok && Array.isArray(j.mv) ? j.mv.filter(m => Array.isArray(m) && typeof m[0] === 'string' && (m[1] === 0 || m[1] === 1) && fin(m[2])) : [], at: ok ? j.at || nowS() : 0 });
  }
  // (1.2.4) A flight's KML or CSV for FR24's own download buttons - its playback's, beside the play button, and its flight
  // history's - which FR24 gives a paid plan only: FR24's own track of the flight (free for its week of playback), else
  // every FR24 position of it the monitor has kept (730 days - a blocked flight's too). FR24's CSV columns
  async function onTrackFile(d) {
    const rid = d && d.rid, fid = String((d && d.fid) || '').toLowerCase(), kind = d && d.file === 'kml' ? 'KML' : 'CSV';
    const ts = d && fin(+d.ts) && +d.ts > 1e9 ? Math.round(+d.ts) : 0;
    if (!/^[0-9a-f]{1,12}$/.test(fid) && !PB_SYN.test(fid)) { postToPage('trackFileGot', { rid, ok: false }); return; }
    let pts = [], cs = '', desc = '';
    // (1.4.4: FR24's track wherever it is - the monitor's, FR24's live trail, FR24's playback - asked at once: 06-pbpage
    // pbFr24Track; 1.4.3 asked FR24, up to 20 s, then the monitor, up to 20 s more)
    if (!PB_SYN.test(fid)) {
      const tk = await pbFr24Track(fid, ts).catch(() => ({ pts: [], m: {} }));
      pts = (tk.pts || []).map(p => ({ t: p.t, lat: p.lat, lon: p.lon, alt: p.gnd ? 0 : fin(p.alt) ? p.alt : null, gnd: !!p.gnd, gs: fin(p.gs) ? p.gs : null, trk: fin(p.trk) ? p.trk : null }));
      const m = tk.m || {}; cs = clean(m.cs || m.fn || m.reg || '');
      if (pts.length) desc = tk.fl || (tk.whole && !tk.sp) ? 'Track from Flightradar24.' : 'Track from Flightradar24 as kept by the LADD unblocker\'s monitor (with public ADS-B where a browser added it).';
    }
    // (a flight FR24 and the monitor have no track of - one of a log rebuilt here: its public ADS-B record, as its playback
    // page has it - 06-pbpage)
    if (!pts.length) {
      try { const fl = await pbFlight({ id: fid, dep: ts }); if (fl && fl.ok) { pts = fl.pts; cs = cs || fl.cs || fl.reg; desc = 'Track from public ADS-B data: adsb.lol / airplanes.live (Open Database License), with Flightradar24\'s positions kept by the LADD unblocker\'s monitor.'; } } catch (e) { /* none */ }
    }
    if (!pts.length) { postToPage('trackFileGot', { rid, ok: false }); return; }
    const f = exportFile(kind, pts, cs || clean(d.cs || ''), fid, desc);
    postToPage('trackFileGot', { rid, ok: true, text: f.text, type: f.type });
  }
  // a point of a track: the airport or field it is at, or - on the ground away from all of them - a private site
  function placeCells(p) {
    if (!p || !fin(p.lat) || !fin(p.lon)) return null;
    // (a helicopter FR24 has down - or lifting off - at field level within 2 km of a strip is at that strip: G-DGFD's
    // track ends 1.4 km from Enstone's reference point, by its hangars)
    // (1.3.12: or - low, where FR24's track of it ends or begins - a heliport within 1.2 km: FR24's last point of G-LCPX into
    // London Heliport on 18 Nov was over the Thames, short of its pad - the row said "-")
    const low = p.alt == null || p.alt < 1500;
    const n = pageHeli ? ENGINE.heliAirportAt(p.lat, p.lon) || ENGINE.fieldAt(p.lat, p.lon, 2, { alt: p.alt, maxAgl: 600 }) || (low ? ENGINE.heliportAt(p.lat, p.lon, 1.2, { alt: p.alt, maxAgl: 1000 }) : null) : ENGINE.placeAt(p.lat, p.lon, 7, 2);
    if (n && n.airport) return Object.assign(apCells(n.airport, ''), { a: n.airport });
    // (FR24 itself says the flight landed: its track ending - or beginning - low, away from every field, is a site)
    return pageLight && (p.alt == null || p.alt < 1000) && (p.gs == null || p.gs < 120) ? SITE_CELLS : null;
  }
  // (a flight's own track's ends as a row's cells: where it began, where it ended, its landing when it ended down)
  // (src 'mon': the monitor's positions - its scans', a minute or so apart; 'fr24': FR24's own whole track)
  // (1.4.3: with the lists of places they were named from - airports, fields, heliports: when more come in, named again)
  const placesSig = () => (ENGINE.airports || []).length + ':' + ENGINE.fieldCount() + ':' + (ENGINE.heliCount ? ENGINE.heliCount() : 0);
  function endsCellsOf(e, src) {
    const end = e && e.end, down = !!end && end.t > 0 && nowS() - end.t > 1200 && (end.alt == null || end.alt < 1500) && (end.gs == null || end.gs < 120);
    return { from: e && placeCells(e.start), to: e && placeCells(e.end), landT: down ? end.t : 0, s: (e && e.start) || null, e: end || null, src: src || 'fr24', raw: e || null, sig: placesSig() };
  }
  // (a row's ends named before the strips and heliports were in - "Private Site", FR24's guess left, or nothing - named
  // again now they are: M-SKTO's landings at Truro Aerodrome on 27 Nov, the landing sites' list 12 MB on a phone)
  function endsCellsNow(fid) {
    const fe = fid ? fr24EndCells.get(fid) : null; if (!fe || !fe.raw || fe.sig === placesSig()) return fe;
    const nw = endsCellsOf(fe.raw, fe.src); fr24EndCells.set(fid, nw); return nw;
  }
  // (a point on the ground or nearly - slow, low: the place under it is where the flight began or ended)
  const nearGround = p => !!p && (p.gnd === true || (fin(p.alt) && p.alt < 300)) && (!fin(p.gs) || p.gs < 60);
  function fillFr24Rows(tbody, hex, lv) {
    const legs = knownLegs(hex).filter(l => l.from || l.to || l.startedOnGround || landedOff(l));
    // (1.3.13: with no ADS-B flight of it known, FR24's own track's ends are still read for its rows - the neighbouring
    // rows' ends below copied only where ADS-B has flights of it, as before)
    const noLegs = !legs.length && !lv;
    const dash = el => !!el && /^\s*(—|-|N\/A)?\s*$/.test(el.textContent || '');
    // (one of ours that a better answer may still replace: a private site, an inferred airport)
    const weak = el => !!el && el.classList.contains('tl-filled') && Number(el.dataset.tlRank || 0) < 3;
    let n = 0;
    // (1.4.1: the rows' own tracks' ends to ask the monitor for, all at once - and those FR24's playback is asked for)
    const endsWanted = [], endsNeed = new Map();
    // (each placed once the fields and heliports are in - OurAirports', the strips' - eight seconds at most)
    const placesIn = () => Promise.race([Promise.all([loadOa().catch(() => null), loadSites().catch(() => null)]), sleep(8000)]);
    const apiAsk = (fid, t) => {
      if (fr24ApiAsked.has(fid)) return; fr24ApiAsked.add(fid); fr24ApiPend.add(fid);
      // (1.4.2: the page held for these too - a row set right after the page was shown was one changing before the eyes)
      fr24TrackEnds(fid, t).catch(() => null).then(async e => { try { if (e) { await placesIn(); fr24EndCells.set(fid, endsCellsOf(e, 'fr24')); } } catch (er) { log('log ends', er); } fr24ApiPend.delete(fid); if (fr24Refill) fr24Refill(); else if (!fr24ApiPend.size && !fr24MonWait.size && fr24EndsFirst) fr24EndsFirst.done(); });
    };
    // (FR24's own airport of an end, its track's end there low but short of the ground - and far from it: FR24's whole
    // track asked for, to be sure where it came down)
    const farLow = (td, p) => { const fa = fr24ApOfTd(td); return !!fa && !!p && !nearGround(p) && (!fin(p.alt) || p.alt < 2000) && ENGINE.dist(p.lat, p.lon, fa.lat, fa.lon) > 5; };
    // (1.3.8: every flight's take-off FR24 lists - which of them comes next after a flight)
    const allAtd = [...tbody.querySelectorAll('tr.data-row:not(.tl-adsb-row):not(.tl-live-row)')].filter(r => r.children.length >= 12).map(r => Number(r.children[8].dataset.timestamp) || Number(r.dataset.timestamp) || 0).filter(t => t > 0);
    for (const tr of tbody.querySelectorAll('tr.data-row:not(.tl-adsb-row):not(.tl-live-row)')) {
      const c = tr.children; if (c.length < 12) continue;
      const fromTd = c[3], toTd = c[4], durTd = c[6], atdTd = c[8], stateTd = c[10], statusTd = c[11];
      const atd = Number(atdTd.dataset.timestamp) || Number(tr.dataset.timestamp) || 0; if (!atd) continue;
      const mob = tr.querySelectorAll('td.visible-xs p');
      const fid = (tr.querySelector('[data-flight]') || { dataset: {} }).dataset.flight || '';
      const landedRow = /Landed/i.test(statusTd.textContent || '');
      const rec = fr24Flights.get(fid) || {}; if (fid) fr24Flights.set(fid, rec);
      // (a better answer replaces one of ours shown earlier - an airport over a private site, a sure one over a guess: the
      // history day that names the strip can come in after FR24's track was read)
      // (1.4.1: and FR24's own airport, "over", where its own track came down at another field - beatsFr24)
      const rankOf = c => c === SITE_CELLS ? 1 : /tl-inf/.test(c.desk) ? 2 : 3;
      const putCells = (td, label, cells, key, over, feSig) => {
        // (1.4.3: one of the row's own track's ends, named before more places were in: named again - feSig)
        const again = !!feSig && td.classList.contains('tl-filled') && !!td.dataset.tlFe && td.dataset.tlFe !== feSig && td.innerHTML !== cells.desk;
        if (!cells || !(over || again || dash(td) || (td.classList.contains('tl-filled') && rankOf(cells) > Number(td.dataset.tlRank || 0)))) return false;
        td.innerHTML = cells.desk; td.classList.add('tl-filled'); td.dataset.tlRank = String(rankOf(cells)); delete td.dataset.tlChain; delete td.dataset.tlChainOf;
        if (feSig) td.dataset.tlFe = feSig; else delete td.dataset.tlFe;
        td.title = decodeEntities(over ? `${cells.title} - where FR24's own track of the flight ${key === 'to' ? 'came down' : 'began'}; FR24 gives ${over.name || over.city || ''} (${over.iata || over.icao || ''}), which it never came near (LADD unblocker)` : cells.title);
        if (over) td.classList.add('tl-over');
        rec[key] = over ? Object.assign({}, cells, { over: true }) : cells;
        for (const p of mob) { const lb = p.querySelector('label'); if (lb && lb.textContent.trim() === label) { const sp = p.querySelector('span.details'); if (sp) sp.innerHTML = cells.mob; } }
        return true;
      };
      // (1.4.1) FR24's own airport of an end its own track never came near - down at another field: that field. The rows'
      // tracks' ends are the monitor's, every row's in one ask (below), there as the page opens
      const fe = endsCellsNow(fid);
      if (fid && !fe && !fr24EndAsked.has(fid)) { fr24EndAsked.add(fid); endsWanted.push({ fid, t: Number(tr.dataset.timestamp) || atd }); }
      if (fe) {
        const oF = beatsFr24(fromTd, fe.from, fe.s, pageHeli); if (oF && putCells(fromTd, 'FROM', fe.from, 'from', oF, fe.sig)) n++;
        const oT = landedRow ? beatsFr24(toTd, fe.to, fe.e, pageHeli) : null; if (oT && putCells(toTd, 'TO', fe.to, 'to', oT, fe.sig)) n++;
        if (fe.src === 'mon' && ((!oF && farLow(fromTd, fe.s)) || (!oT && landedRow && farLow(toTd, fe.e)))) apiAsk(fid, Number(tr.dataset.timestamp) || atd);
      }
      // (1.4.3: or an end named from its own track before more places were in - named again below)
      const stale = td => !!fe && !!td.dataset.tlFe && td.dataset.tlFe !== fe.sig;
      if (!dash(fromTd) && !dash(toTd) && !weak(fromTd) && !weak(toTd) && !stale(fromTd) && !stale(toTd) && !/^\s*(Scheduled|Unknown)\b/i.test(statusTd.textContent || '')) continue;
      let l = null, bd = 900; for (const x of legs) { const d = Math.abs((x.tOff || x.tStart) - atd); if (d < bd) { bd = d; l = x; } }
      // (1.1.2: or one heard only after the take-off - within FR24's take-off and landing: that flight, its start out of
      // coverage; the panel's "Recent flights" the same, 04-routes pageLegsOf)
      if (!l && /Landed/i.test(statusTd.textContent || '')) { const ata = Number(statusTd.dataset.timestamp) || 0; if (ata) l = legs.find(x => x.tStart > atd && x.tEnd <= ata + 600) || null; }
      // (the flight in the air now: its row is FR24's latest, taking off when the live state says it did)
      const isLive = !!lv && (!l || !l.ended) && (!lv.departedAt || Math.abs(lv.departedAt - atd) < 1800) && nowS() - atd < 24 * 3600 && tr === tbody.querySelector('tr.data-row:not(.tl-adsb-row):not(.tl-live-row)');
      // (1.3.13: a flight FR24 still calls "Scheduled" or "Unknown" that took off over half an hour ago, within FR24's
      // week of playback a free account can open - with or without an ADS-B flight beside it)
      // (its own take-off time, not the row's date: one that never took off - cancelled - is not asked about)
      const tOff = Number(atdTd.dataset.timestamp) || 0;
      const unfinished = /^\s*(Scheduled|Unknown)\b/i.test(statusTd.textContent || '') && tOff > 0 && nowS() - tOff > 1800 && nowS() - tOff < 7 * 86400;
      if (!l && !isLive && !(fid && (landedRow || unfinished))) continue;
      const cellsOf = (end, site) => { const a = end ? apById(end.id) : null; return a ? Object.assign(apCells(a, end.conf), { a }) : site && pageLight ? SITE_CELLS : null; };
      // (FR24's own landing time decides which ADS-B end is this flight's: a helicopter 13 minutes at a site out of
      // coverage is one ADS-B leg "Liverpool -> Blackpool" but two FR24 flights, the first landing at 16:42). Only an
      // ADS-B end after FR24's landing is another flight's: FR24 calls it landed well after touchdown (N87VS down at
      // Woodvale 10:30, its track ending 10:33, "Landed 10:44").
      // (1.3.8: but where FR24 lists no flight leaving before that ADS-B end, FR24 only lost it - its "Landed" is where its
      // track stopped: G-RESH, 14 Nov, St. Athan - Caernarfon, lost by FR24 at 2,600 ft over Snowdonia at 17:31, "Landed
      // 17:31"; the public track has it on to Caernarfon, down at 18:02, its next flight at 18:19 - its row "Caernarfon?"
      // from that next flight, and "-" in its playback)
      const frLanded = landedRow ? Number(statusTd.dataset.timestamp) || 0 : 0, legEnd = l ? (l.tOn || l.tEnd) : 0;
      const nextAtd = allAtd.filter(t => t > atd + 60).reduce((m, t) => Math.min(m, t), Infinity);
      const endAgrees = !frLanded || !legEnd || legEnd <= frLanded + 600 || (!!l && l.ended && legEnd < nextAtd - 300);
      if (l && putCells(fromTd, 'FROM', cellsOf(l.from, l.startedOnGround), 'from')) n++;
      if (l && endAgrees && putCells(toTd, 'TO', cellsOf(l.to, landedOff(l)), 'to')) n++;
      if (isLive && goodPrediction(lv)) {
        const pa = apById(lv.destId);
        if (pa && putCells(toTd, 'TO', Object.assign(apCells(pa, ['confirmed', 'filed'].includes(lv.destConf) ? '' : 'pred', lv.destP), { a: pa }), 'to')) n++;
        if (lv.eta && /^\s*(Scheduled|Unknown|Live|Estimated|—|-)/i.test(statusTd.textContent || '') && !/Landed/i.test(statusTd.textContent || '')) {
          const tzTo = tzOf(pa), txt = 'Estimated arrival ' + fmtLocal(lv.eta, tzTo);
          statusTd.dataset.prefix = 'Estimated arrival '; statusTd.dataset.timestamp = String(lv.eta); statusTd.dataset.offset = String(tzTo); statusTd.textContent = ' ' + txt + ' ';
          const sb = stateTd.querySelector('.state-block'); if (sb) { sb.classList.remove('gray', 'red'); sb.classList.add('green'); }
        }
      }
      // (still "—" on a flight FR24 says landed: where its own track began / ended)
      // (1.3.12: and on one FR24 still calls "Scheduled" or "Unknown" that took off over half an hour ago - FR24 keeps no
      // landing for many a light aircraft's flight: G-LFSA's of 17 and 18 Nov, Liverpool and back, "Scheduled", the first
      // "Private Site" where ADS-B lost it low, the player's TO "-". Its own track's end, low and over 20 minutes ago, is
      // also its landing: "Landed ~" then)
      // (1.4.1: and the flight in the air now - where its own track began: its TO stays the live one's, its track's end
      // being where it is now)
      if (fid && (landedRow || unfinished || isLive) && (dash(fromTd) || dash(toTd) || weak(fromTd) || weak(toTd) || stale(fromTd) || stale(toTd) || unfinished)) {
        if (fe) {
          if (putCells(fromTd, 'FROM', fe.from, 'from', null, fe.sig)) n++;
          // (an unfinished one's TO only where its track ended down: one FR24 calls "Scheduled" while it is still in the
          // air ends where it is now - an airfield it is passing is not where it went)
          if (putCells(toTd, 'TO', landedRow || (!isLive && fe.landT > atd) ? fe.to : null, 'to', null, fe.sig)) n++;
          if (unfinished && fe.landT > atd && fe.to && fe.to.a) {
            const tzTo = tzOf(fe.to.a), txt = 'Landed ~' + fmtLocal(fe.landT, tzTo);
            statusTd.dataset.prefix = 'Landed ~'; statusTd.dataset.timestamp = String(fe.landT); statusTd.dataset.offset = String(tzTo); statusTd.textContent = ' ' + txt + ' ';
            statusTd.title = 'Where and when FR24\'s own track of the flight ends (LADD unblocker)';
            const sb = stateTd.querySelector('.state-block'); if (sb) { sb.classList.remove('gray', 'red', 'yellow'); sb.classList.add('green'); }
            if (dash(durTd)) durTd.textContent = '~' + durStr(fe.landT - atd);
            for (const r of tr.querySelectorAll('td.visible-xs .row[data-prefix]')) if (/Scheduled|Unknown/i.test(r.textContent)) { r.textContent = ' ' + txt + ' '; r.dataset.prefix = 'Landed ~'; r.dataset.timestamp = String(fe.landT); r.dataset.offset = String(tzTo); }
            n++;
          }
        } else endsNeed.set(fid, { t: Number(tr.dataset.timestamp) || atd, to: !isLive });
      }
      if (!l) continue;
      const to = l.to ? apById(l.to.id) : null;
      if (/^\s*(Scheduled|Unknown)\b/i.test(statusTd.textContent || '') && endAgrees && l.ended && to && l.tOn && l.tOn > atd) {
        const tzTo = tzOf(to), txt = (l.tOnEst ? 'Landed ~' : 'Landed ') + fmtLocal(l.tOn, tzTo);
        statusTd.dataset.prefix = l.tOnEst ? 'Landed ~' : 'Landed '; statusTd.dataset.timestamp = String(l.tOn); statusTd.dataset.offset = String(tzTo); statusTd.textContent = ' ' + txt + ' ';
        const sb = stateTd.querySelector('.state-block'); if (sb) { sb.classList.remove('gray', 'red', 'yellow'); sb.classList.add('green'); }
        if (dash(durTd)) durTd.textContent = durStr(l.tOn - atd);
        for (const r of tr.querySelectorAll('td.visible-xs .row[data-prefix]')) if (/Scheduled|Unknown/i.test(r.textContent)) { r.textContent = ' ' + txt + ' '; r.dataset.prefix = statusTd.dataset.prefix; r.dataset.timestamp = String(l.tOn); r.dataset.offset = String(tzTo); }
        n++;
      }
    }
    // (1.4.1) the rows' tracks' ends: the monitor's, all in one ask; FR24's playback only for a flight whose ends are
    // wanted that the monitor has nothing of - or has only short of the ground (its scans', a minute or so apart)
    if (endsWanted.length) {
      for (const x of endsWanted) fr24MonWait.add(x.fid);
      fr24EndsMon(endsWanted).then(async got => {
        // (the monitor not there yet: asked again once it answers its check)
        if (!got.size && !monUp()) monWhenUp(() => { for (const x of endsWanted) { fr24EndAsked.delete(x.fid); fr24EndsPre.delete(x.fid); } if (fr24Refill) fr24Refill(); });
        // (1.4.3: or there, the ask lost - a phone's slow network: asked again, three times at most, the rows not had yet)
        else if (got.failed) { const again = endsWanted.filter(x => !got.has(x.fid) && (fr24EndsTry.get(x.fid) || 0) < 3); if (again.length) setTimeout(() => { for (const x of again) { fr24EndsTry.set(x.fid, (fr24EndsTry.get(x.fid) || 0) + 1); fr24EndAsked.delete(x.fid); fr24EndsPre.delete(x.fid); } if (fr24Refill) fr24Refill(); }, 3000); }
        if (got.size) await placesIn();
        for (const x of endsWanted) fr24MonWait.delete(x.fid);
        for (const x of endsWanted) {
          const e = got.get(x.fid), cells = e ? endsCellsOf(e, 'mon') : null, nd = endsNeed.get(x.fid); if (cells) fr24EndCells.set(x.fid, cells);
          if (nd && (!e || !nearGround(e.start) || (nd.to && !nearGround(e.end)))) apiAsk(x.fid, nd.t);
        }
        if (fr24Refill) fr24Refill();
      }).catch(e => log('log ends', String(e && e.message || e))).finally(() => { for (const x of endsWanted) fr24MonWait.delete(x.fid); });
    }
    // (a row that came to want its ends after the monitor was asked - FR24 calling it landed since)
    // (not one the monitor's answer is still on its way for: that answer decides)
    for (const [fid, nd] of endsNeed) if (!fr24MonWait.has(fid) && !endsWanted.some(x => x.fid === fid) && !fr24EndCells.has(fid)) apiAsk(fid, nd.t);
    if (!endsWanted.length && !fr24MonWait.size && !fr24ApiPend.size && fr24EndsFirst) fr24EndsFirst.done();
    if (noLegs) return n;
    // (an end still "—" between two flights that are known: where the one before landed is where this one took off -
    // within twelve hours; marked as inferred)
    const rows = [...tbody.querySelectorAll('tr.data-row:not(.tl-adsb-row):not(.tl-live-row)')].filter(r => r.children.length >= 12);
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i], older = rows[i + 1], newer = rows[i - 1], atdOf = x => Number(x.children[8].dataset.timestamp) || Number(x.dataset.timestamp) || 0, landOf = x => /Landed/i.test(x.children[11].textContent || '') ? Number(x.children[11].dataset.timestamp) || 0 : 0;
      // (1.4.1: one copied before follows its neighbour's end as it changes - FR24's airport there replaced by the field its
      // track came down at: M-SKTO's next flight "Liverpool?" from FR24's "Blackpool -> Liverpool")
      const copy = (fromRow, fromIdx, toIdx, label) => {
        const src = fromRow.children[fromIdx], dst = r.children[toIdx]; if (!src || dash(src)) return;
        const chained = /Private Site/.test(src.textContent) ? src.innerHTML : src.innerHTML.replace(/<span class="tl-inf"[^>]*>\?<\/span>/, '') + '<span class="tl-inf" title="inferred from the neighbouring flight">?</span>';
        // (what it was copied from kept: the page's own reading of the cell back may be written differently)
        if (!(dash(dst) || (dst.dataset.tlChain === '1' && dst.dataset.tlChainOf !== chained))) return;
        dst.innerHTML = chained; dst.title = src.title || ''; dst.classList.add('tl-filled'); dst.dataset.tlChain = '1'; dst.dataset.tlChainOf = chained; n++;
        for (const p of r.querySelectorAll('td.visible-xs p')) { const lb = p.querySelector('label'); if (lb && lb.textContent.trim() === label) { const sp = p.querySelector('span.details'); if (sp) sp.innerHTML = chained; } }
        const fid = (r.querySelector('[data-flight]') || { dataset: {} }).dataset.flight; if (fid) { const rec = fr24Flights.get(fid) || {}; rec[label === 'FROM' ? 'from' : 'to'] = { desk: chained, mob: chained, title: dst.title, a: null }; fr24Flights.set(fid, rec); }
      };
      const open = td => dash(td) || td.dataset.tlChain === '1';
      if (older && open(r.children[3])) { const lo = landOf(older), a = atdOf(r); if (lo && a && a >= lo - 300 && a - lo < 12 * 3600) copy(older, 4, 3, 'FROM'); }
      if (newer && open(r.children[4])) { const lo = landOf(r), a = atdOf(newer); if (lo && a && a >= lo - 300 && a - lo < 12 * 3600) copy(newer, 3, 4, 'TO'); }
    }
    return n;
  }
  // FR24's own rows of the log as its schedule (for its airports' boards, 06-boards): flight id, callsign / number,
  // airports, scheduled and actual times
  function fr24LogRows(tbody) {
    const ts = td => (td && Number(td.dataset.timestamp)) || 0;
    // (1.4.2: an OurAirports field too - Axis Business Park's helipad, "gb-1368": the field M-SKTO came down at was left off its
    // board, the row read as having no airport there)
    const apOfCell = td => {
      const a = td && td.querySelector('a[href*="/data/airports/"]'), code = a ? ((a.getAttribute('href') || '').match(/airports\/([a-z0-9-]{3,10})(?:[/?#]|$)/i) || [])[1] : ''; if (!code) return 0;
      const ap = airports.byIata.get(code.toUpperCase()) || ENGINE.byIcao(code); if (ap && ap.id < 1e7) return ap.id;
      return (oa.byCode && oa.byCode.get(code.toUpperCase())) || 0;
    };
    const out = [];
    for (const tr of tbody.querySelectorAll('tr.data-row:not(.tl-adsb-row):not(.tl-live-row)')) {
      const c = tr.children; if (c.length < 12) continue;
      const fid = (tr.querySelector('[data-flight]') || { dataset: {} }).dataset.flight; if (!fid || !/^[0-9a-f]+$/i.test(fid)) continue;
      const fl = clean(c[5].textContent).replace(/[()]/g, '').toUpperCase(), status = clean(c[11].textContent);
      out.push({ id: parseInt(fid, 16), cs: fl, num: /^\(/.test(clean(c[5].textContent)) ? '' : fl, o: apOfCell(c[3]), d: apOfCell(c[4]), std: ts(c[7]), atd: ts(c[8]), sta: ts(c[9]), ata: /Landed/i.test(status) ? ts(c[11]) : 0, eta: /Estimated/i.test(status) ? ts(c[11]) : 0 });
    }
    return out;
  }
  // FR24's playback panel (the flight in the URL's #hash): its "-" ends as the row's, in its own markup - the code small,
  // as FR24 writes "Blackpool (BLK)", ICAO or IATA alike (N87VS's "Woodvale (EGOW)" was all in large letters) - and its
  // padlocked "-" serial number as the header's
  let pageMsn = '';
  function fillPlayback() {
    const sn = document.getElementById('txt-aircraft-serial');
    if (sn && pageMsn && /^\s*-?\s*$/.test(sn.textContent || '')) { sn.textContent = pageMsn; sn.title = 'From the public register / JetPhotos (LADD unblocker)'; }
    const id = (location.hash || '').replace(/^#/, '').toLowerCase(); if (!id) return;
    // (the row's own cells as filled, should the flight not be among those kept - a "Private Site" end, an inferred one)
    // (1.3.13: and the row's end where this page filled none - FR24's own: G-LFSA's 18 Nov flight, its row "Liverpool ->
    // Liverpool", FR24's player "To: -")
    const rec = fr24Flights.get(id), row = rowEnds(id); if (!rec && !row) return;
    for (const [sel, key] of [['#txt-airport-origin', 'from'], ['#txt-airport-dest', 'to']]) {
      // (1.4.1: and FR24's own airport where its track came down at another field - written once: FR24 rewriting the panel
      // for another flight writes it again)
      const el = document.querySelector(sel), c = (rec && rec[key]) || (row && row[key]); if (!el || !c) continue;
      if (c.over ? el.dataset.tlText === el.textContent : !/^\s*(?:-|—|–|N\/A)?\s*$/i.test(el.textContent || '')) continue;
      const a = c.a, q = /tl-inf/.test(c.desk) ? (c.desk.match(/<span class="tl-inf"[^>]*>\?<\/span>/) || [''])[0] : '';
      el.innerHTML = a ? `${esc(a.city || a.name)} <small>(${esc(a.iata || a.icao)})</small>${q}` : /Private Site/.test(c.desk) ? 'Private Site' : c.desk.replace(/<a\b[^>]*>\s*(\([^()<]*\))\s*<\/a>/, '<small>$1</small>');
      el.title = a ? `${a.name}${a.field ? ' (airfield not in FR24\'s list)' : ''}` : c.title || 'Away from any listed airfield';
      if (c.over) { el.title = c.title || el.title; el.dataset.tlText = el.textContent; }
    }
  }
  function rowEnds(fid) {
    if (!/^[0-9a-f]{4,12}$/.test(fid)) return null;
    const btn = document.querySelector(`#tbl-datatable [data-flight="${fid}"]`), tr = btn && btn.closest('tr'); if (!tr || tr.children.length < 12) return null;
    // (FR24's own cell - "Liverpool (LPL)" - made from its words alone: its markup is FR24's table's, not the player's)
    const own = td => { const t = clean(td.textContent), m = /^(.*?)\s*\(([A-Z0-9]{3,4})\)$/.exec(t); return t && !/^(—|-|–|N\/A)$/i.test(t) ? { desk: m ? `${esc(m[1])} <small>(${esc(m[2])})</small>` : esc(t), mob: '', title: td.title || t, a: null } : null; };
    const cell = td => !td ? null : td.classList.contains('tl-filled') ? { desk: td.innerHTML, mob: td.innerHTML, title: td.title || '', a: null } : own(td);
    const o = { from: cell(tr.children[3]), to: cell(tr.children[4]) };
    return o.from || o.to ? o : null;
  }
  // FR24's playback panel padlocks GPS altitude, true and indicated airspeed, vertical speed and squawk: those of the
  // moment being played, from the public ADS-B track (that day's, read once while the page is open)
  const pbDays = new Map(), pbApl = new Map();
  function pbPoints(hex, t) {
    const day = dayStr(t * 1000), today = day === dayStr(now()), k = hex + '|' + day;
    if (!pbDays.has(k)) pbDays.set(k, fetchTrace(hex, today ? '' : day, { back: Math.max(1, Math.round((nowS() - t) / 86400)), priority: true }).then(j => ENGINE.parseTrace(j).sort((a, b) => a.t - b.t)).catch(() => []));
    return pbDays.get(k);
  }
  // (a moment in a hole in adsb.lol's track: airplanes.live's of that day as well, read once - its receivers are
  // elsewhere; G-DGFD's 1 Oct flight from Chester had nothing from adsb.lol for twenty minutes over the Midlands)
  function pbMore(hex, t) {
    const day = dayStr(t * 1000), k = hex + '|' + day; if (day === dayStr(now())) return null;
    if (!pbApl.has(k)) pbApl.set(k, Promise.all([pbPoints(hex, t), gmRequest(`https://globe.airplanes.live/globe_history/${day}/traces/${hex.slice(-2)}/trace_full_${hex}.json`, { timeout: 20000, priority: true }).then(j => ENGINE.parseTrace(j)).catch(() => [])])
      .then(([a, b]) => { const m = b.length ? ENGINE.mergePoints(a, b).sort((x, y) => x.t - y.t) : a; if (m.length > a.length) pbDays.set(k, Promise.resolve(m)); return m; }));
    return pbApl.get(k);
  }
  const pbNear = (pts, t) => { let lo = 0, hi = pts.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (pts[m].t < t) lo = m + 1; else hi = m; } return [pts[lo - 1], pts[lo]].filter(Boolean).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0]; };
  // (the moment itself, not the nearest report: between two reports at most two minutes apart, what changes steadily -
  // heights, speeds, climb - taken in proportion; the squawk and the rest from the nearer of the two)
  function pbAt(pts, t) {
    let lo = 0, hi = pts.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (pts[m].t < t) lo = m + 1; else hi = m; }
    const b = pts[lo], a = pts[lo - 1] || (b && b.t <= t ? b : null);
    if (!a || !b || b === a || b.t < t || a.t > t || b.t - a.t > 120) return pbNear(pts, t);
    const f = (t - a.t) / (b.t - a.t), near = f < 0.5 ? a : b, out = Object.assign({}, near, { t });
    for (const k of ['alt', 'altGeom', 'tas', 'ias', 'vr']) if (fin(a[k]) && fin(b[k])) out[k] = a[k] + (b[k] - a[k]) * f;
    if (a.own === false || b.own === false) out.own = near.own;
    return out;
  }
  // (read before it is played: the row under the pointer, and the latest flights as the page opens)
  function pbWarm(hex, t) { if (/^[0-9a-f]{6}$/.test(hex || '') && t > 0) { pbPoints(hex, t); pbMore(hex, t); } }
  let pbSeq = 0, pbLast = '';
  // (1.2.6: never FR24's padlock, not even while the track is read: "N/A", as FR24 writes a figure it has not got)
  const PB_NA = 'N/A';
  function pbPut(re, html, title) {
    const lb = [...document.querySelectorAll('.playback-control label, .playback-player label')].find(l => re.test(clean(l.textContent))); if (!lb) return;
    const row = lb.parentElement; let span = row.querySelector('span.tl-pb');
    if (!span) { const lock = row.querySelector('a.premium-content'); span = document.createElement('span'); span.className = 'text-open-2 tl-pb'; if (lock) lock.replaceWith(span); else row.appendChild(span); }
    if (span.innerHTML !== html) span.innerHTML = html;
    if (title && span.title !== title) span.title = title;
  }
  const PB_FIELDS = [/^GPS ALTITUDE$/i, /^TRUE AIRSPEED$/i, /^INDICATED AIRSPEED$/i, /^VERTICAL SPEED$/i, /^SQUAWK$/i];
  function pbNoLocks() {
    for (const re of PB_FIELDS) {
      const lb = [...document.querySelectorAll('.playback-control label, .playback-player label')].find(l => re.test(clean(l.textContent)));
      if (lb && lb.parentElement.querySelector('a.premium-content')) pbPut(re, PB_NA, 'Being read from public ADS-B data (LADD unblocker)');
    }
  }
  async function fillPlaybackData(hex) {
    pbNoLocks();
    const tsEl = document.getElementById('txt-track-timestamp'), t = tsEl ? Number(tsEl.dataset.timestamp) : 0;
    if (!t) return;
    // (both networks' tracks of that day asked for at once - merged as soon as the second is in, and shown again then)
    pbMore(hex, t);
    const seq = ++pbSeq, pts = await pbPoints(hex, t); if (seq !== pbSeq) return;
    const key = t + ':' + pts.length; if (key === pbLast) return; pbLast = key;
    const near = pbNear(pts, t);
    const p = near && Math.abs(near.t - t) <= 60 ? pbAt(pts, t) : null;
    // (in a hole in the public coverage, or a multilateration fix with no GPS height: what changes slowly from the
    // nearest points within ten minutes - the squawk, and the GPS altitude as the barometric one now, this fix's or
    // FR24's, plus the difference between the two at the nearest report that had both)
    const far = near && Math.abs(near.t - t) <= 600 ? near : null;
    let gRef = null;
    if (!(p && fin(p.altGeom))) for (const q of pts) { if (q.t < t - 600) continue; if (q.t > t + 600) break; if (fin(q.altGeom) && fin(q.alt) && (!gRef || Math.abs(q.t - t) < Math.abs(gRef.t - t))) gRef = q; }
    const baro0 = num(((document.getElementById('txt-altitude') || {}).textContent || '').replace(/,/g, '')), baro = p && fin(p.alt) ? p.alt : baro0;
    const geom = p && fin(p.altGeom) ? p.altGeom : gRef && fin(baro) ? baro + (gRef.altGeom - gRef.alt) : NaN;
    const sq = (p && p.sq) || (far && far.sq) || '';
    const n = v => Math.round(v).toLocaleString('en-GB');
    const why0 = !p ? 'No public ADS-B data within a minute of this moment' : p.own === false ? 'Not sent by this aircraft here - its position is from multilateration (worked out by the receivers)' : 'Not sent by this aircraft';
    // (a figure left as "N/A" says why on hover: not sent by this aircraft, or no public data at this moment)
    const put = (re, html) => pbPut(re, html, html === PB_NA ? why0 + ' (LADD unblocker)' : 'From public ADS-B data (LADD unblocker)');
    put(PB_FIELDS[0], fin(geom) ? n(geom) + ' <small>FT</small>' : PB_NA);
    put(PB_FIELDS[1], p && fin(p.tas) ? n(p.tas) + ' <small>KTS</small>' : PB_NA);
    put(PB_FIELDS[2], p && fin(p.ias) ? n(p.ias) + ' <small>KTS</small>' : PB_NA);
    put(PB_FIELDS[3], p && p.own !== false && fin(p.vr) ? (p.vr > 0 ? '+' : '') + n(p.vr) + ' <small>FPM</small>' : PB_NA);
    put(PB_FIELDS[4], sq ? esc(sq) : PB_NA);
  }
  // ---- the padlocked KML / CSV of each of FR24's own rows (an aircraft's log, a flight number's): the flight's public
  // ADS-B track (adsb.lol / airplanes.live, under the ODbL - the files say so) made into those files here, in FR24's own
  // two formats. Only where FR24 padlocks them: a subscriber's working buttons are left alone.
  const lockedBtn = el => !!(el.querySelector('[class*="lock"]') || /premium|locked|disabled/i.test(el.className || '') || /upgrade|subscri|pricing|premium/i.test(el.getAttribute('href') || ''));
  function unlockExports(tbody) {
    let n = 0;
    for (const tr of tbody.querySelectorAll('tr.data-row:not(.tl-adsb-row):not(.tl-live-row)')) {
      for (const el of [...tr.querySelectorAll('a, button')]) {
        const kind = clean(el.textContent).toUpperCase(); if ((kind !== 'KML' && kind !== 'CSV') || el.dataset.tlExport || !lockedBtn(el)) continue;
        const a = document.createElement('a');
        a.className = String(el.className || '').replace(/\b(premium-content|premium|locked|disabled)\b/gi, ' ').replace(/\s+/g, ' ').trim() + ' tl-export';
        a.href = '#'; a.dataset.tlExport = kind; a.textContent = ' ' + kind + ' ';
        a.title = `This flight's track as a ${kind} file, from public ADS-B data (adsb.lol / airplanes.live, ODbL) - LADD unblocker`;
        el.replaceWith(a); n++;
      }
    }
    return n;
  }
  const tsOfTd = td => (td && Number(td.dataset.timestamp)) || 0;
  // (the flight's time: from its take-off - or its departure as scheduled, or the row's day - to its landing, else its
  // arrival as scheduled and two hours, else twelve hours on)
  function rowWindow(tr) {
    const c = tr.children, off = tsOfTd(c[8]) || tsOfTd(c[7]) || Number(tr.dataset.timestamp) || 0, st = clean(c[11] && c[11].textContent);
    const on = /Landed/i.test(st) && tsOfTd(c[11]) > off ? tsOfTd(c[11]) : tsOfTd(c[9]) > off ? tsOfTd(c[9]) + 7200 : off + 12 * 3600;
    return { off, on: Math.min(on, Math.max(off, nowS())) };
  }
  // the files themselves: FR24's CSV columns, a KML trail (altitudes in metres above sea level)
  function exportFile(kind, pts, cs, fid, desc) {
    const rows = (pts || []).filter(p => p && fin(p.t) && fin(p.lat) && fin(p.lon)).sort((a, b) => a.t - b.t);
    const altFt = p => p.gnd || p.alt === 'ground' ? 0 : fin(p.alt) ? Math.round(p.alt) : '';
    if (kind === 'CSV') {
      const lines = ['Timestamp,UTC,Callsign,Position,Altitude,Speed,Direction'];
      for (const p of rows) lines.push([p.t, new Date(p.t * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z'), cs || '', '"' + p.lat.toFixed(6) + ',' + p.lon.toFixed(6) + '"', altFt(p), fin(p.gs) ? Math.round(p.gs) : '', fin(p.trk) ? Math.round(p.trk) : ''].join(','));
      return { name: `${cs || 'flight'}_${fid}.csv`, type: 'text/csv', text: lines.join('\n') + '\n' };
    }
    const coords = rows.map(p => `${p.lon.toFixed(6)},${p.lat.toFixed(6)},${Math.round((Number(altFt(p)) || 0) * 0.3048)}`).join(' ');
    const x = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const text = `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${x(cs || 'Flight')} ${x(fid)}</name><description>${x(desc || 'Track from public ADS-B data: adsb.lol / airplanes.live (Open Database License).')} Made by the LADD unblocker.</description><Style id="trail"><LineStyle><color>ff00b4ff</color><width>3</width></LineStyle></Style><Placemark><name>Trail</name><styleUrl>#trail</styleUrl><LineString><tessellate>1</tessellate><altitudeMode>absolute</altitudeMode><coordinates>${coords}</coordinates></LineString></Placemark></Document></kml>\n`;
    return { name: `${cs || 'flight'}_${fid}.kml`, type: 'application/vnd.google-earth.kml+xml', text };
  }
  function saveFile(f) { const url = URL.createObjectURL(new Blob([f.text], { type: f.type })), a = document.createElement('a'); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
  // (one click handler for every such button of the page: the row's aircraft, its day's track, the file)
  let exportBound = false;
  function exportClicks(hexOfRow, csOfRow) {
    if (exportBound) return; exportBound = true;
    document.addEventListener('click', ev => {
      const a = ev.target && ev.target.closest && ev.target.closest('a.tl-export'); if (!a) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
      const tr = a.closest('tr'), fid = (tr && tr.querySelector('[data-flight]') || { dataset: {} }).dataset.flight || ''; if (!tr) return;
      const kind = a.dataset.tlExport, w = rowWindow(tr), was = a.textContent; a.textContent = ' … ';
      (async () => {
        // (a flight of a log rebuilt here: its track as its Play plays it)
        const pb = tr.querySelector('a.btn-playback.tl-pbrow'), sid = pb ? pb.dataset.flightHex || '' : '';
        if (PB_SYN.test(sid)) { const f = await pbFlight({ id: sid }); if (!f || !f.ok) throw new Error('no track of this flight'); saveFile(exportFile(kind, f.pts, f.cs || csOfRow(tr), sid)); return; }
        // (1.4.1: a flight number's earlier flight, FR24's own: FR24's positions of it the monitor kept)
        if (tr.classList.contains('tl-fn-old') && /^[0-9a-f]{1,12}$/.test(sid)) { const r = await pbRaw(sid, w.off); if (!r.pts.length) throw new Error('no track of this flight kept'); saveFile(exportFile(kind, r.pts, clean(r.m.cs || '') || csOfRow(tr), sid, 'Track from Flightradar24 as kept by the LADD unblocker\'s monitor.')); return; }
        const hex = await hexOfRow(tr, fid, w.off); if (!/^[0-9a-f]{6}$/.test(hex || '')) throw new Error('aircraft not known');
        // (its day's track - and the next day's, for a flight over midnight UTC)
        const ts = dayStr(w.on * 1000) !== dayStr(w.off * 1000) ? [w.off, Math.min(w.on, nowS())] : [w.off];
        let pts = [];
        for (const t of ts) { const more = await (pbMore(hex, t) || pbPoints(hex, t)); pts = pts.concat(more || []); }
        pts = pts.filter(p => p.t >= w.off - 600 && p.t <= w.on + 900);
        if (!pts.length) throw new Error('no public ADS-B track of this flight');
        saveFile(exportFile(kind, pts, csOfRow(tr), fid || hex));
      })().catch(e => { a.title = String(e.message || e) + ' (LADD unblocker)'; log('export', e); }).finally(() => { a.textContent = was; });
    }, true);
  }
  // FR24's playback of a flight on a flight number's page (the flight in the URL's #hash): its padlocked figures as on an
  // aircraft's page. The aircraft: FR24's own playback answer of that flight names it (its Mode S address), else its
  // registration as the row links it, from what this script holds.
  const fidHex = new Map();
  function hexOfFid(fid, ts, reg) {
    const k = String(fid || '').toLowerCase();
    if (!fidHex.has(k)) fidHex.set(k, (k ? fr24PbJson(k, ts || nowS()) : Promise.resolve(null)).then(j => {
      const f = j && j.result && j.result.response && j.result.response.data && j.result.response.data.flight, idn = f && f.aircraft && f.aircraft.identification;
      const hx = clean(idn && (idn.modes || idn.modeS || idn.hex)).toLowerCase(); if (/^[0-9a-f]{6}$/.test(hx)) return hx;
      const r = clean((idn && idn.registration) || reg).toUpperCase(), h = r && store.byReg(r); return h && h.hex ? h.hex : '';
    }).catch(() => { const h = reg && store.byReg(clean(reg).toUpperCase()); return h && h.hex ? h.hex : ''; }));
    return fidHex.get(k);
  }
  // (the days of a log a network did not answer for - refused, timed out: how many, and why - said under the log, not
  // left as a silent gap; they are read again next time)
  // The sources' state under the log, on a line of its own: a network putting a verification page in front of this browser
  // (with the way through - its site, opened once), the days not fully read, and how far the monitor has got with adsb.lol's
  // archives (the days it has for the log, whatever this browser is shown)
  // (what the log page says under its flights of the days it could not read)
  // (a verification page is said - in bold, with what to do about it - only where it costs this log days the monitor cannot
  // give it: no monitor, or its archive not in use. 1.0.1: N811MK's log said so for days adsb.lol never published, or
  // published as one tar the monitor did not read, while the monitor gave it every other day of 217)
  function logGaps(hex) {
    const parts = [], g = logGapsOf(hex);
    const walls = Object.keys(netState).filter(id => netState[id].wallAt && now() - netState[id].wallAt < 30 * 60000);
    if (walls.length && g && g.walled && !arcUp()) parts.push(`<b>${walls.map(id => esc(NETS[id].name)).join(' and ')} ${walls.length > 1 ? 'are' : 'is'} showing this browser a verification page</b> - open ${walls.map(id => `<a href="${NETS[id].site}" target="_blank" rel="noopener">${esc(NETS[id].name)}</a>`).join(' and ')} once in a tab, then reload this page`);
    if (g) parts.push(g.text);
    const np = noPubOf(hex); if (np) parts.push(np);
    const m = monitorNote(); if (m) parts.push(m);
    return parts.length ? `<div class="tl-foot-note">${parts.join(' · ')}</div>` : '';
  }
  function monitorNote() {
    // (not answering this browser: said - its days are what fills a log while the sites wall it)
    if (!monOk || !monStat) return monErr && monErr !== 'turned off' ? `<b>the monitor isn't answering this browser</b> (${esc(monErr)}) - its days are used once it does` : '';
    const a = monStat.archive;
    if (!a) return `the monitor${monStat.ver ? ' (' + esc(monStat.ver) + ')' : ''} runs an older version - <b>Update monitor</b> in the LADD Unblock window`;
    if (!a.on) return '';
    // (an archive download cut short is read again within the hour - the LADD Unblock window says so; not here)
    return `the monitor has ${a.have != null ? a.have : a.days} of the last ${a.on} days from adsb.lol's archives${a.idx != null ? `, ${a.idx} of them for any aircraft` : ''}${a.running ? ' (reading ' + esc(a.running) + ')' : ''}`;
  }
  // -> { text, walled } of the days not read at all (not one with adsb.lol's flights in it, airplanes.live's still to add)
  function logGapsOf(hex) {
    const h = store.peekHist(hex); if (!h || !h.err) return null;
    const ds = Object.keys(h.err).filter(d => !h.days[d]); if (!ds.length) return null;
    const why = [...new Set(ds.map(d => h.err[d]))].slice(0, 2).join('; ');
    return { text: `${ds.length} day${ds.length > 1 ? 's' : ''} not read yet (${esc(why)}) - read again next time`, walled: ds.some(d => /verification page/.test(h.err[d] || '')) };
  }
  // (the days adsb.lol never published - no one's file of them: said as that)
  function noPubOf(hex) {
    const h = store.peekHist(hex), ds = h && h.nopub ? Object.keys(h.nopub).sort() : []; if (!ds.length) return '';
    const fmt = d => new Date(d.replace(/\//g, '-') + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    return `${ds.length === 1 ? fmt(ds[0]) + ' is' : ds.length + ' days are'} in no public archive (adsb.lol published none${ds.length > 1 ? ' of ' + ds.slice(0, 3).map(fmt).join(', ') + (ds.length > 3 ? '…' : '') : ''})`;
  }
  const regOfRow = tr => { const a = tr && tr.querySelector('a[href*="/data/aircraft/"]'); return a ? decodeURIComponent(((a.getAttribute('href') || '').match(/\/data\/aircraft\/([^/?#]+)/i) || [])[1] || '').toUpperCase() : ''; };
  function flightPagePlayback(tbody, cs) {
    let cur = '';
    const tick = async () => {
      const fid = (location.hash || '').replace(/^#/, '').toLowerCase(); if (!/^[0-9a-f]{6,10}$/.test(fid)) return;
      const tr = tbody.querySelector(`[data-flight="${fid}"]`), row = tr && tr.closest('tr');
      const hex = await hexOfFid(fid, row ? rowWindow(row).off : 0, regOfRow(row)); if (!hex) return;
      if (hex !== cur) {
        cur = hex; if (row) pbWarm(hex, rowWindow(row).off);
        // (its padlocked serial number, from the public register / JetPhotos, as on an aircraft's page)
        pageMsn = ''; publicIdentity(hex, regOfRow(row)).then(hx => { if (hx && hx.msn && cur === hex) { pageMsn = hx.msn; fillPlayback(); } }).catch(() => {});
      }
      await fillPlaybackData(hex);
    };
    setInterval(() => { tick().catch(e => log('playback data', e)); }, 400);
    unlockExports(tbody); new MutationObserver(() => unlockExports(tbody)).observe(tbody, { childList: true, subtree: true });
    exportClicks((tr, fid, ts) => hexOfFid(fid, ts, regOfRow(tr)), () => cs);
  }
  // (1.4.2: the aircraft's registers' identity asked for as FR24's page data is read - the header filled in with the rest)
  const idEarly = new Map();
  function identityEarly(hex, reg) { if (!idEarly.has(hex)) idEarly.set(hex, publicIdentity(hex, reg).catch(() => null)); return idEarly.get(hex); }
  let fr24EndsFirst = null;
  let acOlderFirst = null, blockedFirst = null;   // (1.4.2: the rows' track ends in and set - the page held until then, 06-classic clHold)
  // The aircraft page's own header: MSN, AGE and OPERATOR filled in, pictures on the right as FR24 shows them.
  // (1.2.6: the header as last filled - drawn again when the monitor's ages come in)
  let acHead = null;
  ageHooks.add(() => { if (acHead && acHead.path === location.pathname) fillAircraftHeader(acHead.hx, acHead.reg); });
  function fillAircraftHeader(hx0, reg) {
    try {
      acHead = { hx: hx0, reg, path: location.pathname };
      const rows = [...document.querySelectorAll('#cnt-aircraft-info .row')];
      const spanOf = labelText => { const row = rows.find(r => { const l = r.querySelector('label'); return l && clean(l.textContent).toUpperCase() === labelText; }); return row && row.querySelector('span.details'); };
      const setField = (labelText, value, title, force) => {
        if (!value) return;
        const span = spanOf(labelText); if (!span || span.dataset.tlVal === String(value)) return;
        if (!force && !span.dataset.tlVal && !span.querySelector('.icon-fr24-lock') && clean(span.textContent) && clean(span.textContent) !== '-') return;
        span.textContent = ' ' + value + ' '; span.dataset.tlVal = String(value); span.title = title || 'From public registry / ADS-B data (LADD unblocker)';
      };
      // (1.2.6: the age worked out as the map's panel does it - the type and serial number FR24's own header shows, where
      // the records here have none: the monitor dates the airframe by them)
      const shown = labelText => { const sp = spanOf(labelText); if (!sp || sp.dataset.tlVal || sp.querySelector('.icon-fr24-lock')) return ''; const v = clean(sp.textContent); return v && !/^(?:-|N\/A)$/i.test(v) ? v : ''; };
      const hx = Object.assign({}, hx0);
      if (!isTypeCode(String(hx.type || '').toUpperCase())) { const t = shown('TYPE CODE').toUpperCase(); if (isTypeCode(t)) hx.type = t; }
      if (!hx.msn && !hx.otherAirframe) { const m = shown('SERIAL NUMBER (MSN)') || pageMsn; if (m) hx.msn = m; }
      // the log is of another airframe than FR24's register names for this registration: its type, address and serial
      // number replace the other aircraft's (T7-BGD: FR24's CRJ-100SE, MSN 7008 - the one flying is a Gulfstream V)
      if (hx.otherAirframe) {
        const why = `The aircraft flying as ${reg} (FR24's register lists another airframe)`;
        setField('AIRCRAFT', hx.desc || hx.type, why, true); setField('TYPE CODE', hx.type, why, true);
        setField('MODE S', String(hx.hex || '').toUpperCase(), why, true); setField('SERIAL NUMBER (MSN)', hx.msn || '-', why, true);
      }
      const h1 = document.querySelector('#cnt-subpage-info h1'), badge = badgeOf(hx);
      if (h1 && badge) {
        let c = h1.querySelector('.tl-ladd-chip');
        if (!c) { c = document.createElement('a'); c.className = 'tl-ladd-chip'; c.target = '_blank'; c.rel = 'noopener noreferrer'; c.title = 'Blocked on FR24 - flight log rebuilt from public ADS-B by the LADD unblocker. Opens the FAA page on the programme.'; h1.appendChild(c); }
        if (c.tagName === 'A' && c.getAttribute('href') !== tagLink(hx)) c.setAttribute('href', tagLink(hx));
        if (c.textContent !== badge) c.textContent = badge;
      }
      setField('SERIAL NUMBER (MSN)', hx.msn);
      setField('AGE', ageText(hx), ageTitle(hx));
      // (never a padlock: "N/A" until it is known - replaced the moment it is)
      for (const lb of ['SERIAL NUMBER (MSN)', 'AGE']) { const sp = spanOf(lb); if (sp && !sp.dataset.tlVal && sp.querySelector('.icon-fr24-lock')) { sp.textContent = ' N/A '; sp.dataset.tlVal = 'N/A'; sp.title = 'Not known yet (LADD unblocker)'; } }
      setField('OPERATOR', shownOwner(hx, hx.cs) || '', hx.ownerCity && ownerName(hx.owner) ? 'Registered to ' + (ownerName(hx.owner) || '') + ', ' + placeName(ENGINE.placeShort(hx.ownerCity)) : '');
      // (an aircraft FR24 lists under "Private owner": its registered owner / operator there instead - a real airline
      // FR24 names stays)
      {
        const nm = shownOwner(hx, hx.cs) || '';
        const row = rows.find(r => { const l = r.querySelector('label'); return l && clean(l.textContent).toUpperCase() === 'AIRLINE'; }), sp = row && row.querySelector('span.details');
        if (nm && sp && (sp.dataset.tlVal || /^private owner$/i.test(clean(sp.textContent)))) setField('AIRLINE', nm, 'Registered owner / operator (LADD unblocker)', true);
      }
      const sh = document.querySelector('.section-header'), right = sh && sh.children[1] && sh.children[1].querySelector('.row');
      // (1.4.4: three - the phone layout (06-phone) shows three, as FR24's own pages for a phone; the old page two side
      // by side, the third not shown there)
      const photos = (hx.photos || []).slice(0, 3);
      if (right && photos.length && (right.dataset.tlPhotos || '') !== photos.map(p => p.large).join('|') && !right.querySelector('.cnt-picture:not(.tl-ac-photo)')) {
        right.innerHTML = photos.map(cleanPhoto).map((p, i) => `<div class="col-xs-6 n-p cnt-picture tl-ac-photo${i > 1 ? ' tl-pic3" style="display:none' : ''}"><span class="label">${p.credit ? '© ' + esc(p.credit) + ' | ' : ''}${esc(p.source || '')} </span><a href="${esc(p.link || p.large)}" target="_blank" rel="noopener noreferrer"><img alt="A picture of ${esc(reg)}" class="img-responsive" referrerpolicy="no-referrer" src="${esc(p.large || p.medium)}" title="Open this aircraft picture in new window"></a></div>`).join(' ');
        right.dataset.tlPhotos = photos.map(p => p.large).join('|');
      } else if (right && photos.length && right.querySelector('.cnt-picture:not(.tl-ac-photo)')) {
        // (FR24's own pictures, fewer than three: the next of this script's that is not one of them, the third)
        // (one of FR24's own at another size not taken for another: told apart by its page (JetPhotos' photo number) too)
        const have = [...right.querySelectorAll('.cnt-picture img')].map(i => i.getAttribute('src') || ''), shown = right.querySelectorAll('.cnt-picture').length;
        const num = u => (/\/photo\/(\d+)/.exec(String(u || '')) || [])[1] || '', links = [...right.querySelectorAll('.cnt-picture a')].map(a => num(a.getAttribute('href'))).filter(Boolean);
        const more = photos.map(cleanPhoto).find(p => p.large && !have.some(h => h === p.large || h === p.medium || (p.id && h.includes(String(p.id)))) && !(num(p.link) && links.includes(num(p.link))));
        if (shown < 3 && more && !right.querySelector('.tl-ac-photo')) {
          right.insertAdjacentHTML('beforeend', `<div class="col-xs-6 n-p cnt-picture tl-ac-photo tl-pic3" style="display:none"><span class="label">${more.credit ? '© ' + esc(more.credit) + ' | ' : ''}${esc(more.source || '')} </span><a href="${esc(more.link || more.large)}" target="_blank" rel="noopener noreferrer"><img alt="" class="img-responsive" src="${esc(more.large)}"></a></div>`);
        }
      }
    } catch (e) { log('aircraft header', e); }
  }
  // Is it flying right now? Its current ADS-B position plus today's trace, run through the same engine as the map.
  async function pageLiveState(hex, reg) {
    let cur = null;
    for (const s of liveSources().filter(x => x.hex).slice(0, 2)) { try { cur = await s.hex(hex); if (cur) break; } catch (e) { /* next */ } }
    let td = null; try { td = await loadToday(hex, 60000, { priority: true }); } catch (e) { /* no trace */ }
    const lastPt = td ? (td.lastPt || (td.pts && td.pts.length ? td.pts[td.pts.length - 1] : null)) : null;
    const pos = cur && now() - cur.receivedAt + cur.ageS * 1000 < 10 * 60000 ? { t: Math.floor((cur.receivedAt - cur.ageS * 1000) / 1000), lat: cur.lat, lon: cur.lon, alt: cur.gnd ? 0 : cur.alt, gnd: cur.gnd, gs: cur.gs, trk: cur.trk, vr: cur.vs, mcp: cur.mcp, sq: cur.sq }
      : lastPt && nowS() - lastPt.t < 10 * 60 ? { t: lastPt.t, lat: lastPt.lat, lon: lastPt.lon, alt: lastPt.alt, gnd: lastPt.gnd0 || lastPt.gnd, gs: lastPt.gs, trk: lastPt.trk, vr: lastPt.vr, mcp: lastPt.mcp, sq: lastPt.sq } : null;
    if (!pos || pos.gnd) return null;
    const leg = td && td.legs && td.legs.length ? td.legs[td.legs.length - 1] : null;
    const trail = leg && !leg.ended ? [leg.start].concat(leg.pts) : [];
    const cached = store.allIds().filter(r => r.hex === hex).sort((a, b) => b.savedAt - a.savedAt)[0];
    // (1.1.0) worked out on the monitor, as every route is: what this page has of the flight sent - under an id of its own,
    // the aircraft's address made into one - the answer waited for
    const hx = store.getHex(hex) || {}, rec = { hex, reg, type: hx.type || (cur && cur.type) || '', cat: cur && cur.cat, mil: !!(cur && cur.mil) || !!hx.mil, ladd: !!hx.ladd, pia: !!hx.pia };
    const id = hexCalcId(hex), sums = td && td.sums ? td.sums.filter(l => l.ended) : [];
    const thin = []; for (const p of trail) if (!thin.length || p.t - thin[thin.length - 1].t >= 15) thin.push(p);
    const r0 = await calcNow({ id, hex, kind: hx.ladd || hx.fr24Blocked || hx.pia || hx.mil ? 'live' : 'pub', ac: acOf(rec), pos: ptOut(pos), trail: { full: true, pts: thin.map(ptOut) }, today: sums, lastLeg: sums.filter(l => l.to).pop() || null });
    if (!r0) return null;
    const r = localView(Object.assign({}, r0, { computedAt: now() }), id, hex, pos);
    return Object.assign(r, { cs: (cur && cur.cs) || (leg && leg.cs) || '', fr24Id: cached && now() - cached.savedAt < 6 * 3600e3 ? cached.id : 0 });
  }
  // (1.2.4) the flight in the page's address (#<id>) - FR24's own link to a flight's playback, the panel's, a board's, a
  // search result's - played as FR24 plays it once its row is in the table: its Play clicked, FR24's page script playing
  // it in place. FR24's own rows FR24 plays itself; an id of a moment ("ff" + address + a time, + 0 for its latest flight)
  // or of FR24's id of a flight its rows here do not carry: the row of that flight - the nearest take-off within 3 hours
  const pbHashWhere = new Map(); let pbHashDone = '';
  function pbHashPlay(tbody) {
    const h = (location.hash || '').replace(/^#/, '').toLowerCase(); if (!/^[0-9a-f]{6,16}$/.test(h) || h === pbHashDone) return;
    let b = document.getElementById('btn-playback-' + h);
    if (b && !b.classList.contains('tl-pbrow')) { pbHashDone = h; return; }
    if (!b) {
      const m = PB_SYN.exec(h);
      if (!m && !pbHashWhere.has(h)) { pbHashWhere.set(h, null); pbFlight({ id: h }).then(f => { if (f && f.ok) { pbHashWhere.set(h, { hex: f.hex, t: f.dep }); pbHashPlay(tbody); } }).catch(() => {}); }
      const at = m ? { hex: m[1], t: parseInt(m[2], 16) } : pbHashWhere.get(h); if (!at) return;
      const ours = [...tbody.querySelectorAll('a.btn-playback.tl-pbrow')].filter(a => (PB_SYN.exec(a.dataset.flightHex || '') || [])[1] === at.hex).map(a => ({ a, t: Number(a.dataset.timestamp) || 0 }));
      if (!ours.length) return;
      const best = at.t ? ours.map(x => Object.assign(x, { d: Math.abs(x.t - at.t) })).filter(x => x.d <= 3 * 3600).sort((x, y) => x.d - y.d)[0] : ours.sort((x, y) => y.t - x.t)[0];
      if (!best) return;
      b = best.a;
    }
    if (b.dataset.flightHex !== h) try { history.replaceState(history.state, '', location.pathname + location.search + '#' + b.dataset.flightHex); } catch (e) { /* the address as it was */ }
    pbHashDone = (location.hash || '').replace(/^#/, '').toLowerCase() || h;
    b.click();
  }
  // (rows drawn again while a flight plays: its row marked as playing again, as FR24 marks it)
  function pbRowsDrawn(tbody) {
    const h = (location.hash || '').replace(/^#/, '').toLowerCase(), b = /^[0-9a-f]{6,16}$/.test(h) && document.getElementById('btn-playback-' + h);
    const cp = document.getElementById('cnt-playback');
    if (b && b.classList.contains('tl-pbrow') && h === pbHashDone && cp && !cp.classList.contains('hidden')) { b.classList.add('active'); const tr = b.closest('tr'); if (tr) tr.classList.add('active'); }
    pbHashPlay(tbody);
  }
  // (1.3.12) FR24's own notice "Sorry, but flight was not found on this page. Please try load more flights": FR24 shows it
  // when the address names a flight not among its rows - one of those this script adds, which it plays itself (pbHashPlay)
  // a moment later. Taken away for those; any other left as it is
  function muteNotFound() {
    const ours = () => {
      const h = (location.hash || '').replace(/^#/, '').toLowerCase(); if (!/^[0-9a-f]{6,16}$/.test(h)) return false;
      const b = document.getElementById('btn-playback-' + h);
      return PB_SYN.test(h) || pbHashWhere.has(h) || pbHashDone === h || !!(b && b.classList.contains('tl-pbrow'));
    };
    const sweep = () => { for (const t of document.querySelectorAll('#toast-container .toast')) if (/flight was not found on this page/i.test(t.textContent || '') && ours()) t.remove(); };
    const box = () => document.getElementById('toast-container');
    let watched = null;
    const hook = () => { const b = box(); if (b && b !== watched) { watched = b; new MutationObserver(sweep).observe(b, { childList: true, subtree: true }); } sweep(); };
    hook();
    if (document.body) new MutationObserver(hook).observe(document.body, { childList: true });
    setTimeout(sweep, 1500); setTimeout(sweep, 4000);
  }
  async function bootAircraftPage() {
    const reg = decodeURIComponent((location.pathname.match(/^\/data\/aircraft\/([^/?#]+)/i) || [])[1] || '').toUpperCase();
    if (!reg) return;
    addStyle();
    await store.kvReady;          // (the airport list and small records; the aircraft's own records are read by key)
    if (document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
    const table = document.getElementById('tbl-datatable'); if (!table) return;
    muteNotFound();
    // (1.3.6: the OurAirports airports - their heliports among the route engine's places, their pages for their codes)
    // (1.4.1: read meanwhile, not waited for - the page held its log back up to 4 s for them on a phone: the rows are drawn
    // again as they come, page.onPlaces)
    const page = { onPlaces: null };
    loadOa().catch(() => false).then(() => { try { if (page.onPlaces) page.onPlaces(); } catch (e) { log('aircraft page places', e); } });
    // our Live buttons open their own link; FR24's table handlers never see the click (our Play is FR24's own: FR24 plays it)
    document.addEventListener('click', ev => {
      const a = ev.target && ev.target.closest && ev.target.closest('#tbl-datatable a.tl-live'); if (!a) return;
      ev.stopImmediatePropagation();
      if (a.target === '_blank') { ev.preventDefault(); window.open(a.href, '_blank', 'noopener'); }
    }, true);
    const tbody = table.querySelector('tbody') || table.appendChild(document.createElement('tbody'));
    // (any row of its own - G-DGFD had two: FR24 lists this aircraft; the whole log rebuilt as well under them doubled
    // its flights, two "Live" rows among them)
    const fr24Rows = () => [...tbody.querySelectorAll('tr.data-row[data-timestamp]:not(.tl-adsb-row):not(.tl-live-row)')];
    if (fr24Rows().length >= 1) {
      // FR24 shows this aircraft's history itself: only its padlocked serial number and age are filled in
      const hex0 = clean((document.getElementById('txt-mode-s') || {}).textContent).toLowerCase();
      if (/^[0-9a-f]{6}$/.test(hex0)) {
        const titleMsn0 = clean((document.title.match(/\[([^\]]+)\]/) || [])[1]);
        if (titleMsn0) pageMsn = titleMsn0;
        // (at once from what is kept here and FR24's own header - no padlock while the rest is looked up)
        fillAircraftHeader(Object.assign({ hex: hex0, reg }, store.getHex(hex0) || {}), reg);
        // (1.4.2: the page shown once its rows' ends, the aircraft's identity and its older flights are in - 06-classic)
        fr24EndsFirst = typeof clDefer === 'function' ? clDefer() : null; const olderFirst = typeof clDefer === 'function' ? clDefer() : null;
        if (typeof clHold === 'function') { clHold(fr24EndsFirst && fr24EndsFirst.p); clHold(olderFirst && olderFirst.p); clHold(identityEarly(hex0, reg)); clHoldsIn(); }
        acOlderFirst = olderFirst;
        identityEarly(hex0, reg).then(hx => { if (hx) { if (hx.msn) pageMsn = hx.msn; fillAircraftHeader(Object.assign({ hex: hex0, reg }, hx), reg); fillPlayback(); } }).catch(e => log('aircraft page identity', e));
        // (the playback panel's padlocked figures, as it plays - from the start, not once the airport lists are in; the
        // tracks of the two latest flights read now, any other's as the pointer reaches its row)
        // (and its "-" ends: FR24 builds that panel when a flight is played - after this page's observers were set up -
        // and fills it from its own request, later than the address changes: G-FRGP's "To: -" beside its row's Private Site)
        setInterval(() => { try { fillPlayback(); } catch (e) { log('playback ends', e); } fillPlaybackData(hex0).catch(e => log('playback data', e)); }, 400);
        // (and its rows' padlocked KML / CSV: the flight's public track as those files)
        unlockExports(tbody); new MutationObserver(() => unlockExports(tbody)).observe(tbody, { childList: true, subtree: true });
        exportClicks(() => Promise.resolve(hex0), tr => clean(tr.children[5] && tr.children[5].textContent).replace(/[()]/g, '').toUpperCase() || reg.replace(/-/g, ''));
        // (the days of the latest eight rows read ahead - one file a day - so their playback fills from its first moment)
        [...tbody.querySelectorAll('tr[data-timestamp]')].slice(0, 8).forEach(tr => pbWarm(hex0, Number(tr.dataset.timestamp)));
        tbody.addEventListener('pointerover', ev => { const tr = ev.target && ev.target.closest && ev.target.closest('tr[data-timestamp]'); if (tr) pbWarm(hex0, Number(tr.dataset.timestamp)); });
        // ... and the airports it shows as "—", from the ADS-B track (today first, then back as far as its rows go)
        (async () => {
          // (the rows filled as soon as the airports are known; the list of strips, when in, fills them again)
          await loadAirports();
          let lv = null;
          // (FR24's own TYPE CODE row - its label's value, else its words: rows run together in the text)
          { const lb = [...document.querySelectorAll('#cnt-aircraft-info label')].find(x => /^\s*TYPE CODE\s*$/i.test(x.textContent || '')), tv = clean(lb && lb.nextElementSibling && lb.nextElementSibling.textContent).toUpperCase();
            const tc = /^[A-Z0-9]{2,4}$/.test(tv) ? [0, tv] : ((document.getElementById('cnt-aircraft-info') || {}).textContent || '').match(/TYPE CODE\s+([A-Z0-9]{2,4})\b/); const pc = ENGINE.classify({ type: (store.getHex(hex0) || {}).type || (tc ? tc[1] : '') }); pageHeli = pc === 'heli'; pageLight = pageHeli || pc === 'piston' || pc === 'glider'; }
          const fill = () => { try { fillFr24Rows(tbody, hex0, lv); fillPlayback(); } catch (e) { log('aircraft page rows', e); } if (fr24Noted) fr24Noted(); };
          fr24Refill = fill; page.onPlaces = fill;
          loadSites().then(() => fill()).catch(() => {});
          new MutationObserver(fill).observe(tbody, { childList: true });
          // (the playback panel: FR24 rewrites its ends when another flight is played)
          window.addEventListener('hashchange', () => setTimeout(fillPlayback, 300));
          for (const pid of ['txt-airport-dest', 'txt-aircraft-serial']) { const pb = document.getElementById(pid); if (pb) new MutationObserver(() => setTimeout(fillPlayback, 50)).observe(pb, { childList: true, characterData: true, subtree: true }); }
          // (its flights - flown and still to fly - kept for their airports' boards: again each time the rows are set right -
          // 1.4.2: a flight moved to the field it came down at leaves the airport FR24 guessed)
          let noteT = 0; const noteSched = () => { if (noteT) return; noteT = setTimeout(() => { noteT = 0; try { boardNoteSched(hex0, fr24LogRows(tbody), { reg }); boardDrain().catch(() => {}); } catch (e) { log('board schedule', e); } }, 1500); };
          noteSched(); fr24Noted = noteSched;
          // the flight in the air now: the map tab's route of it when the map has one (the same answer, the moment it
          // changes there), else worked out here from its track - every minute while the page is open
          const fromMap0 = () => { const m = mapRoutes.get(hex0); return m && now() - m.at < 5 * 60000 && !m.route.landed ? m.route : null; };
          mapRouteHook = h => { if (h === hex0 && fromMap0()) { lv = fromMap0(); fill(); } };
          if (routeChan) routeChan.postMessage({ ask: hex0 });
          if (fromMap0()) { lv = fromMap0(); fill(); }
          // (1.4.1: today's track fetched meanwhile - the older rows below were held back by it, a minute at most)
          loadToday(hex0, 60000, { priority: true }).catch(() => null).then(() => fill());
          const liveTick = async () => { if (routeChan) routeChan.postMessage({ ask: hex0 }); let own = null; try { own = await pageLiveState(hex0, reg); } catch (e) { own = null; } lv = fromMap0() || own; fill(); };
          liveTick(); setInterval(liveTick, 60000);
          // FR24 gives a free account a week of the log ("more than 7 days ... with an upgrade"): a year back (1.4.3) under
          // its rows, rebuilt from public ADS-B in its own markup - FR24's rows keep their own playback, these replay their
          // track on adsb.lol (airplanes.live beyond six weeks). Every day is kept once read, as for the blocked aircraft.
          const oldest = Math.min(...fr24Rows().map(tr => Number(tr.dataset.timestamp) || Infinity));
          const cut = fin(oldest) ? oldest : nowS();
          const days = Math.min(HISTORY_DAYS, Math.max(2, Math.ceil((nowS() - cut) / 86400) + OLDER_DAYS));
          const tail = document.createElement('tr'); tail.className = 'tl-foot tl-older-foot'; tail.innerHTML = '<td colspan="20"></td>';
          let olderFn = null;
          const renderOlder = (h, done, total) => {
            const legs = knownLegs(hex0).filter(l => (l.from || l.to || l.tEnd - l.tStart > 600) && (l.tOff || l.tStart) < cut - 1800 && (l.tOff || l.tStart) > nowS() - days * 86400).sort((a, b) => b.tStart - a.tStart);
            const html = legs.map(l => legRowHtml(l, hex0, reg)).join('');
            olderFn = wantFns(legs, () => renderOlder(null, 1, 1));
            // (1.4.3: their scheduled times, FR24's, kept by the monitor - once their flight numbers are in)
            olderFn.then(() => wantScheds(legs, () => renderOlder(null, 1, 1)));
            if (html !== tail.dataset.html) {
              tbody.querySelectorAll('tr.tl-adsb-row').forEach(r => r.remove());
              if (!tail.parentNode) tbody.appendChild(tail);
              tail.insertAdjacentHTML('beforebegin', html); tail.dataset.html = html;
            }
            pbRowsDrawn(tbody);
            const busy = total > 0 && done < total;
            tail.firstChild.innerHTML = `${busy ? '<span class="tl-spin"></span>&nbsp; ' : ''}${legs.length} earlier flight${legs.length === 1 ? '' : 's'} rebuilt from public ADS-B data (adsb.lol, <a href="https://globe.airplanes.live/?icao=${esc(hex0)}" target="_blank" rel="noopener noreferrer">airplanes.live</a>) · ${Math.round(OLDER_DAYS / 30)} months before FR24's week${busy ? ` · loading… (${done} of ${total} days)` : ''}${busy ? '' : logGaps(hex0)}`;
          };
          renderOlder(null, 0, 1);
          histHook = Object.assign(h => { if (h === hex0) { fill(); renderOlder(null, 1, 1); } }, { hex: hex0 });
          // (the first of them in - the monitor's days, in one answer - and their flight numbers: the page shown)
          const olderIn = () => { if (acOlderFirst) { const d = acOlderFirst; acOlderFirst = null; Promise.resolve(olderFn).then(d.done, d.done); } };
          await loadHistory(hex0, days, (h, done, total) => { fill(); renderOlder(h, done, total); if (done > 0) olderIn(); }, { front: true });
          fill(); renderOlder(null, 1, 1); olderIn();
        })().catch(e => log('aircraft page rows', e));
      }
      return;
    }
    tbody.querySelectorAll('tr').forEach(tr => { if (!tr.querySelector('[data-timestamp]') && /could not find|no data/i.test(tr.textContent)) tr.remove(); });
    const loading = document.createElement('tr'); loading.className = 'tl-loading';
    loading.innerHTML = '<td colspan="20"><span class="tl-spin"></span>&nbsp; Loading flight history from public ADS-B…</td>';
    tbody.appendChild(loading);
    const foot = document.createElement('tr'); foot.className = 'tl-foot'; foot.innerHTML = '<td colspan="20"></td>';
    // Which airframe is this registration today? FR24's register can be out of date when a registration has moved to
    // another aircraft: T7-BGD is a CRJ-100SE on Mode S 50014B there, while the T7-BGD flying - a Gulfstream V, NUM611 -
    // transmits 5002E6 ("0 flights in the last 90 days"). The address the script has seen flying under this registration
    // comes first, then hexdb's (the register ADS-B sites keep current), then FR24's, then the other registries'; one
    // with no flights in 90 days gives way to the next.
    const pageHex = clean((document.getElementById('txt-mode-s') || {}).textContent).toLowerCase();
    const titleMsn = clean((document.title.match(/\[([^\]]+)\]/) || [])[1]);
    const cands = [], addCand = h => { h = clean(h).toLowerCase(); if (/^[0-9a-f]{6}$/.test(h) && !cands.includes(h)) cands.push(h); };
    // (1.4.1: the address known at once - the one seen flying under the registration, else FR24's own on the page - and
    // hexdb's asked meanwhile, for the next try: the three were waited for one after another, the store 2.5 s and hexdb 4 s,
    // before the log began - M-PORT's page empty five seconds in the app)
    const hexdbP = Promise.race([gmRequest(`https://hexdb.io/reg-hex?reg=${encodeURIComponent(reg)}`, { json: false, accept: 'text/plain', timeout: 6000 }), sleep(4000).then(() => '')]).then(h => String(h || '').trim(), () => '');
    await Promise.race([store.ready, sleep(pageHex ? 800 : 2500)]);
    addCand((store.byReg(reg) || {}).hex);
    if (!cands.length && !/^[0-9a-f]{6}$/.test(pageHex)) addCand(await hexdbP);
    addCand(pageHex);
    hexdbP.then(addCand);
    const moreCands = async () => {
      try { const info = await fr24.aircraftInfo(reg); if (info && info.hex) addCand(info.hex); } catch (e) { /* ignore */ }
      try { const a = (await gmRequest(`https://api.adsbdb.com/v0/aircraft/${encodeURIComponent(reg)}`)).response; addCand(a && a.aircraft && a.aircraft.mode_s); } catch (e) { /* ignore */ }
      try { const h = await gmRequest(`https://hexdb.io/reg-hex?reg=${encodeURIComponent(reg)}`, { json: false, accept: 'text/plain' }); addCand(String(h || '').trim()); } catch (e) { /* ignore */ }
    };
    if (!cands.length) await moreCands();
    if (!cands.length) { loading.innerHTML = '<td colspan="20">The ICAO address of this registration is unknown, so its flight log cannot be rebuilt.</td>'; return; }
    await loadAirports();
    let current = null, liveState = null, curHex = '';
    // (1.2.4) its flights played in FR24's own player on this page: the padlocked figures of the moment played, from the
    // public track, as for FR24's own rows; the days of the rows under the pointer read ahead; their KML and CSV
    setInterval(() => { if (curHex) fillPlaybackData(curHex).catch(e => log('playback data', e)); }, 400);
    tbody.addEventListener('pointerover', ev => { const tr = ev.target && ev.target.closest && ev.target.closest('tr[data-timestamp]'); if (tr && curHex) pbWarm(curHex, Number(tr.dataset.timestamp)); });
    exportClicks(() => Promise.resolve(curHex), tr => clean(tr.children[5] && tr.children[5].textContent).replace(/[()]/g, '').toUpperCase() || reg.replace(/-/g, ''));
    // the log of one address: header, pictures, rows; returns the number of flights found (a later run replaces it)
    const showFor = async hex => {
      const run = {}; current = run; liveState = null; curHex = hex;
      tbody.querySelectorAll('tr.tl-adsb-row').forEach(r => r.remove());
      if (!loading.parentNode) tbody.insertBefore(loading, foot.parentNode ? foot : null);
      loading.innerHTML = '<td colspan="20"><span class="tl-spin"></span>&nbsp; Loading flight history from public ADS-B…</td>';
      // identity, age, MSN, photos - cache first, then fresh
      const other = !!(pageHex && pageHex !== hex);
      let hx = Object.assign({ hex, reg }, (await store.hexAsync(hex)) || {}, { otherAirframe: other });
      if (!hx.msn && titleMsn && !other) hx.msn = titleMsn;   // (FR24's title names its register's airframe)
      fillAircraftHeader(hx, reg);
      // (1.4.1) what the monitor has of it - owner, serial number, age - first, in one ask: the registers after
      const idP = other ? Promise.resolve(null) : monIdentity(hex, hx).then(m => { if (m && current === run) { hx = Object.assign(hx, store.getHex(hex) || m); fillAircraftHeader(hx, reg); } }).catch(e => log('aircraft page monitor identity', e));
      // (1.0.2) FR24's page knows the aircraft and shows none of its flights: blocked, if it has flown lately (the monitor's
      // word first) - its LADD tag here and in search from then on (M-PORT's log page had none)
      if (!other && !(hx.ladd || hx.pia || hx.mil)) noteFr24Blocked(hex, reg).then(() => { if (current === run) { hx = Object.assign(hx, store.getHex(hex) || {}); fillAircraftHeader(hx, reg); } });
      const shell = Object.assign({ id: 0 }, hx, { hex, reg, photoLevel: 0, photoV: 0 });
      // photos in parallel with the identity lookups; each fills its part of the header as soon as it arrives
      fetchPhotos(shell, true).then(ph => {
        if (!ph.length || current !== run) return;
        store.mergeHex(hex, { photos: ph, photoAt: now(), photoV: PHOTO_V, photoLevel: 2 });
        hx = Object.assign(hx, store.getHex(hex)); fillAircraftHeader(hx, reg);
      }).catch(e => log('aircraft page photos', e));
      (async () => {
        const idn = await fetchIdentity(shell).catch(() => ({}));
        for (const k of ['msn', 'year', 'owner', 'ownerCity', 'type', 'desc', 'countryId']) if (!shell[k] && idn[k]) shell[k] = idn[k];
        store.mergeHex(hex, { reg, msn: shell.msn, year: shell.year, owner: shell.owner, ownerCity: shell.ownerCity, faaAt: shell.faaAt });
        if (current === run) { hx = Object.assign(hx, store.getHex(hex)); fillAircraftHeader(hx, reg); }
        if (!shell.operatorId) { try { const info = await fr24.aircraftInfo(reg); if (info && info.operatorId) { shell.operatorId = info.operatorId; await fr24.loadAirlines(); shell.operatorName = fr24.airlineName(info.operatorId); } } catch (e) { /* ignore */ } }
        store.mergeHex(hex, { operatorId: shell.operatorId, operatorName: shell.operatorName });
        if (current === run) { hx = Object.assign(hx, store.getHex(hex)); fillAircraftHeader(hx, reg); }
      })().catch(e => log('aircraft page identity', e));
      const legsOf = () => knownLegs(hex).filter(l => l.from || l.to || l.tEnd - l.tStart > 600).sort((a, b) => b.tStart - a.tStart);
      const render = () => {
        if (current !== run) return;
        tbody.querySelectorAll('tr.tl-adsb-row').forEach(r => r.remove());
        hx = Object.assign(hx, store.getHex(hex) || {}); fillAircraftHeader(hx, reg);
        const legs = legsOf();
        const shown = liveState ? legs.filter(l => l.ended || l.tEnd < (liveState.departedAt || 0) - 60) : legs;
        run.fnP = wantFns(shown, render);
        run.fnP.then(() => wantScheds(shown, () => { if (current === run) render(); }));
        const html = (liveState ? liveRowHtml(liveState, hex, reg) : '') + shown.map(l => legRowHtml(l, hex, reg)).join('');
        if (!foot.parentNode) tbody.appendChild(foot);
        (loading.parentNode ? loading : foot).insertAdjacentHTML('beforebegin', html);
        pbRowsDrawn(tbody);
        const days = Object.keys((store.peekHist(hex) || {}).days || {}).length;
        const inferred = shown.filter(l => (l.from && l.from.conf === 'chain') || (l.to && l.to.conf === 'chain')).length;
        const other = pageHex && pageHex !== hex ? ` · FR24's register lists Mode S ${esc(pageHex.toUpperCase())} for ${esc(reg)}; the ${esc(reg)} seen flying uses ${esc(hex.toUpperCase())}` : '';
        foot.firstChild.innerHTML = `Flight history rebuilt from public ADS-B data (adsb.lol, <a href="https://globe.airplanes.live/?icao=${esc(hex)}" target="_blank" rel="noopener noreferrer">airplanes.live</a>, Mode S ${esc(hex.toUpperCase())}) · ${shown.length + (liveState ? 1 : 0)} flights in the last ${Math.min(HISTORY_DAYS, days + 1)} days · times are local to each airport${inferred ? ` · ${inferred} airport${inferred > 1 ? 's' : ''} marked ? inferred where coverage was missing` : ''}${other}${run.loaded ? logGaps(hex) : ''}`;
        // (done when every day is in - or when the load has finished and a source did not answer for some of them: they
        // are asked again next time, the spinner does not wait for them)
        if ((days >= HISTORY_DAYS - 1 || run.loaded) && (legs.length || liveState || run.last || run.loaded)) loading.remove();
        else loading.firstChild.innerHTML = `<span class="tl-spin"></span>&nbsp; Loading older flights… (${days} of ${HISTORY_DAYS} days)`;
      };
      run.render = render; page.onPlaces = () => { if (current === run) render(); };
      // the flight in progress as the map tab has it (asked; it answers at once) - before anything is worked out here
      const fromMap = () => { const m = mapRoutes.get(hex); return m && now() - m.at < 5 * 60000 && !m.route.landed ? m.route : null; };
      const own = ls => fromMap() || ls;
      mapRouteHook = h => { if (h === hex && current === run && fromMap()) { liveState = fromMap(); render(); } };
      histHook = Object.assign(h => { if (h === hex && current === run) render(); }, { hex });
      if (routeChan) routeChan.postMessage({ ask: hex });
      // the stored log at once; the live row (a network check) joins it when it is known
      await Promise.all([store.getHist(hex), warmToday([hex])]);
      liveState = fromMap(); render();
      pageLiveState(hex, reg).then(ls => { if (ls && current === run) { liveState = own(ls); render(); } }).catch(e => log('live state', e));
      const firstIn = () => { if (blockedFirst) { const d = blockedFirst; blockedFirst = null; Promise.all([Promise.resolve(run.fnP), Promise.race([idP, sleep(3000)])]).then(d.done, d.done); } };
      await loadHistory(hex, HISTORY_DAYS, (h, done) => { render(); if (done > 0) firstIn(); }, { front: true, monAny: true });
      run.loaded = true; firstIn();
      try { const ls = await pageLiveState(hex, reg); if (current === run) liveState = own(ls); } catch (e) { /* keep */ }
      render();
      return legsOf().length + (liveState ? 1 : 0);
    };
    // (1.4.2: the page shown once its flights - the monitor's, in one answer - and the aircraft's identity are in - 06-classic)
    blockedFirst = typeof clDefer === 'function' ? clDefer() : null;
    if (typeof clHold === 'function') { clHold(blockedFirst && blockedFirst.p); clHoldsIn(); }
    let hex = cands[0], n = await showFor(hex);
    if (blockedFirst) blockedFirst.done();
    // nothing flown under that address in 90 days: the next one (asking the registries too, once)
    for (let i = 1, asked = false; !n; i++) {
      if (i >= cands.length && !asked) { asked = true; await moreCands(); }
      if (i >= cands.length) break;
      hex = cands[i]; n = await showFor(hex);
    }
    if (current) { current.last = true; current.render(); } loading.remove();
    // keep the live row current while the page is open
    setInterval(async () => { if (document.hidden || !current || !current.render) return; if (routeChan) routeChan.postMessage({ ask: hex }); const m = mapRoutes.get(hex); if (m && now() - m.at < 120000) return; try { const ls = await pageLiveState(hex, reg); liveState = (m && now() - m.at < 5 * 60000 && !m.route.landed ? m.route : null) || ls; current.render(); } catch (e) { /* ignore */ } }, 60000);
  }

  // ---- flight-number page (/data/flights/<callsign>): a blocked aircraft's flights under a callsign FR24 has no history
  // of ("There is currently no data available for your request": VSB96, BAE Systems' PC-24 shuttles Barrow - Farnborough),
  // rebuilt in FR24's own markup as its flight pages have it - date, from, to, the aircraft, times, status, playback - from
  // the logs kept here (each aircraft's flights carry their callsigns) and the permanent monitor's flights.
  const FLIGHT_HEAD = '<thead><tr><th scope="col" class="visible-xs visible-sm" colspan="20">FLIGHTS HISTORY</th><th scope="col" class="w40 hidden-xs hidden-sm">&nbsp;</th><th scope="col" class="hidden-xs hidden-sm">DATE</th><th scope="col" class="hidden-xs hidden-sm">FROM</th><th scope="col" class="hidden-xs hidden-sm">TO</th><th scope="col" class="hidden-xs hidden-sm">AIRCRAFT</th><th scope="col" class="hidden-xs hidden-sm">FLIGHT TIME</th><th scope="col" class="hidden-xs hidden-sm" title="Scheduled Time Departure">STD</th><th scope="col" class="hidden-xs hidden-sm" title="Actual Time Departure">ATD</th><th scope="col" class="hidden-xs hidden-sm" title="Scheduled Time Arrival">STA</th><th scope="col" class="hidden-xs hidden-sm"></th><th scope="col" class="hidden-xs hidden-sm">STATUS</th><th class="text-right hidden-xs hidden-sm"></th><th scope="col" class="w40 hidden-xs hidden-sm">&nbsp;</th></tr></thead>';
  const csKey = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  // every flight known under the callsign: [{ leg, hex }] - each aircraft's whole log as its log page has it (knownLegs: the
  // days read, stitched and chained - a flight cut at midnight or by a hole in coverage is one flight), the monitor's flights
  // (its logs, built the same way) for what is not read here yet. The logs kept here first (instant), the monitor's as it
  // answers, then each aircraft's log as it loads. (1.0.1: N811MK's page had its day files' pieces - "Naples -> -" and "- ->
  // Trenton" for one flight - beside the joined copies, and missed flights its log had.)
  async function flightsOfCallsign(cs, onMore) {
    const hexes = new Set(), mon = [];
    const known = l => !!l && (l.from || l.to || l.tEnd - l.tStart > 600);
    const collect = () => {
      const out = [];
      for (const h of hexes) {
        const own = knownLegs(h).filter(l => known(l) && csKey(l.cs) === cs);
        for (const l of own) out.push({ hex: h, leg: l });
        // (the monitor's flights of the aircraft that no flight read here overlaps)
        for (const l of mon) if (l.hex === h && known(l) && !own.some(o => o.tStart < (l.tEnd || l.tStart) + 60 && (o.tEnd || o.tStart) > l.tStart - 60)) out.push({ hex: h, leg: l });
      }
      return out;
    };
    await Promise.race([store.ready, sleep(2500)]);
    for (const [h, v] of store.allHex()) if (v && Array.isArray(v.recent) && v.recent.some(x => csKey(x[6]) === cs)) hexes.add(h);
    await Promise.all([...hexes].map(h => store.getHist(h).catch(() => null)));
    if (onMore) onMore(collect());
    const j = await monGet('/flights?cs=' + encodeURIComponent(cs)).catch(() => null);
    for (const l of (j && j.list) || []) { if (!l || !/^[0-9a-f]{6}$/.test(l.hex || '')) continue; mon.push(l); hexes.add(l.hex); if (l.reg && !store.getHex(l.hex)) store.mergeHex(l.hex, { reg: l.reg, type: l.type, ladd: !!l.ladd || undefined }); }
    if (onMore) onMore(collect());
    // (each aircraft's log loaded as its log page loads it - eight at most; the page drawn again as days come in)
    let t = 0; const redraw = () => { if (onMore && !t) t = setTimeout(() => { t = 0; onMore(collect()); }, 400); };
    await Promise.all([...hexes].slice(0, 8).map(h => Promise.all([warmToday([h]).then(() => loadToday(h, 60000, { priority: true })).catch(() => null), loadHistory(h, HISTORY_DAYS, redraw, { front: true }).catch(() => null)])));
    if (t) { clearTimeout(t); t = 0; }
    return collect();
  }
  // ---- FR24's search box, on every page (map, playback, boards, logs): the blocked aircraft this script keeps logs of, as
  // FR24 lists aircraft (to the log page built here), and the callsigns they flew under, as FR24 lists flight numbers (to
  // the flight-number page built here) - FR24's own results stand, none listed twice (the page merges them)
  // A route searched for - "LPL-EIS", "EGGP-TUPJ": every flight on it this browser has worked out, blocked or one FR24
  // shows without a destination (M-PORT, worked out as Liverpool to EIS) - as FR24 lists its own flights on a route: the
  // flight (its card, and its panel when clicked), then its callsign (to the flight-number page).
  const apForCode = c => airports.byIata.get(c) || (c.length === 4 ? ENGINE.byIcao(c) : null) || null;
  function routeSearch(q) {
    const m = String(q || '').toUpperCase().match(/^\s*([A-Z0-9]{3,4})\s*[-–—>/]\s*([A-Z0-9]{3,4})\s*$/); if (!m || !airportsReady()) return null;
    const A = apForCode(m[1]), B = apForCode(m[2]);
    const at = (id, code, ap, c) => (ap ? id === ap.id : false) || String(code || '').toUpperCase() === c;
    const on = r => !!r && !r.landed && at(r.originId, r.originIata, A, m[1]) && at(r.destId, r.destIata, B, m[2]);
    const out = [], seen = new Set();
    const add = (id, rec, route, fb) => {
      if (seen.has(id) || !on(route)) return; const c = currentPos(id) || fb; if (!c) return;
      seen.add(id); out.push({ id, cs: rec.cs, rec, route: routeForPage(route), pos: { lat: c.lat, lon: c.lon, alt: c.alt, gnd: !!c.gnd, at: c.t * 1000 } });
    };
    for (const [id, rec] of live) { const st = routeState.get(id); add(id, { cs: csOfRec(rec), reg: rec.reg || '', type: rec.type || '', hex: rec.hex || '', operatorId: operatorIdOf(store.getHex(rec.hex) || {}, rec.cs) || 0 }, (st && st.route) || rec.route); }
    for (const [id, p] of pubRecs) if (pubRouted(id)) { const st = routeState.get(id); add(id, { cs: p.cs || '', reg: p.reg || '', type: p.type || '', hex: p.hex || '', operatorId: operatorIdOf({}, p.cs) || 0 }, (st && st.route) || p.route); }
    for (const [id, e] of naFeed) if (e.pub) add(id, { cs: e.f.cs || '', reg: e.f.reg || '', type: e.f.type || '', hex: e.f.hex ? Number(e.f.hex).toString(16).padStart(6, '0') : '', operatorId: operatorIdOf({}, e.f.cs) || 0 }, e.pub, { t: Math.floor(e.at / 1000), lat: e.f.lat, lon: e.f.lon, alt: e.f.alt, gnd: !!e.f.gnd });
    return out.slice(0, 20);
  }
  async function onNeedSearch(d) {
    const q = csKey(d.q), rows = [], cs = new Map();
    const onRoute = routeSearch(d.q);
    if (onRoute) {
      for (const x of onRoute) { const c = csKey(x.cs || x.rec.reg); if (c && !rows.some(r => r.id === c)) rows.push({ type: 'schedule', id: c, label: c + ' / ' + c, match: 'begins', detail: { callsign: c, flight: c, operator: (c.match(/^[A-Z]{3}(?=\d)/) || [''])[0], operator_id: x.rec.operatorId || 0 } }); }
      return postToPage('searchAdd', { rid: d.rid, rows, live: onRoute });
    }
    if (q.length >= 2) {
      await Promise.race([store.ready, sleep(400)]);
      if (!fr24.airlines) await Promise.race([fr24.loadAirlines().catch(() => {}), sleep(300)]);
      const note = (c, hx, v, t) => { const o = cs.get(c); if (!o || t > o.t) cs.set(c, { hex: hx, v, t }); };
      for (const [hex, v] of store.allHex()) {
        if (!v || !(v.ladd || v.fr24Blocked || v.pia)) continue;
        const reg = String(v.reg || '').toUpperCase(), rk = csKey(reg);
        // (1.2.1: one row a registration - SP-CEO was listed twice, kept under two transponder addresses)
        if (rk && rk.startsWith(q) && rows.length < 8 && !rows.some(r => r.type === 'aircraft' && csKey(r.id) === rk)) { const op = operatorIdOf(v), icao = op && fr24.airlines && fr24.airlines.get(op) ? fr24.airlines.get(op).icao || '' : '';
          rows.push({ type: 'aircraft', id: reg, label: `${reg}${v.type ? ' (' + v.type + ')' : ''}${icao ? ' - ' + icao : ''}`, match: 'begins', detail: { equip: v.type || '', hex: hex.toUpperCase(), operator_id: op || 0, owner: icao } }); }
        for (const x of v.recent || []) { const c = csKey(x[6]); if (c && c !== rk && c.startsWith(q)) note(c, hex, v, x[0] || 0); }
      }
      for (const [, rec] of live) { const c = csKey(csOfRec(rec)), v = rec.hex ? store.getHex(rec.hex) : null; if (c && v && (v.ladd || v.fr24Blocked || v.pia) && c !== csKey(v.reg) && c.startsWith(q)) note(c, rec.hex, v, nowS()); }
      for (const [c, o] of [...cs].sort((a, b) => b[1].t - a[1].t).slice(0, 8)) {
        const op = operatorIdOf(o.v, c);
        rows.push({ type: 'schedule', id: c, label: c + ' / ' + c, match: 'begins', detail: { callsign: c, flight: c, operator: (c.match(/^[A-Z]{3}(?=\d)/) || [''])[0], operator_id: op || 0 } });
      }
    }
    postToPage('searchAdd', { rid: d.rid, rows });
  }
  // (1.4.1) A flight number's flights before the week FR24 shows a free account - U2414's of a month ago - as the
  // monitor's scans of FR24's map saw them (/fr24fn: FR24's id, callsign, aircraft, FR24's route, first and last seen):
  // under FR24's own rows, in its own markup; each one's Play is FR24's own player of the flight by its id, its track
  // FR24's positions the monitor kept. Times are those the scans saw it take off and come in by: "~"
  async function fnOlderRows(tbody, fn) {
    if (!tbody || tbody.querySelector('tr.tl-fn-old, tr.tl-fn-foot') || !(await monReady())) return 0;
    const fr24Rows = [...tbody.querySelectorAll('tr.data-row')];
    const ts = fr24Rows.map(tr => Number(tr.dataset.timestamp) || 0).filter(t => t > 1e9);
    const oldest = ts.length ? Math.min(...ts) : nowS();
    const have = new Set(); for (const a of tbody.querySelectorAll('a.btn-playback[data-flight-hex], a[id^="btn-playback-"]')) { const h = String(a.dataset.flightHex || a.id.replace(/^btn-playback-/, '')).toLowerCase(); if (h) have.add(h); }
    // (1.4.1: its airports are FR24's own codes - FR24's list alone wanted, not OurAirports': its rows waited up to 6 s for it)
    const [j] = await Promise.all([monGet(`/fr24fn?fn=${encodeURIComponent(fn)}&to=${Math.round(oldest - 1800)}`, { timeout: 15000 }).catch(() => null), Promise.race([loadAirports().catch(() => null), sleep(6000)])]);
    // (1.4.2: and those of the world log - public ADS-B by the number's callsigns, from before the monitor's own index of
    // them began: no FR24 id, played from public ADS-B as the rebuilt rows are; their airports by the monitor's ids)
    const list = (j && Array.isArray(j.list) ? j.list : []).filter(x => x && (x.w ? /^[0-9a-f]{6}$/.test(String(x.hex || '')) : /^[0-9a-f]{1,12}$/.test(String(x.fid || '')) && !have.has(String(x.fid))) && fin(x.t0) && fin(x.t1) && x.t1 > x.t0 && x.t0 < oldest - 600);
    if (!list.length || !tbody.isConnected || tbody.querySelector('tr.tl-fn-old')) return 0;
    const ap = (c, id) => { const b = fin(id) && id > 0 ? apById(id) : null; if (b) return { id: b.id }; c = clean(c).toUpperCase(); const a = /^[A-Z0-9]{3}$/.test(c) ? airports.byIata.get(c) : null; return a ? { id: a.id } : null; };
    const rows = list.sort((a, b) => b.t0 - a.t0).map(x => {
      const hex = /^[0-9a-f]{6}$/.test(x.hex || '') ? x.hex : '', hx = hex ? store.getHex(hex) || {} : {}, reg = clean(x.reg || hx.reg || '').toUpperCase();
      const leg = { fid: x.w ? '' : String(x.fid), tStart: x.t0, tEnd: x.t1, tOff: x.t0, tOn: x.t1, tOffEst: true, tOnEst: true, from: ap(x.from, x.fromId), to: ap(x.to, x.toId), ended: true, cs: clean(x.cs || ''), std: fin(x.std) && x.std > 1e9 ? x.std : 0, sta: fin(x.sta) && x.sta > 1e9 ? x.sta : 0 };
      return legRowHtml(leg, hex, reg, { reg, type: clean(x.type || hx.type || ''), desc: modelName(hx) || clean(x.type || '') }).replace('<tr class=" data-row tl-adsb-row', '<tr class=" data-row tl-adsb-row tl-fn-old');
    });
    const nw = list.filter(x => x.w).length, nf = list.length - nw;
    const said = [nf ? `${nf} as Flightradar24's map showed them` : '', nw ? `${nw} from public ADS-B (adsb.lol) by ${esc(fn)}'s callsigns` : ''].filter(Boolean).join(', ');
    tbody.insertAdjacentHTML('beforeend', rows.join('') + `<tr class="tl-foot tl-fn-foot"><td colspan="20">${list.length} earlier flight${list.length === 1 ? '' : 's'} of ${esc(fn)}: ${said} - kept by the LADD unblocker's monitor (${Number(j.keep) || 365} days) · times are when they were seen taking off and coming in</td></tr>`);
    return list.length;
  }
  async function bootFlightPage() {
    const cs = csKey(decodeURIComponent((location.pathname.match(/^\/data\/flights\/([^/?#]+)/i) || [])[1] || ''));
    if (!cs) return;
    addStyle();
    await store.kvReady;
    if (document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
    // (1.4.1: the OurAirports list read meanwhile - FR24's own rows and the earlier flights under them not held back for
    // it; a page of ours, FR24 having none of the number, waits for it below as before)
    const oaP = loadOa().catch(() => false);
    const sec = document.getElementById('cnt-data-content'); if (!sec) return;
    muteNotFound();
    // (FR24 lists this number itself: its rows stand, ours are not merged in - its playback's padlocked figures and its
    // rows' padlocked files filled)
    // (1.4.1: and its flights before FR24's week, as the monitor's scans of FR24's map kept them, under FR24's own)
    // (1.4.2: the page shown once its earlier flights are in - 06-classic)
    if (document.querySelector('#tbl-datatable tbody tr.data-row')) { const tb = document.querySelector('#tbl-datatable tbody'); flightPagePlayback(tb, cs); const op = fnOlderRows(tb, cs).catch(e => log('flight page, earlier flights', String(e && e.message || e))); if (typeof clHold === 'function') { clHold(op); clHoldsIn(); } return; }
    const firstRows = typeof clDefer === 'function' ? clDefer() : null;
    if (typeof clHold === 'function') { clHold(firstRows && firstRows.p); clHoldsIn(); }
    await Promise.race([oaP, sleep(4000)]);
    const note = [...sec.querySelectorAll('div.row')].find(d => /no data available for your request/i.test(d.textContent || ''));
    await loadAirports();
    // (no "is-user" class: FR24's stylesheet hides that table's rows until its own script takes it off - never, on ours)
    const wrap = document.createElement('div'); wrap.className = 'row';
    wrap.innerHTML = `<table class="" id="tbl-datatable">${FLIGHT_HEAD}<tbody><tr class="tl-loading"><td colspan="20"><span class="tl-spin"></span>&nbsp; Loading the flights of ${esc(cs)} from public ADS-B…</td></tr></tbody></table>`;
    if (note) { note.before(wrap); for (const n of [...note.childNodes]) if (n.nodeType === 3 && /no data available/i.test(n.textContent)) n.remove(); note.classList.remove('p-t-10', 'text-center'); note.style.padding = '0'; }
    else sec.appendChild(wrap);
    // (FR24's own title names the airline: its heading as on the flight pages it has)
    const h1 = sec.querySelector('#cnt-subpage-info h1'); if (h1 && /^Flight history for /.test(document.title)) h1.textContent = document.title.replace(/\s*[|-]\s*Flightradar24.*$/i, '') + ' ';
    const tbody = wrap.querySelector('tbody');
    // (each flight's KML and CSV: its track as its Play plays it)
    exportClicks(() => Promise.resolve(''), () => cs);
    const render = list => {
      const rows = list.slice().sort((a, b) => b.leg.tStart - a.leg.tStart).map(({ hex, leg }) => { const hx = store.getHex(hex) || {}; return legRowHtml(leg, hex, hx.reg || leg.reg || '', { reg: hx.reg || leg.reg || hexNNumber(hex), type: hx.type || leg.type || '', desc: modelName(hx) }); });
      tbody.innerHTML = rows.join('') + `<tr class="tl-foot"><td colspan="20">Flights of ${esc(cs)} rebuilt from public ADS-B data (adsb.lol, airplanes.live) · ${list.length} flight${list.length === 1 ? '' : 's'} · times are local to each airport</td></tr>`;
    };
    const list = await flightsOfCallsign(cs, l => { if (l.length) { render(l); if (firstRows) firstRows.done(); } });
    if (firstRows) firstRows.done();
    if (list.length) render(list); else tbody.innerHTML = '<tr><td colspan="20" class="text-center" style="padding:10px 0;font-weight:700">There is currently no data available for your request</td></tr>';
  }
