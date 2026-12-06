# Architecture

This document explains how the FR24 LADD Unblocker is put together, how data flows through it, and why it is designed the way it is.

- [1. Goals and constraints](#1-goals-and-constraints)
- [2. Components](#2-components)
- [3. The userscript](#3-the-userscript)
- [4. The monitor](#4-the-monitor)
- [5. Data flows](#5-data-flows)
- [6. Design decisions](#6-design-decisions)
- [7. Failure modes and fallbacks](#7-failure-modes-and-fallbacks)

---

## 1. Goals and constraints

| Goal | Consequence for the design |
|---|---|
| Blocked and N/A aircraft should look **native** in FR24 | Data is written into FR24's own feed and API answers before FR24 renders them. No overlays. |
| **No anonymous blocked flight anywhere**, over an ocean or a desert included, from the moment FR24 opens | The server scans FR24's whole map and names every callsign-less flight it draws, all the time. A browser takes the whole table on connect and gets the changes every 20 s. |
| **Responsiveness first**: the map must never stutter | All background work runs in short idle slices and pauses while the map is dragged or zoomed. Heavy jobs are moved to the server. |
| Predictions must be **honest and explainable** | No black-box model: weighted evidence terms with reasons. "Confirmed" only on a runway's final approach (99.8% on held-out data), otherwise at most 99%. |
| Never override FR24's own data | FR24's filed routes and airports always win. The script only fills what FR24 leaves empty. |
| Be **gentle** with free community networks | One centralised poller with a hard rate cap. Browsers stop polling lists once the monitor answers. Approval-gated APIs are not used. |
| Run for free | The monitor fits a 1 GB "Always Free" cloud VM and has no dependencies beyond Node.js. |

## 2. Components

```mermaid
flowchart TB
  subgraph browser["Browser tab (flightradar24.com)"]
    direction TB
    page["page.js<br/>page-world interceptor"]
    core["01-core<br/>store · HTTP lanes · monitor client"]
    res["02-resolver<br/>identification"]
    data["03-data<br/>airports · flight logs · registers"]
    routes["04-routes<br/>routes · recent flights"]
    ui["05/06-*<br/>strip · boards · log pages · playback · tools"]
    boot["07-boot<br/>start-up · message routing"]
    eng["engine.js<br/>route engine"]
    reg["registry.js<br/>aircraft registers"]
  end
  subgraph server["Server"]
    mon["monitor.cjs<br/>polling · flights · API"]
    fr["fr24.cjs · ident.cjs · dest.cjs<br/>FR24 scan · names · rough destinations"]
    own["owners.cjs · airport.cjs<br/>owners · runways"]
    eng2["engine.js · registry.js (same files)"]
    store[("store/<br/>legs-YYYY-MM-DD.json (for good)<br/>hist/ · learn/ · ident.json · owners.json · state.json")]
  end
  page <-- "window.postMessage" --> boot
  res --> eng
  routes --> eng
  core -- "HTTPS (shared: no secret)" --> mon
  mon --> fr
  mon --> own
  mon --> eng2
  mon <--> store
```

| Path | Role |
|---|---|
| `src/header.js` | Userscript header: version, permitted hosts (`@connect`), grants |
| `src/page.js` | Runs in FR24's page context. Patches `XMLHttpRequest` (FR24's gRPC-web feed) and `fetch` (its JSON APIs), and hooks FR24's Vue/Pinia stores |
| `src/engine.js` | The route engine: trace parsing, leg reconstruction, airport inference, destination scoring. Shared verbatim by the userscript and the monitor |
| `src/registry.js` | The aircraft registers and databases (FAA, G-INFO, Isle of Man, FOCA, hexdb, adsbdb): where to ask and how to read each answer. Shared verbatim by the userscript and the monitor |
| `extension/shim.js`, `extension/background.js` | The browser extension's two extra parts: `GM_xmlhttpRequest` for the script, made by the extension's service worker |
| `src/main/01-core.js` | Local store (IndexedDB), per-host request lanes and rate limits, idle-slice scheduler, monitor client |
| `src/main/02-resolver.js` | Matching anonymous FR24 flights to ADS-B transponders |
| `src/main/03-data.js` | Airports, OurAirports fields, flight logs (`loadHistory`), registers, photos |
| `src/main/04-routes.js` | Composing each flight's route; FR24's "Recent flights" |
| `src/main/05-ui.js`, `06-*.js` | The strip under the photo, pop-overs and tools, airport boards, aircraft/flight pages, playback |
| `src/main/07-boot.js` | Start-up, message routing between page and userscript, test exports |
| `build.mjs` | Concatenates everything into one file and packs the learned tables (gzip + base64) |
| `monitor/monitor.cjs` | The permanent server-side poller and API |
| `monitor/fr24.cjs` | FR24's feed read from the server: the world scan and flight trails (gRPC-web, protobuf) |
| `monitor/ident.cjs` | Naming FR24's callsign-less flights from public ADS-B: the server's resolver |
| `monitor/dest.cjs` | A rough destination for every named flight |
| `monitor/owners.cjs` | Owners and operators, looked up once and kept |
| `monitor/acdb.cjs` | (1.1.1) Every aircraft in the world: the open aircraft databases and registers merged once a week, in a worker thread |
| `monitor/airport.cjs` | Runways in full, frequencies, and which runway each tracked flight used |
| `monitor/rwylog.cjs` | The runway of every take-off and landing FR24 draws, logged live from FR24's own tracks and kept by day and airport |
| `monitor/oarwy.cjs` | (1.3.2) Every airport's runways, frequencies and (1.3.4) heliports' helipads from OurAirports' own files, kept in the store and asked for again every hour |
| `monitor/mkdata.cjs` | Builds the checkout's runway, frequency and airfield data from OurAirports (the same code as `oarwy.cjs`) |

## 3. The userscript

### 3.1 Two worlds

Tampermonkey runs userscripts in an isolated context. FR24's own code runs in the page context. The script works in both:

- **Page world** (`page.js`, injected at `document-start`, before FR24's own code). It wraps FR24's network calls. Each feed frame (protobuf over gRPC-web) and API answer is read, then rewritten with identities, routes and telemetry *before FR24 decodes it*. FR24 then renders the result itself, so everything looks native. The same layer also:
  - hooks FR24's Pinia stores (playback state, the airport list, the sidebar), to hide adverts and keep learned private sites off the map;
  - pushes extra synthetic frames, so photos and routes appear without reopening a panel.
- **Userscript world** (`main/*`). It has cross-origin requests (`GM_xmlhttpRequest`), IndexedDB and all the logic. It talks to the page world with `window.postMessage`. Every message carries a type key, and messages from other origins are ignored.

The **browser extension** (Chrome/Edge, Manifest V3) is the same script without a userscript manager. `page.js` is declared as a content script in FR24's own world (`"world": "MAIN"`, at `document_start`). The rest runs as a content script in the extension's isolated world, where `extension/shim.js` provides `GM_xmlhttpRequest` by asking the extension's service worker (`extension/background.js`) to make the request. The hosts it may reach are the userscript's `@connect` list. `build.mjs` builds it into `dist/extension/` and a zip.

### 3.2 Identification (resolver)

FR24 reports blocked flights without callsign or registration, but with position, altitude, speed, track and usually the aircraft type.

**The monitor's names come first.** The monitor names every such flight FR24 draws anywhere (section 4.5). The browser takes its whole table the moment FR24 opens (`/fr24ids`), then every 20 s what changed. It hands the names straight to the page, so FR24's very first frame of any of those flights is drawn named, wherever it is. A flight on screen becomes a full identification at once (photos, owner, the browser's own route). The rest stay light until they are on screen. While the monitor's own FR24 scan works (`scanOk`), the browser runs no world scan of its own.

**The browser's own resolver is the backup.** Flights the monitor has no name for are matched here as before, against public ADS-B. Each name found here goes to the monitor with the browser's next report:

1. **Candidate list.** The monitor's live list (`/live`: the whole list once, then every 5 s only the aircraft heard again) holds every LADD, military, PIA and known blocked aircraft heard worldwide in the last 5 minutes. When the monitor is unavailable or stale, the userscript fetches adsb.lol's LADD and military lists and adsb.fi's military list itself.
2. **Scoring.** Each candidate is projected to the moment of FR24's report (dead reckoning on its own speed and track), then scored on:
   - distance;
   - altitude, track and speed differences;
   - type relation (same / same family / unknown / different, and different rejects it);
   - registration agreement;
   - list flags.

   A match is accepted only when it is clearly the best: the second candidate must score at least 2.5 worse or be more than 8 km away. The distance allowed grows with speed, since fast jets move several kilometres while two sources' clocks disagree.
3. **Area lookups.** Flights not in any list (ordinary N/A traffic) are matched against area queries of the map view, alternating sources.
4. **Out of coverage.** Over oceans or deserts the resolver compares FR24's own trail of the flight with:
   - candidates carried forward from where they were last heard;
   - the day's traces of blocked aircraft of the same type;
   - adsb.lol's heatmap ("who was where FR24's track was, at that time").

   One unambiguous agreement is required.
5. **Parked aircraft.** On an apron no public network hears, the resolver uses the monitor's `/parked`: the only blocked aircraft of that type whose last flight ended at this airport and which has not flown since.
6. **Verification.** Every identified flight keeps being checked against new reports. A match is withdrawn only on overwhelming disagreement: far apart, repeatedly, for more than 3 minutes.

### 3.3 Flight logs

`loadHistory(hex, days)` builds an aircraft's log, one day at a time:

1. **Monitor first.** For a blocked aircraft, the days the monitor has already rebuilt (`/hist`) are taken as they are. The same goes for days it watched without a gap and never heard the aircraft fly, which are known to have no flights.
2. **adsb.lol for the rest.** Missing days come from adsb.lol's day traces (`globe_history/YYYY/MM/DD/traces/xx/trace_full_<hex>.json`, about 40 days available). Older days come from airplanes.live's public history files.
3. **Second network for gaps.** A day with a flight whose take-off or landing was not heard is merged with the other network's trace of that day.
4. **Learning.** Each flight also feeds the self-learning store, where the engine learns this user's aircraft. The monitor ships the learning fields (squawk blocks, FMS levels, flow keys) with each flight it rebuilt, because those need the raw positions.

Logs are stored in IndexedDB and shared across FR24 tabs (`BroadcastChannel`).

**Parity guarantee:** the monitor rebuilds a day with the *same engine file*, the same options (`legsFromPoints` to the end of the day, `summarizeLeg` with the aircraft's earlier flights as context) and the same output format. `test/unit_monlive.cjs` checks that a log taken from the monitor is identical to the one the browser builds from adsb.lol itself.

### 3.4 Route engine

`engine.js` has three layers:

- **Trace to legs.** It parses readsb traces (positions, altitude, speed, flags, callsign changes) and splits them into legs at landings. Ground reports count, and so do slow gaps, final approaches and "lost low beside a field". A coverage hole counts as a landing when the aircraft cannot have flown straight through it - a quarter more time than the ground needs at the slower of its speeds either side, and three quarters of an hour over - or when it was found climbing from 8,000 ft and more below where it was lost (or lost going down at 8,000 ft and more below where it is found). It joins legs split by coverage holes and merges circuits. The track of the flight in progress is cut at the last take-off or such a hole (`currentLeg`), in the userscript and the monitor alike: FR24 keeps one flight id through a stop out of coverage, and the departure of the flight before is not this flight's.
- **Legs to airports.** Take-off and landing are placed at:
  - airports;
  - the OurAirports fields FR24 does not list;
  - learned private sites, for helicopters.

  Each end gets a confidence: `ground`, `low` or `near`.
- **Prediction.** Every candidate airport is scored with a conditional-logit model over transparent evidence terms. Weights are learned per flight situation (time since take-off, kind of aircraft, height, distance). The population tables and weights are produced offline by the `test/pipe_*.cjs` pipeline from 63 days of worldwide traffic, and evaluated on held-out aircraft.

Prediction is cheap (a few milliseconds per aircraft) and runs in idle slices.

**Learning from every blocked aircraft.** Besides the flights of the aircraft looked at here, the browser learns every blocked aircraft's completed flights worldwide. The monitor writes them as learning rows each day, and the browser takes the days it has not had yet (`/learn`, two weeks back at most, then every 3 hours). That covers where business aviation goes from where, squawk blocks, levels and flows.

### 3.5 Staying responsive

FR24 must stay smooth, so the userscript treats CPU time as scarce:

- **Idle slices.** `idleSlice()` / `sliced()` run background work 8 ms at a time, only when the browser is idle, and not at all while the user drags or zooms the map.
- **Large answers.** Day traces, the live list and other large answers are parsed in an idle moment, never inside the network callback.
- **Request lanes.** Each host has its own lane (concurrency and spacing). Background work never takes the last free slots, so the aircraft you click is never stuck behind it.
- **Measurement.** `test/perf.cjs` measures main-thread stalls over 50 ms during two minutes of map use. Every change on the map path is compared with the previous version.

### 3.6 The airport panel

On the map's airport panel, FR24 locks two pictures and leaves other parts out. The script fills them (`page.js`, `06-boards.js`):

- **Movements per day.** Each of the last days' take-offs and landings. FR24's own schedule is counted by local day, as on its statistics page, and the blocked flights the script knows from the monitor's log are added on top.
- **Runway usage.** The runways used by the flights the monitor tracked there in the last 7 days. Each runway is worked out from the flight's track (section 4.2), with how many flights that covers.
- **Airport & runway details.** Every runway in full: length, width, surface, lighting, and each end's heading, elevation and displaced threshold. Also the airport's radio frequencies (OurAirports, served by the monitor).
- **Removed:** the "Latest events" part and the plea to help FR24's ground coverage, with the box each sat in. A mutation observer removes them as FR24 adds them, before the browser draws the page, so they never show.

FR24 names its locked pictures `airport-panel__promo-…`. Where a picture has no such name, it is found under its title. The panel is redone whenever FR24 redraws it.

### 3.7 FR24's log pages as they were (1.4.1)

On 19 November 2026 FR24 replaced its aircraft pages (`/data/aircraft/<reg>`), flight-number pages (`/data/flights/<n>`) and playback page (`/data/playback/<id>`) with pages of its new app. Every one of them is drawn in the old design again on a computer (`06-classic.js`, switch `classic`):

- **Data.** FR24's new pages are Inertia components (`Data/AircraftRegistration`, `Data/FlightHistory`). Their data is in `#app[data-page]` when the page arrives, so it is read before FR24's script draws anything. FR24's page is hidden until the old one is drawn: there is no flash of the new design.
- **Markup.** The old pages' own markup, ids and classes: `#content.bootstrap.data-aircraft`, the breadcrumbs, `.section-header` with `#cnt-subpage-info` and `#cnt-aircraft-info`, `#cnt-playback`, `#tbl-datatable` with its 14-cell rows, `#fr24_ViewsToolbar`. Everything the script did on the old pages (`06-acpage.js`, `06-pbpage.js`) works on them unchanged.
- **Look.** The old pages' stylesheets are loaded from FR24's server in their old order, before FR24's own (Bootstrap 3.3.7, `screen_new.css`, `nav-top.css`, `fr-components.css`, the page's own `pages/data/*.css`, `main.*.css`). FR24's new app stays in the document with only its header shown: the same header the old pages carried. Nothing of FR24's is copied into the script. The few icons the old pages took from a picture set FR24 no longer serves are plain shapes drawn here; the panel's logo is the header's own picture.
- **Playback.** A row's Play does what the old page script did: the map 600 px high with the page over its foot, the panel filled from the row, then FR24's own track (`flight-playback.json`, with its median flight time and delay). A rebuilt row's flight plays its public ADS-B track (`pbFlight`). The map is drawn tile by tile from Esri's services (satellite with roads and places by default, like the old "Hybrid"), with FR24's own airport pins.
- **The playback map (1.4.3)** is Google's, loaded by FR24's own address for it, and drawn as FR24's main map draws a trail: the line at FR24's 100 of 255, each position's dot its own colour, the dot under the pointer white, a hole of two minutes and more a thin dotted line. FR24's trail colours come from its own build file and its tooltip is made as FR24's (white, rounded, with its pointer), shown only where the main map has "Show trail tooltip" on, in its units. The map takes the main map's settings as FR24 reads them on opening (the page's `dispatcher.settings`, FR24's own kept `settings` when signed out, this script's `tl.mx.settings` over all): its style (FR24's styled ones read from its build file on its server at run time, never copied here), its brightness (a black sheet over the tiles), and its day and night line at the moment played. With Google's map unavailable, the Esri map drawn here takes the nearest picture and the same look.
- **Navigation.** FR24's playback page goes to the aircraft's page with the flight's id after `#`, where it plays, as the old site linked it. A move inside FR24's new app (its header's search) loads the page, so it is drawn the old way too.
- **In the app (1.4.2)** the aircraft and flight-number pages are rebuilt too: the app's phone layout of a log page (`06-phone.js`) is made from the old page's markup, and was gone with it. FR24's playback page stays FR24's own, made for a phone, where every Play in the app goes. A page FR24 still serves in the old design (a callsign it has no flight of) is left as it is.
- **Shown at once (1.4.2).** The old page stays hidden (`#content.tl-cl-wait`) until what fills it is in: the rows' track ends (the monitor's `/fr24ends`, and FR24's playback for a flight the monitor has only short of the ground), the aircraft's identity, and the first of its flights before FR24's week. Six seconds at most. Its first line already asks for these (`clEarly`), before FR24's page is drawn. The phone layout is made after the page is shown.
  - The monitor's last good check is kept in localStorage (`tl.mon1`: the shared monitor's address and when; never one set in the window, never a secret). A page opened within 20 minutes asks the monitor at once and checks it again meanwhile.
  - The store's reads wait for IndexedDB to open (`getHist`, `hexAsync`); `publicIdentity` reads the aircraft's record first.
  - FR24's playback ends of a finished flight are kept (`fr24PbEnds1`, the last 500).
  - Log, flight and data pages write what changed when they are left or hidden.

`test/unit_classic.cjs` checks the pages, the rows, the panel and the switch; `test/unit_142.cjs` the reveal's parts, the app's layout, the kept ends and flight numbers, and the boards.

## 4. The monitor

### 4.1 Polling loop

A single loop sends **one request at a time**, at least 2 s apart, and never more than `apiPerMin` (default 20) adsb.lol API requests in any minute. Priority order:

| Every | What | Fallback when adsb.lol is paused or failing |
|---|---|---|
| 10 s | adsb.lol `/v2/ladd`: every FAA-LADD aircraft heard worldwide | OpenSky snapshot (below) |
| 30 s | adsb.lol `/v2/mil`: military aircraft worldwide | adsb.fi `/api/v2/mil`, then ADS-B Exchange (own key) |
| 120 s | adsb.lol `/v2/pia`: privacy (PIA) addresses | none; asked hourly if the endpoint 404s |
| 15 min max | OpenSky `/api/states/all`, keeping only known blocked aircraft | only while the LADD list has been silent for 3 minutes |
| 30 s | adsb.lol `/v2/hex/<100 hexes>` for blocked aircraft heard in the last 45 minutes and not on the LADD list ("hot") | none |
| 120 s | adsb.lol `/v2/point` for each area (home + up to 3 the user looked at) | adsb.fi `/api/v3/lat/…`, then ADS-B Exchange |
| 10 min | the same by address for every other blocked aircraft ("cold") | none |

With the 20-a-minute cap, a round of every list and the hot aircraft fits well within a minute. The browsers take the changes of the live list every 5 s.

A `429` pauses that host for 2 minutes. Refusals from OpenSky or airplanes.live pause them for 6 hours.

### 4.2 From positions to flights

Each report is appended to the aircraft's position rows. Every 2 minutes the rows go through the engine's `legsFromPoints` / `summarizeLeg`:

- Finished flights are stored and their positions released.
- A flight still under way stays open.
- A quiet aircraft (transponder off at the stand) is looked at again after 20 minutes, so its last flight is closed as landed.

Flights are written as one file per day (`legs-YYYY-MM-DD.json`). Blocked aircraft's flights are kept **for good**: a day's file is only ever added to, and the last 90 days are also held in memory. Other aircraft's flights are kept for 4 days. A board asked for older days reads them from disk.

Each take-off and landing at an airport also gets the **runway** used (`airport.cjs`). That is the runway end whose extended centreline the aircraft was on, going that way: down the final approach, or climbing out from the threshold. Positions are weighed by closeness to the centreline and agreement of track, and the answer is one clear runway or none.

Since 1.2.7 the monitor logs the runway of **every** flight FR24 draws, worldwide, as it happens (`rwylog.cjs`). Each scan of FR24's whole map (every two minutes) keeps FR24's own positions of each flight near an airport and low (`fr24apt`: within 15 km, below 4,000 ft, or rolling on the ground; 14 days). From them, the take-off runway is logged the moment the flight is seen climbing out along a runway, and the landing runway the moment it is seen on the final approach, and again lower down. A flight's whole trail from FR24, where the monitor has one, gives both ends over the scans' guess. A blocked flight's runways come from its ADS-B track. An airport's runways are given all at once (`/rwyap`), so a board opens with them in, and its last day's movements by runway (`/rwyuse`) give the runway in use: predicted from the wind, confirmed by the traffic.

Since 1.2.8 an airport's runways come in one answer, at once: `/rwyap?use=1` gives every flight's runway for the boards and cards, and the runway ends and the last day's movements by runway for the runway in use. It is answered from the runway log's days held in memory (today's and yesterday's, every airport in the world) and made once per airport every 20 seconds; the airports asked for in the last half hour are made afresh every minute. The page shares that one answer between the panel's tiles, the board's rows and the cards, and keeps each airport's runways and last three hours' movements in the page's storage, so the runway in use shows the moment a panel opens.

Since 1.4.0 the monitor also keeps every aircraft **on the ground** at every airport, FR24's and OurAirports' alike (`onground.cjs`, `/onground?ap=`). The rule is FR24's own: on the list from its landing until it is known to have left. It is fed by the same scans:
- An aircraft seen on the ground within 4 km of a field is there.
- An aircraft last seen coming in to a field and not seen in the air four minutes on has landed there. Coming in means within 12 km, below 2,000 ft over it, descending, or going there by FR24's route.
- Any report of it in the air after that takes it off the list.

The list is kept for up to a week and written every quarter of an hour. The boards' *On ground* adds it to FR24's own list (a free account gets FR24's last hour), and an OurAirports field's board shows it alone.

(1.4.5) An *On ground* card, FR24's or the monitor's, gets its aircraft's pictures from this script's sources where FR24 has none: by the aircraft's address where it is known, else by its registration (the registers' address for it, else JetPhotos by the registration), three seconds at most. It also gets the items FR24's card leaves out: "Flight info" (the flight's number from its arrival row on the board, else the monitor's number for its callsign, `/csfn`), the two bookmarks, "Download CSV/KML" and "Share".

(1.4.5) **The other end of a board row** that FR24 guesses (a helicopter's, a light aircraft's, a glider's, or a flight with no number) is checked against the flight's own track the way its log checks it (`beatsAp`): the monitor's copy of the track only, never FR24's playback, with the OurAirports fields and the strips loaded first. FR24's airport stays unless the track came down more than 5 km from it and at least 3 km nearer another field. The card opened from the row shows the same airport. M-SKTO's flight of 27 Nov from Truro to Liverpool was "Perranporth" on Liverpool's board and Truro Aerodrome in its log.

(1.4.6) **Flight numbers on rebuilt rows.** A board row rebuilt from the monitor's log or a flight followed here (a blocked aircraft's, mostly) carries its flight number when its airline callsign has one known: the monitor's `/csfn`, the numbers FR24's own rows showed this browser, or a numbered callsign's IATA form. Its scheduled times come from FR24's schedules of that number as the monitor kept them (`/fnsched`), else the number's timetable (`schedOfLeg`), only where they fit the flight. The board row then shows the number and is listed at its scheduled time, and its card has "Flight", "Scheduled departure" and "Scheduled arrival". Callsigns and numbers not known yet are asked for once (a day a callsign, an hour a number), and the board is sent again when they come. A rebuilt row is matched to FR24's own row of the same number; it is never taken into FR24's row of another number of the same airline from the same airport. EZY308P (G-UZHB) at Belfast on 2 Dec showed its callsign and "Flight N/A".

Since 1.4.1 the monitor also keeps every flight of FR24's map **by its flight number** (`fr24fn.cjs`). The scans ask FR24's feed for each flight's number with the rest (`flight`, ExtendedFlightInfo field 1). A flight with one is followed while it is seen - its FR24 id, callsign, aircraft, FR24's route, and when it was first and last seen in the air - and written by its number 45 minutes after it was last seen, to a month's file of its number (256 files a month). It is kept a year (`fnDays`, 365; 100 days before 1.4.3). (1.4.3) FR24's scheduled times are kept the same way, by FR24's id of the flight (`noteSched`): from every board row whose time is FR24's own schedule - FR24's map boards, its airport schedules (read by browsers and by the monitor), and FR24's own log rows browsers show, which the boards take in too - so a log row older than FR24's week shows FR24's STD and STA as its newer ones do (`/fnsched`, and `/fr24fn`'s `std` and `sta`). Those are only of flights the boards saw: an airport no browser and no scan of the monitor looked at leaves its flights without them. `/fr24fn?fn=` gives a number's flights by time; a flight number's log page lists those before FR24's week under FR24's own rows, each played on FR24's positions the monitor kept. Each airline callsign's flight number as FR24 last showed it is kept a year (`/csfn?cs=`), for the playback of a flight FR24 no longer has. FR24's positions of every flight keep its number and route with them too.

Since 1.4.1 the **runways a player shows come from the monitor alone** (`/rwyof`: both ends of a flight in one answer, by FR24's id, else by the aircraft and its times). Every take-off and landing is logged there as it happens, and one it has not logged it works out from the positions it keeps. Nothing is fitted in the browser and FR24's API is not asked for a track. A page opened just now waits a few seconds for the monitor's first check (`monReady`) instead of going without it.

Since 1.4.1 an aircraft's log page also reads **where each of FR24's flights really began and ended** (`/fr24ends`, every row in one ask). FR24 names a nearby airport for many flights with no plan filed. Where FR24's own track is down at another field - on the ground, or a helicopter within 500 ft of it, slow - over 5 km from FR24's airport and 3 km nearer the track, that field replaces FR24's airport: in the log, the next flight's end copied from it, and FR24's player. A flight lost in the air keeps FR24's airport. Where the monitor's positions stop short of the ground, FR24's whole track is asked for to be sure.

Since 1.2.10 the runway log has every airport's airliners, not only the airports someone is looking at. A **low scan** asks FR24's feed every 30 seconds for the flights in the air below the height each region's airports need (6,000 ft, 10,500 ft over the western US, 11,000 ft over Europe, Africa and the Middle East, 13,000 ft over Asia, 17,000 ft over Latin America), with FR24's own altitude filter (LiveFeed field 3, an altitude range). About 5,000 flights, in eight requests, North America cut so that each region takes one. Each is fed to the runway log and its callsign-less flights to the identification. The world scan runs every minute. When FR24 pushes back, every scan runs at half speed for six hours (a quarter after a second pushback).

Which runway, since 1.2.10 (`airport.cjs runwayOf`):
- A take-off's positions count as "close" up to 4 km past the far end of the runway, not 4 km from its start. At Paris CDG, 26R starts 600 m before 26L and is 4.2 km long, so its first position in the air was already 4.4 km from its start: every take-off from it was given to 26L.
- Parallels are told apart over the same positions: each position's distance from both centrelines, its margin 100 m at the runway growing 30 m a km out, none counting for more than three margins. 1.2.9 compared each runway's own first 3 km from its own start, which at staggered runways meant different positions. Still alike: no answer. 1.2.9 took the longer of two under 300 m apart; Los Angeles lands on 24R, the shorter.
- Only the straight run counts: from the first position in the air while the track stays within 30 degrees of it (a landing: back from the last), with the roll. A circuit's legs and a straight-in turned away from never count.
- In the live log (`rwylog.cjs`) a take-off needs a climb since the scan before (or, seen for the first time, heading away), a landing a descent (or FR24's route to here and no climb); a slow aircraft level with the field is taxiing; within 5 km of the field each new position on the final is taken. Checked on real traffic: 610 take-offs and landings from adsb.lol traces (CDG and 18 other aircraft), sampled every 30 s as the scan sees them - 96% of take-offs and 99% of landings found, none wrong; and nine minutes of the low scan itself, replayed: CDG, Heathrow, Atlanta, Los Angeles, Chicago, Dallas, Frankfurt, Madrid and others on their real runway patterns.

### 4.3 Day logs (`/hist`)

Live polling samples every 30–60 s, which is coarser than adsb.lol's full traces, so it is not used for the browser's logs. Instead, 3 hours after each day ends (UTC), every blocked aircraft **heard in the air** that day is rebuilt from adsb.lol's full day trace. For a day with a flight whose take-off or landing was not heard, airplanes.live's file of the day is merged in. Each aircraft has one file (`hist/<hex>.json`, 90 days), read on request and never all held in memory.

A day can also be served as **"no flights"**, so the browser skips it entirely. The monitor claims that only when all of these hold:

- the day is over, and has been sent for rebuilding;
- the aircraft was known as blocked before the day began;
- the list that covers it watched it **without any gap over 200 s, all day**:
  - for an FAA-LADD aircraft that is the LADD list, and only if the aircraft was seen on that list with the LADD flag within 14 days of the day (an owner who left LADD is on no list);
  - for other blocked aircraft it is the address lookups;
- it was never heard airborne that day;
- no rebuild is pending or has failed for that day.

A day whose file never appears (retried every 2 hours for 36 hours), or whose rebuild fails, is marked unknown (`-1`). It is never claimed empty, and the browser reads it itself.

### 4.3a The world log (1.0.1)

(1.4.2) Each day also gets a callsign index (`world/YYYY-MM-DD.csi`: each airline callsign and the aircraft that flew it), built newest first in the background and again when a day is rewritten. `/fr24fn` uses it for a flight number's flights before the monitor's own index of them began: the callsigns FR24 has shown for the number (`fr24fn.cjs` `csOf`), their aircraft of each day, and those aircraft's flights of that day by that callsign. They have no FR24 id and play from public ADS-B. Callsigns' flight numbers come from the scans, from FR24's airport schedules as the boards keep them (`boards.cjs` `onRow`), and from FR24's rows browsers' log pages show (`/report` `csfn`, never over a pair seen in the last three days).

adsb.lol publishes every finished day as an archive on GitHub: every aircraft it heard, each one's whole day. The monitor already reads each day once to index it, so it also builds every aircraft's flights from it in the same read, with the same engine as the logs (`legsFromPoints`, `summarizeLeg`). On 21 Oct 2026 that was 68,294 aircraft and 193,149 flights in a 21.8 MB file. The days of the last year are filled in newest first, one at a time (a day read before is read again for it), and each new day is added once adsb.lol publishes it. Nothing is ever deleted; while the disk has under 4 GB free, no more days are built.

Each day is one file (`world/YYYY-MM-DD.wl`, `monitor/world.cjs`): aircraft in blocks of 32 by address, each block gzipped, with an index of the blocks at the start. One aircraft's day is a binary search of the index and one block read (0.17 ms here). `/hist` serves any aircraft from it: a day the day's index says the aircraft is not in has no flights; a day it is in has its flights from the world log. Browsers ask for an aircraft's missing days in one request instead of one per day.

### 4.3b Central calculation (1.0.1)

Every browser used to work each route out itself, from what it alone had seen, so two browsers could show the same flight going to different airports. Now the monitor works each flight out once (`central.cjs`) and every browser shows that answer.

- **The same code.** The route code in `src/main/04-routes.js` and `03-data.js` sits in blocks marked `==ROUTE-...==`. The monitor reads those blocks from its checkout and runs them unchanged, in a `vm` context of their own, with the same engine and the same tables as a browser: the population tables (unpacked by the userscript's own `unpackT2`), the arrival paths, the route tables compacted as the build does, and the landing sites. Each outside name the code uses is given by the monitor (`unit_central` finds them all with ESLint and fails on a new one).
- **The evidence.** Browsers send what they see of each flight they show (`POST /calc`): its track as their `trailFor` has it (whole once, then what is new), FR24's plan, the flights of the day, the weather and closures they have for the airports in question. The monitor keeps the longest track any of them sent, adds its own logs of the aircraft (its days and the world log), and works the flight out again when there is more to go on, at most every 15 s.
- **What stays in the browser.** (1.1.0) Only the progress bar and time to go, from where the aircraft is now, and the user's own confirmation of a destination, which also goes to the monitor so every other browser has it. The userscript carries no tables and works nothing out: without the monitor's answer it shows no route and says why (the answer is shown for ten minutes after it came at most).
- **Its cost.** About 150 MB of memory for the tables, and some 65 ms of work per flight. It is on only when the machine has room, within a budget of work a minute.
- **All the time (1.0.2).** Not only when a browser asks: every flight the monitor has named, in the air, is worked out each round - LADD aircraft first, then the answer worked out longest ago - within the same budget. A route is ready from the first ping.

### 4.3b2 Every route on the monitor (1.1.0)

- **No tables in the browser.** The route tables, the population tables and the arrival paths are no longer built into the userscript (the userscript 8.4 MB down to 1.7 MB; the extension's four data files down to one). The browser fetches no learning either (`/learned`); the flights it rebuilds go to the monitor as training data.
- **Worker threads.** Central calculation runs on worker threads (`central-worker.cjs`), each with its own engine, tables and route code. A flight always goes to the same worker, since the route code keeps a little of a flight between answers. A worker that dies is replaced. Without workers it runs on the main thread within its minute's budget, as before.
- **What is worked out.** Every round (5 s): every flight the monitor has named, every flight a browser showed in the last ten minutes, and every flight FR24 draws without a destination that has a callsign and an address. The world scan asks FR24 for routes and addresses to find those.
- **Confirmations.** A destination a user confirms goes to the monitor with the browser's report and is in the answer for every browser: "confirmed in another browser", 100%, checked against where the flight is going by the same rules as before (`==ROUTE-CROWD==`). Taking it back takes it back everywhere. Routes a browser of an older version worked out itself are ignored by central calculation, and give way to its answer in the table of names.
- **Fleets.** An owner's other aircraft (2 to 15, trustees left out) and where they flew in the last 60 days come from the monitor's logs (`fleetOf`), so the evidence is the same whichever browser sent the flight.
- **Scored.** Every answer is noted and scored when the flight is down (`scores.cjs`): a live accuracy figure in `/status`, and each finished flight kept with its track and its answers as training data.

### 4.3b3 Airport boards on the monitor (1.1.0)

FR24's own rows of each airport's arrivals and departures (seven days back, seven ahead) are kept per airport on the monitor (`boards.cjs`). Browsers send the rows they read from FR24 (`POST /boardrows`). The monitor reads FR24's airport schedule itself for every airport opened in the last day, paced, and pauses three hours if FR24 refuses. A board opens with all of them and the monitor's own flights in one answer (`/board?rows=1`), then only what changed. A browser reads FR24's schedule itself only when the monitor's copy is more than a quarter of an hour old. The airport panel's movements per day take the larger of the ADS-B count and FR24's rows plus the flights FR24 hides, and today is always listed.

(1.4.2) A light aircraft's or helicopter's flight is checked against FR24's own flights of it (`fr24Fix`): split where FR24 has two flights with the aircraft down at a place between them for two minutes or more, and its ends moved to where FR24's positions have it down, over an end here that was not heard on the ground. The flights kept from the last three days are checked in the background. FR24's rows of a flight set right are left out of another airport's `/board` (`F24ENDS`), and each browser leaves them off too (`06-boards.js` `spanElsewhere`), so every browser's board is the same. A diversion stays on the board of where it was going.

### 4.3c Airport counts (1.0.2)

As each day of the world log is built, the monitor counts every airport's take-offs and landings (ends seen on the ground or low over the field) and works out the runway each used (`airport.cjs` `runwayOf`, from the flight's track). One small file a day, kept for good (`monitor/apstats.cjs`, `STORE/apstats/`). A world day built before 1.0.2 is counted from its file in the background, without runways. `/airport` answers the map's airport panel at once: each counted day from its counts, today from the flights the monitor tracks.

### 4.3d FR24's track first (1.0.2)

FR24's positions of every flight the monitor has named go into that aircraft's track as they come (and its whole trail since take-off, once fetched), wherever ADS-B has nothing within two minutes. Each day is built from that track with ADS-B filling in, so take-offs and landings only FR24 saw are in the logs. A day built so is marked (`/hist` `fr`), and browsers keep the monitor's build of it over their own read of the networks.

### 4.4 State and persistence

`state.json` holds:

- the blocked aircraft (registration, type, known since, last heard, FAA flag, last seen with the LADD flag, last drawn by FR24 as a flight it hides);
- the areas;
- the watch record per day;
- the days still to rebuild;
- the time of the last run.

It is written atomically (temp file + rename) every 2 minutes and on `SIGTERM`/`SIGINT`, so a `systemctl restart` loses nothing. After downtime of more than 10 minutes, the days missed are read back from adsb.lol for every blocked aircraft.

### 4.5 FR24's flights: scanning, naming, rough destinations

**Scanning.** Every 2 minutes `fr24.cjs` reads FR24's whole map, the same LiveFeed requests the page makes. It covers 7 regions, quartering any area that reaches FR24's 1,500-flight limit (two levels at most). Requests carry the headers FR24's page sends. A browser hands over the ones it saw (never an authorization or cookie) and until then a plain set of the same kind is used. A refusal pauses the scan for 10 minutes, doubling up to 2 hours.

**Naming** (`ident.cjs`). Every flight FR24 draws without a callsign or registration is matched against every aircraft heard lately: the live list, the address lookups, and targeted adsb.fi area lookups around unnamed flights. The scoring is a port of the browser's resolver. Out of coverage it uses dead reckoning from where a blocked jet was last heard, then FR24's trail of the flight compared with the candidates' tracks. On the ground it uses the only aircraft of the type parked there. A name is withdrawn after four disagreeing reports over three minutes. A name a browser found itself is taken too. Names last as long as FR24 draws the flight.

**Rough destinations** (`dest.cjs`). Every named airborne flight gets one every 5 minutes. It runs the same engine and learned weights as the browser, on the flight's track (public ADS-B, then FR24's trail and scan positions where nobody else hears it), its take-off airport, and its earlier flights. It does not use the population tables (about 200 MB, too much for a 1 GB server), so it is "rough". The browser works out the full prediction for whatever is on screen. It also gives an estimated arrival time.

**Flights only FR24 sees** are logged too: once FR24 has stopped drawing one for 15 minutes, or has had it on the ground for 15 minutes. Its trail is fetched as it lands. The track is read as an ADS-B trace would be, and the flight is kept only when it reads as a landing at an airport. An ADS-B record of the same flight replaces it, and a finished ADS-B record missing an end takes that end from it.

**Flights not named yet** (`waiting.cjs`, 22.25). A playback flight the monitor had no name for, and a flight of its own scans it could not name live, go on a waiting list and are tried again and again: at once when a browser asks about a new moment of it, then less and less often, and at once when a track of its day grows. Each moment adds to the flight's path. The path is laid against every blocked aircraft's track, carried across the holes in it by dead reckoning (`tracks.cjs` `estimate`: the great circle between the two ends of a hole, or on from one end at the aircraft's own speed and track, three hours over open water, a quarter of an hour over land). A flight is named when one aircraft of its type fits it everywhere it can be placed and no other comes close, and when no other waiting flight could be that aircraft. A name found later goes to the names for playback, or to the live names while FR24 still draws the flight.

**What browsers work out** (22.25; 1.1.0). Browsers used to send the routes they worked out for flights the monitor names. Those were handed out with the names (`/fr24ids` columns 24 to 26). Since 1.1.0 a browser sends only a destination its user confirmed (or the withdrawal of one); routes from older versions are still taken, but give way to central calculation's answer wherever it has one. Each end is kept on its own, and a destination the flight has since left behind (its ETA long gone, or far off its track) is dropped.

**Owners** (`owners.cjs`). Every blocked aircraft's owner and operator is looked up once, from hexdb, adsbdb and its own register. The register code (`src/registry.js`) is the same as the browser's. Aircraft flying now go first, at one every 4 s, and each site is asked at its own pace. A site that refuses is left alone for a while. A browser asks the monitor before asking any register itself, and sends what it found (FR24's operator included) with its next report. The names table carries each aircraft's owner and operator.

**Every aircraft in the world** (`acdb.cjs`, 1.1.1). Once a week tar1090-db, ADS-B Exchange's and OpenSky's aircraft databases and the FAA's and Transport Canada's registers are merged into one file of about 760,000 aircraft, in blocks of 64 by address. A lookup reads one block. `/owners` fills what the lookups above have not found from it, so any aircraft a browser opens, on the map or a log page, has its serial number, age and owner at once. Aircraft it leaves something out of are queued for the lookups above: those browsers open first, then every aircraft in the world log's newest day.

### 4.6 API and security

**A monitor is public by default.** Every copy of the script connects to the shared one, reads it without a secret and reports to it. Reports from strangers are checked before they are used ([monitor.md](monitor.md#public-mode)):

- names against the monitor's own ADS-B data, or by two browsers agreeing;
- owners by two browsers agreeing;
- ADS-B reports for plausibility and against its own.

The owner's secret (`X-Monitor-Token`) opens the dashboard's numbers and the full answers, such as private owners' names and the areas being polled. On a private monitor (`MON_PUBLIC=0`), every endpoint except `/dash` requires it. The secret is never put in a URL, because reverse proxies log URLs. Each address is limited to `MON_RATE` requests a minute (300 on a public monitor), and the owner never is. The monitor listens on `127.0.0.1` only, with HTTPS (Caddy) in front of it. The endpoints are listed in [monitor.md](monitor.md#api-reference).

**Shared polling and the padlocked figures.** The monitor keeps the newest public ADS-B report of every aircraft it hears (`tel.cjs`). A browser polls its map from the monitor (`/near`) every other time and from adsb.lol / adsb.fi itself in between. It sends what its own polls found back every 30 s. For the aircraft just clicked, it asks the monitor (`/tel`) and its own source at once and draws the first answer. The page then clears every padlock FR24 draws (`page.js`, `unlockFeed`). It fills them from those reports, or with the vertical speed from FR24's own altitudes and the airspace from the FIR/UIR boundaries when no receiver has them.

## 5. Data flows

### Identifying a blocked flight

```mermaid
sequenceDiagram
  participant FR as FR24 feed
  participant P as page.js
  participant R as resolver
  participant M as monitor /live
  FR->>P: LiveFeed frame (flight without callsign)
  P->>R: pending flight (id, position, type, ...)
  M-->>R: live list (every 5 s: what changed)
  R->>R: score candidates, accept a clear best match
  R->>P: identity + route
  P->>FR: next frames rewritten (callsign, reg, type, route)
  Note over FR: FR24 renders it as ordinary traffic
```

### Building an aircraft's log

```mermaid
sequenceDiagram
  participant U as userscript
  participant M as monitor /hist
  participant L as adsb.lol
  U->>M: /hist?hex=a,b,c (batched)
  M-->>U: days rebuilt + days without flights
  U->>L: day traces only for the days still missing
  L-->>U: traces
  U->>U: engine: legs per day, store in IndexedDB
```

## 6. Design decisions

**Server for continuity, browser for interaction.** The monitor listens all the time and worldwide, which a browser tab cannot do. The browser reacts instantly to what is on screen, which the server cannot. Prediction stays in the browser. History and identification candidates come from the server.

**Names on the server, handed over at once.** Identification used to happen only for flights in a browser's view, so a blocked jet over the Atlantic stayed "N/A" until someone looked at it and its trail was matched. The server now watches FR24's whole map and names flights as they appear. Their names wait in a table any browser takes in full on connect. The browser's own matching stays as the backup.

**FR24's map read from the server: a risk, contained.** Automated reading of FR24's feed is not something FR24's terms allow. The server's address could be refused or blocked at any time. The design keeps that from mattering. The scan is gentle (one request every 0.4 s, a round every 2 minutes) and backs off on any refusal. When it stops working (`scanOk` false) the browsers go back to their own world scan, and everything else the monitor does (public ADS-B, logs, owners) is unaffected.

**One engine, two places.** `engine.js` is the same file in both. This removes a whole class of disagreement between what the map, the boards and the logs say, and lets the monitor build logs the browser can use unchanged.

**Full-resolution traces for logs.** Live 30-second samples are good enough to place airports for boards, but not to reproduce the browser's logs exactly: take-off and touchdown times, circuits, and paths at fixed minutes. So day logs come from the same full traces the browser would fetch, fetched once on the server instead of once per viewer.

**Conservative empty days.** Telling the browser "no flights that day" saves many requests. Wrongly claiming it would silently delete flights from a log. Every condition in 4.3 exists to make a wrong claim impossible in the cases that can be foreseen. When in doubt, the day is left for the browser to fetch.

**Explicit fallbacks.** Every external dependency has a defined degraded mode (section 7), and a failing source never blocks the others.

**No dependencies on the server.** Only Node's standard library: nothing to audit, nothing to update, and it fits a 1 GB VM (about 280 MB at 90 days of history).

**Tests on real data.** Fixtures are recorded traces and FR24 answers from real flights the user reported (M-ARNZ, G-BOIL, OK-FLN, …). Fixes are proven against the case that exposed the bug.

## 7. Failure modes and fallbacks

| What fails | What happens |
|---|---|
| Monitor unreachable | The userscript polls adsb.lol / adsb.fi lists itself and fetches all log days from adsb.lol. The `127.0.0.1` monitor is not asked when a shared one is configured. |
| Monitor's LADD list > 90 s old | The userscript uses its own LADD and military lists |
| Monitor's military list > 3 min old | The userscript fetches the military list only |
| adsb.lol rate-limits the monitor | 2-minute pause. Military list and areas go to adsb.fi (then ADS-B Exchange with a key). After 3 silent minutes, OpenSky supplies blocked aircraft positions. |
| A day's trace is not published | Retried every 2 hours for 36 hours, then marked unknown for the browser |
| airplanes.live refuses the server | 6-hour pause. Affected days are marked for the browser to complete. |
| Monitor restarts | State saved on `SIGTERM`. Gap days re-read on start. `deploy.sh` rolls back a version that does not answer. |
| FR24 changes its internals | The interceptor only rewrites what it recognises. Unknown data passes through untouched. |
| FR24 refuses the monitor's scan | 10-minute pause, doubling to 2 hours. `scanOk` turns false and browsers run their own world scan. Names already given stay until their flights end. |
| A register or database refuses the monitor | That site is left alone for 10 minutes (`429`) or an hour (`401`/`403`). Its aircraft are retried an hour later, and browsers still look them up themselves. |
| Monitor down when FR24 opens | The browser shows the last names it kept (6 hours) and identifies on its own until the monitor answers. |

## Switched off, airports with no METAR, and every OurAirports airport (1.3)

**Switched off** in the LADD Unblock window, nothing of the extension changes FR24. The page part (`page.js`) is reduced to `reportOnly`: FR24's `XMLHttpRequest` and `fetch` are wrapped but never changed. Its LiveFeed answers are read for the flights with no callsign, and its board answers for their rows; both are posted to the userscript. The userscript keeps only `onReportOnly`: those flights go to the monitor's `/report` and the rows to `/boardrows`, as every browser's do. It asks nothing of the monitor but `/status`. Its other timers do nothing while off, and switching in the window reloads the page.

**An airport with no METAR** (FR24's panel "N/A" under Conditions, Temperature and Wind) asks the monitor's `/apwx`. That is the weather model's current conditions at the airport itself (Open-Meteo), with a METAR written from them (`AUTO ... RMK MODEL`). The page puts it in FR24's own tiles and "More weather & METAR" before the browser paints, and FR24's own are put away until FR24 has weather of its own. It also goes on the data page as FR24's `weather` prop, on the current-weather layer as a station, and into the runway in use as the wind.

**Heliports for the route engine** (1.3.6): the OurAirports heliports FR24 does not list are given to the engine (`setHeliports`) apart from its airports and fields, so they are only where a helicopter is down or lifting off - one within 400 m, before a strip within 1.2 km - never a destination predicted for a fixed-wing flight. Each has the OurAirports list's own id (`fieldId` of its ident), so the browser names it and opens its page; the userscript sets them from its list, the monitor from its own, its calculation worker from the file.

**Every OurAirports airport FR24 does not list** comes from the monitor's `/oaap`. The browser asks the monitor every quarter of an hour whether its list is still the one (`/oaap?have=`, a few bytes) and takes a newer one at once, in an open tab too (1.3.2; once a day before); without the monitor it keeps its list for a week. Each has the route engine's own id for it (`engine.js fieldId`; the engine's airfields are among them) and a code that is never FR24's. It is added to FR24's airport tables in FR24's form (1.4.3: its tables alone, 12 ms at a time - not the list FR24 downloads, which FR24 then had to read whole, 70,000 airports, before drawing a pin), with the nearest FR24 airport's country and time zone, so the panel, boards, routes and search find it by id. It is added to the map's `airports` store only while in view at zoom 8 or more (400 at most). Where the map is comes from FR24's address (`/<lat>,<lon>/<zoom>`) while nothing is open, and from the area FR24 last asked its feed for once an aircraft or an airport is (1.3.2: the address is theirs then, and 1.3.1 took every pin off). The airport FR24's window is open on is always among the pins and is put in FR24's own tables of airports by id and by code, which its window and boards read. 1.3.4: every one of them is put in FR24's own tables of airports and answered by its airport database by id, IATA and ICAO code (its playback and aircraft panel look airports up so); FR24's search box (`/v1/search/web/find`) and its airport pages' search (`/api/v1/airports/search`) find them by code and name; FR24's airport lists (`Data/Airports`, `Data/AirportsByCountry`, `Data/AirportsByState`) count and list them by their ISO region's country and state; its closest airports include those with an ICAO code. Its FR24 airport answer (`common/v1` and `common/v2` `airport.json`), its airport API answer (`/api/v1/airports/<id>`: ICAO or GPS code, time zone, sunrise and sunset worked out) and its boards are made in the page. FR24's server sends a request for one of their data pages on to its airport search, so a link to one that opens its own tab ("More") is pointed at the nearest FR24 airport's page marked `?tl-oa=<code>`, from which FR24's router is moved to this airport's page; a tab that still ends up on the search page by that detour is taken on from there when a link to one was pressed within the minute, or when the tab is reloading or going back to one.

**FR24's aircraft directory** (`/data/aircraft`, 1.3.5) lists FR24's families and types of aircraft: mostly airliners, with no Bombardier Global and no Gulfstream. The page part adds the types FR24 does not list from the monitor's `/actypes`, kept a day by the userscript. A type FR24 lists itself is left to FR24. A family FR24 has under the same code gets only the types it lacks; the others come after FR24's own, most aircraft first. FR24's search on that page searches the same list, so it finds them too. Their family and type pages are made from a family and a type page FR24 really has, learned from its list (its biggest family). FR24's server has no pages of theirs. Three cases:
- FR24's router moves to one (its XHR, or fetch): the page part asks for FR24's page instead, waits for the monitor's page of the production list (`/actype`, through the userscript), and hands FR24 the result as theirs (`acPageOf`). The same goes for the list's next pages and FR24's reload of its pictures.
- A link pressed (FR24's cards, its search, a list's pages): it goes to FR24's page with `?tl-ac=<their address>`. A first load of that is made theirs as the page loads, from the monitor's page of it kept in the browser (the last 30), or filled when it comes. The address then reads as theirs.
- FR24's server sends one of their addresses elsewhere (typed, or loaded again): the extension's background sees where from, as with airports, and the page is made from FR24's.
(1.3.6) FR24's directory and its airport lists are built as the page loads, from what was added the last time, kept in the browser: the directory's additions, each country's and state's list (the last 8), the countries' counts. What is added is marked (`tl`, `tlN`, `tlAdd`), so it is taken back out before being added again and nothing is added twice. A list never opened before is hidden until its additions are in (5 s at most), and a page made from another FR24 page (an OurAirports airport's, an added family's) until FR24's app has drawn it - so what FR24's server drew of the other page is never seen. The userscript's answers have their own names (`oaDirGot`, `acDirGot`, `acPageGot`): each side hears its own messages, and in 1.3.4-1.3.5 an answer under the ask's name was asked again, without end.

The production list's rows are FR24's own form: registration, serial number, owner or operator, type, age (from the year built), and the photos this page has already found for them.

