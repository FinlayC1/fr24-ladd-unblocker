# The monitor

`monitor/monitor.cjs` is the always-on half of the project. It does the work that has to be continuous and worldwide, so that a browser opening FR24 anywhere has it all at once:

- **Public ADS-B, worldwide.** It polls the LADD, military and PIA lists and every known blocked aircraft by address, and turns positions into flights with the route engine.
- **FR24 itself.** It scans FR24's whole map every minute and names every flight FR24 draws without a callsign or registration (`ident.cjs`), over oceans and deserts too. Each named flight gets a rough destination (`dest.cjs`).
- **A permanent log.** Every blocked aircraft's take-offs and landings are kept for good, including flights only FR24 sees. The log feeds airport boards anywhere in the world and the browsers' destination engine (`/learn`).
- **Owners and operators.** Each blocked aircraft's owner is looked up once and kept (`owners.cjs`).
- **Every aircraft in the world.** (1.1.1) The open aircraft databases and registers merged once a week: about 760,000 aircraft's registration, type, model, serial number, build year, owner and operator, on disk, for any aircraft a browser opens (`acdb.cjs`). Aircraft they leave something out of are looked up in turn, one at a time, by the owners' lookups.
- **Airports.** It serves every runway in full, the radio frequencies, and which runways the flights it tracked used (`airport.cjs`).
- **Airspeeds where no radar asks for them.** Over most of the US and the oceans no receiver hears an aircraft's airspeeds, Mach, wind or temperature (Mode S EHS is asked for by European radars, not American ones). The monitor works them out from NOAA's GFS weather model (`wx.cjs`, via Open-Meteo) and the aircraft's own ground speed, track and height, as estimates marked `wx: 1`; real figures always win.
- **The figures FR24 padlocks, for any aircraft.** It keeps the newest public ADS-B report of every aircraft it hears (`tel.cjs`): vertical speed, GPS altitude, airspeeds, Mach, wind, temperature, squawk. A browser asks it for the aircraft just clicked (`/tel`) and for its map every other time (`/near`). It then asks the networks itself only half as often, and what each browser fetched is shared with the rest.
- **Shared by every copy.** A monitor is public by default: every copy of the script connects to the project's shared monitor unless its user points it elsewhere or turns it off. Reading needs no secret. Reports from strangers are checked (see [Public mode](#public-mode)), and the owner's secret still opens everything.

It answers the browsers over a small HTTP API. How it fits into the whole is described in [architecture.md](architecture.md).

- [Requirements](#requirements)
- [Running it](#running-it)
- [Configuration](#configuration)
- [What it keeps](#what-it-keeps)
- [API reference](#api-reference)
- [Public mode](#public-mode)
- [Installs counter](#installs-counter)
- [Airport and runway data](#airport-and-runway-data)
- [Server setup (Oracle Cloud)](#server-setup-oracle-cloud)
- [Updating](#updating)
- [Moving another monitor's data in](#moving-another-monitors-data-in)
- [Admin panel](#admin-panel)
- [Operations and troubleshooting](#operations-and-troubleshooting)

---

## Requirements

- Node.js **18 or later** (tested on 18.19.1 and 22). The monitor uses only the standard library, so no `npm install` is needed.
- About **300–400 MB of RAM** with 90 days of history for about 10,000 blocked aircraft and FR24's names, and a few GB of disk. The log on disk grows by a few MB a month.
- Outbound HTTPS to:
  - ADS-B: `api.adsb.lol`, `adsb.lol`, `opendata.adsb.fi`, `opensky-network.org`, `globe.airplanes.live`, `globe.theairtraffic.com` (and `adsbexchange-com1.p.rapidapi.com` if a key is set);
  - FR24: `data-feed.flightradar24.com`;
  - the aircraft database (1.1.1, once a week): `raw.githubusercontent.com` (tar1090-db), `downloads.adsbexchange.com`, `s3.opensky-network.org`, `wwwapps.tc.gc.ca`, `registry.faa.gov`;
  - owner lookups: `hexdb.io`, `api.adsbdb.com`, `registry.faa.gov`, `ginfoapi.caa.co.uk`, `ardis.iomaircraftregistry.com`, `app02.bazl.admin.ch`;
  - weather aloft: `api.open-meteo.com`.

## Running it

```bash
node monitor/monitor.cjs
```

By default it listens on `127.0.0.1:47524`, keeps its data in `monitor/store/` and reads airports from `monitor/data/`. On its own computer, with no secret set, it answers anyone on that computer. On a server, always set `MON_TOKEN` and put an HTTPS proxy in front of it (see [Server setup](#server-setup-oracle-cloud)). For a monitor only your own browsers use, also set `MON_PUBLIC=0` (see [Public mode](#public-mode)).

Stopping it with Ctrl+C or `systemctl stop` (SIGINT/SIGTERM) saves everything first.

## Configuration

### Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `MON_HOST` | `127.0.0.1` | Address to listen on. Keep it local and put a proxy in front. |
| `MON_PORT` (or `PORT`) | `47524` | Port |
| `MON_TOKEN` | *(none)* | The owner's secret, sent as the header `X-Monitor-Token`. It opens the admin panel's numbers (`/stats`, `/admin/*`) and the owner's full answers. It is never subject to the rate limit. On a private monitor, every request except `/dash` and `/badge` needs it. It is compared in constant time. |
| `MON_PUBLIC` | *(the `public` setting: on)* | `0`: a private monitor that answers only requests carrying the secret. `1`: public, readable by every copy of the script. The admin panel's **Options** can override it while the monitor runs (see [Admin panel](#admin-panel)). |
| `MON_RATE` | `300` on a public monitor, `0` (off) on a private one | Requests per minute allowed per client address (the owner's never limited). The admin panel's **Options** can override it. |
| `MON_DATA` | `monitor/data` | Airports, runways, frequencies and airfields (`airports.json`, `runways.json`, `runway_len.json`, `runway_info.json`, `freqs.json`, `oa_airports.csv`) |
| `MON_STORE` | `monitor/store` | Where flights, state and day logs are kept |
| `MON_ADSBX_KEY` | *(none)* | Your own ADS-B Exchange RapidAPI key, used only as a last backup. Put it in an `EnvironmentFile` readable only by root, never in the unit itself. |
| `MON_OPENSKY_CLIENT_ID` / `MON_OPENSKY_CLIENT_SECRET` | *(none)* | (1.3.8) Your OpenSky API client (OpenSky account page, "API Client"; its `credentials.json`), for the monitor to use OpenSky as a registered user. It reads OpenSky's live view every `openskyAuthEvery` seconds and the flights of the day before (see `openskyFlightsDaily`). Keep them in an `EnvironmentFile` readable only by root. They are sent only in the body of OpenSky's token request: never logged, never in `/status`, never in an address. |

### `monitor/monitor.json` (optional)

Any of these can be overridden in a `monitor.json` next to `monitor.cjs` (the file is git-ignored):

| Key | Default | Meaning |
|---|---|---|
| `areas` | `[[53.8, -2.6, 250]]` | Areas polled for all traffic: `[lat, lon, radius nm]` |
| `userAreas` | `8` | Extra areas taken from where the browsers look (kept 3 days). Every other area round is asked of adsb.fi first, so each network is asked half as often. |
| `laddEvery` / `milEvery` / `piaEvery` | `10` / `30` / `120` | Seconds between LADD, military and PIA list polls |
| `areaEvery` | `120` | Seconds between area rounds |
| `hexEvery` / `coldEvery` / `hotWindow` | `30` / `600` / `2700` | Address lookups: aircraft heard in the last `hotWindow` seconds every `hexEvery` s, the rest every `coldEvery` s |
| `hexBatch` | `100` | Addresses per lookup request |
| `apiPerMin` | `20` | Most adsb.lol API requests in any minute (on top of the 2 s gap) |
| `openskyEvery` | `900` | Least seconds between OpenSky snapshots (only while adsb.lol's LADD list is silent), when no OpenSky API client is set |
| `openskyAuthEvery` | `120` | (1.3.8) With an OpenSky API client: seconds between its whole-world snapshots, whatever adsb.lol does (4 credits each; 2,880 of the 4,000 a day). The blocked aircraft in them go into their tracks. `0` turns it off. `/status` `opensky` counts polls, aircraft taken and credits left. |
| `openskyFlightsDaily` | `120` | (1.3.8) With an OpenSky API client: OpenSky's flights of the day before asked for, at most this many a day (30 credits each), for blocked aircraft whose logs miss an end. Its estimated airports fill those ends only where OpenSky heard the aircraft close to them. `/status` `opensky.ends` counts them. `0` turns it off. |
| `adsbxDaily` | `150` | Most ADS-B Exchange requests a day (shares your RapidAPI quota with the browser) |
| `liveMaxAge` | `300` | Seconds an aircraft stays in `/live` after its last position |
| `closeDelayH` | `3` | Hours after midnight UTC before a day's logs are rebuilt |
| `archiveDays` / `archiveJobs` / `archiveFreeMb` | `365` / `1` / `120` | Finished days read from adsb.lol's daily archives (GitHub, about 3.8 GB a day, read as it downloads and never written to disk), one at a time, newest first. The reading waits while the server is slow to answer (its event loop over 200 ms late) or the machine has less than `archiveFreeMb` MB available, so browsers are always answered. Two at a time ran the 1 GB VM into swap. Every blocked aircraft's day, every aircraft the archive flags LADD and every military one is built from them, and a day an aircraft is not in is served as one without flights (as adsb.lol knows it). 365 days (a year; 220 before 1.4.3) covers the whole log page. The first start reads all of them, which takes some hours; a monitor that had 220 reads the older ones in the background, newest first. Set `archiveDays` to `0` to ask adsb.lol's site for each aircraft's file instead. Each day read also leaves an index of every aircraft's file in it (`STORE/archive/idx/<day>.bin`, about 1.1 MB a day, 16 bytes an aircraft, looked up by binary search), for `/atrace`; a day read before 1.0 is read again for its index alone, newest first, between the others. A short day (adsb.lol's own outage) is published as one tar, not in parts, and is read as such (1.0.1: 5 May, 7 May and 11 Jun 2026 were taken for never published before; days given up by an older monitor are looked for again at start). When a day is built, the positions the monitor heard itself fill the archive's holes of two minutes and more. |
| `worldDays` / `worldFreeGb` | `366` / `4` | (1.0.1) The world log: every aircraft's flights of every day of the last `worldDays`, built from adsb.lol's day archive as it is read (the same read that makes the day's index; a day read before is read again for it, newest first) and kept for good in `STORE/world/` - the year back fills in over some days, then each new day is added once adsb.lol publishes it. Nothing is ever deleted: while the disk has less than `worldFreeGb` GB free, no more days are built (said in `/status` as `archive.world.full`). `0` turns it off. |
| `central` / `centralFreeMb` / `centralMsPerMin` | `true` / `300` / `12000` | (1.0.1) Central calculation: every flight a browser shows a route for is worked out here, once, and every browser shows that answer (`POST /calc`). It is the userscript's own route code (the blocks of `src/main/04-routes.js` and `03-data.js` marked `==ROUTE-...==`), run in a context of its own with the same engine and tables as a browser's: the population tables, the arrival paths and the landing sites, about 150 MB of memory more. They are loaded only when the machine has `centralFreeMb` MB free at start, and the landing sites only with 250 MB still free after the tables; otherwise it is off and every browser works routes out itself, as before (`/status` says why). At most `centralMsPerMin` milliseconds of this work a minute, and none while the server is slow to answer (its event loop over 300 ms late): past that, the last answer is given. On the 1 GB VM it may not fit: an Ampere A1 (Arm) VM of Oracle's free tier has the room. `false` turns it off. |
| `centralWorkers` | `"auto"` (unset) | (1.1.0) Worker threads central calculation runs on, each with its own copy of the tables (about 430 MB each). `"auto"`: one fewer than the cores, at most 6, one per 800 MB free beyond 2 GB. `0`: on the main thread, within `centralMsPerMin`. A flight is always worked out by the same worker. |
| `boards` | see text | (1.1.0) Airport boards kept here: `{ fetch: true, every: 20, pace: 5, wantH: 24, pauseH: 3, pages: 6, keepMem: 400 }`. `fetch`: read FR24's airport schedule itself for every airport a browser opened in the last `wantH` hours, one airport every `pace` s, each again after `every` minutes, `pages` pages each way; FR24 refusing: left alone `pauseH` hours. `keepMem`: airports held in memory. |
| `datalink` | `true` | (1.0) Read adsb.lol's open datalink data (github.com/adsblol/aircraft-data-links-<year>, CC0) every ten minutes: today's and yesterday's new hourly files, decompressed here (Node's zstd from 22.15, else `vendor/fzstd.cjs`), and only the routes in them kept, 36 hours. Two GitHub API requests every ten minutes (60 an hour are allowed without a key). |
| `airframes` / `airframesPerMin` | `true` / `20` (1.3.8; `12` before) | (1.3.1) Airframes.io as a second, live source of the same datalink messages (`airframes.cjs`), its satellite links too: asked per aircraft, only for flights in the air with no destination from FR24 - those a browser is showing first, then the LADD list's aircraft flying now. A small look-up first, the messages only when there is something new. Needs `datalink` on. |
| `airframesSweep` | `true` | (1.3.8) Airframes.io's whole stream also searched for the kinds of message that carry a route, every aircraft's (`AF.sweep`, about three requests a minute out of `airframesPerMin`). `/status` `airframes.sweeps`, `sweepAsked`, `sweepPages`, `sweepMsgs` and `sweepRoutes` count it. `false` leaves it off. |
| `csRoute` / `csRoute.perDay` | on / `3000` | (1.3.8) The route usually flown under an airline flight's callsign (`csroute.cjs`: adsbdb.com, else hexdb.io), for airliners and aircraft of unknown type in the air with no FR24 destination and no route of their own in the last three hours. The route code takes it only as likely: from the airport the flight took off from, heading for its destination. `/status` `csRoute` counts it. `"csRoute": false` leaves it off. Needs `datalink` on. |
| `prof` | `true` | (1.3.1) What the main thread is busy with (`prof.cjs`): V8's sampling profiler, always on at a sample every 20 ms, read a minute at a time into `/status` `loop.prof` - `busyPct`, `top` (functions, their own time in ms), `jobs` (what started them), `stalls` (each time the event loop stood still a second or more: when, how long, the job, the functions; 1.3.2: the work in it, `busyMs`, and the time the thread was waiting, `idleMs`). |
| `oaRefresh` | `true` | Ask OurAirports for its own files again: a minute and a half after the start, then every hour (1.3.1: `airports.csv` once a day; 1.3.2: `runways.csv` and `airport-frequencies.csv` too). Only what changed is sent (ETag), so an hour with nothing new costs a few hundred bytes. From them: the list of airports FR24 doesn't list (`oaap.cjs`) and every airport's runways and frequencies (`oarwy.cjs`), each rebuilt a slice at a time. The files are kept in the store (`store/oa/`), never in the checkout: 1.3.1 wrote the new airports file over `monitor/data/oa_airports.csv`, and `deploy.sh` then refused to update ("files of the checkout were changed by hand"); `deploy.sh` now puts that one file back by itself. A file that isn't the one asked for is never put in place of the one kept. `/status` `oaap` and `oarwy` show when each was last checked, fetched and built. |
| `fullGap` | `200` | Longest silence (s) of a list for a day to count as watched throughout |
| `backWorkers` | `3` | Parallel workers reading adsb.lol's day traces |
| `fr24Scan` | `true` | Scan FR24's map from the server. Set to `false` to leave the world scan to the browsers. |
| `fr24Every` / `fr24Gap` | `60` / `400` | Seconds between FR24 world scans (`120` before 1.2.10); milliseconds between the requests of one scan |
| `rwyLow` / `rwyLowEvery` | `true` / `30` | (1.2.10) The low scan: every flight in the air low over the world, all services, FR24's altitude filter - into the runway log. Seconds between rounds. Shown in `/status` as `runways.low` |
| `fr24ScanDays` / `fr24ScanFreeGb` | `365` / `30` | (1.3.9) Days FR24's positions of every flight the scans see are kept (`fr24scan`; `0`: none kept). While the disk has less than `fr24ScanFreeGb` GB free, the oldest day of them is removed, one every ten minutes, never yesterday's or today's |
| `fr24CruiseEvery` | `180` | (1.3.9) Seconds between rounds of the cruise scan: passenger and cargo flights, balloons, gliders and drones in the air at every height, for `fr24scan` only (`0`: none), at most `fr24CruiseMax` (60) requests a round. It does not run within a day of FR24 pushing back. Shown in `/status` as `fr24.fr24Scan.cruise` |
| `fr24Keep` | `{ on: true, perMin: 15, perMinMax: 120, parallel: 4, pbPerMin: 3, lostAlt: 2500 }` | (1.4.3) FR24's whole track of flights, kept with the scans' positions (`fr24scan`, its disk guard) so a flight plays as FR24's own after FR24's week too (`monitor/fr24keep.cjs`). (1.4.4) `perMin` is where the pace starts: it rises by 5 a minute every 5 minutes while flights are waiting, up to `perMinMax`, `parallel` at a time; FR24 pushing back halves it and caps it at four fifths for 6 hours. A flight that has waited 25 minutes is dropped. A flight the scans lose is asked for only if it was last seen below `lostAlt` ft. `perMin` (1.4.3): flights a minute whose trail is asked of FR24 as they come down (FollowFlight, once each is down: FR24's every point of it, as its live map draws the trail; light aircraft, helicopters, business jets and those in `areas` first, those browsers asked about and the flights FR24 hides (blocked aircraft, named here or being named) before all). FR24 pushing back (429, 401/403) pauses it with the scans. `pbPerMin`: FR24's playback of a flight browsers asked about whose kept points are the scans' few, within FR24's week (an hour's pause when FR24 refuses). `on: false`: neither. |
| `rwyHotEvery` | `40` | (1.2.9) Seconds between scans of the airports looked at (every flight within ~40 km, on the ground too) |
| `tatEvery` | `60` | (1.0.1) Seconds between reads of TheAirTraffic's whole-world file (`globe.theairtraffic.com/data/aircraft.json`, about 1 MB compressed): its LADD, military, PIA and blocked aircraft are taken in as the lists' are, and every aircraft in it is a candidate for naming FR24's blocked flights and for `/near` / `/tel`. A refusal or verification page: ten minutes' pause, an hour after three in a row. `0`: not read. Shown in `/status` as `tat`. |
| `lookupRadius` | `220` | Nautical miles of each adsb.fi area lookup around unnamed FR24 flights |
| `owners` | `{}` | Owner lookups: `every` (ms between aircraft, `4000`), `refreshDays` (`60`), `retryMin` (`60`) |
| `acdb` | `{}` | (1.1.1) The aircraft database (see [Every aircraft in the world](#every-aircraft-in-the-world)): `everyDays` (between builds, `7`), `freeMb` (memory the machine must have free to start a build, `300`), `heapMb` (the build's worker thread's memory limit, `400`), `maxMin` (a build is stopped after this, `60`), `cacheBlocks` (blocks of 64 aircraft held in memory for lookups, `128`). `false` builds none |
| `ident` / `dest` | `{}` | Fine-tuning of the naming (`keepFlightH`, `trailEvery`…) and of the rough destinations (`every`, `perRound`, `budgetMs`) |
| `public` | `true` | Answer every copy of the script (see [Public mode](#public-mode)); `MON_PUBLIC` overrides it |
| `rate` | `300` | A public monitor's requests per minute per client address; `MON_RATE` overrides it |
| `areaPerHour` | `4` | On a public monitor, new places one address other than the owner's may add with `/area` in an hour; beyond it the request is answered and nothing is added |
| `seedPerHour` | `300` | On a public monitor, aircraft not yet followed that one address other than the owner's may add with `/seed` in an hour |
| `crowdNeed` | `2` | How many different browsers must send the same name or owner before a public monitor takes it, when it cannot check it itself |
| `nearPerMin` | `30` | adsb.fi lookups a minute for places the monitor has heard little of, for all browsers together (one per 1-degree cell a minute) |
| `telMax` | `30000` | Aircraft whose newest report is held for the padlocked figures |
| `trackDays` | `730` | Days each blocked aircraft's track is kept (see [What it keeps](#what-it-keeps)) |
| `fnDays` | `365` | (1.4.1) Days the flights FR24's map showed are kept by their flight number (`fr24fn.cjs`, `/fr24fn`; 100 before 1.4.3), and how far back a flight number's log page lists them, those of the world log by its callsigns with them (900 of those at most, eight seconds of work). (1.4.3) FR24's scheduled times of flights (`/fnsched`) are kept as long |
| `learnDays` | `90` | Days of learning rows the monitor learns from itself for `/learned` |
| `routesPerHour` / `learnPerHour` | `600` / `600` | On a public monitor, routes and learned flights one address other than the owner's may send in an hour (`/report`); beyond it they are answered and not taken |
| `waiting` | `{}` | The flights not named yet (`waiting.cjs`): `keepDays` (`3`), `max` (`10000`), `maxPts` (points kept a flight, `60`), `sample` (points tried, `10`), `recentH` (hours a flight counts as recent, `6`) |
| `waitMs` / `pbReckonMs` | `400` / `400` | Milliseconds the background spends on the waiting flights every 15 s; that one `/pbmatch` request may spend on them (all requests together at most one second in five) |
| `wx` | `{}` | The weather model for estimated airspeeds (`wx.cjs`): `cellDeg` (`5`), `everyS` (seconds between refreshes of a cell, `43200`), `batch` (cells a request, `20`), `gapMs` (`6000`), `minCap` / `hourCap` / `dayCap` (weighted calls a minute, an hour, a day: `450`, `4000`, `7000`; Open-Meteo allows 600, 5,000 and 10,000), `badS` (seconds a cell answered without usable levels is let go, `3600`) |

For example, to poll more gently, create `monitor/monitor.json` containing `{ "apiPerMin": 12, "piaEvery": 600 }` and restart the service.

## What it keeps

Everything is in `MON_STORE` (default `monitor/store/`):

| File | Contents | Kept |
|---|---|---|
| `legs-YYYY-MM-DD.json` | Every flight of that day: take-off and landing airports and times, runways used, whether the aircraft is blocked | **For good** for blocked aircraft (the file is only ever added to); 4 days for the rest |
| `hist/<hex>.json` | A blocked aircraft's finished days, in the browser's own flight-log format | For good |
| `world/YYYY-MM-DD.wl` | (1.0.1) The world log: every aircraft adsb.lol heard that day and its flights, as the logs build them (take-off and landing places and times, callsign, heights, the path's summary). Aircraft in blocks of 32 by address, each block gzipped, an index of the blocks at the start: one aircraft's day is one block read. About 17-25 MB a day. A day being built is written beside it (`.rows`, `.tmp`) and renamed when done. (1.1.0) A day built from 1.1.0 on also has each aircraft's type, registration, adsb.lol flags and ADS-B category, for learning the population tables from every aircraft's flights. | For good |
| `apstats/YYYY-MM-DD.json.gz` | (1.0.2) Every airport's take-offs and landings that day - every aircraft adsb.lol heard, ends seen on the ground or low over the field - and, for days built from 1.0.2 on, the runway each used: `{ v, day, at, rw, ap: { id: [take-offs, landings, { runway: [take-offs, landings] }] } }`. Counted as the day's world log is built; a world day built before is counted from its file in the background (movements only) | For good |
| `boards/<airport id>.json.gz` | (1.1.0) FR24's own rows of that airport's arrivals and departures (its schedule, its flight-number lists, its map boards), as browsers read them and as the monitor reads FR24's schedule itself | Eight days either side of now |
| `scores/YYYY-MM-DD.jsonl` | (1.1.0) Every flight central calculation followed to its landing: the aircraft, where it took off, where it really landed (and how that was known), every answer given for it (time, destination, chance, word, phase) and its track a point a minute. Training data from the very flights browsers look at | For good (gzipped after two days) |
| `learn/YYYY-MM-DD.json` | Learning rows: every blocked aircraft's completed airport-to-airport flights of that day | For good |
| `learn-crowd/YYYY-MM-DD.json` | Learning rows the browsers sent (flights each rebuilt itself), with the number of the report that brought each | For good |
| `waiting.json` | The flights not named yet: FR24 id, type, the positions known of it | 3 days after its last position |
| `ident.json` | FR24's callsign-less flights and the names given to them | Life of the flight (6 h after FR24 stops drawing it) |
| `names/YYYY-MM-DD.jsonl` | Every name given to an FR24 flight (live, found by a browser in a playback, or worked out later from its path): `[FR24 id, hex, reg, type, callsign, flags, named at]` and, for one worked out later, how (`track`, `reckon`); a withdrawn one again with no hex | For good. The last two weeks are also held in memory; an older day is read when a playback of it asks. |
| `tracks/YYYY-MM-DD.json.gz` | Every blocked aircraft's track that day, thinned to a point a minute in the air and one every five minutes on the ground (both points of every take-off and landing kept) | 730 days (`trackDays`; 90 before 1.2.4) |
| `fr24raw/YYYY-MM-DD.gzl`, `.idx` | (1.2.4) Every position the monitor gets from FR24, as it came, by FR24's id of the flight: each point of an FR24 trail it fetched, of its own FR24 scans (blocked flights and the flights FR24 shows without a route), and of the tracks browsers send of FR24 flights (FR24's trail and public ADS-B's of it, with airspeeds, wind and squawk). A point is `[t, lat, lon, alt, gs, trk, vr, sq, gnd, altGeom, ias, tas, hdg, mcp, fms, ws, wd]` (missing figures `null`). Written every 15 minutes and on stop, as one gzip member per write; the `.idx` file has a `<flight id> <offset> <length>` line for each flight in each member. Not written while the disk has less free than `worldFreeGb` | 730 days (`trackDays`) |
| `fr24raw/YYYY-MM-DD.fx`, `.hx` (and the same in `fr24scan`, `fr24apt`) | (1.4.4) A day's `.idx` and `.hex` packed once the day is over (an hour after midnight UTC, in the background, a day at a time, newest first): sorted tables of 16 and 20 bytes a line, searched in a few reads, so a flight's positions are found in milliseconds without reading the day's index (6 to 14 s per day before, the server standing still). A table records the length of the file it was packed from: a day written to after it was packed is read from its `.idx` until it is packed again. Removed with their days; safe to delete (packed again). | as their days |
| `fr24scan/YYYY-MM-DD.gzl`, `.idx` | (1.3.9) Every position of every flight FR24's scans see, as it came: the world scan's, the low scan's, those of the airports looked at and the cruise scan's. The same form as `fr24raw`, with FR24's source of each position (`src`: 0 ADS-B, 1 multilateration, 5 satellite ADS-C); FR24's estimated positions are not kept. Since 1.3.9 every store of this kind is written column by column (about 10 bytes a position, 25 before) | `fr24ScanDays` (365), less while the disk is short of room |
| `runways-known.json` | (1.2.4) The runway of each FR24 flight's take-off and landing worked out (`<flight id>:<1 landing, 0 take-off>` → runway) | 100,000 most recent |
| `learned.json` | The destination engine's tables learnt from the last 90 days of learning rows (`learnDays`), rebuilt every 6 hours and after each day's logs | Replaced on each rebuild |
| `owners.json` | Each looked-up aircraft's owner, operator, serial number, build year | For good; asked again after 60 days |
| `acdb/acdb.bin` | (1.1.1) The aircraft database: every aircraft's registration, type, model, serial number, build year, owner (a name - an owner's city at most, never a street or postcode) and operator, in gzipped blocks of 64 by address (about 21 MB) | Replaced whole by each week's build |
| `photos.json` | Pictures of blocked aircraft the browsers found: up to three per aircraft, addresses on JetPhotos' or Planespotters' own sites, with the photographer's credit | 120 days after a browser last asked for them; 30,000 aircraft at most. Written only when something new came |
| `state.json` | Blocked aircraft, watch records, pending day logs, areas, FR24 request headers | Running state |
| `installs.json` | The installs counted (see [Installs counter](#installs-counter)): per random id its first and last hello, version, kind, script manager, browser and system family, number of hellos, and up to 8 network hashes. No address. Also today's active ids and each past day's active people and installs. | 400 days after an id was last seen; 200,000 ids at most. Written at most once a minute and on stop. |
| `hello-salt` | The random 32-byte key the network hashes are made with (file mode 600). Delete it and every network hash starts afresh. | Made once |
| `admin-options.json` | The owner's options from the admin panel: notice, minimum version, counting, and `public` / `rate` while they override the startup settings | Until changed |

Day rebuilds give way to the live lists: while adsb.lol is paused or the LADD list is more than three polls old, the rebuild workers wait (up to 10 minutes at a time), so the live list stays fresh.

Flights of the last 90 days are held in memory as well. Older ones are read from disk when a board for those days is asked for.

**In memory only.** The newest public ADS-B report of each aircraft, its own or a browser's, is held for 2 minutes (15 for one on the ground). The places browsers look at are held for 3 days, rounded to a degree. For counting agreeing browsers, the addresses that reported a name or an owner are held for 30 minutes (live names) or 6 hours (playback names, owners). The admin panel's traffic page holds the last 2,000 requests: address, time and path, without the query on a public monitor (a `/hello` among them, never its body, so never linked to an install's id). Nothing of this is written to disk.

**FR24's track first.** (1.0.2) The positions FR24 draws of every flight the monitor has named go into that aircraft's track as they come - its whole trail since take-off too, once fetched - wherever ADS-B has nothing of it within two minutes. A name is held a quarter of an hour before its points go in, and they are taken out again if the name is withdrawn as wrong (`replaced`, `diverged`). Each day is built from that track and ADS-B together, so a take-off only FR24 saw (N162GB out of Lagos, 25 Oct, heard by ADS-B from Algeria on) is in the log. `/status` → `fr24.fr24Track` counts them.

**Recognised after a hole.** (1.0.2) When FR24 starts drawing a flight afresh under a new number, within half an hour of a named flight it stopped drawing and where that one would be by now (carried on along its track at its speed; height within reason; a type not unlike; not heard elsewhere on ADS-B; one candidate only), the name carries over (`handover` in `/status` → `fr24.matched`). The blocked aircraft themselves are kept for good (`state.json`).

**Worked out all the time.** (1.0.2) Every flight the monitor has named, in the air, is worked out by central calculation each round - LADD aircraft first, then the answer worked out longest ago - within its minute's allowance (`centralMsPerMin`). `/status` → `central.round`.

**Every route here, none in the browsers.** (1.1.0) The userscript has no tables and works nothing out: every route any browser shows is central calculation's answer, so every browser shows the same one. Central calculation runs on worker threads (`centralWorkers`), each with the userscript's route code and the tables. A flight is worked out every round when it is named here, shown in a browser in the last ten minutes, or drawn by FR24 with no destination (below). `POST /calc` waits for the flight's worker, a second at most. A destination a browser's user confirms comes with its report and is in the answer to every other browser ("confirmed in another browser") until the user takes it back. A route a browser of an older version worked out itself is never used. Without the monitor a browser shows no route and says why.

**FR24's flights with no destination.** (1.1.0) The world scan asks FR24 for each flight's route and aircraft address too (stepping down to the fields it accepts if FR24 refuses them). A flight in the air with a callsign or registration, an address and no destination is followed from the scans and worked out like any other: on the boards and in FR24's Most tracked list with the same answer for everyone.

**Fleets.** (1.1.0) The aircraft one owner has (2 to 15 of them, by the owners' lookups; trust companies and banks that only hold the registration left out) are a fleet. Where the others flew in the last 60 days, both ends of each flight, is evidence for each one's destination. It comes from the monitor's own logs, so it does not depend on which browser sent the flight.

**Live accuracy.** (1.1.0) Every answer central calculation gives is noted (one each five minutes, and every change of destination) and scored once the flight is down: by its own answer saying it landed, or by the monitor's log having it end at an airport (looked for after 45 minutes without word, given up after 8 hours). `/status` → `scores` has the last seven days: right per moment, per flight (its answer half an hour before landing), by kind of aircraft and by time to go. Each finished flight is kept in `scores/` with its track and every answer.

**Airport boards.** (1.1.0) FR24's own rows of every airport's arrivals and departures, seven days back and seven ahead, are kept here (`boards/`). Browsers send what they read from FR24 (`POST /boardrows`); the monitor reads FR24's airport schedule itself for every airport opened in the last day (`boards`). A browser opening a board gets all of it, and the monitor's own flights there, in one answer (`/board?rows=1`), then only what changed. The airport panel's movements per day count FR24's rows too, with the flights FR24 hides.

**Flights only FR24 sees.** A blocked flight FR24 draws that no public receiver hears (FR24's own receivers, satellites, multilateration) is logged too. Once FR24 has stopped drawing it for 15 minutes, or has had it on the ground for 15 minutes, its FR24 track is read by the same engine as an ADS-B trace. The trail is fetched as the aircraft lands. Only a flight that reads as a landing at an airport is kept. An ADS-B record of the same flight replaces it when one comes.

**Runways.** For each take-off and landing at an airport the monitor works out which runway was used. It looks at the end whose extended centreline the aircraft was on, going that way: down the final approach for a landing, climbing out from the threshold for a take-off. Every position near the field counts, weighed by how close to the centreline it was and how well its track agreed. It gives one clear answer or none, so parallel runways are told apart or left unsaid.

## Every aircraft in the world

(1.1.1) Once a week (`acdb.everyDays`) the monitor merges the open aircraft databases and registers into `STORE/acdb/acdb.bin`, and any aircraft's details come from it at once (`/owners`):

| Source | What it gives |
|---|---|
| [tar1090-db](https://github.com/wiedehopf/tar1090-db) | Every address seen worldwide: registration, type, description, build year, owner or operator |
| ADS-B Exchange's basic aircraft database | Registration, type, manufacturer and model, build year, owner or operator |
| OpenSky's aircraft database (its newest "complete" file) | Serial number, build date, owner, operator. It is months old, so it only fills what the others leave out, and only where its registration and type agree |
| Transport Canada's register (CCARCS) | Every C- aircraft: serial number, date built, owner, city and province |
| The FAA's register (ReleasableAircraft.zip) | Every N- aircraft: serial number, year built, owner, city and state |

The registers come last and stand over the databases. Names only: an owner's street, postcode or any other part of an address is never read in. Private persons' names stay withheld from the public as before (see [Public mode](#public-mode)).

The build runs in a worker thread of its own, so its memory (about 250 MB for a minute or two, capped at `acdb.heapMb`) is given back when it ends, and one that runs out of it or takes over `acdb.maxMin` ends alone. It starts only with `acdb.freeMb` free on the machine. The registers' zip files are written to disk while they are read and deleted after. A source that fails is noted in `/status` → `acdb.sources` and the rest are used; the old file serves until the new one is whole.

What the databases leave out is looked up aircraft by aircraft through the owners' lookups (registers, hexdb.io, adsbdb): first the aircraft browsers open, then each day every aircraft in the world log's newest day.

## API reference

All answers are JSON. On a public monitor every endpoint answers without the secret except `/stats` and `/admin/*` (`401`). `/badge` answers anyone, even on a private monitor. With the secret, `/status` and `/area` add the areas being polled, and `/owners` adds private owners' names. On a private monitor every request needs `X-Monitor-Token: <secret>`, or the answer is `401`. Above the rate limit the answer is `429` with `Retry-After: 30` (never for the owner).

| Endpoint | Answer |
|---|---|
| `GET /status` | What the monitor has and how its sources are doing: its version and commit (`ver`, `commit`), polls, failures, aircraft, blocked aircraft, flights, live list size, age of each list (`listAge`), adsb.lol requests in the last minute, day-log progress (`hist`), what each network's trace files answered (`nets`: files, no file, verification pages, refusals, failures), the daily archives read (`archive`: days, aircraft, the last day's figures, the last error), paused hosts, `tracks`, `playback` (names given from `/pbmatch`), `learned` (its version and days, `fromBrowsers`), `waiting` (flights not named yet, from playbacks and live; named later, by track or carried across a gap; tries), `shared` (routes and learned flights taken from browsers, refused; `destsDropped`, browsers' destinations dropped when the flight came no nearer), `backfillWaits` (times the day rebuilds waited for the live LADD list), `loop` (1.1.3: the main loop's lag over the last minute - `nowMs`, `maxMs`, `p95Ms`, `avgMs`, `over200`), `acdb` (1.1.1: the aircraft database - how many, when built, each source's count or error, `building`, lookups, `sweptDay` and `sweptQueued`: the world log's last day swept for aircraft to look up, and how many were queued) |
| `GET /live[?since=<ms>]` | `{ v, now, full, age: {ladd, mil, pia, hex}, ac: [...] }`: every LADD, military, PIA and blocked aircraft with a position in the last 5 minutes. Each entry is a readsb v2 row with `seen_pos` counted to `now`, plus `_from: [airportId, confidence]` and `_off` (take-off time) for a flight under way. With `since` (the `now` of the last answer, under a minute old) only the aircraft heard again since then; browsers ask every 5 s. |
| `GET /fr24ids[?since=<ms>]` | `{ v, now, full, scanOk, rows, pos, gone }`: every FR24 flight without a callsign the monitor has named. Each row is `[FR24 id, hex, reg, type, callsign, flags (1 LADD, 2 military, 4 PIA), how named, named at, origin id, origin confidence, destination id, its chance %, worked out at, lat, lon, alt, on ground, FR24 position time, estimated arrival, departure time, owner, operator, FR24 operator id, operator ICAO, whose route (0 the monitor's, 1 a browser's, 2 a destination confirmed in a browser), the destination's word when it is a browser's (`likely`, `confirmed`…), 1 when the origin is a browser's]`. A browser's origin is used for as long as the flight is named. Its destination is used until, an hour on, the flight has come no nearer to it; a confirmed one stays. With `since`, only rows that changed, `pos` (`[id, lat, lon, alt, on ground, time]`) for flights that only moved, and `gone` (ids withdrawn). `scanOk` says the monitor's own FR24 scan is working. |
| `POST /report` | A browser's report, up to 4 MB of JSON. It can contain:<br>• `hdr`: FR24's feed headers, sent only to a monitor of the user's own, never an authorization;<br>• `flights`: the callsign-less flights it sees;<br>• `ids`: `[id, hex, how]`, flights it named itself;<br>• `owners`: `[hex, {owner, operator…, regAnswered, regOwner}]`, owners it looked up itself;<br>• `pbIds`: `[id, hex, reg, type, callsign, flags, moment]`, names it found in a playback;<br>• `tel`: compact rows of its own polls of adsb.lol / adsb.fi;<br>• `routes`: `[id, hex, origin id, its word, destination id, its chance %, its word, ETA, departed]`, routes it worked out for flights named here (with the aircraft's log, its take-off seen, or a destination confirmed). Refused for another aircraft than the one named, or a destination behind the flight. Each end is taken on its own: an origin alone leaves the destination another browser sent. An end from the owner's browser stands 20 minutes, a confirmed destination stands, and for 20 minutes a destination is not replaced by another airport more than 10 points less sure; a departure from before the aircraft was last heard ahead of the hole the monitor's own track says the flight began after (the flight before's, under the same FR24 id) is dropped at the next round;<br>• `learn`: learning rows of flights it rebuilt itself. Taken when a row reads as a real flight and the monitor has no flight of that aircraft then.<br>The answer counts what was taken (`routes`, `learned`) and gives `learnNot` (the places in `learn` of the rows not taken) and `learnSeq` (the report's number). On a public monitor all of it is checked first: see [Public mode](#public-mode). |
| `GET /near?lat=&lon=&r=<km>` | Every aircraft heard within `r` km in the last two minutes, as readsb v2 rows with the padlocked figures. A place heard little of is looked up on adsb.fi first. |
| `GET /tel?hex=a,b,…[&lat=&lon=]` | The newest report of up to 100 aircraft. One with nothing fresh, given where FR24 draws it, is looked up there first. |
| `GET /rwy?f=<id>:<1\|0>,…[&ap=<FR24 airport id>&ts=<time>,…]` | (1.2.4) The runways of these FR24 flights' landings (`1`) and take-offs (`0`) worked out (FR24's airport flight history and a flight's page padlock them). With the airport, up to six more are worked out from the flight's FR24 positions kept here (`fr24raw`), around each one's time - older than FR24's week of tracks too. |
| `POST /rwyfit` | (1.2.4; browsers before 1.4.1) `{ ap, fid, landing, pts: [{ t, lat, lon, alt, gnd, trk, gs }] }` from a browser that read FR24's track of a flight near the airport: the runway named (`{ rwy }`, `''` when none fits) and kept for every browser. |
| `GET /rwyof?fid=<FR24 flight id>&hex=<address>&off=<airport id>,<time>&on=<airport id>,<time>` | (1.4.1) A flight's take-off and landing runways in one answer, `{ v: 1, off, on }`: by FR24's id (as logged, else worked out from the positions kept), else by the aircraft and its times - the blocked flights' log, then FR24's flights of the aircraft then. The player asks this; nothing is fitted in the browser. |
| `GET /fr24raw?f=<FR24 flight id>[&t=<time>]` | (1.2.4) A flight's FR24 positions as they came: `{ fid, m: { hex, reg, cs, type }, cols, p }`, read from the files of the day before `t` to two days after. Since 1.3.9 from `fr24raw`, `fr24scan` and `fr24apt` together, each second once (the report with more figures, those it lacks from the other). For a flight's KML and CSV, its playback and the boards' missing ends. |
| `GET /fr24ends?f=<FR24 flight id>[:<time>],…` | (1.4.1) FR24's flights' first and last positions kept, forty at once: `{ v: 1, list: { <fid>: { s, e, n, sp } } }`, each end `[t, lat, lon, alt, gs, gnd]`; (1.4.3) `n` the points kept, `sp: 1` when they are only the scans' few (the browser then sends FR24's whole track of it, and the monitor asks FR24's playback of it within its week). An aircraft's log page reads where each of its rows really began and ended, in one ask. |
| `POST /fr24track` | (1.4.3) `{ v: 1, fid, m: { hex, reg, cs, type, fn, from, to }, p: [[t, lat, lon, alt, gs, trk, gnd], …] }`: FR24's whole track of a flight as a browser read it (FR24's playback, its week). Kept only where it passes the monitor's own positions of that flight - two at least, four in five within 3 km of the track at their time - 120 an hour from one address at most. `{ ok, n }` or `{ ok: false, why }` (`unknown`: the monitor has nothing of the flight to check it with). |
| `GET /fnsched?fn=a,b,…[&from=&to=]` | (1.4.3) FR24's scheduled times of flight numbers' flights, kept a year (`fr24fn.cjs` `noteSched`, 40 numbers at most): `{ v: 1, list: [[fn, FR24 id, std, sta, from, to]] }` (times in seconds, airports by id). Taken from the boards' rows whose time is FR24's own schedule - its map boards, its airport schedules, the rows of FR24's own log pages browsers showed (`sx`, or FR24's own row's `scheduledTime`) - of flights with a flight number, by FR24's id; written once the flight is over (twelve hours after) to `fr24fn/<YYYY-MM>/S<b>.txt`. At start the boards kept on disk (their week) are gone through once. `/fr24fn` gives each flight its `std` and `sta` from them: by FR24's id, else its number's flight nearest its times (three hours at most) whose airports are not other than its own. The log rows older than FR24's week take theirs from here. |
| `GET /names?ids=a,b,…&t=<s>` | The names given to these FR24 flights, for a playback at moment `t`: rows `[id, hex, reg, type, callsign, flags, named at]` (up to 2,000 ids) |
| `GET /export/legs?day=YYYY-MM-DD` | That day's logged flights, under the ODbL (the licence named in the answer) |
| `GET /owners?hex=a,b,…` | Up to 500 aircraft's owners and operators: rows `[hex, reg, type, description, owner, owner's city, country, country ISO, serial number, build year, FR24 operator id, operator ICAO, operator name, looked up at, registers answered, owner withheld]`. (1.1.1) What its own lookups have not found is filled from the aircraft database (`looked up at` 0 for an aircraft only there); an aircraft missing its serial number, build year or owner is queued for a lookup. Only aircraft it knows are listed. |
| `GET /age?q=TYPE~SERIAL~OPERATOR;…` | (1.2.1) Up to 200 build years worked out (`monitor/ages.cjs`): rows `[year, 1 if an estimate, how]` or `null`. `/owners` rows with no year get the same, as fields 16 (estimate) and 17 (how). |
| `GET /wx/meta`, `/wx/t/<layer>/<version>/<z>/<x>/<y>.png`, `/wx/wafs/<file>`, `/wx/wind/<run>/<hour>/<hPa>`, `/wx/metars`, `/wx/airsigmet`, `/wx/isigmet`, `/wx/nat` | (1.2.1) FR24's weather layers built here (`monitor/wxmap.cjs`): the versions and runs in hand; cloud, precipitation and radar tiles; WAFS pictures; a GFS wind grid (u then v, signed bytes, m/s, 360 x 181, gzipped); the METAR file, AIRMETs/SIGMETs and the NAT tracks in FR24's form. Their own per-IP allowance (`wxRate`, 6,000 a minute); not in the request log. `MON_WXMAP=0` turns it off. (1.2.3) Cloud and precipitation tiles are served by the version asked for: the newest picture and, for 90 minutes after a new one, the one before. |
| `GET /airport?ap=<id>[&days=7][&hist=14]` | An FR24 airport's runways in full (`runway_info.json` rows), radio frequencies, and `usage` (`[runway, take-offs, landings]`; 1.3: the runway log's counts over the day files', the larger of each) of the last `days` (1–14), with `moves` and `withRunway` counts. (1.0.2) A day the monitor has counted (`STORE/apstats/`, every aircraft adsb.lol heard - see below) is taken from its counts, runways too where they were worked out; the rest (today, a day not built yet) from the flights it tracked. `allDays`: how many of the window's days were counted. `daily` (with `hist`, up to 31): `[day (UTC), take-offs, landings, 'all' \| 'live']` for each of the last `hist` days - `all` every aircraft heard, `live` the flights tracked here |
| `GET /apwx?ap=<id>` | (1.3) An airport's weather now, for one FR24 shows none for (no METAR sent from it): Open-Meteo's current conditions at the airport itself (kept 15 minutes an airport; at most 20 asked a minute, 1,500 a day) and a METAR written from them (`... AUTO ... RMK MODEL`) - `apwx.cjs`. `{ src: 'model', t, cond, tempC, dewC, rh, wdir, wkts, gust, hpa, visM, clouds, metar }` |
| `GET /oaap` | (1.3) Every OurAirports airport FR24 does not list, closed ones aside (some 63,000): `[id, code, ident, name, city, nearest FR24 airport id, lat, lon, ft, kind]`, gzipped - `oaap.cjs`. The ids are the route engine's; a code is never one of FR24's (1.3.1) `?have=<at>`: `{ same: true }` when the browser's list is this one. Rebuilt a slice at a time, a minute after start and whenever OurAirports' file changes (`oaRefresh`). |
| `GET /actypes` | (1.3.5) FR24's aircraft directory's families and types, from the aircraft database: `{ v, at, families: [{ code, name, slug, count, types: [{ code, name, slug, count }] }] }`, gzipped. Bombardier Global, Gulfstream, Dassault Falcon, Cessna Citation and the other lines FR24 keeps as families; any other type with its maker's. The browser adds only what FR24 does not list. Built again with the aircraft database, weekly, in a loop of its own: looked at every 10 minutes, built once 160 MB is free (1.3.6; 1.3.5 waited for the database's next round, six hours after a restart) - `actypes.cjs`. |
| `GET /actype?type=<code>\|family=<code>[&page=<n>][&per=<n>]` | (1.3.5) A page of a type's aircraft (`type=GL5T`), or of a family's, its types together (`family=GLOBAL`): `{ code, total, averageAge, page, lastPage, perPage, rows }`. Each row is `[registration, serial number, year built, owner or operator, ICAO address]`, a family's with its type after. Rows are in production order: serial numbers compared as numbers, so "987" comes before "9127". 50 a page by default. (1.3.7) `regs=<reg>,<reg>...` (200 at most): only those registrations' rows, all at once - `{ code, total, rows }` - for a page of FR24's own production list, its padlocked first flights. |
| `GET /wx/pacots` | (1.3) The Pacific's organised tracks in FR24's tracks form (`PAC-<track>`), from the day's TDMs of KZAK, RJJJ and PAZA: (1.3.7) FAA PilotWeb's Pacific tracks page first, then the FAA's NOTAM Search (it refuses many servers in data centres), then its DINS page; every 30 minutes at most (`wxmap.cjs pacParse`). Why each source failed: `/status` `wxmap.pac`. With none here, the browser asks the FAA itself through the userscript. |
| `POST /calc` | (1.0.1) Central calculation (above). JSON, up to 4 MB: `{ flights: [ … ], ids: [FR24 flight ids] }`. Each of `flights` is what a browser sees of one flight it shows: `{ id, hex, kind: 'live' (blocked) or 'pub' (an ordinary flight FR24 has no route for), ac: { reg, type, cs, cat, mil, ladd, pia, country }, pos, trail: { full, pts, cut, gapFrom, gapInfo }, plan, st: { maxAlt, landedAt }, lastLeg, rested, fleet, today, wx, closed }` - its track whole once (`full`), then the points after the last sent. The fields of a point are only those the engine reads; anything else is dropped. The answer: `{ v: 1, on, routes: { id: { at, age, r } }, full: [ids] }` - `r` the route as the userscript's route code gives it, worked out again when there is more to go on and its last is over 15 s old; `full`, the flights whose whole track is wanted (a part sent of a track not held here). A flight the monitor named itself is worked out from its own track when no browser has sent one. Flights are kept 30 minutes after the last thing sent of them. |
| `POST /pbmatch` | Names for a playback at moment `t`, from where the monitor heard each blocked aircraft at that moment. Body `{ t, f: [[FR24 id, lat, lon, alt ft, ICAO type, on ground 0/1], ...] }` (up to 1,500 flights). Answer `{ v, t, list }`, rows `[id, hex, reg, type, callsign, flags, how ('live' if named live, 'track' if matched by its track, 'reckon' if carried across a hole in it), its flight]`. A flight is named from its track only when exactly one kept aircraft of a fitting type was within a few miles and that aircraft fits no other flight. One not named stays on the waiting list: each moment asked about adds to its path, which is tried against the tracks as they grow; a name found later is in the answer to the next ask. |
| `GET /learned[?have=<ver>]` | (Asked only by versions before 1.1.0: from 1.1.0 the browsers learn nothing themselves.) The engine's tables learnt from the last 90 days (its own flights and the browsers'), as table operations the browser applies on its next page load, with `builtSeq` (the number of the last browser report it has). `{ v, ver, same: true }` when `have` is current; `{ v, ver: '', none: true }` before the first build. |
| `GET /learn?from=YYYY-MM-DD` | Learning rows of the finished days after `from` (two weeks at most, not today), for the browsers' destination engine |
| `GET /hist?hex=a,b,…[&since=YYYY-MM-DD]` | Up to 20 aircraft's finished days in the userscript's flight-log format: `{ hv, list: [{ hex, days: {'YYYY/MM/DD': flights}, legs: [...], part: ['YYYY/MM/DD', …], lo: ['YYYY/MM/DD', …] }] }`. `lo`: the days built from adsb.lol's archive alone, and the archive days the aircraft is not in (served as `0`). Each day is built from both networks, merged: adsb.lol's file (the last 40 days, what it keeps) and airplanes.live's (every day). `0` flights means watched all day and not heard flying, or every network asked answered with no file of that day. A day built while one network refused is listed in `part`: a browser looking at the aircraft reads it again with both. Days still pending or not known are left out. (1.0.1) The flights of the monitor's live log that a served day has nothing of are served with it (`src: 'live'`, counted in the day): N811MK's Trenton - Valencia of 15 Oct was heard live and is in no adsb.lol file. For the first five aircraft asked about, the finished days of the last 365 (the browsers' whole log; 220 before 1.4.3) it has no complete answer for are queued to be built (once every 12 hours per aircraft), so the next browser gets them at once. `hv` 8 (1.0.1: the live flights above; the logs kept on disk by 7 are read as they are, browsers rebuild theirs once). (1.0.1) Any aircraft, not only blocked ones: a day of adsb.lol's archive the aircraft's own log here has not is served from the day's index and the world log - not in the index: no flights; in it: its flights from the world log (`src: 'world'`). Both are in `lo`. A day neither has is left out (the browser reads it as before). `since`: from that day on only (browsers send the oldest day they want); without it, the days the archive covers. At most 1.5 s of such lookups per answer; the rest is left out. (1.0.2) `blk`: `2` the monitor holds the aircraft as blocked and FR24 has been seen hiding it (or it is on the FAA's list now), `1` held as blocked otherwise, `0` not held - a browser that FR24 lists no flights of the aircraft to takes it as blocked on this. `fr`: `{ 'YYYY/MM/DD': built at (s) }`, the days built with five minutes and more of positions heard here that the networks' files have not (FR24's track of the flight among them): browsers keep the monitor's build of such a day, and take it over one they read before. |
| `GET /trace?hex=a` | One aircraft's positions heard here over the last 26 hours (its kept track - a point a minute in the air - and the flight now in full), in adsb.lol's `trace_full` format (`timestamp` 0, absolute times). `404` when nothing was heard. The userscript reads it as today's file when adsb.lol and airplanes.live show the browser a verification page. |
| `GET /atrace?hex=a&day=YYYY-MM-DD` | (1.0) Any aircraft's file of a past day, as adsb.lol published it in that day's archive: fetched alone from GitHub (a byte range of the part it is in, found in the day's index), gzipped JSON sent as such. `404` `{"none":1}`: not in that day's archive (adsb.lol heard nothing of it). `404` `{"none":1,"unpub":1}`: a day adsb.lol never published (1.0.1). `409`: no index of that day here yet (the browser asks adsb.lol's site). Its own allowance, `atraceRate` (1,200 a minute per address); four GitHub fetches at a time. Browsers read every past day of a log from here, so the sites' verification pages stand in front of none of them. |
| `GET /datalink?reg=A,B,…` | (1.0) Up to 50 registrations: the routes each sent or was sent over its datalink in the last 36 hours, from adsb.lol's open ACARS / VDL2 / HFDL data (`datalink.cjs`): `{ list: [{ reg, routes: [{ o, d, t, first, kinds, std?, cs? }] }] }`. ICAO codes; `kinds` says which messages named it (`fpn` flight plan uplinked, `pos` position reports, `fpl` / `filed` / `alert` flight plan, `pdc` departure clearance, `eta`, `rep`; (1.3.1) `rpt` reports with a position, `oooi` out / off, `dcl` departure clearance by datalink, `ocl` oceanic clearance, `dq` descent winds, `atis` arrival information; (1.3.8) `gate` load sheet, final weights or delay at the gate before the flight, `atn` the flight plan the avionics gave air traffic control (an ATN logon or a CPDLC route clearance), `csdb` the route usually flown under its callsign). (1.3.1) `o` is `''` where the message names only the destination; `at` `[lat, lon]` and `eta` (HHMM) where it says them. Airframes.io's messages are in the same list. (1.3.1) Central calculation also has the destinations given by aircraft's VDL2 radios (kind `xid`), kept by 24-bit address rather than registration; `/status` `datalink.byAddress` counts those aircraft. |
| `GET /surge` | (1.0) The fields busier, or quieter, with blocked aircraft these last three days than over the four weeks before: `{ v: 1, day, list: [[airportId, log ratio]] }`, from the learning rows (military aircraft left out), worked out again every hour. |
| `GET /photos?hex=a,b,…` | Up to 50 blocked aircraft's pictures that browsers found: `{ list: [{ hex, photos: [{ link, credit, large, medium, thumb, source }], at }] }`. Browsers send them with `POST /report` (`photos: [[hex, [photo, …]], …]`); only JetPhotos' and Planespotters' own addresses are taken, three per aircraft, and a stranger's browser is held to `photosPerHour` (300). |
| `GET /legs?hex=a[,b…]` | Aircraft's flights kept here (90 days), joined and chained as logs show them |
| `GET /board?ap=<id>[&from=&to=][&rows=1&since=<s>]` | Flights at an FR24 airport id, three days back by default. Any range can be asked for: days older than 90 are read from the log on disk. (1.1.0) With `rows=1`: also `rows`, FR24's own rows of the board kept here (changed after `since` when given), and `fr24At`, when the monitor last read FR24's schedule of it. Answers over 32 KB are gzipped. |
| `POST /boardrows` | (1.1.0) FR24's board rows a browser read: `{ list: [{ ap, kind: 'arrivals' or 'departures', rows: [...] }] }` (40 boards at most), rows in the userscript's board-row form, FR24's data only. Anyone's browser: 60,000 rows an hour. Answer `{ v, taken }`. |
| `GET /flights?cs=<callsign>` | Every flight under a callsign, newest first (200 max). (1.0.1) Each aircraft's whole log as its log page has it: the days rebuilt from adsb.lol's archive and the live log's flights, stitched and chained - a flight cut at midnight or by a hole in coverage is one flight. |
| `GET /parked?ap=<id>&type=<icao type>` | Aircraft of that type whose last flight in 14 days ended at that airport |
| `GET /last` | Where each blocked jet (and each other business jet cruising) was last heard in 14 hours, used for ocean identification |
| `GET /ladd` | The LADD list as last polled (kept for older userscript versions) |
| `GET /seed?hex=a,b[&front=1]` | Tell the monitor about blocked aircraft the userscript identified. They are tracked from then on and their last three days are rebuilt. On a public monitor, other people's browsers add at most `seedPerHour` new aircraft an hour each. |
| `GET /area?lat=&lon=` | A place the userscript is looking at. Its traffic is polled too, for three days. On a public monitor, other people's browsers add at most `areaPerHour` new places an hour each. |
| `POST /hello` | One install saying it is there (see [Installs counter](#installs-counter)). Body, at most 4 KB of JSON, exactly these fields: `{ id: 32 lowercase hex characters, ver: "x.y.z", kind: "ext" \| "us", handler: up to 24 printable characters, browser: "chrome" \| "edge" \| "brave" \| "opera" \| "firefox" \| "safari" \| "other", os: "windows" \| "mac" \| "linux" \| "android" \| "ios" \| "other" }`. Anything else is `400` (over 4 KB: `413`). Answer: `{ ok: 1, latest: newest version or "", notice: the owner's notice or "", minVer: the oldest version it should run or "" }`. Like `/report`: no secret needed on a public monitor, held to the same rate. Browsers send it at most every 12 hours and when their version changes. With counting off it is answered and nothing is kept. |
| `GET /badge` | A [shields.io endpoint](https://shields.io/badges/endpoint-badge) badge: `{ schemaVersion: 1, label: "users", message: "<people counted>", color: "1f6feb" }`, worked out every 10 minutes, with `Access-Control-Allow-Origin: *` (this answer only). No secret, even on a private monitor. Use it as `https://img.shields.io/endpoint?url=https://<your host>/badge`. |
| `GET /stats` | The admin panel's numbers: memory, load, requests per endpoint and per client, recent requests; `installs` (people, installs, active in the last 1 / 7 / 30 days, outdated), `versions` (`monitor`, `latest`, `monitorBehind`, GitHub's last answer), `disk` (the store's size and files, the disk's free space), `options`. Only with the secret. |
| `GET /dash` | The admin panel. It contains no data and asks for the secret in the browser. |
| `GET /admin/installs` | Owner only. Everything counted: `installs`, `people`, `active` (`d1`, `d7`, `d30`: people and installs), `newPerDay` (60 days of `[day, new installs]`), `activePerDay` (60 days of `[day, people, installs]`, `null` before counting began), `by` (`ver`, `kind`, `browser`, `os`, `handler`: `[value, installs]` over the last 30 days), `outdated` (`installs` running older than `latest`, `of`), `counting`, `versions`, `disk`, and `recent`: the 500 installs seen last, each `{ id: its first 8 characters, ver, kind, handler, browser, os, first, last, n: hellos, cluster: its person's number, size: that person's installs }`. Never an address or a network hash. |
| `GET /admin/options` | Owner only. `{ notice, minVer, counting, public, rate, startup: { public, rate }, overridden: { public, rate } }`: the options as they are now, and the startup settings `public` and `rate` override. |
| `POST /admin/options` | Owner only. JSON, at most 64 KB, any of `notice` (up to 500 characters), `minVer` (`""` or `x.y.z`), `counting` (`true` / `false`), `public` (`true` / `false`, `null`: back to the startup setting), `rate` (a whole number 0–10000, `0` no limit, `null`: back to the startup setting). Checked whole: a wrong value or an unknown option is `400` with `err`, and nothing changes. Taken at once and kept in `<store>/admin-options.json`, so it lasts across restarts. Answer: `{ ok: true, ...the options as now }`. |
| `GET /admin/log[?n=80]` | Owner only (the secret; never on a monitor without one). The latest log lines (300 kept in memory, the secret blanked out), the last update's output (`deploy`) and which controls work here (`controls`: `update`, `restart`). |
| `POST /admin/update` | Owner only. Runs `deploy.sh` as a unit of its own (`sudo -n systemd-run`), so restarting the service does not stop it; its output goes to `<store>/deploy-last.log`. Only on a git checkout run by systemd; one at a time. |
| `POST /admin/restart` | Owner only. Saves everything and exits, and systemd starts it again. Only under systemd. |
| `POST /admin/reset-logs` | Owner only. Deletes every saved flight log (the files of `hist/`); what the monitor learned (`learn/`, `learn-crowd/`), its tracks and its names are kept. The logs are built again from both networks as aircraft are looked at. The same deletion is done once, on the first start of each version that asks for it (`hist-reset.txt` in the store says which). |

## Public mode

A public monitor answers every copy of the script, so its owner is not the only one sending it reports. What a stranger's browser sends is used only when it can be trusted:

- **Names** (`ids`). A name the monitor can check against its own ADS-B data is taken from one browser, but only if that aircraft was heard within 15 km and 3,000 ft of where FR24 draws the flight. If its own data says otherwise, the name is refused, however many browsers send it. A name it cannot check is taken when two different browsers send it, and no other aircraft has as many for that flight.
- **Playback names** (`pbIds`). Taken from one browser when the monitor's own log has that aircraft in the air at that moment, otherwise when two agree. Kept for good with the day of the flight.
- **Owners** (`owners`). Taken when two browsers send the very same findings.
- **ADS-B reports** (`tel`). Only physically possible values and a fresh position time. Never over the monitor's own report of the last minute, and never far from where the monitor itself last heard the aircraft. Served for two minutes.
- **FR24 positions** (`flights`). Never over a flight the monitor's own scan has.
- **FR24's feed headers** (`hdr`). Taken only from the owner, or while the monitor's own FR24 scan is not working; only printable, header-like values. Browsers send them only to a monitor of their own.
- **Routes** (`routes`). Only for a flight the monitor names, for that same aircraft, between airports it knows, and never to a destination behind the flight. Each end is taken on its own. An end from the owner's browser stands for 20 minutes, a destination confirmed in a browser stands over guesses, and a destination is not replaced within 20 minutes by another airport more than 10 points less sure. At most `routesPerHour` an hour from one address.
- **Learned flights** (`learn`). Only rows that read as a real flight: two different airports it knows, eight minutes to 20 hours, no faster than a jet, within the days it learns from, plain codes. Not when the monitor has a flight of that aircraft at that time itself (its own is used). At most `learnPerHour` an hour from one address.

What it gives out is limited too:

- private owners' names and towns are withheld (only organisations are named);
- the areas being polled and the admin panel's numbers (and the installs counted) are for the owner only;
- the flights it logs are offered under the ODbL at `/export/legs`.

[PRIVACY.md](../PRIVACY.md) lists what it receives from browsers and how long it keeps it.

## Installs counter

The monitor counts how many people use the script, anonymously, with `POST /hello` (`monitor/installs.cjs`).

**What a browser sends.** Each copy of the script or extension makes up a random id once (32 hex characters) and keeps it in that browser only. It sends that id with its version, its kind (`ext` extension or `us` userscript), the script manager running it, and the browser and operating-system family. Nothing else: nothing about flights, aircraft, the map, or what it looked at. It sends this at most every 12 hours and when its version changes.

**What the monitor keeps.** Per id: when it was first and last seen, those fields as last sent, how many hellos, and up to 8 network hashes (newest first). A network hash is the first 16 hex characters of an HMAC-SHA256 of the client's address, keyed with a random 32-byte salt made once on the server (`<store>/hello-salt`, mode 600). An IPv4 address is hashed whole; an IPv6 address by its first 64 bits, the part a home or phone keeps while the rest changes daily. **The address itself is never kept or logged for installs.** An id is dropped 400 days after it was last seen, and at most 200,000 are kept. The admin panel only ever shows the first 8 characters of an id, never a hash.

**No double counting.**

- **Installs** are distinct ids. The same id sending again is the same install.
- **People** are installs joined by any network they share (union-find). A reinstall (a new id from the same network) counts once, and so does one id seen from home and from work. Two ids that never shared a network are two people.
- Also counted: people and installs active in the last 1, 7 and 30 days; new installs per day; active people per day (from the day counting began); installs by version, kind, browser, system and script manager; and how many run a version older than the newest.

**The newest version.** `latest` is the `version` in the repository's `package.json` on GitHub (`main`). It is read at start and every hour, with a 15-second timeout. While GitHub cannot be read, the last version read is used, or else the monitor's own.

**Switching counting off.** In the admin panel, **Options → Count installs**, or `POST /admin/options {"counting": false}`. `/hello` is still answered (with the notice and versions) but nothing new is kept. What was already counted stays until it ages out. To forget it all, stop the service and delete `<store>/installs.json` (and `hello-salt` for new network hashes). A private monitor (`MON_PUBLIC=0`) refuses `/hello` without the secret, so nothing is counted from other people's browsers.

## Airport and runway data

`monitor/data/` is part of the repository: what a new monitor starts from. Once it runs, the monitor keeps newer copies of OurAirports' files in its store and uses those (`oaRefresh` above). `runways.json`, `runway_len.json`, `runway_info.json` (1.3.2: every airport's runways, not FR24's airports alone), `freqs.json`, `pads.json` (1.3.4: heliports' helipads) and `oa_airports.csv` are built from [OurAirports](https://ourairports.com) (public domain) by:

```bash
node monitor/mkdata.cjs              # downloads OurAirports' airports.csv, runways.csv and airport-frequencies.csv
node monitor/mkdata.cjs <folder>     # or from copies already downloaded
```

- `runways.json`: every end of every open runway of 1,200 ft or more (position, true heading), for the route engine.
- `runway_len.json`: each airport's longest runway (length, paved, lit, width), for the route engine.
- `runway_info.json`: every runway of FR24's airports in full. That is both idents, length, width, surface, lighting, closed, and for each end its elevation, true heading, displaced threshold and position.
- `freqs.json`: FR24's airports' radio frequencies.

Rebuild them now and then (OurAirports changes daily), run the tests, and commit the result.

## Server setup (Oracle Cloud)

The reference deployment is an Oracle Cloud "Always Free" `VM.Standard.E2.1.Micro` (1 GB RAM plus a 2 GB swap file, Ubuntu 24.04, Node 18). Caddy provides HTTPS at an `sslip.io` hostname. Any small Linux server works the same way.

**1. Service.** A systemd unit `fr24-monitor.service` with `User=ubuntu`, `Restart=always` and the environment (`MON_TOKEN`, `MON_RATE`, `MON_STORE`). The secret stays in this unit, which is not part of the repository.

**2. HTTPS.** `/etc/caddy/Caddyfile`:

```
your-host.example {
    encode zstd gzip
    log
    reverse_proxy 127.0.0.1:47524
}
```

**3. Code from git.** On the server, create a read-only deploy key and add its `.pub` as a deploy key on the repository (leave write access off):

```bash
ssh-keygen -t ed25519 -f ~/.ssh/fr24_deploy -N "" -C server-fr24 && cat ~/.ssh/fr24_deploy.pub
printf 'Host github-fr24\n  HostName github.com\n  User git\n  IdentityFile ~/.ssh/fr24_deploy\n  IdentitiesOnly yes\n' >> ~/.ssh/config
git clone -b <branch> git@github-fr24:<owner>/fr24-ladd-unblocker.git ~/fr24-ladd
```

**4. Run the service from the checkout:**

```bash
bash ~/fr24-ladd/monitor/vm-setup.sh
```

This writes the systemd drop-in `fr24-monitor.service.d/checkout.conf`, which sets:

- the working directory and program to the checkout;
- `MON_DATA` to the checkout's `monitor/data`;
- a 700 MB heap limit;
- `SIGTERM` with 30 s to save on stop.

It then restarts the service and checks that it answers. If it doesn't, the old setup is put back. Finally it adds `encode zstd gzip` to Caddy (checked with `caddy validate`, restored if rejected).

**5. Optional keys: ADS-B Exchange backup, OpenSky API client.** Keep them out of the unit, in a root-only file. For OpenSky, copy the `credentials.json` its account page gives to `/tmp/opensky.json` on the server; the second command below stores it without printing it. Then delete both copies of the file:

```bash
sudo install -d -m 700 /etc/fr24-monitor && sudo mkdir -p /etc/systemd/system/fr24-monitor.service.d && printf '[Service]\nEnvironmentFile=-/etc/fr24-monitor/secrets.env\n' | sudo tee /etc/systemd/system/fr24-monitor.service.d/secrets.conf >/dev/null && sudo systemctl daemon-reload
L=$(node -e 'const j=require("/tmp/opensky.json");console.log("MON_OPENSKY_CLIENT_ID="+(j.clientId||j.client_id)+"\nMON_OPENSKY_CLIENT_SECRET="+(j.clientSecret||j.client_secret))') && printf '%s\n' "$L" | sudo tee -a /etc/fr24-monitor/secrets.env >/dev/null && sudo chmod 600 /etc/fr24-monitor/secrets.env && shred -u /tmp/opensky.json && unset L
```

The same for the ADS-B Exchange key (`MON_ADSBX_KEY`), or in a file of its own:

```bash
sudo install -m 600 /dev/null /etc/fr24-monitor.env && sudo nano /etc/fr24-monitor.env    # add: MON_ADSBX_KEY=your-key
printf '[Service]\nEnvironmentFile=/etc/fr24-monitor.env\n' | sudo tee /etc/systemd/system/fr24-monitor.service.d/adsbx.conf && sudo systemctl daemon-reload && sudo systemctl restart fr24-monitor
```

## Updating

```bash
bash ~/fr24-ladd/monitor/deploy.sh             # newest commit of the branch checked out
bash ~/fr24-ladd/monitor/deploy.sh --restart   # restart and check even with nothing new
```

`deploy.sh` does the following, in order:

1. Refuses to touch a checkout with files edited by hand.
2. Fast-forwards to the branch's newest commit.
3. Checks that the monitor's files parse (`node --check`).
4. Restarts the service.
5. Waits up to 4 minutes for `/status` to answer, using the secret read from the service's own settings (never printed).
6. If the new version does not answer, shows the last log lines, resets to the previous commit and restarts that.

## Moving another monitor's data in

`merge-store.cjs` merges another monitor's store (for example one that ran on a home PC) into this one's, without losing what either gathered:

```bash
node monitor/merge-store.cjs <other store> <this store> --dry-run   # counts only
sudo systemctl stop fr24-monitor
node monitor/merge-store.cjs <other store> <this store>
sudo systemctl start fr24-monitor
```

- **Flights:** a flight both monitors heard is kept once, choosing the more complete copy (both ends, landed, the longer).
- **Blocked aircraft:** combined, with the earliest "known since" and the latest "last heard".
- **Running state:** this monitor's own (last run, areas, watch records, pending day logs) is kept as it was.
- **Safety:** a copy of the store as it was is written next to it first (`store-before-merge-<time>`). The merge refuses to run while the monitor's port answers.

## Admin panel

Open `https://<your host>/dash` and enter the secret once. It is kept in that browser on that device (`localStorage`) until you click **Sign out**, and every page uses it. A wrong secret goes back to the sign-in. The page is one self-contained file (`monitor/dash.html`) with no data, scripts or fonts from elsewhere. It follows the system's light or dark mode and works at phone width. Its pages:

- **Overview** (`#overview`, every 5 s). Headline cards: people, installs, active today, the share of installs running an outdated version, the monitor's version against the newest (marked when behind), and the store's size on disk. The controls: **Update monitor** (`POST /admin/update`) and **Restart** (`POST /admin/restart`), each asking first, offered only where they work. Then the cards:
  - **Polling:** each list's age, the backups used, adsb.lol requests in the last minute, paused hosts, areas.
  - **FR24:** world scans, the headers in use, pauses and errors, callsign-less flights, names given and how, withdrawn names, area lookups, trails, destinations worked out, flights logged from FR24 only, owners known and still to look up.
  - **Data:** aircraft in view, blocked aircraft, flights kept, live list size, day logs rebuilt / pending / left to the browser.
  - **Server:** memory, heap, free memory, load, uptime, the store on disk and the disk's free space, public or private, the rate.
  - **Requests:** totals and `401`/`429`/`5xx` counts.
- **Users** (`#users`, every 30 s). People, and people active in the last day, 7 and 30 days; a bar chart of new installs per day and a line of active people per day, 60 days each (hover or tap a day for its figures); breakdowns by version (outdated ones marked), kind, browser, system and script manager; the 500 installs seen last, each with its person's number.
- **Traffic** (`#traffic`, every 5 s). Requests per endpoint, per client, and the last 80 requests. The panel's own requests are left out.
- **Logs** (`#logs`). The latest 300 log lines and the output of the last update, refreshed every 5 s while the box is ticked.
- **Options** (`#options`). The notice sent to every copy of the script, the minimum version, counting installs on or off, public or private, and the requests per minute per address. Public and rate can be left at the startup settings (`MON_PUBLIC`, `MON_RATE`, `monitor.json`) or overridden. Saved at once, kept across restarts. The page also shows the address of the users badge for a README.

## Console and files (dashboard)

(1.1.3) Two pages of the dashboard (`/dash`), with the secret only. A monitor with no secret has neither.

- **Console.** It runs the monitor's own commands, never a shell. `help` lists them, and PowerShell's names work too (`Get-ChildItem`, `Get-Content`, `Get-Process`...). Each line typed is logged. `POST /admin/cmd {"line": "..."}` answers `{ out, err, clear }`.
  - `profile [seconds]` samples the monitor's CPU for 5-120 s. It prints the busiest functions, by their own time and with what they call, and keeps the whole profile in `store/profiles/` (open it in Chrome DevTools > Performance).
  - `lag` shows the main loop's lag over the last minute. Every request waits behind it.
- **Files.** The store and data folders, read-only. `GET /admin/files?path=store/...` gives a folder's entries (`[name, folder, size, modified]`) or a file's start:
  - gzipped files are unpacked;
  - JSON is laid out;
  - binary files are shown as hex;
  - 256 KB at most.
  - `GET /admin/download?path=...` sends a file whole.
  - Nothing outside the two folders is read: no `..`, and no link out of them.

## Operations and troubleshooting

The LADD Unblock window on FR24's bottom bar shows the monitor's figures (**Monitor**), and, with the owner's secret saved under **Data sources**, does the everyday operations without a terminal: **Update monitor** (what `deploy.sh` does), **Restart**, and **Log** (the latest log lines and how the last update went). Update needs the service user to have passwordless `sudo`, as `deploy.sh` already does.


| Check | Command (on the server) |
|---|---|
| Is it running? | `systemctl status fr24-monitor` |
| Recent log | `sudo journalctl -u fr24-monitor -n 50 --no-pager` (a status line every 10 minutes) |
| Status without printing the secret | `curl -s -H "X-Monitor-Token: $(sudo systemctl show fr24-monitor -p Environment --value \| tr ' ' '\n' \| sed -n 's/^MON_TOKEN=//p')" http://127.0.0.1:47524/status` |

| Symptom | Meaning / action |
|---|---|
| `"paused": {"api.adsb.lol": N}` | adsb.lol answered `429`, and the monitor waits N seconds. Occasional pauses are normal. If they repeat every few minutes, lower `apiPerMin` in `monitor.json`. |
| `listAge.ladd` above 90 | Browsers fall back to their own lists until it recovers. Check `lastErr` and the log. |
| `hist.queue` large after midnight | Normal: yesterday's flights are rebuilt from 03:00 UTC, three at a time. |
| `hist.fails` growing | Days whose trace never appeared. Those days are read by the browser instead, so no data is lost. |
| Service restarting in a loop | `journalctl` shows why. `deploy.sh` already rolls back a version that does not start. |
| `fr24.paused` above 0, `lastErr` HTTP 403/429 or grpc 7/8/14/16 | FR24 refused the server's requests. The monitor waits 10 minutes, doubling up to 2 hours. Browsers notice that `scanOk` is false and run their own world scan meanwhile. A browser's report with fresh headers ends a 401/403 pause. |
| `fr24.headersFrom` is `default` | No browser has reported FR24's headers yet. Open FR24 once with the extension or userscript and the monitor connected. |
| `acdb.err` says "not kept", or a source in `acdb.sources` has `err` | (1.1.1) That source refused or failed this week; the others were used and the last good file still serves. Fewer than 1,000 aircraft in all: nothing replaced. "out of memory": raise `acdb.heapMb`; "under 300 MB of memory free" in the log: tried again in 6 hours. |
| `owners.paused` lists a host | That register or database refused or rate-limited. It is left alone 10 minutes (`429`) or an hour (`401`/`403`); its aircraft are asked again later. |
