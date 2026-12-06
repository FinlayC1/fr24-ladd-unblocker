# Changelog

All notable changes to the FR24 LADD Unblocker. Versions follow `MAJOR.MINOR.PATCH`. The userscript and the monitor are released together.

1.0.0 is the first release. The versions before it are the betas, labelled B: B22.31.12 is version 22.31.12.

## [1.4.6] - 2026-12-06

### In short
- **Search works on a phone again, and every time on a computer.** Since 1.4.3 the script hid FR24's note under its search results ("You can visit our blog for a complete guide to using search"). When FR24 showed that note before any results (its phone search page as it opens, or its dropdown before the first answer), the note sat alone in the box FR24 then puts the results in, and the script hid that whole box. The results FR24 drew in it afterwards were never seen. Only the note's own box is hidden now, and a box hidden earlier is shown again as soon as anything else is put in it.
- **Board rows of blocked flights show their flight numbers.** A row the script adds from the monitor's log (EZY308P, G-UZHB, at Belfast on 2 Dec) showed its callsign, and its card said "Flight N/A", "Scheduled departure N/A" and "Scheduled arrival N/A". The row now takes the flight number of its callsign, as the monitor and FR24's own rows have shown it, and its scheduled times from FR24's schedules of that number. The card shows the number and both scheduled times. A callsign whose number is not known yet is asked for once, and the board fills in when the answer comes.
- **The "On ground" list is never hidden with FR24's note under it.** The note ("To get more than 1 hour of aircraft on ground history...") was hidden with the first box round it that had a button in it. With a short list beside the note and no button of the note's own, that box was the list's, and the aircraft on the ground went with it. A box with the list's rows in it is never taken now.
- **A blocked flight is no longer lost into another flight's row.** A row of a blocked flight was merged into FR24's row of any flight of the same airline from the same airport within 45 minutes, so one of the two flights was missing from the board. A row with a known flight number is only merged into FR24's row of that same number.

### Fixed
- `05-ui.js` `hideSearchBlog`: the note's box only - its words and an icon beside them, never a box with the note alone in it nor one of FR24's named search parts (`data-testid="search…"`, a list or dialog); a box marked before that holds anything else now is shown again (`blogOnly`).
- `05-ui.js` `hideOgPromo`: never a box with rows of the list in it (`li`, FR24's schedule rows).
- `page.js`: FR24's search answer handed back as FR24 gave it when anything in adding to it fails (it failed the search outright).
- `06-boards.js` `boardList`: a rebuilt row (`log`, `live`) gets its callsign's number (`rowCsNum`, `fnKnown`); FR24's row of another number is never its duplicate (`byRoute` keeps each row's number).

### Added
- `06-boards.js` `rowSchedule`, `rowsScheduled`, `boardNums`: the scheduled times of a rebuilt row with a number (`schedOfLeg`: FR24's schedules of the number by its id, else the nearest within three hours whose airports fit, else the timetable); callsigns' numbers (`csFlightNumbers`) and numbers' schedules (`fnSchedules`) asked for the board's rows, the board sent again when any came. The airport data pages' rows get their numbers too (waited for a second and a half at most).
- `page.js`: a kept row's card (`archDetail`) takes the row's scheduled times; a flight followed here gets its callsign's number on its row and card (`csNum`), the open board read again when it comes; a board's kept rows sent again with numbers or times redraw the board (`archFill`).

### Tests
- `test/unit_146.cjs` (new): the search note with no results yet (the results' box left, the results drawn in it later seen), the note's words alone in a box, a box hidden before shown again, FR24's named search part; the "On ground" note beside a short list; EZY308P's number from `/csfn`, its row, FR24's U2999 from Manchester ten minutes later kept as its own row, FR24's own U2308 standing for it, a callsign with no number known as before, its STD and STA from `/fnsched` and the timetable, the row sent to the page, the board row and its card, a row with no number as before.
- `test/unit_143.cjs`: the check that FR24's whole track is read for a row the monitor has only a few points of runs only while the fixture's flights (27 Nov) are within FR24's week. Past it, the rows' own ends still ask FR24's playback, and the count said nothing.

## [1.4.5] - 2026-11-29

### In short
- **Airport boards show the same airport as the logs for helicopters and light aircraft.** For these flights (and any flight with no flight number) FR24 guesses the airport at the other end, and the boards used FR24's guess. M-SKTO's flight of 27 Nov from Truro to Liverpool was shown as "Perranporth QKA" on Liverpool's arrivals while its log correctly said Truro (EGHY). The boards now check FR24's airport against the flight's own track, the same way the log does, and use the field the track really came down at. FR24's airport stays unless the track ended more than 5 km from it and at least 3 km nearer another field. The card opened from the row shows the same airport.
- **"On ground" cards have the aircraft's pictures.** Where FR24 has none ("Aircraft photo not available", EI-ENV at Liverpool), the card shows this script's pictures of the aircraft. This works for FR24's own rows and for the monitor's, and takes three seconds at most.
- **"On ground" cards have every item.** FR24's on-ground card offered only "Aircraft info" and "Playback". It now also has "Flight info", "Bookmark aircraft", "Bookmark flight", "Download CSV/KML" and "Share", in FR24's order. The flight number comes from the flight's arrival row on the board, or else from the monitor's flight number for the callsign ("Landed as RYR90RT").

### Added
- **Board ends against the track** (`page.js` `naEndsFill`, `mxDataEnds`, `naEndsLight`; `06-boards.js` `onNeedEnds`, `endPlaceAt`): the rows of helicopters, light aircraft and gliders, and those with no flight number, send FR24's airport of the end (by id on the map's boards, by code on the data pages) and whether the aircraft is a helicopter. The userscript waits for the OurAirports fields and the strips (eight seconds at most), reads only the monitor's copy of the track (FR24's playback is not asked for these), finds the end's place as the log does (a helicopter's: a heliport airport, a field within 2 km, or a heliport within 1.2 km) and keeps FR24's airport unless `beatsAp` says the track came down elsewhere. The answer is kept by flight and end; a row filled here is not asked about again. The card's answer (`/arrivals/:id`, `/departures/:id`) gets the same end.
- **On-ground cards** (`page.js` `noteGround`, `groundPhotos`, `photosByReg`, `csNum`, `onCsNumGot`; `03-data.js` `onNeedPhotos` by registration; `07-boot.js` `csNum`): the on-ground list's rows are kept for their cards (aircraft, flight, callsign, the address where known). FR24's `/on-grounds/:id/aircraft-images` with no pictures, and the monitor's rows, are answered with this script's pictures: by the address where known, else by the registration (the registers' address for it, else JetPhotos). "Flight info - <number>" is added after "Aircraft info" and opens the flight number's page in a new tab.

### Tests
- `test/unit_144.cjs`: a helicopter's board row with FR24's airport (Perranporth) checked against the monitor's track (Truro Aerodrome found; FR24's airport kept where the track agrees; FR24's playback not asked), the card opened from the row, a row filled here not asked again; an on-ground card's items (the callsign's number asked once, Flight info, both bookmarks, Download, Share), the number from the arrival row, its pictures by registration and by address, FR24's own pictures kept, none at all answered at once.

## [1.4.4] - 2026-11-28

### In short
- **Playback opens fast again.** The monitor stood still for 6 to 14 seconds each time it looked up a flight's FR24 positions: it read a whole day's index (over a million lines on a busy day) for every one of the four days a playback looks at, in each of its three stores. Lookups now take a few milliseconds, and the monitor uses far less memory. When the monitor has only part of a flight, the player asks FR24's live trail and FR24's playback together instead of one after another (up to 35 seconds before).
- **FR24's own track at the density of FR24's live map.**
  - A flight open on FR24's map: its whole trail, every point the map draws, is kept in the browser and sent to the monitor (1.4.3 sent a thinned copy). It is sent again as the flight goes on and once it is down. The player uses it straight away.
  - A flight of the last day opened in the player: FR24's trail of it is asked for at once, also on log pages with no map open.
  - The monitor asks FR24 for every flight's whole trail as it comes down, as before. It now starts at 15 a minute and rises to 120 a minute while FR24 does not push back, asks four at a time, and no longer floods its queue with flights it lost track of up high (8 in 10 were wrong). A flight it loses near the ground (below 2,500 ft) is still asked for.
- **STD and STA on rows past what FR24 and the monitor kept.** A row's scheduled times come from its flight number's timetable: the same route, the same IATA season, the same local time (that day of the week first), and only where the row's own take-off fits it. They are marked as coming from the timetable when you point at them. The timetable is what the monitor has kept since 1.4.3 and FR24's own rows on the page, so rows from last summer stay "—" until the monitor has seen that season's flights.
- **Airport board cards on a phone have every item.** FR24's phone layout leaves out "Bookmark aircraft" and "Bookmark flight", and some cards have no "Download CSV/KML" or "Share". They are added to every card that lacks them, FR24's own cards included. Bookmarks go through FR24's own bookmarks, so they show in its Bookmarks list.
- **The playback map takes all of the main map's settings:** ATC boundaries (red, green or blue), aeronautical charts (high, low, navaids) and oceanic tracks as well as the style, brightness and day and night line. Each one is shown as FR24's map shows it, with this script's opacity for ATC boundaries and charts. Oceanic tracks are shown on flights of the last 18 hours only (FR24 has the tracks of now).
- **The night on the playback map stays in place when you zoom.** It moved at every turn of the wheel. The brightness no longer leaves the map's edges bright while it zooms.
- **Dragging the plane along the playback slider no longer stops** with the "no entry" pointer.
- **The playback graph looks like FR24's "Speed & Altitude graph"** on its live page: its dark panel and keys, ground speed in yellow and altitude in blue as smooth lines, each on its own scale, the times below, and FR24's white box for the moment under the pointer.
- **The aircraft log page on a phone shows three pictures** in a phone's browser as well as in the app, and for aircraft whose pictures come from this script.

### Added
- **The monitor's fast indexes** (`monitor/fr24raw.cjs`): a day still being written is read as bytes into number tables, taking in only the lines added since the last read; a day over is packed once, in the background, into a sorted table beside it (`.fx`, `.hx`), searched in a few reads. A day written to after it was packed is read live until packed again. `packNext`, run by the monitor for its three stores a day at a time (`monitor.cjs`).
- **FR24's live trail in the browser** (`page.js` `trailFull`, `feedHdrSaved`, `bgFollowTrail` with a key; `03-data.js` `onTrailFull`, `fr24LiveSend`, `fr24LiveTrail`): every point of a flight's FollowFlight trail. FR24's public feed headers (device id, platform, grpc-web markers, never an authorization or cookie) are kept in FR24's own storage for pages with no map. Sent to `/fr24track` at most 90 an hour from one browser.
- **The player's track** (`06-pbpage.js` `pbFr24Track`, `pbFr24Merge`): the monitor's whole track played as soon as it is in, with nothing asked of FR24; otherwise FR24's live trail and FR24's playback asked together. The old pages' player asks FR24's playback at once, as before, for FR24's own details of the flight. Used by the phone player, the old pages' player (`06-classic.js` `clTrack`), track downloads (`06-acpage.js` `onTrackFile`) and rebuilt logs (`pbFr24Of`, now in parallel).
- **Timetable times** (`06-pbpage.js` `schedInfer`, `iataSeason`, `tzOffAt`, `fr24RowScheds`).
- **Board card items** (`page.js` `cardExtras`, `cardFacts`, `cardBm`, `bmStore`): FR24's own bookmarks store; a flight in the air shared as FR24's live page of it.
- **The playback map's layers** (`page.js` `clmLayers`, `clmOceanic`, `clmNight` as Google's own polygons, `clmGPath`; `06-classic.js` `clMainSet` `atc`, `navdata`, `oceanic`, opacities; `clFr24Overlays` on the fallback map).
- **The graph** (`06-classic.js` `clChart`, `clChartAt`, `clSpline`, `clHcAxis`): Highcharts' own spline and scale rules.

### Changed
- `fr24keep.cjs`: the rate rises 5 a minute every 5 minutes while flights are due (up to `perMinMax`, 120), drops on FR24 pushing back, four at a time (`parallel`); due flights left more than 25 minutes are dropped; a flight lost from the scans is asked for only below `lostAlt` (2,500 ft). A browser's copy sent while the flight still flies is kept without ending the monitor's own ask for it.
- `06-acpage.js`: a third picture in the page header (hidden on the old page, shown by the phone layout), and the next of this script's pictures where FR24 gives fewer than three.
- `06-classic.js` slider: no native drag or text selection; the pointer kept until it is let go.

### Tests
- `test/unit_144.cjs` (new): the monitor's indexes (the same answers before and after packing and over a restart, a day grown after packing, lines not of the form, leading noughts, today's lines, pruning), FR24's live trail kept and sent (and the hourly limit), asked by key, the player's track (the monitor's whole track alone; FR24's live trail and playback together where it has part), timetable times (seasons, routes, the take-off's fit, the day of the week, midnight), board card items and FR24's bookmarks, the feed headers, the night's shapes.
- `test/unit_trailmap.cjs`: the night as Google's shapes, unchanged by zooming and moving; ATC boundaries, charts and oceanic tracks.
- `test/unit_classic.cjs`: the graph (keys, colours, scales, times, the box under the pointer), the slider drag, three pictures outside the app, the new settings sent and drawn on the fallback map.
- `test/unit_143.cjs`: the keeper's new pacing, a row a day later now given its timetable's times.

## [1.4.3] - 2026-11-27

### In short
- **The iPhone and iPad app updates itself.** A new version is offered as the Android app offers it: "Update available. Version x of LADD Unblocker is out (this phone has y). Update now?" when the app opens, and from the page's Update button. Update downloads it, checks it and loads FR24 again with it. Nothing to reinstall. Install 1.4.3 by hand once; it updates itself from then on.
  - It only takes a script signed with the project's own key (the one the Android app is signed with) and made for that very app.
  - iOS does not let an app install its own `.ipa`. A release that changes the app itself, which is rare, still opens its release page, and the new `.ipa` is installed the same way as before.
- **FR24's map and panels load at their own speed again.** Since 1.4.2 FR24's airport pins (its own and the OurAirports ones) and flights' airports showed nothing, or "N/A", for up to 20 seconds on a phone. The script was putting all of OurAirports' 63,000 airfields into FR24's own airport list, which FR24 then had to read before drawing anything; until 1.4.2 that list usually was not ready in time. FR24's list is now left as it comes, and the airfields are added to FR24's tables a slice at a time, as before for those it already had. The landing-site and heliport lists are also built in slices, so the page keeps responding while they load.
- **FR24's padlocked serial number (MSN) in its player is filled**, from the same registers and picture sites as the log pages.
- **Playback uses FR24's own track.** The player draws FR24's own positions of a flight, as FR24's player does. Public ADS-B is used only where FR24 has nothing of the flight: before FR24 picked it up, after it lost it, and in a gap of ten minutes or more. Before, ADS-B filled every gap of a minute, and the monitor keeps an airliner's position only every three minutes, so most of a playback was ADS-B.
  - **The monitor now keeps FR24's whole track of flights**, every point FR24 has, so they still play as FR24's own after FR24's week. It asks FR24 for each flight's track as the flight comes down, 15 a minute: the flights FR24 hides (blocked aircraft) and flights someone asked about first, then light aircraft, helicopters, business jets and flights in the monitor's area, then the rest. A flight FR24 loses before it comes down, as helicopters and light aircraft often are at low level, is asked for three minutes after it drops out. It also asks FR24's playback of flights someone opened whose kept positions are few.
  - This starts once the monitor is updated. Flights from before then keep the positions the monitor had of them: one a minute or so from its scans.
  - **Every browser adds the flights it shows.** A log row or a played flight of FR24's week whose track the monitor has only a few points of is read from FR24 and sent to the monitor. The monitor keeps it only where it agrees with its own positions of that flight.
  - In the app, FR24's playback is asked through FR24's own page, as FR24's site asks it. FR24 may refuse the app's own requests.
- **Flights older than FR24's week play in the app.** FR24's own player sends a free account to its "Search for flights" page for those. They now open in this script's player. A flight that cannot be found says so, with a Back button, instead of leaving the search page.
- **Old-style log pages after FR24's own links.** An aircraft or flight-number page opened from FR24's search box, a board or the map, without a page load, was FR24's new page. It is now loaded and drawn as the old one.
- **Related flights in the player.** Flights played here list the aircraft's, flight number's and callsign's previous and next flights, as FR24's own do. FR24's padlocked "Previous" on its own flights now opens.
- **The player names a flight's ends as the log does.** Where its track begins or ends low and slow: FR24's airports, OurAirports' fields and heliports. M-PORT's flight of 27 Nov played "N/A - N/A". A flight still in the air shows where the map's route of it goes, when that is sure.
- **Log pages name OurAirports fields even when the lists arrive late.** M-SKTO's flights of 27 Nov landed at Truro Aerodrome. The phone showed "Perranporth?" and blanks, because the landing-site list (12 MB) came in after the rows were filled and they were never named again. They are now. A monitor answer lost on a slow connection is asked for again.
- **Board cards of this script's flights:** "Download CSV/KML" (FR24's own positions as kept, else the public ADS-B track) and "Share" (the phone's share sheet, else the link copied), in FR24's style. The runways are filled as soon as a card opens, and the runway at the other end is asked for by the flight.
- **The old pages' playback map draws the trail as FR24's main map does.** The line is see-through, each position's dot is its own colour (they were black), and the dot under the pointer turns white. FR24's tooltip (white, rounded, with its pointer) shows only where the main map has "Show trail tooltip" on, and in the main map's units. Coverage holes are FR24's thin dotted line.
- **The playback map takes the main map's settings**: its map style (FR24's own styles too: greyscale, both radars, aubergine, black and white), its brightness, and its day and night line at the moment played. They are read again at each Play. A style picked in the player's own menu holds for that page only.
- **Every log goes back a year.** Aircraft logs, and the rows under FR24's own week of an aircraft FR24 lists, go back 365 days (they went back 220 and 90). Flight-number logs keep and show a year (they kept 100 days). The monitor reads a year of adsb.lol's archives; one that had 220 days reads the older ones in the background.
- **Rows older than FR24's week show FR24's STD and STA.** The monitor now keeps FR24's scheduled times of every flight its boards see for a year: FR24's airport boards and schedules, and FR24's own log rows that browsers show. Older rows of an aircraft's or a flight number's log take them by FR24's id of the flight, or by its flight number and time. Times from before this version are only those of the boards' last week: the rest of the older rows stay "—".
- **FR24's "visit our blog" note under search results is gone**, everywhere the search box is.
- **The app's aircraft pages show FR24's three pictures**, one after another, as FR24's own pages for a phone do.

### Added
- **The iPhone app's script update** (`ios/App/ScriptStore.swift`, `Updater.swift`, `Policy.swift` `updateFiles`): a release's `fr24-ladd-unblocker-ios-update-<id>.json` (`ios/update-manifest.cjs`: the script, its hosts, the version and the id of the app's native part, `ios/shell-id.cjs`, which names the file) and its `.sig` are downloaded when Update is pressed, checked and kept in the app's own files.
  - Offered in the Android app's words, with Update and Not now (a version put off is not offered again on opening, only from the page's Update button), and the Android app's notes over the page ("Looking for an update…", "This is the latest version", "Downloading version x…").
  - An app whose native part the release changed finds no update named for it, and is offered the release page.
  - Taken only with a signature by the project's key (RSA PKCS#1 v1.5 over SHA-256), checked with the certificate built into the app (`ios/update-cert.pem`, the Android app's signer), only for the app's own native part, and only when newer than the app.
  - Checked again at every start. One no newer than the app (a newer `.ipa` installed since) is deleted.
  - Once kept, the new script and its hosts are put into the page and FR24 is loaded again with them. A download or check that fails offers the release page.
- **The release signs it** (`ios/sign-update.sh`) with the keystore the Android app is signed with, checks the signature with the app's certificate before publishing, and attaches both files. Without the key, or with a signature that does not match, it is left out with a warning.

- **FR24's whole tracks on the monitor** (`monitor/fr24keep.cjs`, `CFG.fr24Keep`): FR24's trail of each flight as it comes down (FollowFlight, once down; `perMin`, 15 - some 21,000 flights a day), FR24's playback of flights asked about with only the scans' points (`pbPerMin`, 3; an hour's pause when FR24 refuses), and `POST /fr24track` - browsers' copies, kept only where at least two of the monitor's own positions of the flight lie within 3 km of the track (four in five), 120 an hour from one address. All into `fr24scan` (its disk guard). `/fr24ends` gives each flight's `n` and `sp` (only the scans' points); `/fr24raw` asks FR24's playback of such a flight.
- **The browser's FR24 track** (`03-data.js` `fr24PbJson`, `fr24PbParse`, `fr24TrackSend`): every FR24 playback asked through one helper - in the app through FR24's page (`page.js` `fr24ApiReq`, that one address, credentials included, else omitted), else as before; FR24's whole track sent to the monitor once per flight. `06-pbpage.js` `pbFr24Whole`: the player's flight from FR24 within its week when the monitor has only the scans' points. `06-acpage.js` `fr24KeepLater`: log rows with `sp` read in the background (one every two seconds, fifteen a page).
- **Related flights** (`06-pbpage.js` `onPbRelated`; `page.js` `mxPbRelated`, `mxPbRelPut`): from the monitor's `/fr24of`, the aircraft's log, `/fr24fn` and `/flights`; FR24's padlocked Previous opened with the same flight of ours (within half an hour), else the aircraft's flight at that take-off.
- **Board card items** (`page.js` `cardExtras`, `cardRwyMore`; `06-pbpage.js` `onCardRwy`).
- **The playback map's settings** (`06-classic.js` `clMainSet`): the main map's, as FR24 reads them on opening - the page's `dispatcher.settings`, FR24's own `settings` in the site's storage when not signed in, and `tl.mx.settings` over all - sent with `init` and each `track` (`set`, `type`). `page.js`: `clmStyles` reads FR24's styled map types and their colours from its map's build file (`clmChunk`, `clmLitAt`, `clmLitJson`; on FR24's server, at run time), `clmColFn` FR24's trail colour function; `clmBright` (a black sheet in the map's lowest pane, 1 - brightness), `clmNight` (`clmSun`, `clmRing`: four rings about the night's centre, 25 of 255 each), `clmTipMake` / `clmHover` (FR24's tooltip; `CLM_SPD`, `clmNum`).
- **FR24's scheduled times** (`monitor/fr24fn.cjs` `noteSched`, `schFlush`, `sched`, `schedMatch`, `schedFor`; `boards.cjs` `schedOk`, `eachRow`, the rows' `sx`): kept a year by FR24's id in `fr24fn/<month>/S<b>.txt`. `GET /fnsched?fn=`; `/fr24fn` gives each flight `std` and `sta`. The browser (`06-pbpage.js` `fnSchedules`, `schedOfLeg`, `wantScheds`) asks a year at once per flight number, once an hour; `legRowHtml` draws them.

### Changed
- The app's own update texts (LADD Unblock window) say how the iPhone app updates itself.
- `pbFr24First`: public ADS-B only outside FR24's positions and in their holes of ten minutes or more (it filled every gap of a minute).
- Log rows' ends from their own tracks are named again when more places come in (`endsCellsNow`, `placesSig`; an end named before is replaced), and a lost `/fr24ends` answer is asked for again (three times). Their hover text is plain text.
- The player's ends (`pbFlight`): the field where the track begins or ends low and slow (`placeAt`, `heliAirportAt`), a leg's unknown end no longer hiding the track's; a flight in the air: the map's sure route.
- In the app, a play of an FR24 flight older than FR24's week goes to this script's player (`06-phone.js`, `page.js` `mxPbPhoneUrl`). `06-classic.js` `clRouteWatch`: a move by FR24's router to an aircraft or flight-number page loads it. `page.js` `mxPbVeilFail`: a flight not found says so.
- `05-ui.js` `hideSearchBlog`; `06-classic.js`: the third picture in the app.
- `page.js` `listFetch` / `patchList`: FR24's airport list is no longer held up to 4 s for the OurAirports list, nor given its rows; `oaFillTables` (12 ms slices) runs whenever FR24 makes its tables anew, once per tables and rows; `LISTS_V` 2 makes FR24 fetch its list whole once, dropping the copy it kept with them. `engine.js` `setFields` / `setHeliports` take `{ append, later }`; the browser builds both 2,000 rows at a time (`03-data.js` `sites.setFields`, `oaSet`, `oa.heliReady`).
- `page.js` `mxPbWants` `msn` / `06-pbpage.js` `pbInfo` `wantMsn`: FR24's player's padlocked serial number.
- `page.js` `clmDraw`: the trail laid on as one at 100 of 255 (drawn whole on its own canvas first), its dots their own colour, FR24's dotted line over holes of two minutes (five where the track is a point every few minutes), along the great circle; the hovered dot white. `06-classic.js` `clDrawTrack` (the map drawn here when Google's cannot be had): the same look, the main map's brightness on its tiles; `CL_MAPTYPES` has FR24's newer styles; the player's style is no longer kept (`tl.classic.maptype`).
- `HISTORY_DAYS` and `OLDER_DAYS` 365 (were 220 and 90); monitor `archiveDays` 365 (was 220), `FILL_DAYS` 365, `fnDays` 365 (was 100). The flight-number index answers up to 1,000 flights, the world log's rows of a number 900 (eight seconds of work).
- `monitor.cjs` `keepPrio`: the flights FR24 hides (`ident.ids`, `ident.flights`) first. `fr24keep.cjs`: `perMin` 15 (was 10); a flight seen up and gone from the scans three to fifteen minutes asked for once (`lost`), asked again as it comes down when the scans see it again.
- `03-data.js` `onFr24ApiRes`: only an answer key of the form this side makes (CodeQL).

### Tests
- `test/unit_143.cjs` (new): the monitor's whole tracks (and flights FR24 loses up high), the player's track, M-SKTO's log of 27 Nov with late lists and a lost answer, the search note, three pictures, related flights, the player that cannot be found, board card items, a year of logs (a flight number flown twice a day for a year), FR24's scheduled times kept, written, matched and drawn on a row of 20 days ago.
- `test/unit_trailmap.cjs` (new, Chromium): the playback map with a stand-in for Google's map - the trail's pixels (the line at 100 of 255, no darker joins, the dots their own colour, none black), the hovered dot, FR24's tooltip (its look, its place, its units, only when on, gone 200 ms after), FR24's styles read from a build file of FR24's shape, brightness, the night's shade by the moment played, holes.
- `test/unit_classic.cjs`: the main map's settings read (signed in and out, this script's kept ones over FR24's), sent to the map, the toolbar's style, the fallback map's picture and brightness, read again at the next Play.
- `test/unit_archive.cjs`: a year of archive days.
- `test/unit_iosupdate.cjs` (new): the native part's id; the update's contents; signing with JKS and PKCS12 keystores as the release's, checked as the app checks it; one byte changed refused; a key that is not the app's never published; the certificate pinned; the app, its build and the release using the same names and checks.

## [1.4.2] - 2026-11-20

### In short
- **Log pages open all at once.** An aircraft's page, a flight number's page and a blocked aircraft's log are shown when everything in them is in: the rows' airports (OurAirports fields included), the serial number, the age and the flights before FR24's week. Nothing changes after the page appears.
  - A page opened within 20 minutes of another uses the monitor at once, without waiting for its check again.
  - The landing-site and OurAirports lists were downloaded again on every log page. They are now read from the copies kept in the browser.
  - FR24's own track ends of a finished flight are kept, so a log opened again asks FR24 for none of them.
- **The app's own phone layout of log pages is back.** Since FR24's redesign the app showed FR24's new log pages on every aircraft and flight number. The old pages are rebuilt in the app too, and laid out for a phone as before: the flights by year, each opening to its times and Play. Play still opens FR24's own player for a phone.
- **Blocked aircraft's logs come from the monitor in the app again** (M-PORT showed FR24's "No flights found").
- **FR24's search box works again.** The script's own background lookups in FR24's search (each aircraft's operator) went a third of a second apart and were repeated after every refusal, until FR24 refused the browser's searches altogether, the user's own included. They are now made only for aircraft being looked at, two seconds apart, and stop for 15 minutes when FR24 refuses one.
- **Airport boards at OurAirports fields are complete.** The monitor now checks each light aircraft's and helicopter's flights against FR24's own. M-SKTO's Blackpool to Newcastle flight of 19 Nov, with 18 minutes on Axis Business Park's helipad that no receiver heard, is two flights. Its return "to Ince Blundell", heard low 12 km away, ends at the helipad where FR24's track has it down.
- **Boards agree between browsers.** A flight set right as landing somewhere other than where FR24 guessed is left off the airport FR24 named, on the monitor's boards and in every browser. Before, only a browser that had opened the aircraft's log did so. A diversion stays where it was going, as FR24 shows it.
- **Flight numbers on rebuilt rows almost everywhere.** The monitor learns each airline callsign's flight number from FR24's airport schedules as well as its map, and from the flight numbers FR24's own rows show any browser's log page. Each browser keeps those it has seen for 60 days.
- **A flight number's log goes back past FR24's week from the first day.** Its flights before the monitor's own record began come from the monitor's world log (adsb.lol's archive), found by the callsigns FR24 has shown for that number, and play from public ADS-B.
- **Play on a board card from an OurAirports field opens FR24's own flight** (m-skto#42a36d3a), not one rebuilt from ADS-B (#ff424c35...), once the monitor has matched the flight to FR24's.
- **Playback on a computer is on Google's map again, with FR24's own track system:** the trail coloured by altitude with its points (hover one for its time, ground speed and altitude), gaps dashed, FR24's aircraft picture for the type, and airport and OurAirports pins.

### Fixed
- Store reads made before the browser's database was open answered "none kept" (`getHist`, `hexAsync`). They now wait for it.
- An aircraft's identity was looked up from scratch on every log page (the monitor, JetPhotos, FR24's photo list and FR24's own page again) because its saved record was not read first.
- The map panel's "Recent flights" warm-up ran on log pages: it downloaded FR24's aircraft page again and asked FR24's playback of twelve flights, ahead of the rows' own asks.
- What changed in the last moment before leaving a log, flight or data page was lost. It is now written out when the page is left or hidden, as on the map.
- A log's rows never asked the monitor for their flights' ends when its first check took longer than eight seconds (a phone on a slow connection). They ask again once it answers.
- The monitor's report from a browser lost what it carried when the request failed.

### Added
- **Monitor:** each airline callsign's flight number from FR24's schedule rows (`boards.cjs` `onRow`, and the boards kept on disk, read once a minute after start), and from browsers' reports (`/report` `csfn`, never over one seen in the last three days; `fr24fn.cjs` `noteCs`, `csOf`).
- **Monitor:** a callsign index for each day of the world log (`STORE/world/<day>.csi`, built newest first in the background and again when a day is rewritten). `/fr24fn` adds the world log's flights of a flight number's callsigns (`w: 1`, no FR24 id, airport ids) before the monitor's own index of it.
- **Monitor:** `fr24Fix`: a light aircraft's or helicopter's flight split at FR24's own flight boundaries where it was down at a place, and its ends moved to where FR24's positions have it down over a weaker end here. Flights kept from the last three days are checked in the background. FR24's rows of a flight set right are left out of another airport's `/board`.
- **Browser:** the monitor's last good check kept in localStorage (`tl.mon1`: the shared monitor's address and when, nothing else; never for a monitor set in the window or turned off).
- **Browser:** FR24 playback ends of finished flights kept (`fr24PbEnds1`, the last 500); callsigns' flight numbers seen kept (`csFnSeen1`, 60 days).
- **Classic playback map:** the Google map FR24's own page loads, FR24's trail (altitude colours, its points with their time, ground speed and altitude, gaps dashed), FR24's aircraft picture for the type, and airport and OurAirports pins.
- Tests: `test/unit_142.cjs` (new); `unit_monitor2` 1.4.2 block.

### Deploy
- The monitor needs `deploy.sh --restart` for the boards, the flight numbers and the world log's flight-number history.

## [1.4.1] - 2026-11-19

### In short
- **FR24's log pages look as they did before its 19 November redesign.** On a computer, every aircraft page, flight-number page and playback is drawn in the old design again: FR24's header, the breadcrumbs, the grey title bar with the aircraft's facts and pictures, the table of flights with KML, CSV and Play, and the playback panel over the map.
  - It uses FR24's own stylesheets for those pages, still on its server, so it looks exactly as it did.
  - Everything this script did on the old pages works again: rebuilt logs, the flights before FR24's week, flight numbers blue and linked on rebuilt rows, the airports FR24 guessed replaced, and the padlocked figures filled.
  - FR24's new playback page (`/data/playback/<id>`) opens the aircraft's page and plays there, as before.
  - The new switch *Old-style log pages* turns it off.
- **Every Playback in the app opens our player.** That includes the Playback in a live aircraft's panel and in its recent flights, which still opened FR24's old player for a computer.
- **The map draws cleanly when zoomed.** The app's *Map drawing: compatible mode* fixed aircraft and airport pins breaking up and smearing on a Samsung phone. It is now on by default; the switch can turn it off.
- **Playback names its flight in full,** as FR24's own does:
  - its airline and logo, or the aircraft's operator or owner (no more "Private owner" where the registers name one);
  - its flight number beside the callsign, which opens the flight number's log;
  - its airports, from the aircraft's log, the monitor's or its own track;
  - its runways.
- **A long flight plays whole on the phone.** JDI01, Cincinnati to Manchester, stopped at Newfoundland in the app but was complete on a computer.
- **A flight number's log goes back past FR24's week.** Older flights come from the monitor's own record of FR24's map. That record starts with this version, so the history grows from the day the monitor is updated (`deploy.sh`).
- **OurAirports fields can be searched** on FR24's flights page (EGOW, Woodvale).
- **The player's back button says "Flights"** and goes back to the log the flight was played from. It said "Playback" and opened FR24's "Search for flights to play".
- **Runways come from the monitor alone, as the page opens.** Every take-off and landing is logged there. Nothing is worked out in the browser and FR24 is not asked.
- **OurAirports fields win over the airports FR24 guesses.** FR24 had M-SKTO "Blackpool -> Liverpool" on 19 Nov, but its own track came down on Axis Business Park's helipad in Gillmoss, 11 km away. The log and FR24's player now show the helipad.
- **"N/A" is replaced much sooner on the phone,** and the phone's small panel (the normal view) shows the registered owner instead of "Private owner".
- **A page opened just now no longer misses the monitor.** Runways, owners, the monitor's flights and the first "On ground" board were left out until its first check had answered.
- **A blocked aircraft's log is there as its page opens.** M-PORT's page in the app sat empty for five seconds, then took ten more. Its flights and its owner, serial number and age now come from the monitor straight away.
- **Flights before FR24's week show at once** under FR24's own rows, and show their flight number (U22265, not "(EZY64HA)"), as FR24's rows do. A flight number's earlier flights no longer wait for the OurAirports list.

### Added
- **FR24's old log pages** (`src/main/06-classic.js`). FR24's new pages (Inertia components `Data/AircraftRegistration`, `Data/FlightHistory`) carry their data in `#app[data-page]`; it is read as the page opens and drawn in the old pages' own markup, ids and classes.
  - FR24's new page stays in the document, hidden except for its header, which is the same header the old pages had.
  - The old pages' stylesheets load from FR24's server in their old order, before FR24's own: Bootstrap 3.3.7, `screen_new.css`, `nav-top.css`, `fr-components.css`, `pages/data/aircraft.aircraft.css` or `flights.flight.css`, `main.*.css`. Nothing of FR24's is copied into the script.
  - Rows: FR24's statuses as the old pages wrote them ("Landed 16:25", "Estimated 21:19", "Estimated departure 22:12"), times local to each airport, KML and CSV by FR24's id, *Live* for a flight in the air, *Share* for one not flown yet.
  - The playback panel and map: FR24's own track of the flight (`flight-playback.json`) with its median flight time and arrival delay; the map 600 px high with the page over its foot, as the old page script laid it out; play, pause, the slider, follow, great-circle route and the chart. The map is Esri's (satellite with roads and places, like the old "Hybrid"; the settings menu offers Terrain, Roadmap, Greyscale, Radar (dark) and Satellite) with FR24's own airport pins.
  - The few icons the old pages took from a picture set FR24 no longer serves are drawn as plain shapes. The panel's logo is FR24's own, from its header.
  - A move to another page inside FR24's new app (its header's search) loads that page, so it is drawn the old way too.
  - Off in the app, which keeps its phone layout of FR24's new pages. Switch: `classic` in the LADD Unblock window.
- **The monitor's flights by flight number** (`monitor/fr24fn.cjs`, `GET /fr24fn?fn=`, `GET /csfn?cs=`).
  - FR24's map feed is now asked for each flight's number (`flight`, `monitor/fr24.cjs` `MASKS`).
  - Every flight the scans see with a flight number is followed: FR24's id, callsign, aircraft, FR24's route, and when it was seen take off and land. It is written by flight number 45 minutes after it was last seen and kept 100 days (`fnDays`).
  - Each airline callsign's flight number as FR24 last showed it (EZY327L: U2414), kept a year.
  - FR24's positions of every flight now keep its flight number and route with them (`fr24raw.cjs`).
  - `/status` shows its counts.
- **A flight number's earlier flights** (`src/main/06-acpage.js` `fnOlderRows`): under FR24's own rows on its log page, in FR24's markup, newest first. Each one's Play is FR24's player of that flight by its id, its track FR24's positions the monitor kept. Its KML and CSV are made from them.
- **FR24's own player of one of its own flights** (`src/page.js` `mxPbEnrich`; `src/main/06-pbpage.js` `pbInfo`): what FR24 leaves out is filled into its page data.
  - The aircraft's operator or owner for "Private owner" (G-WAPA).
  - The airports at its ends where FR24 has "N/A": where FR24's own track on the page began and ended down at a field, sent back at once; else the aircraft's log or the monitor's.
  - An airport FR24 gives that its own track never came near: the field it came down at instead (below).
  - Its flight number where FR24 has none.
- **A flight's runways at both ends in one answer** (`GET /rwyof?fid=&hex=&off=<airport>,<time>&on=<airport>,<time>`, `monitor.cjs` `rwyOfFlight`): by FR24's id, else by the aircraft and its times (the blocked flights' log, then FR24's flights of the aircraft then). Each one is as logged, else worked out on the monitor from the positions it keeps.
- **FR24's flights' first and last positions, forty at once** (`GET /fr24ends?f=<fid>[:<time>],...`, `monitor.cjs` `fr24Ends`), from every store of FR24's positions.
- **OurAirports fields over FR24's guessed airports** (`src/main/06-acpage.js` `beatsFr24`, `beatsAp`): FR24 names a nearby airport for many flights with no plan filed.
  - An end is replaced only where FR24's own track is down there: on the ground, or a helicopter within 500 ft of the field, and slow.
  - The field must be over 5 km from FR24's airport and 3 km nearer the track's end. A flight lost in the air keeps FR24's airport.
  - In the aircraft's log the cell's title says what FR24 gave. The next flight's end copied from it follows it.
  - FR24's player of the flight the same (its destination only once the track ended ten minutes ago).
- **The phone's small panel** (`src/main/05-ui.js` `smallOwner`): the registered owner over FR24's "Private owner" while the full panel is not drawn. The registers are asked once if it is not known yet.

### Changed
- **The app's Playback** (`src/page.js`):
  - FR24's map opens a flight's playback in a new window (`window.open`) of the aircraft's log page. In the app that is now our player, in the same page, with no window.
  - The app routes every Playback to our player whatever the page's width. Before, the check read the width before FR24's page had set it (the phone's WebView lays a page out 980 px wide at first), so the panel's Playback went to the old player.
- **Map drawing: compatible mode** is on unless switched off (`mapSafe`; `src/app/shim.js`). The switch saved by 1.4.0 is no longer read.
- **Our player's flight** (`src/main/06-pbpage.js` `pbFlight`):
  - The aircraft's saved log is read before its flight is looked for. A page opened just to play it had nothing loaded, so no flight was found: no airports, and the track was cut at its first gap.
  - Then the monitor's flights of it (`/legs`).
  - Else the flight is built from its track as its log would build it, with a gap (an ocean) inside it.
  - FR24's airports, OurAirports' fields and the landing sites are read first; the ends were "N/A" without them.
  - Its airline comes from its callsign (with FR24's logo by the airline's id), else the operator or owner the registers name. The registers are asked if the aircraft is not known yet.
  - Its flight number: FR24's own of the flight, else the monitor's for its callsign, else an airline's numbered callsign with its IATA code (UAL972: UA972).
  - Its route falls back to FR24's, as the monitor kept it with the flight's positions.
- **Runways on the player come from the monitor alone**:
  - Our flights ask once for both ends (`/rwyof`). A monitor before 1.4.1 is asked end by end as before.
  - FR24's own flights ask by FR24's id at once, and again every minute and a half while none has come. FR24's times written as dates are read too.
  - Nothing is fitted in the browser and FR24's API is not asked for a track (`onRwyWant`). The track fits of the first 1.4.1 build are gone.
- **The monitor's first check is waited for** (`monReady`, up to a few seconds) before a one-off ask goes without it. `monUp()` was false on a page opened just now, so its runways, the flight's FR24 positions, the monitor's flights of the aircraft, its owner and the first "On ground" board were left out for good.
- **The aircraft's log rows** (`fillFr24Rows`):
  - Every row's own track's ends come from the monitor in one ask as the page opens. FR24's playback is asked only for a flight whose ends are wanted that the monitor has nothing of, or has only short of the ground.
  - The flight in the air now gets its FROM from where its own track began.
  - FR24's TYPE CODE is read from its own row; the rows' text ran together, so a helicopter could be taken for an aeroplane.
- **FR24's player of one of its own flights** sends its ends back as soon as they are known. The owner and flight number follow. On a phone the ends waited for the monitor and the log first.
- **Heliports and strips arriving** (OurAirports' list, the landing sites) work out the flight on screen again at once, instead of at the next round 15 seconds later.
- **The phone's small panel** writes FR24's own words back only where ours is still shown there.
- **A blocked aircraft's log page** (`bootAircraftPage`, `loadHistory`):
  - It no longer waits, one after another, for the OurAirports list (up to 4 s), the saved records (2.5 s) and hexdb's lookup of the address (4 s). It starts with the address seen flying under the registration, else FR24's own on the page. hexdb's answer is used if that address shows no flights. The rows are drawn again when the OurAirports list comes in.
  - The monitor is asked for the log of an aircraft looked at whether or not this device knows it is blocked. M-PORT, not yet known as blocked here, was read day by day from the public sites.
  - The monitor's days are taken before the landing-sites list is in; that list is waited for only before a day is built here.
  - Its header takes the owner, serial number and age from the monitor in one ask before the registers are asked (`monIdentity`).
- **Rows rebuilt from public ADS-B** (`legRowHtml`): an airline callsign's flight shows its flight number, linked to its flight page. The numbers come from the monitor's record of FR24's callsigns, all of a page's in one ask (`csFlightNumbers`, `/csfn`), else an airline's numbered callsign in IATA form. Other flights keep their callsign.
- **An aircraft FR24 lists itself:** its flights before FR24's week no longer wait for today's track (up to a minute) before they are loaded.
- **A flight number's page:** neither FR24's rows nor the earlier flights under them wait for the OurAirports list (up to 4 s at the page, 6 s more for the earlier flights); those use FR24's own airport codes.
- **The data pages read the OurAirports list as they open**, and an airport search waits up to three seconds for it. EGOW found nothing on FR24's flights page.

### Tests
- `test/unit_141.cjs` (new):
  - JDI01 whole across the Atlantic on a page that had read nothing of it, with its airports, owner and landing runway;
  - the same flight built from its track alone;
  - LOG8NP's airports, airline, logo and flight number;
  - callsigns' flight numbers;
  - FR24's own player of G-WAPA filled in through the page and the userscript, with its take-off runway from the monitor by FR24's id;
  - JDI01's runways asked of the monitor in one ask for both ends;
  - M-SKTO's log: the helipad over FR24's Liverpool, the next flight's end following it, FR24's own airport kept where the track went there or was lost in the air, FR24's whole track asked for only where the monitor's ends stop short of the ground, every row's ends in one ask;
  - FR24's player of M-SKTO: the helipad written into its page data;
  - the phone's small panel: the registered owner over "Private owner", written once, an airline FR24 names left alone;
  - M-PORT's log page: its flights from the monitor and its header's owner, serial number and age, there at once with OurAirports' list, hexdb and the strips' list all slow; a charter's flight under an airline callsign shown by its flight number;
  - G-SAJD, an aircraft FR24 lists: its flight nine days ago under FR24's rows at once, with today's track still coming, and its flight number;
  - the back button;
  - a flight number's earlier flights under FR24's own;
  - the flights page's airport search waiting for the OurAirports list.
- `test/unit_138.cjs`: the G-RESH log put in once the page's own load of it is done (the page now starts it at once).
- `test/unit_monitor2.cjs`: `/rwyof` by FR24's id, by the aircraft and its time, nothing known, and a time a day away.
- `test/unit_fr24fn.cjs` (new): the monitor's flights by flight number - followed, written, asked for by time; a glimpse or a taxi-only flight never written; times in the air, not the taxi; callsigns' flight numbers; kept over a restart; old months gone; FR24's flight number read from its feed.
- `test/unit_app.cjs`:
  - FR24's Playback from a page laid out wide as it starts;
  - FR24's map's `window.open` of a log page with a flight;
  - compatible mode on by default and switched off;
  - the player's back button in the app, both ways.

## [1.4.0] - 2026-11-18

### In short
- **Every Play in the app opens FR24's own player for a phone.** Search results, an aircraft's panel, airport boards, live flights: all of them, not FR24's old player for a computer.
- **A blocked aircraft's playback opens straight away on a loading screen.** No more FR24's "Search for flights" page first, and it loads sooner.
- **FR24's player draws the aircraft with its own icon,** a Citation or a helicopter, for the flights this script plays. It drew them all as a Boeing 737.
- **No padlocks in FR24's player.**
  - FR24's own flights show GPS altitude, airspeeds and vertical speed from the public ADS-B track.
  - Its flight times card shows the runways the monitor logged.
- **Runways for blocked aircraft on airport boards:** the take-off's and the landing's, in each flight's card.
- **"On ground" at every airport, from the monitor.** It covers FR24's airports and OurAirports' fields.
  - Every aircraft there from its landing until it takes off again, up to a week, not FR24's last hour.
  - FR24's "To get more than 1 hour of aircraft on ground history" box is gone.
  - This needs the monitor updated (`deploy.sh`).
- **The app: a "Map drawing" line and a "Map drawing: compatible mode" switch** in the LADD Unblock window. They are for the aircraft and airport pins that break up or smear when the map is zoomed on some phones. The cause isn't found yet; the line says what draws the map, and the switch tries the likeliest fix.

### Added
- **The monitor's "On ground"** (`monitor/onground.cjs`, `GET /onground?ap=`). It is built from the monitor's scans of FR24's map. The world scans see aircraft in the air only; the airports being looked at are also scanned for ground traffic.
  - An aircraft seen on the ground within 4 km of a field is on the ground there.
  - So is one last seen coming in to a field and not seen in the air for four minutes after: within 12 km, below 2,000 ft over it, descending, or going there by FR24's route. FR24's route wins over the nearest field.
  - It stays on the list until it is seen in the air again, anywhere, for up to a week. FR24's ground vehicles are left out.
  - The list is written every quarter of an hour and on stop, so a restart keeps it. `/status` shows its counts.
- **The boards' "On ground"** (`src/page.js` `ogAsk`, `ogAdd`; `src/main/06-boards.js` `ogRows`, `onOgWant`).
  - The map's panel asks for the monitor's list alongside FR24's own and adds each aircraft FR24's list hasn't got: by flight, registration or address, in FR24's own row form, newest landing first.
  - An OurAirports field's board gets the same list.
  - Each row's type is named from the monitor's aircraft types (`acTypeName`), its airline from its callsign.
  - The data pages' on-ground board gets the same rows. FR24's box under the list is hidden (`hideOgPromo`).
- **The app's map drawing** (`src/main/06-window.js` `gpuInfo`, `src/app/shim.js`). *This browser* shows the phone's graphics, the largest texture they take, the screen's pixel ratio and the WebView's version.
  - *Map drawing: compatible mode* (the app only, off by default) asks for FR24's map's WebGL without kept frames (`preserveDrawingBuffer`) and without smoothing (`antialias`), from the next load.

### Changed
- **Playback in the phone app** (`src/page.js`):
  - A log page opened with a flight in its address goes on to FR24's own player page before anything of it is drawn. That is how FR24's own Playback opens a flight everywhere.
  - A tapped link to one goes there at once.
  - A flight known only to the script goes to FR24's flights page, which the page part turns into the player.
- **FR24's flights page given a flight to play** (`mxPbVeilOn`):
  - The page is covered with a loading screen until the player is in, or uncovered if nothing came of it.
  - The flight made ready there is handed to FR24's player page, not asked for a second time.
  - The userscript gets the public track, FR24's positions and the pictures all at once (`pbFlight`).
- **FR24's player of a flight of this script's** (`mxPbStandIn`, `mxPbFlightMsg`): its answer of each moment carries the aircraft (address, registration, type, full name, icon).
  - The icon is FR24's own number for the aircraft or its type, learnt from every flight of FR24's feed (`iconNote`, `iconFor`): the one most of a type are drawn with, not one airline's livery.
  - A flight with no figures from its aircraft still gets one.
- **FR24's player of one of its own flights:** FR24's padlocks over GPS altitude, airspeeds and vertical speed are lifted on its page too. The figures of each moment come from the flight's ADS-B track, as on the map's playback.
- **Runways on FR24's player** (`mxPbRunways`, `pbRunways`):
  - FR24's flights are asked of the monitor by their id and each end's airport.
  - The script's own flights get theirs from the monitor's log, by flight or by aircraft address.
  - The padlock is never kept.

### Fixed
- **A blocked aircraft's card on an airport board showed no runway** (`cardRwyFill`, `mxBoardRwy`, `noteCard`). The monitor's runways by the aircraft's address were found but never kept for the card. A card with no time takes the aircraft's latest there within six hours.

### Tests
- `test/unit_140.cjs` (new): the page part's new behaviour:
  - FR24's icons learnt, and the player told the aircraft and its icon;
  - runways and padlocks on FR24's own player;
  - a blocked flight's board card runway by address;
  - the flights page covered and uncovered;
  - the app's addresses of a playback;
  - FR24's on-ground list with the monitor's, by its own request.
- `test/unit_onground.cjs` (new): the monitor's on-ground list:
  - a landing seen, then seen on the ground, then off on taking off;
  - a touch-and-go and an overflight never listed;
  - FR24's route over the nearest field;
  - an OurAirports heliport;
  - one aircraft first seen without its address;
  - kept over a restart, and gone after a week.
- `test/unit_pbends.cjs`: the userscript's on-ground rows with their types' names; FR24's box under its list hidden.
- `test/unit_app.cjs`:
  - a log page with a flight in its address goes to FR24's player in the app;
  - the compatible mode leaves FR24's WebGL as asked until switched on, then drops kept frames and smoothing only.

## [1.3.13] - 2026-11-18

### In short
- **Playback in the app is FR24's own player for a phone.** *Play* opens FR24's own playback page, with its map and slider, for every flight: blocked ones, flights in logs rebuilt from ADS-B and older ones too. 1.3.12 opened the log page's old player for a computer.
- **A flight FR24 never marks as landed now ends where FR24's own track does.** G-LFSA's flights of 17 and 18 November, Liverpool and back, read "Scheduled", one of them "Private Site", and FR24's player said "To: -". They now read Liverpool to Liverpool, "Landed ~" at the time FR24's track ends, and the player's TO says Liverpool.
- **The app no longer zooms the page itself on a pinch.** A pinch is the map's, as in FR24's own app.
- **The app is signed with the project's own key from this version on.** Uninstall the app once and install this version. From then on it updates itself.

### Changed
- **Playback in the phone app** (`src/page.js` `mxPbOpen`, `mxPbAway`, `mxPhoneApp`; `src/main/06-phone.js`; `src/main/05-ui.js` `aircraftLinks`): in the app on a phone, a flight is played in FR24's own player page, never on its aircraft's log page. A flight with FR24's own id goes to `/data/playback/<id>`; one known only to the script goes to `/data/flights?tl-pb=<id>`, which the page part turns into FR24's player. The phone log page's *Play* and the panel's *playback* link go there too.
- **The Android app's zoom** (`MainActivity.java`): no zoom of the WebView's own (`setSupportZoom(false)`, `setBuiltInZoomControls(false)`). FR24's map page lets a browser zoom the page; in the app a pinch goes to the map only.
- **CI**: the iPhone app is built on a push to `main`, or by hand (*Run workflow*), and no longer on every working branch's push and pull request.

### Fixed
- **A flight FR24 still calls "Scheduled" or "Unknown"** (`src/main/06-acpage.js` `fillFr24Rows`): once it took off over half an hour ago, and within FR24's week of playback, FR24's own track of it is read, as for a flight FR24 marks landed. That happens whether or not ADS-B has a flight of it. Its ends name the airports, replacing "Private Site" and inferred ends. When the track ends low and over 20 minutes ago, the row reads "Landed ~" at that time, with its duration. A flight still in the air keeps its "—": the field it is passing is not its destination. A flight that never took off is not asked about.
- **FR24's player of a flight on an aircraft's page** (`fillPlayback`, `rowEnds`): a "-" end takes the flight's row's end, FR24's own as well as one this script filled.
- **Google's "ad or script blocking software is interfering with this page" notice** along the foot of FR24's aircraft and flight logs is taken away with *Hide ads & upgrade prompts* (`src/main/05-ui.js` `muteAdNotice`).

### Tests
- `test/unit_app.cjs`: the phone log page's *Play* opens FR24's own player page, by FR24's id or, for a flight known only to the script, through FR24's flights page.
- `test/unit_pbends.cjs`: G-LFSA's log. A "Scheduled" row with no ADS-B flight beside it gets "Liverpool (LPL)" and "Landed ~" from FR24's track; one with FR24's own Liverpool gets "Landed ~". One in the air, one over a week old and one that never took off are left alone, and FR24 is asked once for each of the others. The player's "To: -" takes the row's Liverpool.

## [1.3.12] - 2026-11-18

### In short
- **The Android app's LADD Unblock is in FR24's bar at the bottom of the map**, beside Settings, Weather and Filters, as it is on a computer. Its window fits the phone's screen.
- **The app updates itself.** It looks for a new version when it opens (every twelve hours at most) and when you press *Update* in LADD Unblock. It downloads the new version, checks it, and Android asks you to confirm. The first time, Android asks you to allow the app to install its updates.
- **Aircraft and flight log pages look like a phone app's in the app.** A bar with the registration or flight number, the aircraft's pictures, its details in a grid, then its flights by year: one line each with the day, the flight, and where from and to. Tap one for its times, status and its Play, KML and CSV. *Play* shows FR24's player, with *Flights* to go back.
- **The app connects to the monitor reliably, and is quicker.** It ran only four of the script's requests at once, so the monitor's check waited behind slower ones until the script gave up on it. Without the monitor, the script did all of its own background work as well.
- **FR24's "my location" button works in the app.** The app now asks Android for the phone's location itself. FR24's "Open in app" pill and app banner are gone in the app.
- **Sign-in windows stay in the app** (Google, Apple, Facebook and others), so the sign-in can finish on FR24's page.
- **Generated weather comes sooner.** Weather for airfields and heliports, and for FR24 airports that send no METAR, now goes ahead of the script's other requests to the monitor, and is asked for as soon as the airport opens. FR24 airports with no METAR get it in FR24's own weather tiles. On a phone it shows in the airport panel's header before you pull the panel up.
- **Playback uses FR24's own track.** A flight is played on FR24's positions wherever the monitor has them. Public ADS-B data only fills the parts FR24 doesn't have. Flights in logs rebuilt from ADS-B are played on FR24's positions too, from the days the monitor has kept them by aircraft (new in this version).
- **Heliport landings named from FR24's track.** G-LCPX into London Heliport on 18 November now reads Denham (QKD) to London (EGLW). FR24's last point was over the Thames, just short of the pad.
- **Serial numbers are looked for in more places**, including FR24's newer aircraft pages. Each aircraft opened without one is looked up again straight away, not a day later.
- **No "Sorry, but flight was not found on this page" notice** on a log page for a flight this script plays itself.
- **An iPhone and iPad app.** `fr24-ladd-unblocker-ios.ipa`, attached to each release, is the Android app's twin: FR24's site with the script in it, the same features. Install it with a sideloading app such as AltStore or Sideloadly, which signs it with your own Apple ID.
- **The repository page's buttons are centred on a phone**, and there are buttons for the Android and iPhone apps.
- **Register and database links:** the French register (DGAC) for F- aircraft, and Planespotters and Airfleets for any aircraft, beside the registry link under the panel.

### Added
- **The app's own update** (`android/app` `Updater.java`, `UpdateReceiver.java`): GitHub's latest release (`Policy.RELEASES_API`). The APK is taken only from this project's own download address for that release (`Policy.release`), no larger than the release says, and checked against GitHub's SHA-256 for it where given. It must be this app, later than the one installed and signed with the same key, before Android's installer (`PackageInstaller` session) is given it. Signed with another key (a release built without the project's own key): the user is told to install it by hand. `REQUEST_INSTALL_PACKAGES`; the receiver is not exported, and the screen it starts must be a system app's. `src/app/shim.js` `TL_APP.update()`; `src/main/06-window.js` *Update* uses it.
- **The phone's location** (`Geo.java`; `src/app/shim.js`): the page's `navigator.geolocation` (`getCurrentPosition`, `watchPosition`, `clearWatch`) and `navigator.permissions.query({ name: 'geolocation' })` answered by the app. A fix the phone already has (half a minute old at most, or what the page allows) is given at once. Otherwise a new one comes from each provider that is on (fused, network, GPS); if none comes in time, the last fix of the last half hour is given, then "timed out". Location off: "position unavailable".
- **Sign-in windows** (`MainActivity.java` `onCreateWindow`, `Policy.signIn`): a window FR24's page opens with a tap, to a sign-in provider, opens over the page and closes when the sign-in closes it, or with *Back*. FR24's own pages still open in the app's page, and anything else in the phone's browser. No `X-Requested-With` header, as Chrome sends none (`WebSettingsCompat.setRequestedWithHeaderOriginAllowList`, where the WebView has it).
- **Log pages on a phone** (new `src/main/06-phone.js`): in the app, below 768 px wide, on `/data/aircraft/<reg>` and `/data/flights/<number>`. Built from the page itself (its header's labels and values, its pictures, its rows' cells, copied, not re-read as markup) and rebuilt as the page changes; the page's own buttons do the work. FR24's player is shown as FR24's page shows it, while it plays (its `hidden` class off).
- **The iPhone and iPad app** (new: `ios/`): `WebViewController.swift` (FR24's site in a `WKWebView`; the preamble and `dist/app/app.js` as document-start scripts, top frame only, FR24's site only; the bridge through a script message handler, from FR24's own pages only, answered under a name of the run's own; sign-in windows; FR24's pages in the app and the rest in Safari), `AppNet.swift` (the script's requests: https only, the header's hosts and those allowed, every redirect followed and checked by the app), `Geo.swift` (the location), `Updater.swift` (the latest release looked for; iOS cannot install it, so its page opens), `Policy.swift` (the Android app's rules). Built unsigned on a Mac by CI's new `ios` job (`ios/build.sh`, XcodeGen's `ios/project.yml`); the release attaches the `.ipa` the Tests run built. `src/app/shim.js` `TL_APP.platform`; the LADD Unblock window names the app and says how it updates.
- **Links** (`src/main/05-ui.js`): `registryUrl` - France's register (F-), and the user's addresses for G-INFO and CASA; `aircraftLinks` - Planespotters and Airfleets searches by registration (opened by the user, never read by the script).
- **README and website**: the buttons centred on a phone (the same room either side of each, a plain space between - two `&nbsp;` were left at the end of the first button's line); Android and iPhone app buttons (`docs/assets/button-android-*.svg`, `button-ios-*.svg`).
- **Monitor** `/fr24of?hex=&t0=&t1=` (`monitor/fr24raw.cjs` `byHex`): an aircraft's FR24 flights in a time, by FR24's ids, from every store. Each day's store now writes `YYYY-MM-DD.hex` beside its `.idx`: aircraft, FR24 id, first and last time (a flight sent again without its aircraft is written under the one named before). Kept and pruned with its day. Days written before 1.3.12 have none.

### Changed
- **The app's requests** (`AppNet.java`): up to 32 at once (the script keeps to each site's own limit itself), and the WebView's user agent where the script sets none (1.3.11 sent Android's own `Dalvik/...`).
- **The app's page** (`MainActivity.java`): laid out as the phone's Chrome lays it out (the page's viewport tag; zoom where the page allows it).
- **The monitor's requests** (`src/main/01-core.js`): six at once, not four. The airport weather request goes ahead of the queue (`06-boards.js`).
- **Playback's track** (`src/main/06-pbpage.js` `pbFr24First`): FR24's positions are the track; ADS-B points are added only where FR24 has nothing for a minute and more. 1.2.4 took whichever had more points. For a flight of a rebuilt log, FR24's positions of its aircraft at the time come from the monitor (`pbFr24Of`).
- **FR24's track ends** (`src/main/06-acpage.js` `placeCells`): for a helicopter, a heliport within 1.2 km of a low end of FR24's track (under 1,500 ft, within 1,000 ft of the heliport's height).

### Fixed
- **Weather for an FR24 airport with no METAR** (`src/page.js` `apWxFill`): FR24's `/weather` answer, empty, is given the monitor's weather in FR24's form (8 s at most), so FR24 draws it itself. An answer with weather of its own is left as it is.
- **An airfield's weather** (`oaApi`): asked for when the airport itself is asked for; its `/weather` answer waits 8 s at most, not 6.
- **Serial numbers** (`src/main/03-data.js` `msnOfPage`): FR24's page of the registration is read for the serial number in its own data (`data-page`), in the part that names that registration, where its title gives none. `MSN_TRY_V`: an aircraft looked for before this version is looked for again when opened.
- **FR24's "flight was not found on this page"** (`06-acpage.js` `muteNotFound`): removed when the address names a flight this script plays itself; FR24's other notices are left alone.
- **The flight's small panel on a phone** (`src/main/05-ui.js`): shows the airline, airports, cities, type and registration the script fills into the full panel.

### Tests
- `test/unit_app.cjs` (35 checks, from 16):
  - The phone's location asked of the app with the page's options, refused, watched and cleared, and `navigator.permissions`.
  - `TL_APP.update()`, and which app it is (Android, iPhone).
  - FR24's "Open in app" pill and banner hidden, and another yellow pill of FR24's left alone.
  - A log page on a phone in the app: its bar, picture, details, flights by year, a flight opened, its Play (FR24's player and the way back), following the page as it changes, FR24's notice for a flight of ours removed, and FR24's own page when wider than a phone.
- `android/app/src/test` (16 JUnit checks, from 11):
  - Versions compared, and a release's app read only from this project's own download.
  - Sign-in windows; the location's limits.
  - Twelve slow requests at once, and the user agent sent.
- CI's new `ios` job builds the iPhone app on a Mac and keeps its `.ipa` with the run.
- `test/unit_fr24raw.cjs` (22 checks, from 18): each day's `.hex` (a flight sent again without its aircraft written under the aircraft named before), `byHex` after a restart and for points not written yet, nothing for another aircraft or time, and `.hex` files pruned with their day.

## [1.3.11] - 2026-11-18

### In short
- **An Android app, no root needed.** `fr24-ladd-unblocker-app.apk`, attached to each release, opens FR24's own site full-screen with the script in it: the same as the extension on a computer, on your phone. Install it and open it. Hidden aircraft are named, routes shown, and the LADD Unblock window is there. Alerts for watched aircraft arrive as the phone's notifications, and a flight log's CSV saves to Downloads. Sign in to FR24 there with your e-mail and password (docs/mobile.md).
- **No more "FR24 asked for an OurAirports airport's /top-travelers" warning on every flight.** FR24's site now asks each airport for its top travellers. For the small airfields and heliports this script adds to FR24's map, the script already answered in FR24's own form, but still flagged it as something new, so the warning showed in every flight's panel for the rest of the session. It is only shown now when the script really has no answer.
- **New kinds of airport information answered on the first ask.** When FR24's site asks one of those airfields for something new, the script asks FR24 the same thing for the real airport that airfield's pages are based on. It then answers in that form, with nothing filled in.

### Added
- **The Android app** (new: `android/app`, `src/app/shim.js`):
  - `MainActivity.java`: FR24's site (`https://www.flightradar24.com/`) full-screen in a WebView of the app's own, kept clear of the system bars and the keyboard. FR24's pages open in the app; other links open in the phone's browser; e-mail and phone links open their apps; anything else is not followed. Back goes back a page. If the page's renderer stops, the app restarts it at the same page (five times at most). A WebView too old for the app is said so, with a link to update it.
  - The script put into each page of FR24's site at document start, before FR24's code runs (AndroidX WebKit `addDocumentStartJavaScript`, for `https://www.flightradar24.com` and `https://flightradar24.com` only): `dist/app/app.js` (`build.mjs`), which is the preamble, then the page part (as the extension's `page.js`), then the userscript. It runs in the top frame only (`@noframes`), all in one closure. It waits for the page's `<html>` element where the WebView has none yet; a mutation observer's call still comes before FR24's first script.
  - `src/app/shim.js`: what a userscript manager gives the script, over a bridge given to those pages only (`TLNative`, AndroidX WebKit `addWebMessageListener`). The preamble takes it and removes it from the page's globals.
    - `GM_xmlhttpRequest`: the request made by `AppNet.java`, https only, to the header's `@connect` hosts (with their subdomains) and monitor hosts the user allowed, each redirect checked. The app's own cookies for the host are sent and kept, as the extension's `credentials: 'include'`.
    - `GM_notification`: an Android notification; tapping it calls the page's `onclick`.
    - `TL_HOST_ACCESS`: a monitor host not in the header, allowed or not by the user, once.
    - A file the page saves from a `blob:` or `data:` link (the flight log's CSV), which a WebView cannot download by itself: saved to Downloads.
    - Ids are this page's own (a page id and a count), so no answer meant for a page before a reload is taken.
  - `Policy.java`: which pages stay in the app, which origins get the script and the bridge, which hosts the script may reach, saved files' names, and the user agent without the WebView's `wv` mark.
  - Location for FR24's "my location", when asked, for FR24's site only; camera and microphone always refused.
  - `src/main/06-window.js`: in the app (`TL_APP`), the LADD Unblock window's *Update* downloads the new APK (`releases/latest/download/fr24-ladd-unblocker-app.apk`).
  - CI builds and tests the app beside the module and keeps its APK with each run. The release attaches `fr24-ladd-unblocker-app.apk`, signed as the module is. `dist/app/` is built only, not kept in the repository.

### Fixed
- **`/top-travelers` counted as "new to this script"** (`src/page.js` `oaApi`): any part of FR24's airport API other than the airport itself, its pictures, weather and delays was counted in `oaApiNew` and named by the health check (`06-tools.js`), even when it was answered in the shape of FR24's own answer for that part (1.3.9). The count now covers only a part answered blind (`{ data: {} }`); one answered in FR24's shape counts in `oaApiShaped`.
- **A part never seen** (`oaApiPart`, `apRefUrl`): asked of FR24 itself, once, for the FR24 airport the OurAirports airport's pages are made from (its row's `[5]`), at the same address, version and query, as FR24's own request (a `Request` stays a `Request`). The answer's shape is kept (`tl.apShape1`, never its values) and the OurAirports airport answered in it, empty. Requests made meanwhile wait for the same answer. Only if FR24 has no answer either, or the airport has no FR24 airport, is it answered blind and counted. A failed ask is made again next time.

### Tests
- New `test/unit_app.cjs` (16 checks), in the suite and CI (Chromium, as Android's WebView): the app's script put into a page of FR24's site at document start, as the app does.
  - The page part is in before FR24's first script, the bridge is out of the page's globals, and nothing is put into other frames.
  - FR24's own LiveFeed request (XHR, gRPC-web) asks for type and registration, and the LADD list asked for through the bridge names the unnamed flight in its answer.
  - The preamble's requests (answered, as bytes, failed, timed out, aborted), notifications and their taps (another page's tap not taken), monitor hosts, files saved by script and by hand, and each page's own ids.
- New `android/app/src/test` (11 JUnit checks), in CI: the app's rules (pages kept, origins, hosts, monitor hosts, file names, user agent), and its requests against fake servers (cookies both ways, unlisted hosts never asked, redirects only to allowed hosts and https, 303 after a POST, bytes, timeouts, error answers, aborts).
- New `test/unit_1311.cjs` (13 checks), in the suite and CI:
  - an OurAirports airport's `/top-travelers` answered in FR24's shape, empty (no traveller, name or count of FR24's), and not counted as new; on 1.3.10 it was counted every time
  - a part not yet seen: FR24 asked once for the reference airport even with two asks at once, both answered in its shape, the shape kept, the next answered without asking
  - a `Request` passed on as a `Request`
  - FR24 failing, or no reference airport: answered blind and counted, then asked again once FR24 answers
- `test/unit_139.cjs`: the `/radio` part is now answered in the shape of FR24's answer for Walney, and a part FR24 has no answer for (`/nowhere`) is counted (35 checks).

## [1.3.10] - 2026-11-17

### In short
- **FR24's Android app.** A first version of an LSPosed module that does the extension's work inside FR24's own app on a rooted phone: `fr24-ladd-unblocker-module.apk`, attached to each release (docs/mobile.md).
  - **What it is.** The module is this project's code only. LSPosed loads it into the official FR24 app as it runs, and it hooks FR24's code from inside, as the extension hooks FR24's website. FR24's app is never changed on disk or redistributed.
  - **How it works.** FR24's app gets its map, flight panel, search cards, playback and most-tracked list from the same gRPC service as its website. The module hands each of those messages to the extension's own script, which runs unchanged in a page of the module's own inside FR24's app, and FR24's app reads what the script gives back.
  - **What it covers so far.** Blocked aircraft are named on the map, with their routes and destinations, and the flight panel is filled in. Airport boards beyond FR24's free day and recent-flights lists come next: FR24's app asks for those over its web API, not gRPC.
  - **Finding FR24's code.** FR24's code is obfuscated and changes with each release, so the module finds where to hook it by what that code does, not by its names. It checks once per FR24 version, at its first start. If it cannot find those points, FR24's app is left exactly as it is.
  - **What is in the APK.** This project's code only, 655 KB. It reads FR24's code with its own reader of Android's compiled-code format. On FR24 11.14.0 that reader matched an established reader (dexlib2) on all 155,117 methods that have code.
  - **How it was tested.** FR24's app cannot run where this was built: there is no Android emulator, and FR24 blocks the build machine. So:
    - **The script:** run exactly as the module runs it, in Chromium (Android's WebView is Chromium). There it named an unnamed flight in an FR24 feed message from the LADD list.
    - **FR24's own code, taken from FR24 11.14.0:** it read the script's messages and held exactly what the script put in. FR24's map code then made a flight carrying the callsign, registration and aircraft type.
    - **Not yet checked:** how FR24's app draws it on a phone. That needs your phone.
- **9H-LEL "Toronto -> Liberia (flight plan)" flying out of Liberia:** on 17 Nov it flew Toronto to Liberia. FR24 never saw it land, so it kept one flight id for that flight and the next. The script took FR24's Toronto -> Liberia board row as the next flight's plan, and its departure as Toronto.
  - A plan whose destination the aircraft could have landed at, in the coverage gap before its present track, now counts as the flight before's.
  - The aircraft was last heard descending through 13,800 ft on 170 degrees, 70 km short of Liberia. Its landing in that gap was put at Managua, 117 km behind it. An aircraft seen going down into a gap at speed now lands ahead of its track, not behind it; its own vertical rate counts as seeing it go down.
- **N89P "from Bluefields" while FR24 showed it from San José:** FR24 knew N89P took off from San José (SJO), but the flight had no schedule, and the script read FR24's departure only from a schedule. With none, it guessed from public ADS-B, which hears little there. It now also takes the departure FR24 gives the flight on its own map.

### Fixed
- **FR24's Android app** (new: `android/`, `src/mobile/`):
  - `Targets.java`, `Dex.java`: the module's own dex reader (from the format's specification; no third-party code in the APK) reads FR24's APK for gRPC's `MethodDescriptor` (a constructor checking "fullMethodName", "requestMarshaller", "responseMarshaller") and its protobuf marshaller (`parse(InputStream)` reporting "Invalid protobuf byte sequence", and `stream(Object)` beside it). In FR24 11.14.0 these are `bmb` and `ptd$a.b` / `.a`. The answer is kept in FR24's data folder, keyed by FR24's APK and the module's version.
  - `Hooks.java`: which marshaller serves which method is recorded as each descriptor is made (LiveFeed, FollowFlight, FlightDetails, Playback, TopFlights). An answer's bytes go through the script before `parse()`. A request's bytes go through after `stream()`; changed, they are read back with FR24's own `parse()` and written again with its own `stream()`, so FR24's code gets the type it expects. A failed read is handed on as the same failure.
  - `Runtime.java`, `Net.java`: a WebView FR24 never shows, at `https://www.flightradar24.com/__fr24ladd/`, served from the module's APK. It starts with FR24's first screen and pauses in the background. Each message waits at most 2.5 s (requests 1 s); three slow ones in a row let everything pass for a minute. A message read on FR24's main thread passes as it came. If the renderer stops, Android is told it was handled, so FR24 goes on, and the page restarts (three times at most). The script's requests are made here: https only, no cookies.
  - `src/mobile/shim.js`: what a userscript manager gives the script (`TL_MOBILE`, `GM_xmlhttpRequest` through the module, `GM_info`). It also tells the script the page is in view, and gives it frames and idle time on timers.
  - `src/page.js` `window.__tlApp` (only where `TL_MOBILE` is set): `req` / `resp` for a bare gRPC message, through the website's own patchers. Requests are framed for them; `FollowFlight` keeps one state per flight, from the answer's own flight id.
  - `src/main/01-core.js`: the monitor set in the module's settings (`TL_MOBILE.mon`) is used in place of the stored one.
  - `SettingsActivity.java`: on or off, and a monitor address and secret, in LSPosed's shared settings.
  - `build.mjs` writes `dist/mobile/runtime.js` (the shim plus the userscript) and `host.html`, which the module's build copies into its APK. They are built, not kept in the repository (a third copy of the whole script). CI builds the APK and keeps it with each run; the release attaches it, signed with the project's key when the repository has one (`MODULE_KEYSTORE_B64` and the other three secrets).
- **A landing in a hole in coverage** (`src/engine.js` `landingInGap`): seen going down into the hole (or a vertical rate of -500 ft/min or below), at 120 kt or more with a track, an airport more than 100 degrees off that track and over 25 km away is not considered, and 60-100 degrees counts against it. The same applies, the other way round, to the far end seen climbing out.
- **A plan spent in a hole** (`src/main/04-routes.js` `planSpent`): with the present track begun after a landing in a hole, a plan whose destination was within reach of where the aircraft was last seen (40 km plus 9 km per 1,000 ft) is not used. A plan back to where it began is left alone. It is part of the route code the monitor runs too (`==ROUTE-CORE==`), so the route the monitor works out for every browser leaves the spent plan out as well.
- **FR24's own departure** (`04-routes.js` `schedPlan`): where neither FR24's schedule nor its registration list names an airport, the departure in the flight's LiveFeed record (`route.from`) is used.

### Tests
- New `test/unit_mobile.cjs` (8 checks), in the suite and CI (Chromium). It runs the script as the module runs it:
  - the LiveFeed request gets type and registration
  - an unnamed flight is named in FR24's next LiveFeed answers
  - the flight panel's aircraft block is filled
  - unreadable or unpatched messages come back unchanged
- New `android/module/src/test` (9 JUnit checks), in CI:
  - the kept hook targets, type descriptors, failed reads, monitor addresses
  - the dex reader on a test dex of our own (`android/tools/fixture`: classes shaped like gRPC's, with a switch table and array data): the hook targets found, and every method's strings read as dexlib2 reads them
  - with `FR24_APK` set: the same comparison on every method of a real FR24 APK (on 11.14.0, all 155,117 methods with code), and its hook targets found
- New `android/tools/fr24check.sh` (local only, since FR24's code is FR24's): FR24's own marshaller and map code run on the script's messages, from an FR24 APK. On 11.14.0, all 11 checks passed.
- `test/unit_139.cjs`: 9H-LEL's real positions (Liberia, not Managua), the spent plan, and N89P's departure from FR24's map, 34 checks. The 9H-LEL checks fail on 1.3.9.

## [1.3.9] - 2026-11-17

### In short
- **The monitor keeps FR24's positions of every flight its scans see.** Before, it kept them only for flights FR24 showed with no destination, and only those in the air above 500 ft. Now it keeps every position, as FR24 sent it, of every flight in:
  - the world scan, every minute (business, general aviation, helicopters, military)
  - the low scan, every 30 seconds: every flight in the world below 6,000 to 17,000 ft, depending on the region, so every take-off and landing, airliners included
  - the scans of airports people are looking at
  - a new cruise scan every 3 minutes: passenger and cargo flights, balloons, gliders and drones at every height

  That is roughly 30 million positions a day (an estimate). A new compact format stores them in about 10 bytes each, against 25 before; every figure is still kept exactly. They are kept 365 days. If the disk gets down to 30 GB free, the oldest day goes first, and nothing else is ever deleted to make room. FR24's estimated positions are not kept. The cruise scan stops for a day after any sign of FR24 pushing back, so the scans that name blocked flights always come first. Playback, the KML and CSV files and the board's missing ends now read these positions for any flight, through `/fr24raw` as before.
- **G-LFSA "Liverpool -> Manchester" and "Private Site":** on 17 Nov, Ravenair's PA-38s G-LFSA and G-RVNA reported "on the ground" for a minute or more in the middle of their flights over Cheshire and Shropshire:
  - they were doing 44 to 75 kt, 1,400 to 2,000 ft up by GPS, at 1,700 to 4,000 ft either side, with the nearest airfield 3.9 km or more away
  - this cut G-LFSA's local flight from Liverpool into three, and the board showed it going to Manchester

  Such a run of "ground" reports is now read as flight. That applies only when every report in it is at landing-roll speed or more, the aircraft was over 1,000 ft within five minutes either side, it covered the distance between at about that speed, and no airfield is close by. A run on a field, a run with a slow report in it, or a stop still counts as a landing.
- **G-RVNA "N/A" on Liverpool's board while flying back:** the monitor restarted (the 1.3.8 update) while G-RVNA was flying. When it heard it again, it joined the new positions to the take-off it had kept, but only once. On the next update it left a second copy, "Liverpool -> ?", open next to a "? -> Liverpool" of the same flight. It now joins every time and drops the older copy.
- **G-NHVT "last landed at Rhedyn Coch Farm":** on 17 Nov NHV's AW169 was lost hovering at 1,150 ft and 1 kt over the Liverpool Bay platforms. The monitor put its landing at Rhedyn Coch Farm, a strip 32 km away inland, and its next take-off from Blackpool became "from Rhedyn Coch Farm, where it last landed". A helicopter lost hovering or creeping low (under 25 kt, under 2,500 ft) now came down where it was lost: at a heliport, airport or strip right there, or else at a place no list has. The landing in Blackpool afterwards was also stuck open by the restart (see G-RVNA), so it was not counted as its last landing; that is fixed too.
- **OurAirports airports not opening again:** FR24's new build asks `/api/v2/airports/<id>` for an airport's window, where it asked `/api/v1/...` before. The script only answered v1, so an OurAirports airport's window failed ("airportsApi.airport request is not ok"). It now answers at any version of that address, by id or code, and builds the answer in the shape of FR24's latest answer for one of its own airports: any section or field FR24 adds is there, empty. An address or a part not known yet is counted and named by the health check, so the next change shows up there first.

### Fixed
- **Every scan's flights kept** (`monitor/monitor.cjs` `scanPut`, new store `fr24scan`): the world, low and airport scans and the new `cruiseRound` (services 0, 1, 6, 7, 8, in the air, `maxage` 600). Each report is put once per flight and time. Estimated positions (source 4) are counted, not kept. The settings are `fr24ScanDays` (365; `0` stops it), `fr24ScanFreeGb` (30), `fr24CruiseEvery` (180 s; `0` stops the cruise scan) and `fr24CruiseMax` (60 requests a round at most; `scanWorld`'s new `maxRequests`). The cruise scan does not run within a day of FR24's last pushback. `rawOf` reads a flight from `fr24raw`, `fr24scan` and `fr24apt` together. For the same second it takes the report with more figures and fills in the ones it lacks from the other. `/fr24raw` and the runway fit use it. `/status` `fr24.fr24Scan` reports what is kept, the cruise scan, and the days removed for room.
- **Compact store** (`monitor/fr24raw.cjs`): members are written column by column (`z`): whole numbers as steps from the one before, FR24's single-precision positions as steps between their 32-bit forms, anything else as it is. Members written before (`p`) are read as they are. A new column, `src`, holds FR24's source of each position. `pruneOldest` removes the oldest day, never yesterday or today.
- **"Ground" at flying speed** (`src/engine.js` `legsFromPoints`, used by the browser and the monitor): as described above. The thresholds are 40 kt (50 kt for a helicopter), 1,000 ft within 300 s either side, no FR24 airport within 5 km, no strip within 2.5 km (no heliport within 1 km for a helicopter), at most 10 minutes long, and an average of at least 0.6 of the slowest report's speed. Before, only reports over 100 kt within 15 s of a point above 1,500 ft were read this way.
- **A helicopter lost hovering** (`src/engine.js` `heliHover`, in `summarizeLeg`): a gap landing (`gap-land`) whose last point was under 25 kt and 2,500 ft is placed at the nearest heliport (1.5 km), airport (3 km) or strip (1.5 km). If there is none, no airport is named. The take-off after such a gap is placed the same way.
- **A flight joined after a restart** (`monitor/monitor.cjs` `carriesOn`, `buildLegs`): an open flight that already reaches past the start of the new piece is the same flight, joined again on every rebuild. Any other copy of it still open under another key, starting within it, is removed.
- **OurAirports airports' windows** (`src/page.js`): every `/api/v1/airports/` match is now `/api/v\d+/airports/`. `oaApiTarget` takes an OurAirports id or code; FR24's own airports, its boards, search, lists and nearby pass through untouched. FR24's own answers are read for their shape only (`apShapeOf`, keys and empty values, kept in `localStorage` `tl.apShape1`), never their values. A part not known is answered in the shape learned for it, else empty, and counted (`oaApiNew`). FR24's "not found" for any address about an OurAirports id is counted with that address (`oaMiss`, `oaMissPath`). The health check names both (`06-tools.js`).

### Tests
- New `test/unit_139.cjs` (27 checks; 16 without jsdom in CI), added to the suite and CI:
  - the airport window at v2, v3 and by code, its parts and boards, FR24's own airports untouched, the shape-mirrored answer with none of FR24's values in it, an unknown part, and a "not found" counted
  - G-LFSA's and G-RVNA's real positions of 17 Nov, and what must stay a landing: on a runway, with a slow report, a stop
  - G-NHVT's hover over the sea (its real positions from 15:52), and a hover by Axis Business Park's helipad
  - G-RVNA's real positions after a restart, rebuilt as they came in, down at Liverpool and off again
  - the scans' store: each report once, estimated positions left out, read together with the other stores, the compact form read back exactly, `/status`, the cruise scan with its cap and its pause, and the oldest day removed
  - The engine and monitor checks fail on 1.3.8: G-NHVT comes out as "Blackpool -> GB-0479" and "GB-0479 -> Blackpool", G-RVNA as "Liverpool -> ?" open next to "? -> Liverpool".

## [1.3.8] - 2026-11-17

### In short
- **Many more flight plans from datalink.** On a sample of 9,034 real messages from every aircraft Airframes heard on 17 Nov, routes read went from 624 (267 aircraft) to 2,988 (881 aircraft). Each new kind of message was checked against the other messages of the same flight: 2,672 routes from 788 aircraft, no disagreement. Newly read:
  - every kind of ARINC 620 report: position reports, weather requests, in-range reports, maintenance reports, including those under labels 5U, 27 and 83
  - the reports engines, maintenance computers and performance monitors send from the air (Rolls-Royce, Boeing, Airbus, fault reports and others)
  - airlines' own forms (KLM and Transavia, flydubai, Aer Lingus, Delta, Qantas, Southwest, British Airways)
  - messages from the gate before a flight: load sheets, final weights, delay reports
  - the flight plan an aircraft's avionics give air traffic control when they log on to its datalink, and route clearances
- **OpenSky as a registered user** (the owner's API client, kept in the server's secrets file, never in the repository):
  - **Live:** OpenSky's view of the whole world is read every two minutes, and the blocked aircraft in it go into their tracks. That fills positions where adsb.lol hears nothing, take-offs included. It uses 2,880 of the 4,000 credits a day. Before, OpenSky was used only without an account, as a backup when adsb.lol's LADD list stopped answering.
  - **The day after:** for blocked aircraft whose flights from the day before miss an end, or only have a guessed one, OpenSky's flights of that day are asked for, up to 120 a day. OpenSky's estimated airport is used only where its first or last position in the air was within 3 km of the airport and 450 m above it. It is used only for the same flight, and never over an end heard here. The browsers get these ends in the logs the monitor sends them.
- **The whole Airframes stream searched.** Before, the monitor only asked Airframes about aircraft one at a time. It now also searches every aircraft's messages of these kinds as Airframes hears them, about three requests a minute. One test pass read 2,349 messages and 652 routes for 390 aircraft in ten seconds. The Airframes allowance goes from 12 to 20 requests a minute; Airframes allows 60.
- **An airline's flight FR24 has no destination for** gets the route usually flown under its callsign, from adsbdb.com (else hexdb.io). These databases are right only half the time (103 of 209 flights checked against the aircraft's own messages), so the route is shown as "likely, 90%". It is used only when the aircraft took off from that route's airport and is heading for its destination, which was right 98 times in 100. A route from the aircraft's own messages always comes first.
- **Fewer wrong plans:**
  - A plan for a route the aircraft has since flown (A to B, then B to A) is no longer taken for its next flight from A.
  - Out-of-the-gate reports and gate messages count only within two or three hours of take-off.
  - A report that the flight landed (on or in) is never taken as a plan for the next flight.
- **Registration of today:** an aircraft is no longer named by an old registration the aggregators' database still gives for its transponder. HLL01 (407D94) was G-NMCF, which the UK register de-registered in February 2024; it has been G-UBET since. For a UK aircraft the script now asks G-INFO once a week. When G-INFO says the old mark is de-registered and the same transponder's airframe is registered under another, that mark is used from then on.
- **G-RESH's log and playback:** on 14 Nov it flew St. Athan to Caernarfon. FR24 lost it hovering over Snowdonia and wrote "Landed 17:31"; its public track goes on to land at Caernarfon at 18:02. The row showed "Caernarfon?", copied from its next flight, and its playback showed "-". When FR24 lists no other flight leaving before the public track lands, that landing is now this flight's: Caernarfon, in the row and in the playback.
- **Farnborough runways for M-ARNZ** (16 Nov, VSB96 to Walney): the departure runway was "N/A" on Walney's board, and its landing at Farnborough had none either.
  - The monitor now works out a missing track and speed from neighbouring positions; its take-off roll had come with no track. Checked on all eight of that day's take-offs and landings with the tracks taken out: every answer right or none at all, never a wrong runway.
  - A flight landed and still waiting on the ground gets its landing runway too.
  - A runway found once is kept when the flight is rebuilt from fewer positions.

### Fixed
- **Datalink forms** (`monitor/datalink.cjs`):
  - new `MORE` entries read by named groups (form `'g'`). The ARINC 620 heading is one form, its kind chosen by its type (`MU_KIND`); KLM's heading by `KL_KIND`; a type not listed is not read.
  - new kind `'gate'` (load sheet, final weights, delay).
  - an out / off match that also gives an on / in time is kind `'rpt'` (`LANDED`); QR and QS stay unread, as in 1.3.1.
  - `ETA` with a four-digit time, `TOD` with spaces before its comma.
  - `/CC` and `/C1` Airbus reports with or without a time: `od-rep`'s time is optional, which also fixes a crash it would have caused.
  - `atnOf`: the ATN logon's `departure_airport` / `destination_airport` (dumpvdl2) and FANS `airport_dep` / `airport_dst` (libacars), stored by registration or address as kind `'atn'`.
- **Route store** (`add`): a callsign route (`'csdb'`) is never merged with the aircraft's own routes, in either direction. It is refreshed where it is in the list, so a callsign with a stop is not added again every 15 s. A merge re-sorts the list. `put()` is for routes from outside the messages.
- **Route code** (`04-routes.js`, `ROUTE-DL`, run by the browser and the monitor alike):
  - `DL_PRE` and `DL_NOTICE` include `'atn'` / `'gate'`; `DL_NEAR` sets the time limits for out / off and gate messages.
  - a route whose destination a later route starts from, before this flight, is skipped (it was flown).
  - a callsign route is only a fallback: the origin must be known and match, the corridor is 1.1× + 50 km, and the track must be within 30° of the destination beyond 60 km. It is shown as likely, 90%, with its own reason text.
- **Airframes** (`monitor/airframes.cjs`): `sweep()` runs 42 searches, the most frequent first, paging back with `before_id` within the minute's allowance. Each message is read once by its Airframes id (`consume`, shared with the per-aircraft reads). Its counts are in `/status` (`airframes.sweeps`, `sweepRoutes`, …); it is switched off with `"airframesSweep": false`.
- **Callsign routes** (`monitor/csroute.cjs`, new): adsbdb, then hexdb. Each callsign is asked once a day, at most one request every 3 s, and an hour's pause after a 429 or 403. The monitor's `csTargets` picks airliners and aircraft of unknown type in the air with no FR24 destination and no route of their own in the last three hours. Its counts are in `/status` (`csRoute`); it is switched off with `"csRoute": false`.
- **Registration** (`src/registry.js` `ginfo` / `identity`): G-INFO's entry gives the airframe's current mark (`mark`). `identity` returns it as `reg`, with `regWas`, only for the same transponder. The browser (`enrich`) asks G-INFO weekly for G- marks (`regCheckAt`) and renames when told. `curReg` maps the old mark to the new one in `recordFromMatch`, `srvRec` and the area seed. The monitor's owner store keeps the replacement (`regWas`) and sends it as `/owners` column 18 (`applyMonOwner`).
- **Aircraft page rows** (`06-acpage.js` `fillFr24Rows`): an ADS-B landing after FR24's "Landed" time still counts for the row when FR24 lists no take-off before it.
- **Runways** (`monitor/airport.cjs` `withTracks`; `monitor/monitor.cjs` `legRunways`, `keepRunways`): as described above.
- **OpenSky** (`monitor/opensky.cjs`, new):
  - `createOpenSky`: a client-credentials token from `MON_OPENSKY_CLIENT_ID` / `MON_OPENSKY_CLIENT_SECRET`, renewed before its 30 minutes run out and once on a 401. The id and secret go only in the token request's body: never in an address, a log, an error or `/status`.
  - each kind's credits are read from `X-Rate-Limit-Remaining`; a kind that returns 429 is paused for `X-Rate-Limit-Retry-After-Seconds`.
  - `pollOpenSky` uses the client when it is set, in its own loop (`openskyAuthEvery`, 120 s; `0` turns it off). Without a client it behaves as before.
  - `createOskyEnds`: `/flights/aircraft` for the day and the night after (30 credits), asked from 06:00 UTC the next day, those with most ends to fill first, 120 a day (`openskyFlightsDaily`). `fill` is applied in `histOf`; the answers are kept in `STORE/opensky.json` for 200 days.
  - `/status` `opensky`: polls, aircraft taken, credits left, token count, and the ends asked for and filled.
  - `deploy.sh` also checks `csroute.cjs` and `opensky.cjs` parse.

### Tests
- New `test/unit_138.cjs` (50 checks), added to the suite and CI. It covers:
  - 55 message forms as real aircraft sent them, nine that must not be read, and on / in reports
  - an ATN logon and a FANS clearance
  - the store with callsign routes
  - the Airframes sweep (order, paging, one read per message, allowance)
  - the callsign databases (fallback, cache, gap, pause)
  - the route code for `atn`, `gate`, out / off, flown plans and callsign routes
  - the monitor's callsign targets and `/status`
  - M-ARNZ's real Farnborough take-off and landing with no tracks
  - in the browser: G-RESH's real legs and FR24 rows, and the row and playback ends; G-UBET's renaming and the old mark heard again
  - The browser checks fail on the build without these fixes.
- `test/unit_registry.cjs`: a de-registered UK mark renamed, the current one left alone, another transponder never renamed.
- New `test/unit_opensky.cjs` (23 checks), added to the suite and CI, against a stand-in for OpenSky:
  - the token and its renewal; the secret in no address, error or status
  - each kind's credits and its pause
  - the monitor's poll and `/status`
  - the ends from OpenSky's flights: when, which, how close, never another flight's or over an end heard here, the day's share, kept across a restart
  - the log the monitor serves

## [1.3.7] - 2026-11-16

### In short
- **Recent flights** in the aircraft panel are filled again for LADD, blocked and military aircraft. FR24's build of mid-November asks a new address for an aircraft's recent flights (www.flightradar24.com/api/v2/flights in place of common/v2/flight/list.json), with the same question from the same caller, and the script only knew the old one. Each row's airports are given in that build's new form: FR24 looks each one up by its id, OurAirports heliports and fields included.
- **Clicking an airport pin**: an OurAirports airport's pin said "Cannot load the airport data". FR24's new build opens a pin by the airport's id, not its code, and its own lookup by id never reached the one that knows the OurAirports airports.
- **FR24's airport list** moved to a new address too (/api/v2/airports). The OurAirports airports are added there, and one FR24 now lists itself (its list keeps airports with only an ICAO code now) is never added a second time.
- **The aircraft directory, production lists and their padlocks**:
  - **The directory FR24's server sends** (its own page, not its app's: the one this browser gets) now has the families and types FR24 leaves out: Bombardier Global, Gulfstream, Hawker, Piper, Cirrus and the rest, about 2,000 types in all. They sit among FR24's own rows in its alphabetical order, and their types are added to a family FR24 already has. 1.3.5 and 1.3.6 changed only FR24's app's page, which this browser never got.
  - **Their pages** (a family's, a type's: /data/aircraft/bombardier-global/glex) are made from one of FR24's own production list pages. They show the aircraft in production order, 50 a page: serial number, registration, owner, year built and age, a photo link.
  - **FR24's own production lists**: the padlocked "FIRST FLIGHT (AGE)" column is filled with each aircraft's year built and age.
  - **FR24's app's directory** (the page some browsers get) was not drawn again once the families were added: it groups families by maker, and the added ones had none. Each now has its maker, FR24's own where it has one, so Bombardier Global sits with Bombardier.
  - **The monitor's makers are named properly**: "De Havilland", not "The"; "Boeing Vertol", not "BOEINGVERTOL"; ATR, BAe, Britten-Norman. A type whose usual name gives no maker is listed under the maker its other names give, else under "Other": no type is left out.
- **Typing an OurAirports airport's address** (flightradar24.com/data/airports/egow) or an added type's: FR24's server sends the browser on to its airport list, and the extension is meant to see where from and make the page. It never could: it had no permission on FR24's own site, only on api.flightradar24.com. It now has it. This adds no new permission prompt, as its scripts already run there.
- **Pacific tracks**: the monitor had none. The FAA's NOTAM Search refuses servers in data centres, and its old DINS page is gone. The monitor now asks the FAA's PilotWeb page of the Pacific tracks first (the FAA's own link to them), and NOTAM Search as its own page asks; why each failed is in its /status (wxmap.pac). When the monitor still has none, the browser asks the FAA itself, through the userscript, and keeps them half an hour.
- **Heliports in logs**:
  - **Legs already in a log**: they were made before the route engine knew OurAirports' heliports, so they now get them as the log is put together. M-SKTO's 5 Nov landing on Axis Business Park's helipad and its next take-off from it were both "-"; they read GB-1368 now (61 of its 181 legs have a heliport or field).
  - **A helicopter last heard on or by one**: a helicopter lost low on a heliport (within 600 m, below 700 ft) landed there. One last heard low and slow heading for one within 3 km is shown landing there as a guess ("near"), as is one first heard low near one going away from it. G-WAPA, last heard at 300 ft 1.9 km short of Greenbank Helipad, landed there. Its ends that only passed a heliport stay as they were.

### Fixed
- **Recent flights** (`src/page.js`): `REGLIST_RE` takes `/api/v<n>/flights?` (with `fetchBy=reg`) beside `common/v<n>/flight/list.json`. `listRowsFor` gives the rows' airports as `{ id, type, code }` there (`listApCompact`), FR24's build resolving each by `byId`. An answer of FR24's in no shape known, with something in it, is left exactly as it is (`listUnknown`): the rows of an ordinary aircraft are never replaced. `airportObj` (`src/main/04-routes.js`) gives each airport its id.
- **Airport lookup** (`mxPatchCore`): FR24's `byCodeOrId` lookup is a copy of its own object's methods (`{...p, ...t(p)}`), so its number branch called the unpatched `byId`. The wrapper now answers a number from the OurAirports and landing-site tables (`oaOf`) when FR24's own has none.
- **Airport list** (`LIST_RE`, `patchList`): `/api/v<n>/airports` handled as `/mobile/airports/format/4` was. FR24's codes are noted from the list itself, and an OurAirports row of one of them is left out (`oaDupe`).
- **FR24's app's directory** (`acMaker`, `acMakers`): `manufacturer` set on each added family, in `acMerge` and in `acMergeAdd` (1.3.6's kept additions had none). FR24's `AircraftFamiliesTable` and grid make each group's id from `manufacturer.toLowerCase()`.
- **FR24's server's directory and production lists** (`acLegDir`, `acLegPage`, `acLegBoot`, `acLegTick`):
  - The families are read from `#list-aircraft table.data-table`, the additions are put in as FR24's own rows (`tr[data-tl]`, the label's `rowspan` and the family total adjusted), and the same answer again changes nothing.
  - A page of an added family or type is made from FR24's own type page (`tl.ac.ref` now has `legacy`; `acPageReq` makes a family's page from the type page too).
  - Typed, the page FR24's server has none of is sent on to that page.
  - The page is hidden until it is built, 5 s at most.
- **FR24's padlocked first flights** (`src/main/03-data.js` `prodListTick`, `acAgesOf`): the columns are found by their headings ("REGISTRATION", "FIRST FLIGHT (AGE)"), and only a cell with no figure in it is filled. Registrations are asked of the monitor's new `/actype?type=&regs=` 200 at a time and kept.
- **Monitor `actypes.cjs`**: `makerOf` drops a leading "The" and takes a word with a figure in it for a model. It keeps hyphens, joins "B & F", and spells known makers (`MAKER_NAMES`), with `TWO_WORD` adding DG, MD, Dyn, Raj, Fly, Max and NZ. A type's maker is taken from its other names, else "Other". The index version is now 2, so it is built again once. `page()` takes `regs`.
- **Extension** (`build.mjs`): `host_permissions` include `https://www.flightradar24.com/*` and `https://flightradar24.com/*`, so `webRequest.onBeforeRedirect` sees FR24's server's redirects (the content scripts already ran there).
- **Pacific tracks**:
  - **Monitor** (`monitor/wxmap.cjs`): PilotWeb (`PILOTWEB_PAC`) first, then NOTAM Search with `Origin`, `Referer` and `X-Requested-With`, then DINS. Each source's failure is in `status().pac`.
  - **Page** (`mxPacots`, `mxPacFaa`, `mxPacParse`, as the monitor's `pacParse`): PilotWeb, then `notams:KZAK|RJJJ|PAZA:<offset>` through the userscript (`onMxGet`: a fixed POST to NOTAM Search, only those three centres, 30 at a time, 600 at most). They are kept in `tl.pac` for 30 minutes, and none are asked again within 10.
  - **Userscript** (`src/header.js`): `@connect pilotweb.nas.faa.gov` and `notams.aim.faa.gov`.
- **Heliports in logs** (`src/engine.js`):
  - **`heliportNear`**: within 3 km and 1,200 ft, under 100 kt coming in (140 going out), the track within 50° of the line to the pad, or within 1.5 km when the track is not known.
  - **`endpoint`**: a helicopter's low end is at a heliport within 600 m or a strip within 1.2 km, below 700 ft, and its low start near one going away.
  - **`legsFromPoints`**: a helicopter lost low heading for a heliport is landing there.
  - **`chainLegs`**: a helicopter's unnamed ends are named on every log as it is put together. The track comes from the leg's path where the leg has none (60°, 2 km), and a guessed end is named only when its next flight is more than 10 minutes on. `chainLegs` now looks heliports up as well as airports and fields (`apOf`), since its one-stop step would have read a heliport end as no airport.

### Tests
- New `test/unit_137.cjs` (35 checks), added to the suite and CI. It covers:
  - M-SKTO's and G-WAPA's real kept legs, and a leg lost on the helipad made anew
  - the monitor's makers and the page by registrations
  - recent flights at the new address, an unknown answer left alone, the old address as before
  - FR24's lookup by id built as its build builds it, and its new airport list
  - the app's directory makers
  - FR24's server's directory and type page, built from the page FR24 sends (its own markup), kept and applied as the page loads, and its padlocked first flights
  - the Pacific tracks through the browser, and the extension's permissions
- Checked in Playwright on FR24's own pages: the directory and an A319 production list as FR24's server sent them, and its app's directory component from its current build.

## [1.3.6] - 2026-11-14

### In short
- **FR24's aircraft directory** (flightradar24.com/data/aircraft) now lists the Bombardier Globals, Gulfstreams, Hawkers and the rest as 1.3.5 meant to. 1.3.5 showed no difference for two reasons:
  - **The monitor** built its list of types only six hours after a restart (it waited for the aircraft database's next round when memory was short). It now builds it within a minute or two of starting, looks again every 10 minutes until it has, and needs less memory to do it.
  - **The page and the userscript** answered each other's answers: the same message name was used both ways, so each answer was asked again, without end. The airport lists from 1.3.4 had the same fault. Each answer now has its own name.
- **FR24's lists are built with the page**:
  - The aircraft directory and the airport lists (the countries' counts, a country's list, a state's) come up with the OurAirports airports and the added aircraft types already in, from what was kept the last time.
  - A list never opened before is held back until they are in (5 seconds at most). The UK's list was slow because each of its 1,500 airports was written to the browser's storage one by one; that is gone.
- **An OurAirports airport's page never shows another airport first**: the page is hidden until FR24's app has drawn it (FR24's server draws the page it is made from - Liverpool's, Blackpool's - before its app starts).
- **Empty code tag**: the empty red box after an OurAirports code in FR24's airport lists (an airport with no ICAO code) is gone.
- **Airport window**: an OurAirports airport with an ICAO code but no IATA code keeps FR24's "IATA code" field ("N/A" in it), as FR24 shows its own; only one with neither is shown under "OurAirports code".
- **Bookmarks**:
  - An OurAirports airport's line shows its code once - "GB-1368", not "GB-1368 / GB-1368".
  - Its weather is filled in from the monitor (live at the airport), where it said "Weather is currently not available".
- **Logs and playback at heliports**: a helicopter that comes down on an OurAirports heliport has landed there. M-SKTO's landings on Axis Business Park's helipad were "-" in its log and playback. Names are simpler: "Axis Business Park Helipad" is "Axis Business Park".
- **Log page codes**: an OurAirports airfield's or heliport's code on a log page opens its airport page on FR24 (it opened OurAirports' site, or nothing).
- **Confirm destination**: the airport search there finds the OurAirports airports too, by code or name.
- **Serial numbers**: T7-EZZ's (and any other's) was not searched for again. An aircraft opened once was taken as looked up for 30 days, serial number or not, and no register of San Marino's is asked. An aircraft opened with no serial number is now looked for again a day later: FR24's own list of the registration and FR24's own page of it (its title gives the serial number: "M-PORT - Bombardier Global 5000 [9868]") are asked as well as JetPhotos.
- **Departures across midnight UTC**: N915ML, off from Sumter at 23:21Z on 13 Nov, was shown "took off from CUB, out of ADS-B coverage". Two things went wrong once the day had turned:
  - **Its track**: today's file began with it in the air, and its climb out of Sumter was in the day before's. A flight in the air at midnight now has the evening before put in front of it.
  - **Its log**: the flight before it, on the 12th, was cut off by that day's end at 23:59:50, still at 8,725 ft west of Columbia, and closed "near CUB" - it had flown on and landed at Sumter. A last leg cut off by a day's end, never seen landing, is no longer taken as where the aircraft last landed. With both, it is "first seen climbing through 2,600 ft, 10 km from SUM".

### Fixed
- **The message loop** (`src/main/03-data.js`, `src/main/07-boot.js`, `src/page.js`): the userscript's answers are `oaDirGot`, `acDirGot` and `acPageGot`. A test checks that no message name is handled on both sides.
- **The type list's timing and memory** (`monitor/actypes.cjs`, `monitor/monitor.cjs`): built in a loop of its own every 10 minutes until it is current, once 160 MB is free; each aircraft kept as one line of text while building.
- **Lists built as the page loads** (`src/page.js`): the directory from the additions kept (`acDirFastPage`), the airport lists from the last answer kept per country and state - the last 8 (`dirFastPage`) - and the countries' counts. What is added is marked (`tl`, `tlN`, `tlAdd`), so it is taken back out before being added again: the page as it loaded, then the newer answer, never twice.
- **The page hidden until built** (`veilOn`): an OurAirports airport's page and an added aircraft family's or type's when made as they load; a list never seen before until its additions are in.
- **Their rows from a list** are no longer each written to the browser's storage; one is kept when its link is pressed.
- **Heliports in the route engine** (`src/engine.js` `setHeliports`, `heliportAt`): kept apart from the engine's airports and fields, so used only where a helicopter is down or lifting off: on one within 400 m, before a strip within 1.2 km. Each has the OurAirports list's own id, so the browser names it and opens its page. Set by the userscript from its OurAirports list, by the monitor from its own, by its calculation worker from the file.
- **Short names** (`fieldShortName`, the engine's and the page part's): "Helipad", "Heli pad", "Helistop", "Helicopter landing site" and "HLS" taken off the end, as "Heliport" was.
- **Departures across midnight** (`src/main/03-data.js` `loadToday`, `src/engine.js` `inferOrigin`): today's file opening with the aircraft in the air within 20 minutes of midnight - the flight it is on from the day before's file (back to where it was on the ground, or a half-hour unheard), asked once a day for each aircraft (`eveningBefore`; one with no answer asked again 10 minutes on), not at each re-read of today's; a last leg not seen to end, its last point within 3 minutes of midnight UTC (`cutAtMidnight`), not used as where it last landed. The monitor's log joins such a leg to the next day's piece when it builds that day, as before.
- **Bookmark weather** (`mxBmOaWx`): FR24's bookmarks answer for an OurAirports airport has no weather; the monitor's, in FR24's form, is put in (Clear, Cloudy, Fog, Rain, Snow, Thunderstorm - FR24's words, so FR24 draws its icon).

### Tests
- `test/unit_136.cjs` (28 checks): the message names; the engine's heliports (Axis Business Park's helipad) and short names; N915ML's departure across midnight (from Sumter; never from its cut-off leg's guess, CUB; a landing seen still stands; the evening before, that flight alone, the day before's file asked once a day); the directory and the airport lists built as they load, never added twice; the page hidden until built; the IATA field; the bookmarks' code line and weather.
- `test/unit_132.cjs`, `test/unit_134.cjs`, `test/unit_135.cjs`: updated to the window's fields and the answers' new names.

## [1.3.5] - 2026-11-13

### In short
- **FR24's aircraft directory** (flightradar24.com/data/aircraft) now lists the types of aircraft FR24 leaves out, from the monitor's aircraft database:
  - **Families**: Bombardier Global (Global Express, 5000, 6000, 7500), Gulfstream (G150 to G800), Dassault Falcon, Cessna Citation, Embraer Phenom and Praetor, Learjet, Challenger, King Air, Pilatus, the helicopter makers, and every other type by its maker. Each comes with its number of aircraft.
  - **A family FR24 already has** keeps its page and gains only the types it lacks. A type FR24 lists itself is left to FR24.
  - **Search**: FR24's search on the directory page finds them by name or code (GLEX, GLF6), as it finds FR24's own.
  - **Their pages**: each family and type has a page in FR24's own layout, with its count, average age and production list: registration, serial number, owner or operator and age, page by page. Registrations link to FR24's page for the aircraft.
- The pages open from FR24's own links, its search and its list's pages, and load in one go.

### Added
- **Monitor** (`monitor/actypes.cjs`): every type in the aircraft database, in families, with each type's aircraft in production order. Ages are worked out where the database gives no year built. It is rebuilt with the aircraft database each week and kept in the store (`actypes/`).
  - `GET /actypes`: the families and types.
  - `GET /actype?type=GL5T` (or `family=GLOBAL`), `&page=`: a page of the aircraft.
- **Page part** (`src/page.js`):
  - FR24's directory list is merged with theirs (`acMerge`).
  - Their pages are made from a family and a type page FR24 has, learned from its own list. This happens in FR24's own moves between pages (its XHR or fetch), on its reload of the list's pictures, and as a page loads (`acPageOf`, `acFastPage`).
  - Links to them go to the page they are made from (`acLinkPressed`).
  - The last 30 production-list pages are kept in the browser, so going back is instant.
- **Userscript**: the families are kept a day; a page of aircraft is asked of the monitor when wanted.
- **Extension**: FR24's server sending one of their addresses elsewhere (typed, or reloaded) is seen, as for airports in 1.3.4, and the page is made from FR24's.

### Notes
- FR24's directory couldn't be fetched from where this was built: its server refuses automated requests. The pages are built on FR24's own page code. Which of FR24's families their pages are made from is learned the first time its directory is opened, so open flightradar24.com/data/aircraft once after updating.
- A registration with no serial number, owner or year in the open databases shows "—" there, as FR24 does.

### Tests
- `test/unit_135.cjs` (25 checks):
  - **Monitor**: families and types, makers' names, production order, pages, kept on disk.
  - **Extension**: the redirect seen.
  - **Page part**: the directory merged; a family of FR24's given the types it lacks; addresses; links; a type's and a family's page made from FR24's; the production list's rows and pages; a page built as it loads and filled; FR24's router's XHR and fetch answered.
- `test/unit_deploy.cjs`: the new module is in the files checked.

## [1.3.4] - 2026-11-13

### In short
- OurAirports airports now behave like FR24's own airports across FR24:
  - **Search**: FR24's search box on every page finds them by code (EGOW, GB-1368) or by name, and they open as FR24's airports do. The search on the airport pages finds them too.
  - **Airport lists** (flightradar24.com/data/airports): each country's count includes them. A country's list includes them, and so does each state's in countries split into states.
  - **Playback, aircraft panels and boards** name them. M-SKTO's landings at Axis Business Park's helipad showed "-" in playback.
  - **"Closest airports"** on every airport page includes those with a real ICAO code, nearest first. Those known only by a local or OurAirports code are left out.
- Their pages build in one load. A link to RAF Woodvale's page (/data/airports/egow) now loads straight as Woodvale's, with no detour through Liverpool's page and no wait. It went to Blackpool's page before, which FR24's server doesn't have, and ended on FR24's airport search.
- Their airport window:
  - **Codes**: the field above their code is now named "OurAirports code". The line under the name shows the country flag and the code once: "EGOW", "GB-0735", or "EGWS / WSX" where there's a real IATA code. It used to show the code twice or "/ NULL". The map pins show the same.
  - **Runways**: helicopter pads are listed for heliports. A helipad says it is one, and an airfield with no runway known says "Runway details not available." FR24's padlocked picture is never shown.
  - **Names**: they are named the way FR24 names places, so RAF Woodvale is "Woodvale" on boards, not OurAirports' town for it, Southport.
- **Runway usage**: the monitor now logs which runway flights use at OurAirports airfields, as it does at FR24's airports. Woodvale's runway usage was always empty.
- **Address typed into a new tab** (extension only): an OurAirports airport's address typed or pasted into a new tab now opens the airport's page. The extension now has the `webRequest` permission for this: it only watches FR24's server redirect such a request to its airport search, and never blocks or changes anything.
- **Aircraft directory**: missing aircraft types (Bombardier Globals, Gulfstreams and others) in FR24's aircraft directory (/data/aircraft) are not in this version. They come next, in 1.3.5.

### Fixed
- **"-" in playback and empty windows** (`src/page.js`):
  - FR24's aircraft panel and playback look a flight's airports up in FR24's airport database by id. 1.3.1 only taught that database to find OurAirports airports by code; it now finds them by id, IATA code and ICAO code as well.
  - FR24's own tables of airports now hold every OurAirports airport, not just those whose pins are on screen. They're written to the tables directly, so 63,000 additions don't each make FR24 redraw its map.
  - The learned landing places (from 1.2) are added to those tables too.
- **Helicopter landings at OurAirports heliports**: a helicopter that lands within 350 m of one is now taken to have landed at that heliport (other aircraft: within 1 km). Before, the landing became an unnamed landing place beside it (`learnSite`).
- **No flag, time zone UTC**: an OurAirports airport's country and time zone come from its nearest FR24 airport. That was only known when FR24 had just downloaded its airport list. It's now also read from FR24's own table, which is there when FR24 uses its saved copy.
- **"More" and links to their pages**:
  - Their pages are made from a page FR24 really has: the nearest FR24 airport in the same country with 10,000+ flights a year. Before, it was simply the nearest FR24 airport, which for Woodvale is Blackpool, whose page FR24's server doesn't have.
  - Any link to one of their pages now goes there directly, not only "More". FR24's airport lists use plain links.
  - Each OurAirports airport looked at is remembered in the browser (the last 60), so its page is built from the page FR24's server sends, before FR24's app starts.
- **Code line and pins**: FR24 builds a pin's label as "IATA / ICAO". For OurAirports airports the label is now their code line; every other label FR24 draws is unchanged.
- **Airports FR24 now lists itself**: FR24 has added airports since the monitor's copy of its list was made. An OurAirports airport whose code FR24's current list has (London Heliport, EGLW, may be one) is now left to FR24, so there's no second pin and no clashing window.
- **Runway details and usage** (`monitor/oarwy.cjs`, `monitor/airport.cjs`, `monitor/rwylog.cjs`):
  - A heliport's helipads are kept apart from runways and listed with size, surface and lighting (7,484 heliports have them).
  - Each answer says what kind of airport it is.
  - The runway log covers the OurAirports airfields the route engine knows, so a landing on Woodvale's runway 21 is logged as 21.
- **The board tabs of an OurAirports airport's window were blank** when its airport had been looked up before its pin was drawn: it was missing from FR24's own tables.

### Changed
- The monitor's OurAirports list now says, for each airport, whether it has a real ICAO code and which ISO region it is in (e.g. GB-ENG, US-ID). The region decides its country and state in FR24's airport lists.
- `monitor/data/pads.json`: every heliport's helipads, built by `monitor/mkdata.cjs`. The monitor's own hourly copy is in its store.

### Notes
- Why London Heliport's window failed couldn't be reproduced here: its answers come out fine when tested on their own. The most likely cause is that FR24's current list now has an airport with its code, and that clash is what 1.3.4 removes. If it still fails after updating, I'll need a fresh look at FR24's own answer for it.
- An OurAirports airport's country in FR24's lists comes from its region code, matched to FR24's country by most of that country's airports. Near a border it can still be the neighbour's.
- A state's page (for example Idaho in the United States) finds its airports by the state's code, which its country's page gives. Visited directly, the US states are known by name; other countries' states need their country's page to be opened once first.

### Tests
- `test/unit_134.cjs` (37 checks):
  - **Monitor**: helipads; the ICAO flag; a heliport's answer; a landing at Woodvale logged with its runway.
  - **Extension**: the redirect seen, only seen, and told once to its own tab.
  - **Userscript**: pages made from a big airport of the country; FR24-style names; a helicopter landing at a heliport; closest airports.
  - **Page part**: FR24's tables filled directly; country and zone from FR24's own table; the airport database by id and by code; the code line, pin labels and the field name; helipads and helipad wording; the window found from FR24's store; a page built as it loads; closest airports merged; a typed address recovered; FR24's two searches; the airport lists by country and state.
- `test/unit_132.cjs`: updated to the new field name, runway wording and links.
- `test/unit_13.cjs`: an OurAirports airport's place is now named as FR24 names places (Walney Strip's is Walney).

## [1.3.3] - 2026-11-13

### In short
- The extension's update page no longer gets stuck. Pressing "Update" could leave the button pressed with nothing said: the page remembered the extension's folder from the last update, and Chrome, asked whether the page may edit it again, never answered.
- Now the page says what it is waiting for ("choose Allow in the box by the address bar"). If Chrome hasn't answered within 20 seconds, it says so, frees the button to choose the folder afresh, and offers the new version's zip to unzip over the folder by hand.
- Getting from 1.3.1 or 1.3.2 to this version uses the old page. If it sticks there, update by hand once (see Notes).

### Fixed
- **Update button stuck with no message** (`extension/update.js` `go`). Asking Chrome again for permission to edit a remembered folder waited for an answer with nothing on screen and no time limit.
  - The request is now said on the page while it is open.
  - After 20 seconds with no answer, the remembered folder is forgotten and the button asks for the folder again, through Chrome's folder picker, which asks for permission in the same step.
  - The "install it by hand" box (download the zip, unzip it over the folder) is shown then, and whenever an update stops with an error. Before, it only appeared in browsers that cannot write to an extension's folder at all.

### Notes
- **Updating by hand, once, if the old page sticks:** download https://github.com/FinlayC1/fr24-ladd-unblocker/raw/v1.3.3/dist/fr24-ladd-unblocker-extension.zip, unzip it over the extension's folder (shown next to Source on the extension's Details page in `chrome://extensions`), replacing the files, then click the reload arrow on the extension there. Later updates use the fixed page.
- Why Chrome gave no answer could not be seen from here: Chrome's own permission prompt cannot be shown in the test browser. The page now copes either way.

### Tests
- `test/unit_selfupdate.cjs`: a remembered folder whose permission request never answers. The page says what it waits for, then frees the button to choose the folder again, offers the zip and forgets the folder. The update then goes through by the folder picker as before.

## [1.3.2] - 2026-11-12

### In short
- The monitor no longer stops for over a minute every five minutes. Its own measurements (1.3.1's `/status` `loop.prof`) showed it: 70 to 98 seconds each time, about 80% of its one thread busy. During a stop nothing was answered, which is why panels stayed locked and lists stayed empty.
- "Recent flights" on a LADD aircraft said "No flights available" while its log page listed flights. FR24 draws that list once, from an answer that waits nine seconds at most, and the monitor was often stopped for longer than that. This should be fixed by the change above; it is the one item here that could only be checked on the live monitor after the update.
- OurAirports pins stay on the map when an aircraft or an airport is clicked. They vanished because the script read the map's position from FR24's address, which belongs to the aircraft or airport once one is open.
- The Departures, Arrivals and On ground tabs of an OurAirports airport are no longer blank. They were blank whenever the pins had been taken away, for the same reason.
- An OurAirports airport's window shows its ICAO code, its time zone, and today's sunrise and sunset (all "N/A" before). A field with no code of its own, such as "GB-0002", shows that under "OurAirports ID".
- Runway details and runway usage work for OurAirports airports: RAF Woodvale shows its three runways and five frequencies. FR24's padlocked picture is never left in the runway section.
- "More" in an OurAirports airport's window opens the airport's page. FR24's server sends a request for such a page on to its airport search; the link now goes round that.
- OurAirports data is current. The monitor asks OurAirports every hour (once a day before, and for the airports file only), browsers ask the monitor every quarter of an hour (once a day before, and never again while a tab stayed open), and the data shipped with the monitor was rebuilt from today's files.
- **Updating the monitor this one time needs one extra command**, given under Notes: 1.3.1 wrote a file inside the checkout, and the update script refuses to run when it finds one changed.
- One limit remains: an OurAirports airport's address typed or pasted into a new tab (`/data/airports/egow`) still ends on FR24's airport search. FR24's server has sent the browser on before the script runs, and nothing in the browser says where from.

### Fixed
- **The monitor stopped for 70 to 98 seconds every five minutes** (`monitor/scores.cjs`, `monitor/monitor.cjs`). Every five minutes the scoring of its own answers looked up, for each flight it was following and had not heard of since (some 9,700), that aircraft's whole flight log: its saved log file, and a year of days of the world log. All of it in one go, on the thread that answers requests.
  - The sweep now asks only for the flights the monitor already holds in memory for the aircraft (`recentLog`). That is all it needs: a flight that ended in the last hours.
  - It runs a slice at a time (`sweepSlow`), with requests answered in between, and never twice at once. Old score files are packed as a stream instead of in one block.
- **The same lookups made faster where they are still needed** (`monitor/monitor.cjs` `dayLook`, `monitor/world.cjs`). An aircraft's flight log reads up to 366 days of the world log; each day's answer for an aircraft is now remembered while that day's file is unchanged (3,000 aircraft or 300 MB at most), and the index of 800 archive days is kept open instead of 64.
- **Rain map tiles no longer hold the monitor for over a second** (`monitor/wxmap.cjs`): they are made a slice at a time.
- **OurAirports pins vanished when an aircraft or an FR24 airport was clicked** (`src/page.js` `oaView`, `oaMap`). The map's position now comes from FR24's address while nothing is open, and from the area FR24 last asked its feed for once something is. The zoom is worked out from how wide that area is. If neither is known, what is shown stays.
- **Blank Departures, Arrivals and On ground tabs** (`src/page.js` `oaStoreKeep`). FR24's window looks the airport up in its own tables of airports by code. An OurAirports airport was only in those tables when FR24 had fetched its airport list after the script's list arrived; otherwise the tabs drew nothing. The airport is now put in those tables when its pin is drawn, when it is looked up and when its details are asked for, and the airport a window is open on always keeps its pin.
- **FR24's newer board address** (`www.flightradar24.com/common/v2/airport.json`) is answered for OurAirports airports as the older one was.
- **Window details** (`src/page.js` `oaApi`, `panelCodeFields`):
  - ICAO: the airport's ICAO or GPS code. IATA: its IATA code if it has one, else "N/A" (it showed the ICAO code there).
  - A field with only OurAirports' own ident: that ident, with the field named "OurAirports ID".
  - Time zone as words ("Europe/London (UTC+00:00)"), from the nearest FR24 airport's zone and today's offset.
  - Sunrise and sunset worked out for the airport's position (checked against London in November and June, Sydney, and the polar night).
  - The map's labels set to "ICAO" now show these airports' identifiers; they showed nothing.
- **Runways of OurAirports airports** (`monitor/oarwy.cjs`, `monitor/airport.cjs`). The monitor only had runway details for FR24's own airports (6,352), so every OurAirports airport said "No runways known" and kept FR24's padlocked picture. It now has every airport's (34,259 airports, 40,835 runways), found by OurAirports' ident and by ICAO and GPS code. An airport the route engine doesn't know (a heliport, a seaplane base) is answered too; before, the monitor said "not known".
- **The runway section never shows FR24's padlock** (`src/page.js` `rwyPanel`). While the answer is on its way it says so; when no runway is known anywhere it says that. If the monitor has none, the runway ends from OurAirports' own file are listed, in the usage list too.
- **"More" and FR24's redirect** (`src/page.js` `oaLinkPressed`, `oaLost`):
  - A link to an OurAirports airport's page that opens its own tab is pointed, as it is pressed, at the nearest FR24 airport's page marked with this airport's code; the airport's own page is shown from there, as in 1.3.1.
  - A tab that still lands on FR24's airport search because FR24's server sent it there is taken on to the airport when a link to one was pressed within the last minute, or when the tab was reloading or going back to one of these pages.
- **OurAirports data out of date**:
  - Monitor: the airports file, and now the runways and frequencies files, are asked for a minute and a half after the start and then every hour. Only what changed is sent, so an hour with nothing new costs a few hundred bytes. OurAirports publishes its files nightly.
  - Browser: the list is checked with the monitor every 15 minutes, in an open tab too, and a newer list replaces the old one at once (`src/main/03-data.js`).
  - The data shipped with the monitor (`monitor/data`) was rebuilt from OurAirports' files of 12 November 2026.
- **The update script refused to run after 1.3.1** (`monitor/oaap.cjs`, `monitor/deploy.sh`). 1.3.1 saved OurAirports' new airports file over `monitor/data/oa_airports.csv`, a file of the checkout, and `deploy.sh` stops when a file of the checkout has changed. The monitor now keeps OurAirports' files in its store (`store/oa/`), and `deploy.sh` puts that one file back by itself if it finds it changed.

### Changed
- A stall in `/status` `loop.prof` now says how much of it was work (`busyMs`) and how much was the thread waiting (`idleMs`), so a stall with no work in it can be told from one with.
- `/status` has `oarwy` (runways and frequencies: airports, runways, last checked, fetched, built) next to `oaap`.

### Notes
- **Updating the monitor this once** (Windows PowerShell, one line). The first part puts back the file 1.3.1 changed; from 1.3.2 on the usual command is enough again:
  `ssh -o ServerAliveInterval=30 -i "$env:USERPROFILE\Downloads\ssh-key-2026-10-12.key" ubuntu@79.72.69.41 "git -C ~/fr24-ladd checkout -- monitor/data/oa_airports.csv; bash ~/fr24-ladd/monitor/deploy.sh --restart"`
- What could not be tried on FR24's live site from here: the map window itself. The pins, FR24's tables, the window's answers, the code fields, the runway section and the links were each tested against FR24's own code as read from its current build, in a browser environment, but not in FR24's running map.
- The time zone of an OurAirports airport is its nearest FR24 airport's (within 300 km). Close to a zone border it can be the neighbour's.
- A newer OurAirports file reaches the airport list browsers get and the runway details within the hour. The route engine's own table of airfields (which airfields a destination can be) is read from it when the monitor starts, so an airfield added to OurAirports becomes a possible destination at the next restart or update.
- Four stalls of about four seconds in the monitor's central round had almost no work in them when measured. `idleMs` is there to show, after this update, whether they are waiting rather than work.

### Tests
- `test/unit_132.cjs` (50 checks): the sweep in slices against the sweep in one go; the log from memory with no file read; a stall's work and waiting; OurAirports' runways and frequencies (codes, closed airports, helipads, the store's files, ETags, a file that is not the file); the airports file never written into the checkout; airport answers for an airfield and a heliport; the pins with an aircraft or airport open, with the map moved, zoomed out; FR24's tables; the window's details; sunrise and sunset; FR24's newer address; the code fields; the runway section; "More" and the redirect.
- `test/unit_deploy.cjs`: the changed airports file put back and the update going on; any other changed file still stops it.

## [1.3.1] - 2026-11-12

### In short
- Many more LADD flights get their real destination. Three additions:
  - The destination each aircraft's own data radio gives when it logs on to a ground station (VDL2), read by the aircraft's 24-bit address. On one whole day (10 November) that gave a destination for 626 LADD aircraft; messages gave one for 263.
  - Many more kinds of datalink message: 187 business jets and LADD aircraft had a route read from messages before, 614 now.
  - A second, live source of the same messages (Airframes.io, which also hears the satellite links).
- The monitor answers evenly. Every two minutes it did all its housekeeping in one go on the thread that also answers requests, so an answer took 0.2 s one moment and several seconds the next (one request measured 51 s). That work now runs in short slices with requests answered in between.
- The monitor says what holds it up. `/status` now names the functions its time goes on and what was running each time it stood still for a second or more.
- FR24 itself does less. With "Hide ads" on, the adverts behind the hidden slots are no longer asked for at all: before, each panel opened still ran an advert auction and loaded the advert out of sight.
- The statistics page shows all 7 days of movements (Asturias, OVD, showed 5) and no padlock box before the figures arrive. The same fix applies to the runways table on an airport's main page.
- OurAirports airports work again in FR24 itself. Their pins are back on the map, their airport window opens, and their data pages (/data/airports/egow, /data/airports/egow/statistics) now exist, in FR24's own layout, including airfields with no ICAO code ("GB-0002").
- The OurAirports list stays up to date: the monitor reads OurAirports' own file every day, and browsers pick up a new list within a day.
- Not every flight plan in the world can be had. The sources that hold them all (the FAA's SWIM feed, Eurocontrol's) are closed or forbid showing blocked aircraft; what was checked is listed under Notes.

### Added
- **The destination the aircraft's data radio gives** (`monitor/datalink.cjs`, kind `xid`). This is not a message. Each time an aircraft's VDL2 radio logs on to a ground station, or is handed to the next, its link frame carries its 24-bit address, its position and its destination airport as its avionics hold it. adsb.lol's VDL2 files carry these frames. On 10 November 2026:
  - **Coverage:** 99,257 frames with an airport, from 9,730 aircraft; 626 of them LADD, of which 420 had no route from any message.
  - **Accuracy:** against the route the same flight's messages named, 13,367 frames gave the same destination and 3 another (one aircraft, which was bound where the frame said). By flight: 2,394 right, 1 not.
  - **The one way it is wrong:** 326 frames (about one flight in forty) still named the destination of the flight before, which is the airport this flight had just left. So it is never taken for the airport a flight took off from. Where the take-off airport isn't known and the named airport is close by, it is taken only while the aircraft is descending towards it.
  - **No registration needed:** it is kept and looked up by the aircraft's address, so a flight with no registration known gets it too. A frame placed far from where the aircraft is isn't taken.
  - **Its limit:** the files come about an hour behind, so a flight of under an hour may land before its frames are read.
- **More datalink messages read as routes** (`monitor/datalink.cjs`). Each new form was checked against a whole day of adsb.lol's files (10 November 2026: 800,776 messages with a registration, 14,948 aircraft):
  - **reports with a position, origin and destination** (`ETA`, `TOC`, `TWX` and the like) and **out / off reports** (`OFF02,...,KMCO,KGGG,...`, and the `QP` / `QQ` labels' `EGGPEGJB0855`): agreed with another message of the same flight every time (19 of 19; the Q-labels 369 against 7);
  - **departure clearances by datalink** (`.DC1/CLD ... CLRD TO GCRR`, the Australian and US forms): 72 of 72;
  - **oceanic clearances** (`.OC1/CLA ... CLRD TO KIAD VIA`): 120 of 120;
  - **the flight-planning services' notices** ("FLIGHT PLAN #E5106, KAUS-KPHX IS NOW AVAILABLE FOR RECALL", "PDC AVAILABLE FOR: KAUS - KMKE");
  - **the label-10 position reports** NetJets and others send every ten minutes, which name the destination, its estimate, the fixes ahead and sometimes the origin: the last low position was at the airport named 24 times in 24;
  - **the descent winds** the flight-management system asks for (`/DQ470,KFTW,`).
- **Messages that name only where the aircraft is going** are taken when sent during this flight, for an airport that is not the one it left and that lies ahead. A report that says where the aircraft was is only taken when that is where it was.
- **Arrival information (ATIS).** The arrival ATIS an aircraft asks for in flight is its destination 97 times in 100. It is shown as likely (95%), never as its plan, and anything surer wins.
- **Airframes.io as a second datalink source** (`monitor/airframes.cjs`). adsb.lol's files come an hour behind and hold only what its own feeders heard; Airframes answers live, per aircraft, and hears Inmarsat and Iridium too, so an aircraft over an ocean or one whose plan was uplinked minutes ago has its route at once.
  - **Asked only for aircraft that need it:** flights in the air with no destination from FR24, those a browser is showing first, then the LADD list's aircraft flying now.
  - **Gentle:** a small look-up first and the messages only when there is something new; at most 12 requests a minute (Airframes allows 60), its own count of what is left kept to, a refusal waited out. `monitor.json` `"airframes": false` turns it off; `"airframesPerMin"` sets the rate.
  - **Old messages sent in as new are never taken.** Some Airframes stations do this (seen: a report of 13:42 stamped 09:06 the next day). A message that says its own time of day must agree with the time given for it; the same text seen again later is not taken twice; and a station caught once has its untimed messages left out for a day. On a live check, 28 such messages of one aircraft were thrown out and its two genuine reports kept.
- **The monitor's own account of its time** (`monitor/prof.cjs`, `/status` `loop.prof`): V8's sampling profiler, always on at a coarse rate. Each minute: the share of time busy, the functions it went on, and the jobs that started them. Each time the event loop stood still for a second or more: how long, in which job, in which functions. `"prof": false` turns it off.

- **OurAirports airports' data pages** (/data/airports/<code>, /statistics, /arrivals, /departures, /routes). FR24 has no such pages, so each is made from FR24's own page of the nearest FR24 airport. That page is asked for in its place and handed to FR24's app as this airport's: its name, code, place and height set to this airport's, the country and time zone kept from the airport it was made from, and every list, number and word of that other airport removed. The page is then filled as FR24's own airport pages are: the flights kept for it, its weather, its movements and its runway usage. A direct link, which FR24's server answers "not found", goes through the same path, and nothing of the other airport is shown. Fields with no ICAO code work by OurAirports' own code ("GB-0002").
- **The OurAirports list kept current** (`monitor/oaap.cjs`). The monitor asks for OurAirports' own `airports.csv` every day, gets only what changed (by its ETag), never puts a file that isn't one in place of the one it has, and rebuilds the list in slices. A browser checks once a day whether its list is still the monitor's (`/oaap?have=`, a few bytes) and fetches the new one only when it isn't.
- **Runways of OurAirports airports** are kept in the browser by OurAirports' own code too, so a field with no ICAO code has its runway lengths and surfaces.

### Fixed
- **The statistics page's movements table showed 5 of 7 days** (Asturias, OVD), and the padlock box covering both tables showed until the monitor's figures arrived. FR24's table decides once, when it is first drawn, whether it has a padlock box over it, and if it has, draws itself in a frame 21rem high that cuts off whatever doesn't fit. 1.3 removed the padlock after that first draw, so the box went but the frame stayed. The tables are now unlocked in the page's own data before FR24 draws them, on a first load and on a move within FR24, showing the week this browser last saw for the airport and then the monitor's figures. A subscriber's own tables are left as they are.
- **The same on an airport's main page:** its runways table is unlocked before it is drawn, so an airport with many runways isn't cut off and FR24's made-up example runways never show.
- **OurAirports airports' pins were never drawn.** FR24's map places an airport by `latitude` and `longitude`; 1.3 put the list's own rows on the map, which have `lat` and `lon`. The pins now use FR24's own form of each airport.
- **OurAirports airports' window didn't open.** FR24 asks its airport API for the window's contents by id, and its server said "not found". The details, pictures, weather (the monitor's, made for the airport) and delays are now answered in FR24's own form.
- **Most OurAirports airports couldn't be found by their code:** FR24 looks an airport up only by a 3-letter IATA or 4-letter ICAO code, and 46,000 of the 63,000 have neither ("AE-0002", "00AL"). Its lookup now finds them by the list.

### Changed
- **The monitor's two-minute round runs a step at a time.** It rebuilt the flights of every aircraft heard since the last round, wrote every changed day and saved every table without a break. The steps and their order are the same; the server now answers between them and, inside the two long ones, every 15 ms. On stop it is still one go, so everything is written before the process ends.
- **The day files are written from one pass over the flights held**, not one pass for every changed day (690,000 flights, and a day's name made for each, for each day). The files are the same.
- **Big answers are compressed off the main thread** (zlib's own threads); a board of fifteen days no longer holds up every other answer while it is packed.
- **The datalink files are read a slice at a time**, and a line with no message text is not parsed at all.
- **FR24's adverts are not asked for while "Hide ads" is on.** FR24 asks its advert library for one slot at a time; that one call now does nothing, so no auction runs and no advert loads behind a hidden slot. The library itself, the script FR24 uses to see whether adverts are blocked, and the 3D view's rewarded advert are left as they are. With "Hide ads" off, nothing changes.
- **The monitor's index of flights by airport** (behind every airport statistics answer and airport window) is rebuilt in slices in the background while the previous one keeps answering. It was rebuilt in one go, over every flight held, on the first request after each minute.
- **The OurAirports list is built in slices** a minute after start, and compressed off the main thread. It was built in one go (1.2 s) the first time a browser asked.
- Smaller savings on the monitor: a flight's track is no longer copied twice on its way into central calculation, and an airport's IATA code is looked up in a table instead of the whole airport list.

### Notes
- **What was measured in the browser.** The built script in Chromium on a saved FR24 page (11,000 elements) with a live feed of 1,500 aircraft every 8 s used about 1 s of script time a minute, 2% of one core. Idle it used 0.25 s in 30 s. The script itself was not the heavy part; the page's weight is FR24's own map, adverts and analytics.
- **What was measured on the monitor before this release:** average event-loop lag 94 ms, 95th percentile 219 ms, 5.7 s of garbage collection a minute, and stalls of up to minutes. After deploying, `/status` `loop.prof` shows what remains.
- **Flight-plan sources checked and not used:**
  - FR24's own feed gives a blocked flight no route by any filter (checked on its older feed too).
  - Route databases keyed by callsign (hexdb, adsbdb) gave one stale answer in 45 business flights.
  - The FAA's SWIM feed holds every US flight plan, but needs an FAA account of your own and its terms forbid showing LADD aircraft; aircraft blocked at the source are not in it at all.
  - Eurocontrol's plan data is not open to the public.

## [1.3.0] - 2026-11-07

### In short
- Switched off in the LADD Unblock window, it really is off. N500EU's panel was still filled with its names and routes. Now FR24 is left exactly as it is, and the only thing that still happens is what every browser does anyway: what FR24 itself shows (the flights on the map with no callsign, FR24's own board rows) is sent to the monitor. Nothing is taken from the monitor. Switching it on or off reloads the page.
- An airport with no METAR of its own (Barrow/Walney, BWF: "N/A" under Conditions, Temperature and Wind) gets its live weather from the monitor, and a METAR is made from it. It shows in FR24's own tiles, its "More weather & METAR", the airport's data page and the current-weather map layer, and its wind sets the runway in use.
- The airport statistics page (/data/airports/bwf/statistics) has its runway usage and movements tables filled from the monitor. Runway usage comes from the runway log of FR24's own tracks.
- Every OurAirports airport FR24 does not list, closed ones aside, is now an airport in FR24: some 63,000 airfields, strips, heliports and seaplane bases. Each has its code and name, is on the map once zoomed in, and has a board and airport panel. It works in routes and the monitor's weather.
- Pacific tracks (PACOTS) are drawn with Oceanic tracks on, beside the North Atlantic ones.
- The vertical speed padlock is gone for good: the panel shows the worked-out vertical speed or "N/A", never the padlock.
- Playback of a LADD flight opens its log page and player in a new tab, leaving the map as it was.
- The window's Text size choice is gone; the window is at FR24's own size (what M was).

### Added
- **Weather for airports with no METAR.** The monitor's `/apwx` asks Open-Meteo for the current weather at the airport itself (its best model for the place, updated every 15 minutes), keeps it 15 minutes an airport, and writes a METAR from it: the airport's code, the time, AUTO, wind and gust, visibility, weather, cloud (each layer at a base worked out from the temperature and dew point), temperature and dew point, QNH rounded down, and `RMK MODEL` so it is never taken for a station's report. No other airport's METAR is borrowed. The page uses it only where FR24's Conditions, Temperature and Wind all say "N/A", and puts FR24's own back the moment it has any.
  - **The map's airport panel:** FR24's three tiles, in its own markup and units, and its "More weather & METAR" with air pressure, dew point, humidity and the METAR made for it, said to be made from live weather.
  - **The runway in use** takes that wind and weather.
  - **The data page** (/data/airports/bwf) gets the same weather in FR24's own form, so FR24 draws its weather card itself.
  - **The current-weather map layer** shows the airport among FR24's stations, with the made METAR as its report.
- **Every OurAirports airport in FR24.** The monitor's `/oaap` lists every OurAirports airport FR24 does not list, closed ones aside: 63,207 airfields, strips, heliports and seaplane and balloon bases. The list is gzipped, built once and kept a week in the browser. An airport counts as FR24's when it has FR24's code or lies within an FR24 airport's own reach, as the route engine has it. Each one has:
  - **the route engine's own id for it**, so a flight the engine sends to an airfield ends at that same airport in the panel, boards and logs;
  - **its code**: IATA, else ICAO, else GPS code, else OurAirports' own ident. It is never one of FR24's own codes and never another airport's;
  - **its country and time zone** from the nearest FR24 airport;
  - **a place in FR24's airport list**, so its panel, boards, routes and search name it ("Walney Strip", not "Private site near ...");
  - **pins on the map** once it is zoomed in to 8 or more: the 400 nearest the middle of the view;
  - **FR24's airport answer and boards** made in the browser for it (FR24 has none): its boards show the flights kept for it and those followed here;
  - **weather from the monitor** (above), heliports included.

- **The Pacific's organised tracks (PACOTS)** with Settings > Oceanic tracks on, beside the North Atlantic tracks. The monitor reads the day's Track Definition Messages of Oakland (KZAK), Fukuoka (RJJJ) and Anchorage (PAZA). It tries the FAA's NOTAM Search first, then the FAA's Pacific tracks page, every 30 minutes at most (`/wx/pacots`). Westbound tracks are lettered and eastbound numbered, as the messages give them. Each track is drawn from its latitude/longitude points (its named fixes at either end left out, as the North Atlantic's are) and stays continuous across 180°. A track past its time is dropped. They go into FR24's own tracks answer, or the one made here. With no message to be had, the North Atlantic tracks show as before.

### Fixed
- **Switched off, LADD Unblock still did its work.** The extension loads its page part with the page whatever the switch says, and the userscript's timers ran either way. N500EU's panel was filled with the switch off. Switched off now:
  - FR24's requests and answers are never changed;
  - the page part only reads FR24's own LiveFeed and board answers on their way past;
  - the userscript only sends those to the monitor (`/report`, `/boardrows`). It asks nothing of the monitor but where it is, and puts nothing on the page.
  - Switching on or off in the window reloads the page, so what was running is gone at once.
- **The statistics page's runway usage** showed the runway details' table instead: its runways, "17/35", every figure "N/A". It is now FR24's usage table: each runway's take-offs and landings of the last week, busiest first, with the padlock off. The figures come from the monitor's runway log of FR24's own tracks, over what its daily counts and the ADS-B flights give. **Movements** show FR24's schedule's count of each day beside the monitor's, the larger of each.
- **The vertical speed padlock** in low ADS-B coverage (N500EU at FL430 over the sea). FR24 draws its padlock wherever it is given no figure, and its data can say nothing else. The worked-out vertical speed still goes into FR24's own answer. Where there is none, "N/A" takes the padlock's place before the browser paints, so it is never seen.
- **Playback of a LADD flight** (the panel's Recent flights, boards, search) took the map's tab to the log page. It now opens in a new tab. A browser that will not open one, because of a pop-up blocker, opens it in this tab as before.

### Removed
- **The window's Text size choice.** The window is always at FR24's own size, what M was.

## [1.2.12] - 2026-11-06

### In short
- The runway in use no longer lists a second runway on a stray movement. JFK showed "22R / 22L" for departures from one take-off logged on 22L beside 57 on 22R; Manchester "23R / 23L" from one on 23L.
- Common sense about small runways: Beauvais's 1.1 km 04/22 is never shown as the runway in use while its 2.4 km 12/30 has traffic, nor guessed by the wind.
- Fewer wrong runways in the log: a runway worked out from FR24's own tracks is no longer replaced by a weaker answer, and runways the monitor worked out before 1.2.10's fix are no longer used.

### Fixed
- **A second runway shown on one movement.** Any runway used once in the last 90 minutes was listed beside the main one. A second runway is now shown only with a share of its own: two movements at least and a quarter of the first one's.
- **A minor runway shown as the runway in use** (Beauvais's 04/22, 1.1 km, beside 12/30, 2.4 km). A runway shorter than 1,500 m and than 60% of the airport's longest, or of no known length beside one of 1,000 m or more, counts only when no main runway has any traffic, take-offs or landings, in the same window. It is never a guess by the wind, nor "the longest runway" on a calm day. A main runway that is merely shorter than the longest still counts in full: JFK's 22L, 2.6 km, is 58% of its 13R/31L.
- **Wrong runways from older or weaker sources.**
  - The runway log kept the last answer for each flight, whatever it came from. A take-off from JFK's 22R, logged 22R from FR24's scans (its roll 3 m off 22R's centreline, 914 m off 22L's), was later turned to 22L. Now an answer from FR24's whole trail of the flight is never replaced by one from the scans, nor either of those by one from positions a browser sent.
  - The ADS-B flights the monitor keeps carried runways worked out by the rule before 1.2.10, which gave staggered parallels' take-offs to the wrong one: JFK's 22R departures to 22L all day. Only runways worked out by 1.2.10's rule are given out now.
  - The runway in use was counted from the runway log and those ADS-B flights together, the same flights twice. It now comes from the runway log, which has every flight since 1.2.10's low scan. The ADS-B flights count only at an airport where the log has nothing of the last three hours.
- **Checked on the live monitor's data** of 6 November, 22:17Z: Manchester 23R for both, JFK take-offs 22R and landings 22L, Beauvais 12 for both, all as the traffic was.

## [1.2.11] - 2026-11-06

### In short
- The runway in use follows what the traffic is doing, not the wind. JFK, landing on 22L and taking off from 22R minutes before, was shown "31L, predicted" because the wind put a 5 kt tailwind on 22. The wind now only takes over when it blows more than 10 kt behind the runway in use.
- The airport panel opens with its departures and arrivals runway tiles in, built as FR24 draws the panel, instead of appearing a moment later.

### Fixed
- **The runway tiles came in after the airport panel had opened.** They were added on the page's regular look at the panel, up to 0.4 s after FR24 had drawn it, and read "N/A" until the airport's runways were in. They are now built the moment FR24 draws the panel's weather, before the browser paints, so the panel opens with them. While the airport's runways are still on their way, the tiles stand empty rather than showing "N/A", and they are filled the moment the answer arrives. The answer is asked for as FR24 asks for the airport, and what this browser kept of it from last time is shown at once.
- **The wind overrode the traffic.** An airport's latest movements only counted while the wind put no more than 5 kt of tailwind on their runway; past that, the panel went by the wind alone. At JFK on 6 November, with the wind at 340° 8 kt (5 kt behind 22L and 22R), landings on 22L and take-offs from 22R from the last few minutes gave way to "31L, predicted". The traffic of the last 90 minutes now decides with up to 10 kt of tailwind, as airports do run, and is confirmed while it is from the last half hour. With more than 10 kt behind it, beyond what airports accept, only traffic of the last 10 minutes beats the wind: older than that, the airport has likely turned round.

## [1.2.10] - 2026-11-06

### In short
- Runways are now in for every airport before anyone opens it. The monitor logs the runway of every take-off and landing in the world, airliners included, every 30 seconds. Before, an airliner's runway was only logged at an airport someone was looking at, so a board opened with most of its runways missing and filled in slowly.
- Take-off runways are right at airports with staggered parallel runways. At Paris CDG every take-off from 26R was shown as 26L, and 27L as 27R.
- Parallel runways are no longer guessed. Los Angeles's landings on 24R were shown as 24L.
- Training circuits and touch-and-goes no longer give a runway the aircraft only pointed at.
- The runway in use follows an airport turning round. Manchester went from 05 to 23 at 19:37 and kept showing landings on "05R, confirmed"; Liverpool's first landing on 27 left take-offs on 09. The side that hasn't turned yet is now shown the new way, as predicted, and the panel asks for news every 30 seconds.
- The Most tracked widget shows blocked and identified flights as their panel does. N291VK, Bengaluru to Riyadh, was "N/A, GLF4, N/A - N/A"; it now shows its name, where it took off and where it is going.
- A landing FR24 split in two (VLZ78K at Oxford) no longer also shows as a departure.
- The monitor reads FR24's whole map every minute instead of every two, so fewer flights are missed.

### Changed
- **The low scan** (monitor). Every 30 seconds the monitor asks FR24's feed for the flights in the air low over the world: all of FR24's services, airliners and freighters too, using FR24's own altitude filter. The height is set per region for its airports: 6,000 ft, and up to 17,000 ft where airports stand high (Denver, Mexico City, Bogota, La Paz, Nairobi, Addis Ababa, Lhasa). That is about 5,000 flights in eight requests. Each take-off's and landing's runway goes into the runway log, so `/rwyap` has every airport's flights, and the runway in use is confirmed by real traffic everywhere. Blocked flights among them are also seen every 30 seconds as they take off and come in. In a test on real traffic it logged some 2,700 take-offs and landings in nine minutes, at about 1,000 airports.
- **The world scan every minute** (every two minutes before).
- **Backing off.** When FR24 pushes back, every scan runs at half speed for six hours after the pause, and at a quarter after a second pushback within them.
- **`/status` `runways`:** runways logged (take-offs, landings), the low scan's last round (requests, flights, time) and the current pace.
- `monitor.json`: `fr24Every` (now `60`), `rwyLow`, `rwyLowEvery` (`30`), `rwyHotEvery` (`40`).

### Fixed
- **Take-offs from Paris CDG's 26R shown as 26L, and 27L as 27R.** A take-off only counted where it was seen within 4 km of its runway's start. CDG's 26R is 4.2 km long and starts 600 m before 26L, so its first position in the air was already 4.4 km from its start. 26R never qualified, and every take-off went to 26L, 380 m off to the side. Checked against CDG's own rule (landings on the outer runways, take-offs on the inner), 43 of 51 take-off runways from full tracks were wrong. "Close" is now measured from the runway's far end: within 4 km past it.
- **Parallel runways told apart properly.** Each position is measured from both centrelines, and both are judged on the same positions. Before, each runway was judged on its own first 3 km, which at staggered runways meant different positions. When the two still can't be told apart, there is no answer until a closer position settles it. Before, the longer of two runways under 300 m apart was taken, which is wrong at Los Angeles, whose landings are on 24R, the shorter.
- **Circuits and turns.** Only the straight part of a take-off or landing counts: from the roll to the first turn, or from the last turn to touchdown. A Cessna's straight-in towards Daytona's 34, which it turned off to land on 25, had been logged as 34.
- **Take-offs logged as landings.** A take-off first seen just off the runway, heading across a big airport, was taken for a landing, for example a T-6 off Atlanta's 26L with no destination. A take-off now needs a climb since the scan before, and a landing a descent, or FR24's route to the airport and no climb.
- **Taxiing logged as a take-off.** A slow aircraft level with the field, which FR24 marks as in the air, is now taken as taxiing.
- **The last answer on short final.** It was dropped when the way to the airport's middle pointed more than 45° off the aircraft's track: a United 200 m short of Los Angeles's 24R stayed 24L. Within 5 km of the field each new position now counts.
- **The Most tracked widget left blocked flights as "N/A".** FR24 lists a blocked flight there with nothing but its type: no callsign, no origin, no destination. N291VK, the fifth most tracked, Bengaluru to Riyadh and identified on its panel, was "N/A, GLF4, N/A - N/A". The widget's list was only filled in for entries with a flight number or callsign, so a blocked flight was always passed over. Each entry now gets what FR24 leaves empty: the name its panel shows (callsign, else registration), its origin and its destination. FR24's own values are never replaced. A flight this page has not identified (off the map's view) has its name and route asked of the monitor by FR24's flight id, and they are in at FR24's next read of the list. The KC-46As out of Al Udeid get their callsigns and destinations where known.
- **The runway in use lagged behind an airport turning round.** Each side was judged only by its own last movement, which counts as confirmed for half an hour. At Manchester take-offs went over to 23R at 19:37 while the panel still said landings "05R, confirmed" from the last one, at 19:19. At Liverpool the first landing on 27 left take-offs on 09. Now, when one side's latest movement is newer and the other way along the runways, the other side follows as predicted until one of its own goes that way. It is shown on the runways it used that way earlier in the day; failing that, the far end of the runway it is on (CDG's 26R/27L become 08L/09R); failing that, the other side's runway. With none of its own in the last 90 minutes, a side follows the other's traffic before the wind. The panel asks every 30 seconds instead of every minute.
- **A landing that FR24 split in two was shown as a departure.** FR24 sometimes closes a flight as landed just before touchdown and starts a new one from the positions on the runway: "from" that airport, going nowhere. VLZ78K, Dubai to Oxford, landed at 19:02 and "departed Oxford" 24 seconds later on FR24's list of 2-PUBS's flights. Such a departure (no destination, the same aircraft, within five minutes of its landing there) is no longer put on the airport's departures board or counted as a take-off.
- **The runway log's earlier files** (1.2.7 to 1.2.9) are read for their landings only. Their take-offs came from the old rule.
- **The runway log is compressed and written in the background.** A day's file is now some 20 MB of text, and writing it no longer freezes the monitor.
- **Tested** on 610 real take-offs and landings from public ADS-B tracks (CDG and 18 other aircraft), sampled every 30 seconds as the low scan sees them: 96% of take-offs and 99% of landings found, none wrong. Before: 72% of take-offs found and 10% of those wrong. Nine minutes of the low scan itself, replayed, put CDG, Heathrow, Atlanta, Los Angeles, Chicago, Dallas, JFK, San Francisco, Frankfurt, Madrid, Amsterdam and Mexico City on their real runway patterns.

## [1.2.9] - 2026-11-06

### In short
- Flights still in the air in the Last-clicked widget open on the map when clicked, without reloading the page.
- Board rows no longer show a runway; only a flight's card (the dropdown) does.
- Many more runways found, and fewer wrong. Airliners' take-offs and landings at the airports you look at are now logged live. Parallel runways side by side (Gatwick, Manchester) are told apart. A runway is no longer guessed from far-off positions.
- In playback, a flight's departure is taken from FR24's own track when public ADS-B missed the take-off (N905SH out of Dickinson).
- The monitor no longer gives up on a flight that has just taken off, or a VFR flight (G-CCVM off Woodvale: "no airport fits its track yet"). Its route calculation was full and turned new flights away.

### Fixed
- **Clicking a flight in the air in the Last-clicked widget reloaded the whole page** (1.2.8). 1.2.8 opened such a flight itself and, if FR24's panel hadn't opened within 2 seconds, went to the flight's address, which reloaded the page. The real fault was older: this script gave FR24's widget each flight's id as a number. FR24 writes ids as text (the id in hex) and its click lower-cases the id before opening the flight, so it failed on a number. The widget now gets the ids in FR24's own form, and FR24's own click opens the flight on the map, without reloading anything. Ctrl- or middle-click opens FR24's own address of the flight in a new tab.
- **Runways on the board rows themselves** - the small badge after each flown flight - are gone. They were never asked for: a flight's runways show in its card only. The rows' padlock stays off, and the runways are still asked for in the background, so each card has its own at once.
- **Runways missed, or wrong.**
  - **Airliners:** the monitor's scan of FR24's map, every two minutes, covers business, private, military and other flights, never airliners or freighters. An easyJet's or a Ryanair's runway was only ever worked out when its card was opened. The airports someone is looking at (a board, its panel or a card, in the last half hour; four at most, the most looked-at first) are now scanned every 40 seconds for every flight within about 40 km. Each flight's runway is logged as it takes off or comes in.
  - **Parallel runways side by side.** Tested against the day's real ADS-B tracks: every take-off and landing at Gatwick (08R/08L, 200 m apart) came out "not known", and Manchester's 05L/05R (390 m) were alike far out on the final. The two are now told apart by the positions where they differ: the roll, the last 3 km of the final, and the first climb, held to the centreline within some 60 m. If they are still alike and less than 300 m apart, only one is ever in use, so the main (longer) one is taken.
  - **No guessing from far-off positions.** A runway is now given only when the flight was seen close to it: on the ground, within 4 km of the start of its take-off, or on the final within 10 km of the threshold and no higher than an approach would be there. A take-off from Amsterdam's 04, sampled every 30 seconds, had read as 09 from positions after its turn. It now reads as not known, rather than wrong.
  - **Take-offs logged live:** the roll as it was seen (on the ground, moving fast along the runway) now counts, and so does an aircraft lined up on the runway's centreline at its start, about to roll.
- **Playback showed no departure when public ADS-B missed the take-off** (N905SH, plainly out of Dickinson, shown as N/A). Its route was worked out from the public ADS-B trace alone, which had a gap over the departure, and was not worked out again once FR24's own playback track came in. It is now worked out again when FR24's track arrives and the route still has no origin, and the ends of FR24's own track are used when its playback gives none.
- **The monitor gave up on flights that had just taken off, VFR flights above all** (G-CCVM, an RV-7 off RAF Woodvale: "no airport fits its track yet"). Its route calculation holds at most 1,500 flights at once; it held 1,499, and every flight sent to it past that got no answer at all. Given G-CCVM's FR24 track it works out at once that the aircraft took off from Woodvale. Now, when full, it lets go of the flight it has heard nothing about for longest, rather than turning the new one away. Its limits are also sized by the monitor's heap: 8,000 flights and 2.5 million track points when the heap is 4 GB or more (the A1 after a deploy), as before otherwise.

## [1.2.8] - 2026-11-06

### In short
- Runways load at once. One request per airport now brings everything: every flight's runways for the board and its cards, and the runway in use. The monitor answers it from memory, ready-made for airports looked at lately.
- The runway in use shows the moment an airport panel opens, from what your browser kept of that airport last time, and is then brought up to date.
- "Departures runways" / "Arrivals runways" when two runways are in use.
- A runway that comes in after a flight card is open is now written into the card, instead of the card staying "N/A".
- G-RVNX is no longer shown as G-AWTL, the registration it had until 2021. The registration an aircraft sends as its callsign now wins over a public database's out-of-date one.
- Playback on a board card of a flight known only to this script no longer opens FR24's list of aircraft types.
- Flights still in the air in the Last-clicked widget open again when clicked.
- An empty Bookmarks tab now has its picture and text centred.
- The monitor stalling for minutes (browsers saying it wasn't running): a deploy now gives the monitor a heap sized for its machine.

### Changed
- **Runways at once** (monitor `/rwyap`, page).
  - `/rwyap?use=1` gives an airport's runways, the runway ends and the last day's take-offs and landings by runway in one answer. Before, the panel's runway in use was a second request (`/rwyuse`, still answered for older scripts).
  - The answer comes from the runway log's days held in memory: today's and yesterday's, for every airport in the world, kept as flights take off and land. A window further back than that is read from disk only when asked for (`old=1`). Before, every board's answer read the day before yesterday's file from disk, all airports' worth.
  - Each airport's answer is made once for everyone asking within 20 seconds. The airports asked for in the last half hour are made afresh every minute, before anyone asks again.
  - Blocked flights' runways (from their ADS-B tracks) are gathered for every airport once a minute. Before, every answer went through every leg of every blocked aircraft.
  - The page asks the moment an airport's panel or board opens, and every minute while it is open. The panel's tiles, the board's rows and the cards all share that one answer.
  - Your browser keeps each airport's runways and its last three hours' movements (80 airports at most, in the page's own storage). The runway in use is shown from them at once: PREDICTED by the wind FR24 shows, and CONFIRMED only while that traffic is still recent.
- **Labels:** "Departures runways" and "Arrivals runways" when two runways are in use (parallels, or one each way).

### Fixed
- **A flight card's runways stayed "N/A" when they came in after the card was drawn** (U22162 at Manchester). A card waits up to 2.7 seconds for them, but a flight's own track can take longer to work out. Each runway is now written into FR24's own cell the moment it arrives.
- **G-RVNX shown as G-AWTL.** The aircraft was re-registered G-RVNX in 2021 and kept its Mode S address (4017CD). It sends "GRVNX" as its callsign, but adsb.lol's database still names it G-AWTL. Now, when a callsign is in its own country's registration form (the nationality mark and three or four letters, with no figures, as an airline's flight number would have), it is taken over the database's registration. This applies on the monitor (its aircraft, its identifications, its flight logs) and in the browser.
  - Once learned, it is kept when the aircraft later flies under another callsign. It is given up when the database itself agrees.
  - Never for American aircraft, whose address comes from their N-number.
- **A flight still in the air in the Last-clicked widget opened nothing when clicked**, blocked or not. FR24's own click on such a flight did nothing; only landed flights (opened by this script) worked. The script now opens the flight itself through FR24's own aircraft panel, by the flight's id. If the panel hasn't opened within 2 seconds, FR24's own address for the flight (`/<callsign>/<id>`) opens instead. Ctrl- or middle-click opens it in a new tab.
- **The monitor stood still for minutes at a time** (up to 191 seconds seen), answering nothing, so browsers took it for gone. Its service was set up by `vm-setup.sh` with a 700 MB heap limit, made for the old 1 GB VM. On the 24 GB A1, with everything the monitor now keeps in memory, the garbage collector ran for long stretches. `deploy.sh` now sets the limit from the machine's memory (60% of it, 12 GB at most) and tells systemd before restarting. It only ever raises the limit, so the 1 GB VM keeps its 700 MB. `vm-setup.sh` sizes it the same way for a new setup.
- **`/status` `loop`** now also gives the heap in use and its limit, the garbage collector's time over the last minute, its longest pause, and the longest stall since the monitor started, with its time. A stall like this one can now be traced from outside.
- **An empty Bookmarks tab** (no aircraft, flights, airports or locations saved) was laid out from the top, around the upgrade box this script removes, and ran under the "Add bookmark" button. It is now centred in the tab, and still scrolls from the top where the tab is too small for it.
- **Playback on a board card of a flight known only to this script opened FR24's list of aircraft types** (`/data/aircraft/#ff4017cd…`). Such a row's made-up flight id was set aside before it was checked, so for an aircraft that isn't blocked (G-RVNX) the click went back to FR24. FR24's card has no registration, so its Playback opened its type list. The id is now read first, and a row of this script's own is always played here.

## [1.2.7] - 2026-11-06

### In short
- The runway of every take-off and landing in the world is now logged on the monitor as it happens, from FR24's own tracks: the departure runway the moment a flight climbs out, the arrival runway the moment it is on final approach. Boards and flight cards open with their runways already in, at large airports too.
- Blocked flights' runways now show on boards and cards (M-PORT's), from their ADS-B tracks.
- The map's airport panel shows the runway in use for departures and arrivals under its weather, tagged PREDICTED (from the wind) or CONFIRMED (the wind and the last hour and a half's traffic agree).
- FR24's airport data pages (`/data/airports/<code>`) get the same: runways on their rows, "N/A" airports filled, the runway in use under their weather card.
- The squawk in the flight panel has no padlock any more. Over an ocean (DAL126) it shows the code the aircraft was last heard with since take-off.
- A blocked jet taking off from Teterboro (N99MB) is no longer given the name of another one landing there at the same moment (N676BA). The wrong name it was given is taken back.

### Added
- **Live runway log on the monitor** (`monitor/rwylog.cjs`).
  - Each scan of FR24's whole map (every two minutes) now keeps FR24's own positions of every flight near an airport and low: within 15 km and below 4,000 ft, or rolling on a runway. Parked aircraft are not kept. These go in `STORE/fr24apt` for 14 days.
  - A take-off's runway is logged the moment those positions show the flight climbing out along it.
  - A landing's runway is logged the moment they show it on the final approach, and again lower down, where it is surer. Only the airport a flight says it is going to counts. A flight with no route that is climbing is not counted as landing.
  - FR24's whole trail of a flight, where the monitor has it (a blocked flight's once it has landed, and the trails browsers send), gives both ends and is preferred over the scans' guess.
  - Runways worked out for a browser's request are kept in the same log, by day and airport, in `STORE/rwylog`, for 30 days.
- **`/rwyap`**: an airport's runways for a time window, all at once. Blocked flights' runways from their ADS-B tracks come with them, by aircraft address and time. A board waits up to 1.5 seconds for it and is drawn with the runways in. A card asks for its other end's airport the same way.
- **Runway in use**, under the airport panel's Conditions / Temperature / Wind and under the data page's weather card, separately for departures and arrivals (`/rwyuse`: an airport's runways and its last 24 hours' movements by runway).
  - CONFIRMED: traffic in the last 90 minutes on a runway the wind agrees with (no more than 5 kt of tailwind, or calm), with at least two movements that way or one in the last half hour.
  - PREDICTED: from the wind alone.
    - The runway end with the most headwind; between parallels or ends that are alike, the one the last day used most.
    - In fog, mist or snow, the longest runway.
    - Also used when the wind has turned against the runway the traffic was using.
    - On a calm day, the runway the last day used most; with no traffic either, the longest runway.
  - Parallel runways are told apart (arrivals 27L, departures 27R). The reasons are in the tooltip.

### Fixed
- **Blocked flights' runways on boards and cards stayed "N/A".** Their rows have no FR24 id with a track (FR24 keeps none of a blocked flight). They now take the runways the monitor worked out from their ADS-B track, matched by aircraft address and time. That covers both ends of a card: the landing here and the take-off at the other airport.
- **The card of one of this script's rows said "Actual departure N/A"** for an arrival whose take-off time was known (M-PORT from Helsinki). It now shows the other end's actual time as kept.
- **Large airports' boards were slow to get their runways.** Each flown row was worked out on request, 30 at a time. Most rows now arrive already worked out, in one answer per airport.
- **FR24's airport data pages** now show:
  - Runways on their rows, blocked flights' included.
  - The other airport filled in on FR24's own rows that said "N/A".
  - The runway in use.
- **The flight panel's squawk was still padlocked, and a flight out of coverage showed no code** (DAL126 over the Atlantic). FR24 locks the squawk for a free
  account whatever the flight sends, and its panel reads the code from the map's record of the flight, which never had the last one heard. The squawk is
  now unlocked like the other panel figures, and the flight open in the panel gets the code it was last heard with since take-off: from the monitor, or,
  when the monitor never heard it, from the aircraft's public ADS-B record of the day.
- **N99MB (a Challenger) taking off from Teterboro was named N676BA (a G600) that was landing there the same minute.**
  FR24 lost N676BA, already named, on its final approach at 1,600 ft. Two minutes later it drew N99MB taking off under a new
  flight number, and the monitor's rule for a flight picked up again after a gap in coverage passed N676BA's name to it.
  N99MB itself could not compete: adsb.lol's database lists it as a Cessna 210. Fixed on the monitor and in the browser:
  - A name is passed on after a gap only between flights of the same FR24 type. It is not passed on from a flight lost
    below 3,000 ft (a landing), or when the aircraft has been heard since somewhere else or on the ground.
  - A database type that the aircraft's own transponder contradicts is ignored: a light piston type sending a jet's
    weight category (A2 and up), or flying faster than 260 kt or above FL300.
  - A business jet of another make than FR24's type (as with N999YX) is matched by its track only when the two tracks
    agree within 1 km for ten minutes.
  - The monitor no longer accepts a browser's identification of a type different from FR24's. For another make of
    business jet, it refuses one that it heard in the last five minutes somewhere that does not fit FR24's flight.
  - A name is withdrawn when the aircraft is heard parked on the ground while FR24 has the flight airborne, or (for a
    name passed on after a gap) parked 5 km or more from where FR24 has the flight. FR24's positions of that flight are
    taken out of the aircraft's log.
- **The monitor's runway test** read the old runways file, which 1.2.7's runway log replaces. It now checks the runway log is read back after a restart.

## [1.2.6] - 2026-11-06

### In short
- A blocked aircraft on the ground that no public receiver hears is named the moment it is seen, when it is the only aircraft of its type to have landed at that airport and not left (D-CVAB, a PC-24 at Braunschweig). The name is provisional: once the aircraft is heard (usually after take-off) it is confirmed, or replaced by the aircraft actually heard there.
- No padlocks: airport flight cards show both runways (or "N/A" while one is not known), and so do board rows, the log page's age and serial number, and its player's figures.
- Airport boards fill in where FR24's own rows say "N/A" for where a flight came from or went, ordinary flights included (G-BSGD into Liverpool).
- A Playback no longer opens FR24's list of aircraft types.
- The log page's player shows the aircraft's pictures instead of FR24's "no picture".
- The log page works out the age as the map's panel does, and serial numbers and ages found anywhere are shared through the monitor.
- Last clicked flights: a blocked flight keeps its name and route, and a flight that has landed opens its aircraft's log page.

### Fixed
- **Playback sent to FR24's list of aircraft types** (`/data/aircraft/#ff…`). A board row this script added under its own flight id, for an aircraft that is not blocked and has no registration on its card, was left to FR24's own Playback, which opens the aircraft's page by registration. Such a row is now always played here. A flight with no registration anywhere opens in FR24's player page.
- **The log page's player showed no picture.** FR24's player takes a "side view" before any photo, and for many types it has no file of one (`GL5T.jpg`, 404). FR24's answer is now kept only when it has a real photo. Otherwise the aircraft's own pictures are shown (JetPhotos first, then Planespotters), and a real photo is shown over a side view.
- **Runways on airport flight cards.** The departure and arrival runways of a card were always "N/A" for this script's rows and padlocked on FR24's own. Each is now worked out from the flight's own track, as board rows are: the take-off at the airport it left, the landing where it landed. A card waits at most 2.5 seconds for them, and less as soon as both are in.
- **Board rows still padlocked** where the runway was not known yet. They now show "N/A" until it is.
- **"N/A" where a flight came from or went, on FR24's own board rows:**
  - A blocked flight this script has named now gets the airport from its route.
  - Any other flight gets it from its own track: the monitor's copy of FR24's positions, else FR24's playback. It is asked for once per flight and filled in at once after that, also after the flight has left the live map.
- **The log page's age stayed padlocked.** The page asked the monitor for the age but was never drawn again when the answer came. The age is now worked out as on the map's panel, from the type and serial number FR24's own header shows where nothing else has them. The page is drawn again when the answer comes. Until then it shows "N/A", never the padlock. The same goes for the serial number.
- **The log page's player figures** (GPS altitude, airspeeds, vertical speed, squawk) showed FR24's padlock while the track was read, and "–" for a figure with no data. They now show "N/A" from the start, as FR24 writes a figure it has not got.
- **Last clicked flights:**
  - A blocked flight went back to "N/A N/A–N/A": FR24's panel shows "N/A" for a moment when it opens one, and that overwrote what was known. An entry's name, aircraft and airports are now never replaced by "N/A", and are filled from what is known of the flight here.
  - An entry that has landed now opens its aircraft's log page (FR24 opened nothing for a blocked flight). One in the air still goes back to it on the map, as FR24 does.

### Changed
- **On the ground, named at once.** The rule for a silent aircraft on the ground (the only one of its type to have landed at that airport and not left) used to run only after two failed lookups, and only when no oceanic flight was waiting. Since the world scan nearly always has one waiting, it almost never ran. It now runs straight away for the aircraft opened, and within seconds for any other on screen.
  - The name is provisional. It is confirmed when public ADS-B hears that aircraft where FR24 has it, or replaced by the aircraft heard there instead. It is withdrawn if its tracks show it flew since it landed there.
  - The monitor's version of the rule is provisional in the same way: in the air, it is confirmed or replaced.
- **Serial numbers and build years of any aircraft** found in a browser (on the map, a card or a log page) now go to the monitor with its regular report, not only those of blocked aircraft. A year the monitor estimated is kept marked as an estimate ("~") and is not sent back to it as a register's.

## [1.2.5] - 2026-11-05

### In short
- A blocked flight, or one older than FR24's 7 days, now plays on its aircraft's log page itself, in FR24's own player at the top of the page (its map, slider, figures and graph), exactly as FR24 plays the flights of any other aircraft. Its KML and CSV sit beside its Play, as on FR24's own rows.
- Every Playback of a blocked flight (the map panel, airport boards, search results, recent flights, the panel's "playback" link) opens its aircraft's log page at that flight and plays it there, as FR24 does with its own flights.
- An address of such a playback no longer ends on FR24's "Flights by airline" page.

### Changed
- **Playback on the log page, in FR24's own player.** On FR24's aircraft page, a row's Play has FR24 fetch the flight (`flight-playback.json`) and draw it in the player at the top of the page, with `#<flight>` in the address. Each flight rebuilt here is now a row with FR24's own Play button and data. FR24's page script plays it in place: map, track coloured by altitude, airports, slider, time, altitude, speed, heading, the speed and altitude graph, and the aircraft and its picture. Its fetch of the flight is answered in the browser from the flight's track as kept: the monitor's FR24 positions, else the public ADS-B record of its day. GPS altitude, true and indicated airspeed, vertical speed and squawk are filled, as on FR24's own rows. A flight of FR24's own that FR24 answers without a track (blocked, or older than its week) gets its track the same way. This works on the logs of blocked aircraft and on the older flights rebuilt under FR24's week for every other aircraft.
- **KML and CSV beside each Play** of a rebuilt flight, as on FR24's own rows, made from the same track.
- **Every Playback of a blocked flight** opens `/data/aircraft/<registration>#<flight>`. The page plays that flight once its row is in. The address of a moment (a board row's take-off time) plays the flight that took off within 3 hours of it. `ff` + address + `00000000` plays the aircraft's latest flight. A middle or Ctrl click opens it in a new tab.
- **Old addresses:** `/data/playback/ff…` (a flight known only here) and the `/data/flights?tl-pb=…` addresses of 1.2.4 now go to the flight's aircraft page, where it plays. FR24's own playback page of a flight it locks or shows empty is still given the track, as in 1.2.4.

## [1.2.4] - 2026-11-05

### In short
- Bookmarks of flights, airports and places work past FR24's limit, like aircraft bookmarks. They no longer give "Unable to add bookmark".
- Vertical speed is never padlocked. Where no receiver reports it, it is worked out from the altitude changes (level flight reads 0 fpm).
- Squawk is never padlocked. Where no receiver hears the aircraft now, the code it was last heard with since take-off is shown.
- A blocked flight's destination comes from its filed plan wherever FR24's own boards list the flight (N300CR, White Plains to East Midlands).
- A light aircraft or helicopter circling near where it took off is read as a local flight returning there. G-POLV, a police P68, gets East Midlands from its first answer.
- The monitor keeps every position it gets from FR24 exactly as it came, for 730 days, and the tracks for 730 days instead of 90.
- The runway of each landing and take-off is filled where FR24 shows a padlock: its airport flight history, a flight page's "Live flight" card, its airport arrivals, departures and on-ground pages, and the airport panel's flight lists on the map.
- Blocked (LADD) flights, flights of logs rebuilt here, and flights older than FR24's 7 days of playback now play in FR24's own player. Its map, slider, every figure (GPS altitude, true and indicated airspeed and squawk included, with no padlocks), speed and altitude graph, tracklog, and KML and CSV buttons all work, using the track the monitor and the public ADS-B record keep. Playback no longer sends you to airplanes.live.
- FR24's own KML and CSV buttons work, beside the play button and in its flight and aircraft history.
- Checked against FR24's new site build: everything unlocked before still works.

### Added
- **FR24's own player for flights FR24 plays back to nobody.**
  - **Which flights:** blocked (LADD) flights, flights of a log rebuilt here, and flights older than FR24's 7 days of playback.
  - **How it works:** FR24's playback page (`/data/playback/<id>`) builds everything (route on the map, slider, time, altitude, speed, vertical speed, track, squawk, the speed and altitude graph, the tracklog) from three lists it gets with the page. Those lists are now built from the flight's track and the page is handed to FR24's own router, so FR24's player plays the flight as it does its own. Back and forward work as usual.
  - **Where the track comes from:** every FR24 position the monitor kept of the flight, or the public ADS-B record of its day (adsb.lol, with airplanes.live's history file filling adsb.lol's holes). The fuller record is used and the other fills its gaps, thinned to about one point every 8 seconds in the air, like FR24's own.
  - **The flight's details:** aircraft, callsign, airports and times come from its rebuilt leg, else from where the track starts and ends on the ground.
  - **Every Playback of a blocked flight now opens it this way:** FR24's own Playback button on the panel, board cards, search results and recent flights, the Play button of a rebuilt log, and the panel's "playback" link (formerly "trace").
  - **Page addresses:** a flight of FR24's own keeps FR24's id. A flight known only here gets `ff` + its aircraft's address + its take-off time, hex (`ff` + address + `00000000` is its latest flight). Opened in a new tab or reloaded, it is shown through FR24's flights page, because FR24's server has no page of it.
  - **FR24's own pages:** a playback page FR24 locks (older than 7 days), shows empty, or shows without the flight's identity (a blocked flight) is given the track, and FR24's own words on it (flight number, airline, airports, times) are kept.
  - **What it shows:** every figure, with no padlocks. Vertical speed and squawk come with the page. FR24's player asks its own server for GPS altitude, true and indicated airspeed and squawk moment by moment, by the flight's live id. Each of these pages is given an id of its own (0xF0000000 and up, far above FR24's), and the player's asks by that id are answered in the browser from the track, so nothing is sent to FR24. Between two reports up to two minutes apart a figure is taken in proportion, otherwise from the nearer report within a minute. On the ground, or where the aircraft sends no airspeed, the figure reads N/A, as it does on FR24. The KML and CSV beside the play button are made from the same track.
- **FR24 positions kept as they came (`monitor/fr24raw.cjs`).** The monitor's track store thins each track to a point a minute, keeps altitudes to the nearest 100 ft, and drops speed and heading. That is enough to name a playback, but it is not the track FR24 gave. Every FR24 position the monitor gets is now also kept unchanged, by FR24's id of the flight:
  - every point of the FR24 trails it fetches;
  - every point of its own FR24 scans (blocked flights, and the flights FR24 shows without a route);
  - every point of the tracks browsers send of FR24 flights (FR24's trail together with public ADS-B, with airspeeds, wind and squawk).

  Points are written every 15 minutes and on stop, and kept 730 days (`trackDays`). Nothing is written while the disk has less free space than the world log's margin (`worldFreeGb`). `GET /fr24raw?f=<flight id>` returns a flight's points. See [the monitor's docs](docs/monitor.md#what-it-keeps).
- **Runways on FR24's airport flight history and flight pages.** FR24 shows each movement's runway to a Business account only. The runway is now worked out from the flight's own track near the airport, the same way the monitor counts runway use: from FR24's track of the flight (free for its week of playback), or from the FR24 positions the monitor kept, which covers older flights too. The monitor keeps each runway by the flight's id for every browser, across restarts. Each runway is put into FR24's own answer with the padlock off. On a flight page the take-off runway is shown, and the landing runway once the flight has landed.
- **Runways on FR24's airport boards.** The same runways fill FR24's arrivals, departures and on-ground pages, the boards on an airport's own page, and the airport panel's flight lists on the map (the runway badge beside the aircraft type). Each row that has taken off or landed gets its take-off or landing runway with the padlock off. Runways already known are shown at once. The rest are asked for in batches of 30, the latest flights first, each flight at most once in 10 minutes, and filled in as they come. A board page fills in place. The map panel shows them from its next refresh.
- **FR24's KML and CSV buttons.** FR24 lets only a paid plan download a flight's files. Its buttons are now unlocked, its quota check is answered in the browser, and the file is made from FR24's own track of the flight, or, past FR24's week or for a blocked flight, from the positions the monitor kept. The CSV has FR24's columns (Timestamp, UTC, Callsign, Position, Altitude, Speed, Direction). A flight with no track anywhere gets FR24's own "not available" message.

### Fixed
- **Bookmarks of flights, airports and places.** FR24 names its bookmark types "aircraft", "flights", "airports" and "locations". 1.2.1 knew only the first, so a flight, airport or place past the limit got FR24's own error, "Unable to add bookmark". Each type is now kept under FR24's own name, and a place by its own id.
- **Vertical speed padlocked in low coverage.** It was worked out only from two positions close together. Now:
  - points under 20 s apart are skipped;
  - up to 3 minutes apart, the rate between them is used;
  - an altitude unchanged within 100 ft over up to 30 minutes reads 0 fpm;
  - otherwise the rate is used up to 10 minutes apart.

  Altitudes from a flight's trail that arrive after newer ones are no longer thrown away.
- **Squawk padlocked in low coverage.** A flight keeps its code from ATC the whole way unless there is an emergency, and FR24 shows emergency codes itself. With no receiver hearing the aircraft now, the code it was last heard with in the air since take-off is used: from this browser, or from the monitor, which keeps each aircraft's last airborne code for 16 hours.
- **Filed plans of blocked flights.** FR24's boards list a blocked flight as N/A, but with its flight id and both airports (N300CR, White Plains to East Midlands, 3 November). For every blocked flight that no browser has sent a plan for, the monitor now reads the plan from its origin's departures or its destination's arrivals.
- **Local VFR flights slow to get a destination.** A light aircraft, helicopter or turboprop circling low within 120 km of where it took off is now scored as returning there, once it has flown 15 minutes or more and either:
  - its path is three or more times its furthest distance out; or
  - it has turned through two or more full circles in the last 40 minutes.

  G-POLV (a police P68 out of East Midlands, orbiting 25 to 65 km north with no history on record) was 22 to 39% East Midlands, behind a private strip it flew past. It is now East Midlands at 67 to 88% throughout.

### Changed
- **Tracks are kept 730 days** (`trackDays`, 90 before).
- The monitor's `GET /rwy` takes the airport and each flight's time (`&ap=<id>&ts=<time>,...`), so it can work out runways from the FR24 positions it kept. `/status` shows the store as `fr24Raw`.

## [1.2.3] - 2026-11-02

### In short
- Bookmarks are now really unlimited: the limit of one no longer comes back when FR24 refreshes your account's details.
- The Last clicked flights widget now lists the flights you open, newest first, ten at most.
- A blocked jet whose type the public databases record differently from FR24 is now identified over land, so it stays named over the ocean (N999YX).
- Airport boards show the departure and arrival of blocked flights that the monitor lost track of, taken from their rebuilt logs (N609WB and N650TJ at Teterboro).
- The cloud layer is one picture across the whole map: no squares from different times or sources, no white haze over clear ground, and the tiles around the view are fetched ahead.
- Settings stay as you left them when FR24 is opened again (Misc's trail tooltip and photo switch, the Flag label, weather layers and the rest); FR24's defaults stand until you change one.
- The Flag aircraft label shows a flag for every aircraft, not only US-registered ones.
- Boards and search show the aircraft type FR24's own panel shows (N999YX: GLF6, not the public databases' GLEX).

### Fixed
- **Bookmarks.** FR24's bookmark widget reads the limit from its own user store, which keeps a separate copy of the account's features. FR24 replaces that copy with a fresh one (limit 1) when it refreshes the account, which happens after you sign in and on page changes. 1.2.1 raised the limit only in the page's first copy, so the widget soon read 1 again and showed "You've reached the maximum number of bookmarks for Basic (1)". The limit is now raised in FR24's user and dispatcher stores, and the user store's own reading of it always answers 1000. Tested in FR24's own front-end: the old build reads 1 after a refresh, this one 1000; four bookmarks were added on a Basic account with no upgrade box.
- **Last clicked flights.** FR24 records a flight you open only for a premium account, and stores the list on its server (`/restapi/v1/widgets/last-clicked-flights`), which keeps nothing for a free one, so the unlocked widget stayed empty. Each flight opened on the live map is now kept in your browser, newest first and once each, in the same form as FR24's server. The widget's requests are answered from that list, and "Clear list" empties it.
- **Identification when the databases name a jet's type differently.** The monitor and the browser both turned away any aircraft whose type differed from FR24's, however exactly it fitted. N999YX (ADF64E) is a GLF6 to FR24 but a GLEX in the public databases, so it was never named over Europe, and nothing could carry the name over the Atlantic, where only FR24's satellite positions reach it. It was named only at 21:28, by a browser comparing tracks. Two business-jet types are now "kin": accepted only in the air, within 4 km, 800 ft, 20° and 50 kt, and behind any nearby aircraft of FR24's own type. An airliner or a turboprop is still never taken for a business jet, and carrying a last-heard jet forward over the ocean still needs the same type or the same maker's line.
- **Boards with N/A for blocked flights.** The boards read only the monitor's live record of each flight. A flight in the air when the monitor restarted (N609WB Teterboro to Burbank and N650TJ Teterboro to Peachtree, both cut at the 1.2.1 restart on 31 Oct) kept no destination there, so the board showed N/A while the aircraft's log, rebuilt from adsb.lol's archive after the day, had both ends. The boards now use the rebuilt days of a blocked aircraft's log, live flights those days lack, and the live record for days not rebuilt yet, as the log pages do.
- **Settings not kept.** Signed in, FR24 loads its settings from its server, which keeps none of the settings it locks for a Basic account, and uses the browser's own copy only when signed out. So every unlocked setting came back at its default when FR24 was reopened. Each setting changed in FR24's own windows is now kept in the browser (its section, name and value), written into the page's data before FR24 reads it, and given back to FR24's settings store whenever FR24 resets them from its server. A switch is set back through FR24's own toggle, so what it does when switched (loading a weather layer) happens too. Only settings you change are kept: until then FR24's defaults stand, and a setting switched off again is kept off. Tested in FR24's own front-end: on, reopened, still on; off, reopened, still off (the old build: off after reopening).
- **Flag label for US aircraft only.** FR24 draws the flag from each flight's country of registration, which its live feed leaves out for a Basic account. Only the blocked aircraft this script names - mostly N-registered - were given theirs. Every flight now gets its country from its registration prefix (a territory's own first: M- is the Isle of Man), else from its transponder address's block, as FR24's country ids.
- **The database's type on boards and search (N999YX showed GLEX).** Three places took the public databases' type over FR24's: the browser's match record when the two types were not one maker's line, the monitor's names, and the monitor's board rows (from its ADS-B record of the aircraft). FR24's own type now comes first in all of them: the flight's type in FR24's feed when the aircraft is named, FR24's panel and registration lookup for the aircraft (kept with it), and on the monitor the type FR24 had for the flight it was named on (kept with the blocked aircraft, and in merged stores).
- **Cloud layer.**
  - The monitor rebuilds the cloud when EUMETSAT has a new picture (every 3 hours). It served the newest picture whatever version the browser asked for, while the browser kept the tiles it already had, so moving the map showed new squares beside old ones. The monitor now keeps the previous picture for 90 minutes and serves each version as itself. The browser draws every tile of one FR24 refresh from the picture it started with, and changes picture when FR24 asks for the whole layer again. The same applies to total precipitation.
  - A tile the monitor did not give was drawn by the browser straight from EUMETSAT, which looks different (blocky, hazy). Now it is asked for again, then drawn from a coarser tile of the same picture already in the browser. EUMETSAT is used directly only when the monitor has no cloud layer at all.
  - Clear ground and sea at night (EUMETSAT grey 80-110) were drawn as a light white haze from 92 upward, which also showed the edges of each satellite's view as faint discs. Cloud now starts at 110 and rises smoothly to full white at 175. The monitor redraws its current picture once with this.
  - The tiles around each one asked for, and the whole world at zooms 0 to 2, are fetched ahead (four at a time, behind FR24's own requests), so moving the map has them at once. Tiles scaled past zoom 5 are drawn with high-quality smoothing.

## [1.2.2] - 2026-10-31

### In short
- The Firefox add-on has a new id, so it can be sent to Firefox Add-ons as a new listing.
- Nothing else changes: the userscript and the Chrome extension are the same as 1.2.1.

### Changed
- **The Firefox add-on's id is now `ladd-unblocker-fr24@finlayc1.github.io`.** Firefox Add-ons keeps every id it has seen, so neither earlier one (`fr24-ladd-unblocker@finlayc1.github.io`, `ladd-unblocker@finlayc1.github.io`) can start a new listing. Firefox treats a different id as a different add-on: one installed under an old id is removed and this one installed, and its saved settings and logs do not carry over.

## [1.2.1] - 2026-10-31

### In short
- The weather layers are now built on the monitor for everyone and arrive ready, from one server: cloud covers the whole world without gaps, and winds, icing, turbulence, high-level significant weather, METARs and AIRMETs/SIGMETs load at once.
- Oceanic tracks draw again: the FAA moved its NAT message, and the script now reads the new copy.
- The Flag aircraft label, the logo label's text row, the Last clicked flights widget, and Misc's trail tooltip and photo switch are unlocked. Bookmarks are no longer limited to one.
- Every aircraft gets an age, worked out on the monitor from its register, its serial number, its operator's fleet or its type. The ages shown before were often missing because the type was read wrongly.
- A blocked flight's search result shows its details instead of N/A, and its route on any page, not only the map. An aircraft is no longer listed twice in search.
- FR24's own name for an aircraft's model ("Raytheon Hawker 750") is used on boards and in search, and a Hawker is no longer called a helicopter.

### Added
- **The weather built on the monitor (`monitor/wxmap.cjs`).** Each source is read on a schedule, one job at a time, and kept on disk, so a restart has everything at once. Browsers ask the monitor first and each source only when the monitor has nothing.

  | Layer | Built on the monitor |
  | --- | --- |
  | Cloud | EUMETSAT's 10.8 µm world picture in 16 blocks of its own latitude/longitude grid (2 to 15 s each; its map-projected pictures took it 37 s a quarter and sometimes came cut short), drawn into map tiles to zoom 5, faded out near the poles. Rebuilt when EUMETSAT's picture changes, every 3 hours |
  | Total precipitation | NASA IMERG, four pictures of the world every half hour, cut into tiles to zoom 4 |
  | Intense precipitation, Australian and North American radar | RainViewer's newest frame and Iowa State's NEXRAD: zooms 0-3 (2-4 for NEXRAD) fetched ahead, the rest kept as the first user asks for them |
  | Icing, turbulence, high-level significant weather | Every WAFS picture of the newest run (16 kinds, 11 forecast hours) |
  | Winds | NOAA's GFS at 1°, 16 pressure levels, 0 to 36 hours, read from its GRIB2 files (`monitor/grib2.cjs`, checked against Open-Meteo's GFS at six places); a 130 KB grid per level and hour |
  | METARs, AIRMETs/SIGMETs, oceanic tracks | The files kept fresh every 10 minutes |

  Tiles are PNG, read and written with Node's own zlib (`monitor/png.cjs`). The monitor answers `/wx/` with its own, larger per-IP allowance, and `MON_WXMAP=0` turns it off.
- **Ages on the monitor (`monitor/ages.cjs`, `/age`, and `/owners`).** The best of, in order:
  1. a register's year;
  2. the airframe's own record in the age table (the FAA register, current and deregistered, now with OpenSky's 110,825 dated airframes - 98.4% agree with the FAA's to a year where both have one), and every dated airframe of the monitor's aircraft database;
  3. the serials either side of it;
  4. the six nearest serials within 300 (Boeing 95.5% within a year, Airbus 99.3%, Embraer 99.2%, Bombardier 99.0%, leaving each one out in turn), then the eight nearest within 2,000 (85.5% within two years);
  5. its operator's fleet of the type (70% within two years, 89% within five);
  6. its type's middle year.

  The last four show "~". The table left the userscript, which is 280 KB smaller. FR24's own record leaves the date out for a free account (its server was asked: its "age available" flag set, no date); where it does give one, it is used first.
- **Unlocked:** the Flag aircraft label and the logo label's text row (FR24's label table), all four label rows, the Last clicked flights widget, and Misc's "Show trail tooltip" and "Hide aircraft/airport photo" (FR24's premium check answered yes for those windows only).
- **Bookmarks without a limit.** FR24's page gives a free account one; it is raised. If FR24's server keeps no more, the rest are kept in the browser in FR24's own form and listed with FR24's own.
- **Search routes from the monitor.** A live flight FR24 lists with no route gets the monitor's answer before the list is drawn, on every page. Its LADD tag shows on data pages too.

### Fixed
- **Oceanic tracks:** the FAA's old NAT page no longer answers. The tracks now come from its NMS feed (`nms.aim.faa.gov/datanat/nat.json`), Shanwick's and Gander's messages each with their own validity, via the monitor. FR24's own answer is used only when it has tracks.
- **Ages missing for most aircraft:** an ordinary aircraft's type was taken from the panel's model name ("Boeing 757-23N(PCF)"), so no table lookup ever matched. The ICAO code in FR24's "Aircraft type (B752)" heading is used now, and FR24's own record's code replaces a model name. B-223P: built 2000.
- **A blocked flight's search card all N/A:** the request asked FR24 with a "restriction mode" a free account may not use, and FR24 refused it outright. The field is taken out, and FR24 answers it like any other flight.
- **SP-CEO a "Helicopter":** a type designator starting "H" and a digit was read as a helicopter (H25B is a Hawker 750). A transponder set to "rotorcraft" is no longer believed over a known aeroplane type.
- **"HAWKER BEECHCRAFT Hawker 750/850" on boards:** FR24's own model name for the aircraft is kept from its panel and used everywhere. A database's name is tidied: capitals written as a name, and the maker said once.
- **An aircraft listed twice in search:** one row per registration however it is written.
- **N/A – N/A in search away from the map:** see "Search routes from the monitor".

### Not done
- Flags on the map were not seen drawn in testing: the test browser drew no aircraft at all. The option is unlocked and its own preview shows.
- Bookmarks kept in the browser stay in that browser, and FR24's server was not seen refusing a second one (no account to test with).
- Radar zooms past those fetched ahead still come from the source the first time anyone asks for them.

## [1.2.0] - 2026-10-31

### In short
- FR24's locked weather layers now work, in FR24's own Weather window: cloud, total and intense precipitation, North American and Australian radar, winds, lightning, AIRMETs/SIGMETs, high-level significant weather, icing, turbulence and current weather.
- Aeronautical charts (navaids, low and high altitude), ATC boundaries in all three colours, oceanic tracks and the Last clicked flights widget are unlocked too.
- You can untick aircraft categories in FR24's Filters window, and keep up to 60 custom filters.
- Layers without an opacity slider of their own now have one: winds, high-level significant weather, current weather, ATC boundaries and the charts.
- Aircraft ages show for far more Airbus aircraft, dated from their serial numbers.
- The data comes from free public sources (EUMETSAT, NASA, RainViewer, Iowa State, the Aviation Weather Center, Open-Meteo, Blitzortung) and from FR24's own public chart tiles. All of it can be switched off with "Locked map options" in the LADD Unblock window.

### Added
- **FR24's locked map options, worked natively.** FR24 decides which plan may use each option from a table in its own core module, which it exports. The script imports that same module and adds Basic to the plans of the options it can supply data for, and nothing else. The account stays Basic everywhere else: 3D view, longer history, list and multi view stay locked, because FR24's servers would refuse them.
  - The table is found by its shape, not its name, so a new FR24 build keeps working. FR24's page writes the plan as "Basic" and its table as "basic", so both are added.
- **The weather layers FR24 buys from DTN.** FR24 asks its server for a weather "authorization" that names DTN's tile server. The script answers it instead, naming itself, so FR24's own layers, toggles, opacity sliders, altitude and time sliders, legends and popups draw every tile the script supplies:

  | FR24 layer | Source |
  | --- | --- |
  | Cloud | EUMETSAT's geostationary ring at 10.8 µm (every geostationary satellite round the world), cold cloud tops drawn white |
  | Total precipitation | NASA's IMERG precipitation rate (satellites, every half hour, worldwide including the oceans; a few hours behind) |
  | Intense precipitation | RainViewer's mosaic of the world's weather radars |
  | North American radar | Iowa State's NEXRAD mosaic (every five minutes) |
  | Australian radar | RainViewer's mosaic, over Australia only |
  | Winds (barbs, gradient) | Open-Meteo's GFS, on the pressure levels either side of the altitude chosen, every 3 hours for a day |
  | Lightning | Blitzortung's live strikes, kept from when the layer is first shown, half an hour of them |
  | Hi-res icing, Hi-res turbulence | The Aviation Weather Center's WAFS forecasts, worldwide, at the nearest level, 6 to 36 hours ahead |
  | High-level significant weather | WAFS cumulonimbus areas and jet-stream cores |
  | AIRMETs/SIGMETs | FR24's own where it gives them; else aviationweather.gov's US AIRMETs/SIGMETs and every country's international SIGMETs, clickable with their text |
  | Current weather | FR24's own where it gives it; else every METAR in the world (aviationweather.gov), one station per few kilometres of screen, with a symbol, temperature and conditions |

  FR24 shows its own wind layer at a fixed 7% (barbs) or 22% (gradient) opacity, which suits DTN's pictures and is too faint for anything else. So its wind tiles are left empty, and the same winds are drawn as a layer of the script's own on the map, following FR24's switch and altitude slider.
- **Aeronautical charts and ATC boundaries:** FR24's own tiles, which its tile server gives any visitor.
- **Oceanic tracks:** FR24's own where it gives them; else the North Atlantic tracks from the FAA's copy of the day's NAT message, as latitude/longitude points (the named entry and exit points are left out).
- **Aircraft category filters.** FR24's live feed asks for the categories still ticked, and FR24's server honours that for any account (tested without an account: passenger only 154 aircraft, cargo 23, business jets 3, out of 228). FR24's filters window lets only a premium account untick one, and its filters store hands a Basic account none. Now the window's checkboxes work, show your choice, and the categories you untick are left out of the feed's request.
- **Custom filters:** up to 60, as Business, in place of Basic's 1.
- **Opacity sliders** like FR24's own, kept in this browser, under the layers FR24 gives none: winds, high-level significant weather, current weather (its symbols), ATC boundaries and the aeronautical charts.

### Fixed
- **Aircraft age missing for many Airbus aircraft.** The age table dated an aircraft only from serial numbers of its own type on the FAA register. Airbus numbers the whole A320 family, the neo too, in one sequence, and the A330 with the A340. Each family is now pooled. Checked against the FAA's record, leaving each aircraft out in turn: 99.5% of the A320 family dated, 99.4% within a year; 88.5% of the A330/A340, all within a year. D-AIBD (A319, serial 4455) now shows its age.
  - A320-family aircraft with no close neighbours are dated from the middle year of the six nearest serials, where they agree within 3 years, shown with "~".
  - Boeing gives serial numbers to customers in blocks when ordered, so neighbours can be years apart. A Boeing never on the FAA register (most of Ryanair's and Turkish's fleets) still gets no age rather than a wrong one. Of 100 aircraft over the Channel at night, 44 had a year from the monitor and 2 more from the table.

### Not done
- The **Flag** aircraft label stays locked: its data is not in what FR24 sends a Basic account.
- The lightning, AIRMET/SIGMET and oceanic-track layers have no opacity slider. FR24 draws them itself with fixed colours.
- More than one custom filter at once was not tested against FR24's server. Basic is allowed one, and the server may only apply one.
- Checked on FR24's own front-end in Chromium: each layer's toggle, tiles and opacity; the charts; ATC boundaries; lightning; category filters. Not checked: the oceanic-track fallback, because neither FR24 nor the FAA answers from the test machine (its parser is tested on a sample message), and Open-Meteo's real answers (rate-limited there; the winds were drawn from a made-up wind field).

## [1.1.5] - 2026-10-30

### In short
- Opening an airport's arrivals or departures no longer freezes the page. On FR24's real page, 1.1.4 froze it for nearly two minutes. The longest pause is now under half a second, close to FR24's own.
- The board opens at the current time, not at its very top a week back.
- The board now uses FR24's own pages. The first page is the present: the 40 flights before now and 160 after. FR24's own "Load earlier flights" and "Load later flights" buttons add the rest of the fortnight, 100 flights at a time, instantly and without asking FR24's server.
- These were found and measured by running FR24's own front-end in Chromium with the script, on Liverpool's arrivals and departures.

### Fixed
- **The two-minute freeze on opening a board.** Reproduced on FR24's own front-end (its real build, run in Chromium) at `/airport/2002/lpl`: with 1.1.4, the first row showed after 110 s (arrivals) and 116 s (departures), and the page was frozen almost all of that time. The causes:
  - **The script's watchers of page changes.** Vue, FR24's framework, puts an empty text node between the rows each time it draws the list. For every one of them:
    - the Bookmarks upgrade-box watcher (from 1.1.2) read every word of the node's grandparent, which is the whole board;
    - the airport panel's watcher looked through the whole panel three times for a node outside the panel, and through the whole list for one inside.

    Both now skip board rows and empty text, and look only at what was put in.
  - **FR24 drawing the whole fortnight at once,** about 1,040 rows. FR24 takes about 2 ms to draw each row, so 1.7 s for them all. The board is now FR24's own pages:
    - page 1 is the present: the 40 flights before now and 160 after;
    - each page of 100 before or after comes from the flights the script already has, when FR24's buttons ask for it, without asking FR24's server;
    - every flight is on exactly one page, in time order;
    - FR24 reloads the board every 5 minutes, and when you come back to the tab, asking again for every page it has, all at once. Each page keeps the same flights, with none twice. The split into pages is set again only when the board is opened, or after 10 minutes with only the first page loaded.
  - Measured on FR24's front-end, opening Liverpool. "Rows on screen" counts from the start of the page load, FR24's own start-up included:

    | Build | Arrivals: rows on screen | Arrivals: longest pause | Departures: rows on screen | Departures: longest pause |
    | --- | --- | --- | --- | --- |
    | FR24 alone | 4.6 s | 0.27 s | 4.6 s | 0.27 s |
    | 1.1.4 | 110 s | 104 s | 116 s | 110 s |
    | 1.1.5 | 5.7 s | 0.42 s | 5.5 s | 0.49 s |

    Each "Load earlier/later flights" takes 0.2–0.3 s, with no request to FR24's server.
- **The board opening at its very top, a week back.** The script scrolls the board to the current time, then keeps it there for 6 seconds while FR24 fills in the rows. Those 6 seconds started when FR24's answer arrived. With the page frozen for two minutes, the rows were drawn long after that, so the board was never moved. Now the 6 seconds start when the rows are drawn, waiting up to 30 seconds for them.
  - On FR24's front-end, 1.1.4 opened Liverpool's arrivals at the top of the list, a flight 7 days back, with the current time 615 rows further down.
  - 1.1.5 opens arrivals and departures at the flight from 16 minutes ago, still there after 30 s. Switching between them opens each at the current time.

## [1.1.4] - 2026-10-30

### In short
- An airport's runway details and runway usage fill in again. FR24 changed its airport address, and the script was reading the wrong part of it.
- Opening an airport no longer freezes the page while its board is open.
- Both were found on FR24's real page, which you saved and sent, and are tested against its own markup.

### Fixed
- **Runway details locked, runway usage empty, at every airport.** FR24's airport address is now `/airport/<its id>/<code>` (`/airport/2002/lpl`); it was `/airport/<code>`. The script read the id, "2002", as the airport's code. It asked for an airport that does not exist, so FR24's locked runway table and the empty usage box stayed.
  - The code after the id is read now, and the old address still works.
  - An id alone (`/airport/2002`) is no airport.
- **The page freezing while a board is open.** Every 400 ms the script checks the airport panel for what it hides and fills (the events list, the coverage request, the empty bars, the locked boxes). Whenever anything in the panel had changed, it read every word of every board row again, three times, and FR24 changes its rows all the time.
  - It now skips the flights' rows, where none of that ever is.
  - It no longer counts a row changing as the panel changing.
  - With no airport data (the address bug above), this ran on every tick.
  - Measured in Chromium, with 1,040 rows updating twice a second, at `/airport/2002/lpl`, over 15 s: the page was held 11 times (1.25 s in all), against 39 times (3.3 s) on 1.1.3. Most of what remains is the test page's own drawing.

## [1.1.3] - 2026-10-30

### In short
- Opening a busy airport's board no longer freezes the page: it was the script, not FR24, doing most of the work.
- The Bookmarks widget is now really off by default: the script keeps pressing FR24's switch until it says Off.
- The monitor's dashboard has a console for the monitor's own commands, and a file browser for everything it stores.
- The dashboard shows "aircraft in view" correctly again, plus the aircraft database and every figure the monitor reports.
- The console can measure what the monitor is busy with, to find why it answers slowly.

### Fixed
- **Boards froze the page for up to two minutes, worst at busy airports.** Measured with the built script on 1,800 board rows drawn in 90 batches, as FR24 draws them, then a minute of FR24 updating rows: 25.1 s before, 2.8 s now. The longest single hold went from 685 ms to 196 ms.
  - The yellow LADD tags of board rows were looked for over every row of the board, each looked into several times, at every change to the page. Now only the rows just put in or changed are looked at, plus all of them every 2 seconds at most. A row once looked at is not looked at again until the identified aircraft change.
  - The search results' tags and the flight panel's check now run at most every 100 ms (and once more after the last change), not at every change.
  - FR24's panel upsell hider no longer looks through each board row as it is drawn: what it hides is never in a row.
  - The runway details and usage waited behind this, so they came in late or not at all ("locked").
- **Bookmarks on after installing.** The default switched Bookmarks off with one press and counted it done even when FR24 did not take the press. Now the script checks that the switch says "Off", pressing again every 2 seconds (5 presses at most), and keeps the widget hidden on the map until then.
- **The dashboard's "aircraft in view" read "[object Object]".** 1.1.1 put the aircraft database's state over that figure in `/status`. It now has its own key, `acdb`. "Left to the browser" also read "NaN".
- **1.1.2 replaced the test `test/unit_recent.cjs`** (the flight being flown not listed again in its own "Recent flights") with its new one. The original is back, and the new one is `test/unit_recent112.cjs`.

### Added
- **Console** (dashboard → Console). It runs the monitor's own commands, never a shell, with PowerShell's names for them too:
  - `help`, `status [part]`;
  - `ls`/`Get-ChildItem`, `cat`/`Get-Content [-tail n]`, `du`, `df`, `find`;
  - `aircraft <hex|registration>`, `airport <code>`, `board <code> [arrivals|departures] [n]`, `route <hex>`, `log [n] [text]`;
  - `acdb [status|rebuild]`, `sweep`, `save`, `restart`, `update`;
  - `mem`/`Get-Process`, `lag`, `profile [seconds]`, `cls`.
  - `profile` takes a CPU profile of the monitor for 5-120 s, prints its busiest functions, and keeps the whole profile in `store/profiles/` for Chrome's DevTools.
- **Files** (dashboard → Files). The monitor's store and data folders, read-only:
  - each folder's entries, with size and time;
  - the start of a file, gzipped ones unpacked, JSON laid out, binary ones as hex;
  - a download of a file whole.
  - Nothing outside those two folders can be read, not by `..` and not by a link.
- **Dashboard overview:** an aircraft database card, and every figure of `/status` as a tree to open.
- **`/status` → `loop`:** the main loop's lag over the last minute (now, max, 95th percentile, average). Every request waits behind it.

## [1.1.2] - 2026-10-30

### In short
- Opening an airport no longer freezes the page, and the board opens at the current time.
- The board no longer rebuilds itself piece by piece as more flights come in.
- A blocked aircraft's "Recent flights" list in its panel now matches its log page.
- A flight first picked up mid-ocean now shows where it took off, from where the aircraft last landed.
- The Bookmarks widget no longer shows FR24's upgrade message.

### Fixed
- **Opening an airport froze the page for up to half a minute, and the board did not end at the present.** While FR24 drew a long board a piece at a time, the script kept the present in view by searching the page once for every row, on every frame.
  - It now looks over the drawn rows once each time.
  - It keeps the row it was asked for instead of switching to the nearest drawn so far, so the board ends at the current time.
  - Measured on a fortnight of a busy airport (4,000 rows): 32 page searches instead of 3,317.
- **Boards building themselves piece by piece.** Rows that keep arriving after a board is open (FR24's schedule, flight-number lookups) now redraw it once they have settled (3 s with nothing new), and at most every 30 s. It used to redraw the whole week every 15 s.
- **"Recent <reg> flights" was less complete than the log page (G-OUEG: "N/A -> Dubai", Luton -> Liverpool missing).** The panel's list is now built from what the log page uses:
  - FR24's own rows of the aircraft's page;
  - the ADS-B flight that took off with each;
  - where FR24's own track of the flight began and ended;
  - the flight before's landing.
  - An ADS-B flight first heard after FR24's take-off time, but over before its landing, now counts as that flight, on the log page too.
- **"Departure unknown, first seen at FL470" for a flight tracked from mid-ocean (OK-NLV over Labrador, last down at Prague).** The aircraft's last landing is used as its departure when it is heading away from there. Its heading was compared with the course it would have set off on, not the great-circle course where it is now. Over 4,800 km those differ by 65°.

### Changed
- **FR24's upgrade box in the Bookmarks widget** ("To get more than 1 bookmark, please upgrade…", with its trial button) is hidden. The widget's tabs, its list and "Add bookmark" are FR24's own as before. FR24 still keeps only one bookmark for a free account on its servers.

## [1.1.1] - 2026-10-30

### In short
- LADD flights show their progress bar and time of arrival again, even while the monitor is busy.
- The odds in the "confirm destination" list now match the ones the panel shows.
- The destination's percentage no longer opens a tooltip when you point at it.
- The monitor now keeps the serial number, age and owner of about 760,000 aircraft worldwide, so they appear at once for any aircraft you open, on the map or a log page.
- Bookmarks is back in FR24's Widgets list. It starts switched off, and you can switch it on there.

### Fixed
- **No progress bar and "ESTIMATED N/A" on LADD flights (BOS → LPI?).** 1.1.0 showed a route only once central calculation had answered for the flight. A busy monitor (its minute's allowance spent) answered later, and until then the panel showed the monitor's table route, which has no progress or time of arrival.
  - Until the answer comes, the table route is shown with its progress bar and time of arrival worked out from where the aircraft is now.
  - The flight opened in a browser is now worked out on the monitor at once, whatever is left of the minute's allowance. Flights only on screen still wait for it.
- **The confirm list's odds differed from the panel's (ISL 28% in the panel, 38% in the list).** The list showed the engine's raw figures and the panel its calibrated ones. Now the destination comes first at the panel's figure, the "also possible" airports at theirs, and the rest share what is left, below the destination.

### Changed
- **No tooltip on the destination's percentage.** FR24's own panel already shows the time of arrival.
- **FR24's Bookmarks widget is off by default, not removed.** Its row is back in FR24's Widgets list. The first time the list is seen with Bookmarks on, it is switched off once, and from then on it is yours to switch on. Until then the widget stays hidden on the map.

### Added
- **Every aircraft in the world on the monitor** (`monitor/acdb.cjs`). Once a week it merges five sources into one file on disk, about 760,000 aircraft (21 MB) with each one's registration, type, model, serial number, build year, owner and operator:
  - tar1090-db;
  - ADS-B Exchange's basic aircraft database;
  - OpenSky's aircraft database (only filling gaps, and only where the registration and type agree);
  - Transport Canada's register;
  - the FAA's register.
  - `/owners` fills from it whatever the lookups have not found, so any aircraft opened has its details at once.
  - Aircraft still missing a serial number, build year or owner are queued for the register lookups: first those browsers open, then every aircraft in the world log's newest day.
  - Built in a worker thread with its own memory limit (about 250 MB for a minute or two, given back after), only when the machine has 300 MB free. A source that fails is skipped and reported in `/status` → `aircraft`. The old file serves until the new one is whole. Owners' names only: no street or postcode is read in, and private persons' names stay withheld from the public.
- **The browser asks the monitor for any aircraft missing its serial number or build year**, not only blocked ones, at most every 6 hours per aircraft.

## [1.1.0] - 2026-10-30

### In short
- Every route is now worked out on the shared monitor, so everyone sees exactly the same destination for a flight.
- The script is much smaller and quicker to load, because it no longer carries the prediction tables.
- A destination you confirm now shows as confirmed for everyone else too, and taking it back takes it back for everyone.
- Airport boards open full straight away, with a week of flights either side of today, the same for everyone.
- Flights FR24 shows without a destination get one on the boards and in Most tracked, worked out like blocked ones.
- Aircraft of the same owner now help predict where each other is going.
- The monitor now checks every prediction against where the flight really landed, to measure and improve accuracy.

### Changed
- **Every route is the monitor's.** The userscript no longer carries the route tables, the population tables or the arrival paths (the userscript 8.4 MB down to 1.7 MB, the extension 5.3 MB down to 0.8 MB, four data files down to one), and works nothing out itself. Every route any browser shows is central calculation's answer for that flight, so two browsers never disagree.
  - The flight you open is asked for at once; the others on screen together, every 1.5 s.
  - The answer is shown for ten minutes after it came at most, with the progress bar and time to go from where the aircraft is now.
  - Without the monitor the panel says so ("the monitor isn't answering - routes are worked out there") instead of showing a guess.
  - The browser no longer fetches the monitor's learning (`/learned`) or learns into an engine of its own. The flights it rebuilds still go to the monitor as training data.
- **Central calculation on worker threads.** Each worker has its own engine, tables and route code, so the monitor's main loop stays free. A flight is always worked out by the same worker; one that dies is replaced. Every 5 s it works out every flight it has named, every flight a browser showed in the last ten minutes, and FR24's flights with no destination. `monitor.json` `centralWorkers` (`"auto"` by default).
- **Board rules for FR24's flights without a destination** now take their destination from the monitor's answer and keep the same guards: no taxi or take-off roll read as a landing, no return to the field it left without a real flight first, circuits kept.

### Added
- **Confirmations shared through the monitor.** A destination you confirm goes with your browser's next report. The monitor puts it in its answer for every browser ("confirmed in another browser", 100%), checked against the flight as before, and works the flight out again at once. Taking it back sends a withdrawal. Routes worked out by browsers of an older version never take the place of the monitor's answer.
- **Airport boards kept on the monitor.** FR24's own rows of every airport's arrivals and departures, seven days back and seven ahead, are kept per airport (`STORE/boards/`). Browsers send what they read from FR24 (`POST /boardrows`). The monitor reads FR24's airport schedule itself for every airport opened in the last day, paced, and leaves FR24 alone for three hours if it refuses. A board opens with all of it in one answer (`/board?rows=1`), then only what changed. The browser reads FR24's schedule itself only when the monitor's copy is over a quarter of an hour old.
- **Movements per day from FR24's rows too.** The airport panel's daily movements are the larger of the ADS-B count and FR24's rows plus the flights FR24 hides, so an airport with little ADS-B coverage (Portimao) no longer shows nothing. Today is always listed.
- **FR24's flights with no destination, worked out on the monitor.** The world scan asks FR24 for each flight's route and address too, stepping down to fewer fields if FR24 refuses them. Flights in the air with a callsign or registration, an address and no destination are followed and worked out every round.
- **Fleets.** An owner's other aircraft (2 to 15 of them; trust companies and banks that only hold the registration left out) and the airports they used in the last 60 days are evidence for each one's destination, from the monitor's own logs.
- **Live accuracy.** Every answer is noted (each five minutes and every change of destination) and scored once the flight is down, by its own landing or by the monitor's log. `/status` → `scores`: right per moment and per flight over the last week, by kind of aircraft and by time to go. Each finished flight is kept with its track and every answer (`STORE/scores/`) as training data.

- **Aircraft types in the world log.** Each day of the world log built from now on keeps every aircraft's type, registration, adsb.lol flags and ADS-B category with its flights, so the population tables can be learned from every aircraft's flights once the year has filled in (a day built before stays as it is and reads as before).

### Fixed
- **"No monitor connected" and slow building of large airports' data.** The airport panel asks the monitor directly and retries once, whatever the browser's last check said, and the movements and boards come from the monitor's copy instead of being counted in the browser.

## [1.0.2] - 2026-10-29

### In short
- An aircraft lost in a mountain valley is no longer logged as landing on a strip too short for it. G-LOBY now shows St. Moritz, not Milan.
- A flight far from home is no longer predicted to be flying back where it came from when it never could have. N162GB over France no longer says Lagos.
- Logs now include take-offs that only FR24 saw, so a flight reads Lagos to Farnborough, not a blank to Farnborough.
- Blocked aircraft whose flights FR24 lists as none, like M-PORT, now get their LADD tag in search and on their log page.
- Opening an airport shows its movements per day and runway usage at once, for every airport, with no padlock flashing first.
- Blocked aircraft are now worked out all the time, and one that FR24 loses and finds again keeps its identity.
- The destination odds were retuned on longer flight histories and are slightly more accurate.

### Fixed
- **G-LOBY "landed in Milan" when it landed at St. Moritz.** 25 Oct, Bedford (MA) to Samedan: lost at 10,550 ft coming down the Engadin valley, heard again an hour later climbing out of the same valley, on to Luton. The log had it landing at Sondrio and taking off from Mollis (a browser's log: Milan, then St. Moritz).
  - A guessed landing or take-off is never at a field whose runway is too short for the aircraft (unless it has used that field before). Sondrio's strip is 3,445 ft; a Global 5000 needs 3,900.
  - A stop neither end of which was seen is one stop. The landing leads (the descent is the better guess): its field is the take-off's too when it explains the climb about as well; otherwise the field that explains both, if one does nearly as well as two different ones.
  - Measured on 921 real stops of business jets, turboprops and airliners, both ends cut out of coverage at random heights: the take-off's field right 52% of the time (34% before), the landing's as before (52%), both right 52% (25%).
  - A guessed landing followed by a take-off seen on the runway of a field it could have been coming down to is that field: on 977 real stops, right 90% (53% before). (Of 92 cases with an unseen short hop in between, 7 now take the hop's far end.)
- **N162GB "Lagos 95%" while descending into London.** A G200 (GALX) out of Lagos, heard by ADS-B from Algeria on. The engine had no range for its type and used a light jet's (2,200 nm): over France it was "beyond range" of every field ahead, and only its origin, never range-checked, was left.
  - G200 (3,400 nm) and a few other types added; the Citation Latitude's range corrected (2,700 nm).
  - A range the flight itself has already flown beyond is not believed (what it has flown, a fifth to spare).
  - A return to the origin is ruled out too when the way back on top of what was flown is beyond range (civil aircraft, 300 km+ out).
- **Flight logs from FR24's track first.** N162GB's log was "- -> Farnborough": the take-off from Lagos was only seen by FR24.
  - The monitor now keeps FR24's positions of every flight it has named in that aircraft's track as they come, and the whole trail since take-off when it is fetched. A name is held a quarter of an hour first, and the points are taken out again if the name is withdrawn as wrong.
  - Each day is built from FR24's track, with ADS-B filling in between (where ADS-B has nothing within two minutes, FR24's points count): Lagos -> Farnborough.
  - A day built with such positions is marked; browsers keep the monitor's build of it over their own read of the networks, and take it over a day they read before.
- **M-PORT had no LADD tag in search or on its log page.** The tag needed proof the aircraft had flown in the last six days, read from adsb.lol, which walls browsers.
  - The monitor's `/hist` now says whether it holds the aircraft as blocked (and whether FR24 has been seen hiding it). Its word is the proof.
  - The log page now asks too when FR24's page lists no flights of an aircraft it knows.
- **The airport panel's padlock flashed for half a second.** FR24's locked "Movements per day" and "Runway usage" pictures are hidden from the first frame; their room is kept, so nothing moves. An airport opened in the last few days is filled at once from what this browser kept.

### Added
- **Every airport's movements and runway use, every day, counted on the monitor.** As each day of the world log is built (every aircraft adsb.lol heard), the monitor counts every airport's take-offs and landings and works out the runway each used. It keeps them for good, one small file a day, and `/airport` answers at once with the last two weeks. Older world days are counted in the background (movements only; their tracks are not kept for runways). The panel shows each finished day's counts; today's are FR24's own schedule as before.
- **Every flight the monitor has named is worked out continuously.** Central calculation now runs every round for every named flight in the air, LADD aircraft first, then the least recently worked out, within its minute's allowance. Each route is ready from the first ping, the same for every browser.
- **A flight FR24 numbers afresh after a hole in its coverage is recognised.** When FR24 starts drawing a new flight within half an hour where a named flight it stopped drawing would be by now, the name carries over:
  - position within 2.5 km per minute of the hole (20 km at least);
  - height within reason;
  - type not unlike;
  - not heard elsewhere on ADS-B;
  - only one candidate.
- **The weights refitted on long histories** (3,991 aircraft's monitor logs, warm-started from 1.0.0's): on the same 28,270 held-out moments, right 57.2% -> 57.5%, top three 73.5% -> 73.6%, better in every group; with three-week histories unchanged (52.3%). The calibration of the odds is kept from 1.0.0.


## [1.0.1] - 2026-10-23

### In short
- Flights cut in two by a day's end or an ocean crossing are joined again, so they stop reading "Teterboro to N/A" and "N/A to Barcelona".
- The monitor's own log no longer breaks a flight when it restarts mid-ocean, and it keeps flights adsb.lol's archive lacks.
- TC-MAA and other jets FR24 and adsb.lol name differently are now recognised as the same aircraft.
- Fixed "N/A to N/A" on ordinary flights and missing time zones or progress bars on LADD panels.
- Every browser now shows the same route for a flight, worked out once on the monitor.
- Every aircraft's flights for every day are kept on the monitor, so logs fill in at once.

### Fixed
- **Flights cut in two by a day's end and an ocean.** N1868M, 19 Oct, Teterboro to Barcelona, was "Teterboro -> N/A" and "N/A -> Barcelona" in its log and in the panel's recent flights.
  - Each day's file is built alone and the pieces joined after. Across a hole in coverage the join allowed 1,000 km/h. N1868M, east over the Atlantic at 566 kt, was lost off Newfoundland and heard again west of Spain 2 h 40 min later: 2,774 km, 1,044 km/h.
  - The join now allows the speed the aircraft was doing either side of the hole, plus a seventh, 1,300 km/h at most. It still doesn't join when there was time to land in between.
- **The monitor's flights cut by a restart.** On 23 Oct the monitor had N811MK as "Trenton -> ?" and "? -> ?". It restarted while the aircraft was over the Atlantic, and it continued a flight only within three hours.
  - It now continues one heard again high on the other side, when the distance fits the speed (the same rule as the logs).
- **Flights adsb.lol's archive doesn't have.** N811MK flew Trenton to Valencia on 15 Oct. adsb.lol's archive has it parked at Trenton from 22:38 and has no file of it the next day. The monitor heard the flight live, but the log page had nothing for it, nor for the aircraft's predictions.
  - The monitor's `/hist` now serves such flights with their day.
  - When the monitor builds a day, the positions it heard itself fill the archive's holes of two minutes and more.
  - A browser that reads such a day again itself keeps them.
- **The flight-number page has exactly the log page's flights.** N811MK's page had "Naples -> -" and "- -> Trenton" for one flight cut at midnight, beside the joined copy, and was missing flights its log had.
  - Both the monitor's `/flights` and the browser now take each aircraft's whole log, stitched and chained, and keep the flights under the callsign.
  - The browser then loads each aircraft's log the way its log page does.
- **TC-MAA was never identified.** FR24 has it as a G700 (GA7C) and adsb.lol's database as a G650 (GLF6). The matcher compared types by their first three letters (GA7, GLF), so it rejected an aircraft at the very position, height, track and speed.
  - Types now match within a maker's line, in the browser and the monitor alike: Gulfstream, Falcon, Global and Challenger, Citation, Embraer business jets, Learjet, Hawker, the 737 and A320 families.
  - Another maker's jet at the same spot is still not matched.
- **"N/A -> N/A" on ordinary flights, and LADD panels without time zones or progress bar, now and then until a reload.**
  - The cause: to add the learned landing places to FR24's airport list, the page deleted FR24's own airport and airline databases whenever that list had changed.
  - With another FR24 tab open, the deletion waits for that tab. FR24 in this tab opened its database behind it and never got its airports.
  - Nothing of FR24's is deleted now. The landing places join at FR24's next read of its list (hourly), which is asked for in full.
- **Aircraft logs said "verification page" for days the monitor gives anyway.** N811MK's log read "adsb.lol and airplanes.live are showing this browser a verification page ... 4 days not read yet". The 4 days were:
  - 5 May, 7 May and 11 Jun 2026, which adsb.lol published as one tar instead of in parts. The monitor took them for never published. It now reads such days, and looks again at start for days an older monitor gave up on.
  - 6 May, which adsb.lol never published (its outage). The monitor's `/atrace` now says so, and the log reads "6 May is in no public archive (adsb.lol published none)".

  The log page also changed:
  - A day the monitor has not indexed yet reads "the monitor's copy of this day is not ready yet".
  - The bold verification-page line shows only when those days can't come from the monitor (no monitor, or its archive not in use).
  - "Last error: terminated" (an archive download cut short, which is read again within the hour) no longer shows under every log.
- **Boards showed N/A while loading, and the list jumped.**
  - A board's first answer now waits up to 2 s for its kept rows, including the monitor's flights of the airport. Before, blocked aircraft's rows had "N/A" for where they went or came from until a re-read about 15 s later.
  - The row at the top of the view is held in place through each re-read, for 6 s after the answer, until the user moves the list. Rows arriving above it had moved the view "two days behind".

### Added
- **TheAirTraffic as another source, beside adsb.fi.** It is a community aggregator with feeders of its own; it heard N811MK further out over the Atlantic than adsb.lol did. It has no query API, but its map's files are public, in adsb.lol's format with the LADD flags:
  - **The monitor reads its whole-world file once a minute** (`tatEvery`; about 1 MB compressed, 12,000-odd aircraft):
    - its LADD, military, PIA and blocked aircraft are taken in the way the lists' are (live positions, flights, the live list);
    - every aircraft in it is a candidate for naming FR24's blocked flights, and for `/near` and `/tel` (TC-MAA is in it, unflagged);
    - its positions fill the holes of the monitor's day logs.
  - **The browser:**
    - reads today's file of the aircraft looked at, plus the last five days' (as far back as it keeps them), merged in;
    - uses it for a single day's file (playback) when adsb.lol's doesn't come;
    - uses its whole-world file as a fallback live source when the others can't name a flight, read at most every 30 s.
  - Its "no file" never makes a day without flights, and its refusals never make a day incomplete. A refusal or verification page pauses it for ten minutes (an hour after three in a row).
  - The extension asks for one more site (`globe.theairtraffic.com`); Tampermonkey asks once to allow it.

- **The world log: every aircraft's flights, every day, kept for good.** The monitor already read each day of adsb.lol's archive (every aircraft it heard that day) to index it. In the same read it now builds every aircraft's flights, with the same engine as the logs, and keeps them in one file a day (`STORE/world/`).
  - 21 Oct 2026: 68,294 aircraft and 193,149 flights in 21.8 MB, built in under 7 minutes here. An aircraft's day is found in 0.17 ms.
  - The past year (366 days, `worldDays`) is filled in newest first, one day at a time; a day read before is read again for it. Each new day is added once adsb.lol publishes it.
  - Nothing is ever deleted. While the disk has less than 4 GB free (`worldFreeGb`), no more days are built, and `/status` says so.
  - `/hist` now serves any aircraft, not only blocked ones. On a day the archive has no file of it, it had no flights; on a day it has one, its flights come from the world log. With `since`, only the days a browser is missing.
  - Browsers ask a monitor that has it for an ordinary aircraft's missing days in one request, instead of one request per day through `/atrace`.
  - A blocked aircraft's day read before it was known to be blocked is no longer served as a day without flights: the day's index or the world log says.
- **Central calculation: one route for every browser.** Each flight a browser shows is worked out on the monitor, once, and every browser shows that answer: the same departure, destination, odds, reasons and ETA. It is the userscript's own route code, run on the monitor unchanged (the blocks marked `==ROUTE-...==`), with the same engine and tables.
  - Browsers send what they see of each flight they show (`POST /calc`): its track (whole once, then what is new), FR24's plan, its flights of the day, the weather and closures at the airports in question. The monitor adds its own logs of the aircraft, the world log among them.
  - N1868M over the Atlantic: from what a browser sent, the monitor's answer is the browser's own, field for field. A second browser with only the last minute of the track gets the very same.
  - Each browser still keeps its user's own confirmation of a destination, and a landing it has seen before the monitor's answer has. The progress bar and the time to go are worked out from where the aircraft is now.
  - The tables take about 150 MB more memory on the monitor. It is on only with 300 MB free at start (`centralFreeMb`) and does at most 12 s of this work a minute (`centralMsPerMin`); otherwise every browser works routes out itself, as before. `/status` says which.

### Changed
- **Flight logs are rebuilt once** (log format 8): the monitor's days now carry its live-heard flights.

### Destination accuracy: why the odds are low, and when they're wrong
Measured on aircraft held out of training: 66,679 moments of 2,073 aircraft, 1-21 Oct, observed every 12 minutes of their flights.

| The flight, to the aircraft's history | Moments | Top choice right | Shown under 40% |
|---|---|---|---|
| Route flown 3 times or more | 2,763 | 92.9% | 1.6% |
| Route flown twice | 1,235 | 87.9% | 4.1% |
| Route flown once | 4,177 | 84.3% | 8.7% |
| Destination visited before, not from this origin | 18,033 | 79.7% | 13.6% |
| Destination never visited | 34,222 | 32.8% | 45.3% |
| No history at all | 6,249 | 33.9% | 57.3% |

- **A route flown before already gets high odds.** Low odds come from flights to places the aircraft hasn't been, which are half of all moments.
- **New destinations are mostly uncertain early in the flight:** 14% right with over 90 minutes to go (most misses 400 km or more away), 70% right within 20 minutes (most misses a neighbouring airport).
- **The odds shown are honest:** shown 10-30%, right 10-25% of the time.
- **N811MK, 23 Oct:** out of Trenton it has flown four different Atlantic crossings, each once (Rome Ciampino in April, Prague in August, Munich and Valencia in October). Mid-ocean, 25% for the most recent is what its history supports. Its Valencia flight was also missing from its log; that is fixed above.
- **The long logs browsers get from the monitor help a lot.** The figures above give each aircraft three weeks of history. Your browser gives a LADD aircraft the monitor's whole log, up to 220 days (a median of 75 flights here, against 5). On the same 27,034 moments of 665 held-out LADD aircraft:
  - right 51.1% -> 56.7%;
  - top three 66.5% -> 73.2%;
  - shown under 40% 36.2% -> 26.0%;
  - flights to places never visited 54% -> 29% of moments.
- **A landing guessed across a night is not made.** N811MK, 7 Oct, was lost coming down over Spain, and heard climbing 85 km away the next morning before Trenton. Reading a landing into that night the way a hole within one day is read gave Valladolid. Tried on 3,143 real stops of business jets and airliners with both ends out of coverage, such a guess was right 25% of the time and a neighbouring field 43% of it (Teterboro read as Newark). A wrong field is a visit in the aircraft's history: with it, N811MK's guess on 23 Oct was "Valladolid 73%", and it landed at Madrid. Those ends stay "-".

### Tests
- `unit_legs`, on the aircraft's real traces:
  - N1868M's crossing joined; a hole crossed faster than 1,300 km/h not joined;
  - N811MK's two days, lost coming down and heard climbing a night apart: no field guessed between them.
- `unit_monitor`: the crossing across a restart (fails without the fix).
- `unit_monitor2`:
  - the monitor's own positions fill the archive day's hole;
  - `/hist` serves the live-heard flight, and not twice;
  - `/flights?cs=` is the whole log, and a flight cut at midnight comes once.
- New `unit_world`:
  - every field of the fixtures' real flights kept through the world log's row;
  - a day of 1,000 aircraft added in the archive's order: each found again, one that did not fly, one not in the day, a day not kept; found again after a restart; a half-written day not taken;
  - the monitor: the world log built in the archive's read; an ordinary aircraft's day served from it, the same flights as the day's log is built; one not in the day's index: no flights; one in it whose day the world log has not: left out; a day read before read again for it alone (and its index); a day not published; the disk short of room.
- New `unit_central`:
  - every name the route code uses from outside its blocks is given on the monitor (found with ESLint's no-undef: a name added to the route code later fails it);
  - not on when turned off or short of memory, and said why; the landing sites left out with too little room after the tables;
  - the route tables compacted exactly as the build does;
  - tracks sent whole, then in parts; a part without the whole asked for whole; a new leg; nothing kept that is not a flight's;
  - N1868M: the monitor's answer is the browser's own;
  - end to end in two browsers (the built userscript, jsdom): the flight sent, the monitor's answer shown in both; then only what is new sent; the user's confirmation and a landing seen first stand; the monitor off: the browser's own;
  - the minute's allowance; a flight the monitor named itself.
- `unit_netfetch`: a monitor without the world log not asked for an ordinary aircraft's log; one with it asked once, from the oldest day wanted, nothing asked day by day; its flights not kept over a read of the day here.
- `unit_archive`: a day published as one tar; a never-published day's 404; days given up before retried at start.
- `unit_fr24`: TC-MAA matched; maker's lines; another maker's jet not matched.
- `unit_netfetch`:
  - no verification line when the monitor gives every day;
  - "not ready yet" for a day without an index;
  - a never-published day noted as such.
- New `unit_boardplace`: the present on opening; the top row held through re-reads with rows added above; the nearest row by time; the user's scroll respected; the first-open wait.
- `pipe_eval`: each moment's relation to the aircraft's history in the dump; `LONGHIST` / `LONGONLY` / `LONGSEL` evaluate with the monitor's long logs.

## [1.0.0] - 2026-10-23

### Fixed
- **Flight logs of any aircraft with both sites walling the browser.** On B22.31.12 an ordinary aircraft's FR24 page still said "82 days not read yet". The monitor's fix in B22.31.11 covered blocked, LADD and military aircraft only. Every other aircraft's earlier days were asked of adsb.lol's site (the last 40 days) and airplanes.live (older), and both put a verification page in front of the browser.
  - **The monitor indexes each day of adsb.lol's archives** as it reads them: where every aircraft's file is in that day's tar. That's about 68,000 aircraft and 1.1 MB a day. A day read before 1.0 is read again for its index alone, newest first.
  - **New `/atrace?hex=&day=`** returns any aircraft's file of that day, fetched alone from GitHub as a byte range of the part it is in, with no verification page in front of it. Checked live on 21 Oct: N73VR's file (43 KB) came in 207 ms.
  - **The browser reads every past day of a log from there**, at any age. That covers days older than adsb.lol's site keeps, which used to go to airplanes.live alone. adsb.lol's site is asked only for a day the monitor has no index of yet. airplanes.live is skipped while it walls the browser, and adsb.lol's "no file" then counts as a day without flights.
  - **The browser waits for the monitor's check before reading a log.** An ordinary aircraft's log didn't ask the monitor for anything before.
  - **Only a 1.0 monitor is asked** (its `/status` counts the days it has indexed). A 404 counts as "no flights" only when it says so, because a monitor not yet updated answers 404 for a path it doesn't know.
  - **The log page says how many days the monitor can give for any aircraft** ("…, 120 of them for any aircraft").
  - A single past day's file (playback, an aircraft's take-off) comes from there too.

### Added
- **Destinations from the aircraft's own datalink.** Many business jets send their route over ACARS: a flight plan uplinked to the FMS ("DA:KCMH:AA:KTEB"), position reports naming origin and destination, a filed flight plan, a departure clearance. adsb.lol publishes what its receivers hear on ACARS, VDL2 and HFDL as open data (CC0), about an hour behind.
  - The monitor reads each hour's files as they come out and keeps only the routes, for 36 hours.
  - The browser asks the monitor about the aircraft on screen, fifty at a time.
  - A route counts for a flight only when it is that flight's: from the airport it took off from, the aircraft on the way there, and either sent in flight or a plan sent up to 12 hours before take-off. The panel then says so: "flight plan uplinked to it (datalink, 14:05Z)".
  - **Checked against the flights actually flown on 21 Oct** (481 messages about 172 business jets and LADD aircraft): where the message named the flight's own origin, its destination was the airport landed at **362 times in 367** (LADD aircraft 123 in 128).
  - Operations messages ("OPSCTL … KHVN/KFLL") are not read: half named another leg.
  - Coverage is small: a few percent of business jets are heard this way on any day.
- **Event surges.** Fields busier with blocked aircraft these last three days than over the four weeks before (a race meeting, a summit) count for them, and quieter ones against. Served by the monitor as `/surge`.
- **Climb rate and cruise speed** as evidence of trip length. A faster climb than usual for the type means a lighter aircraft, so a shorter trip. The weights learned this; cruise speed came out at nothing.

### Changed
- **Destination weights refitted** on adsb.lol's archives of 1-21 Oct: 219,085 moments of 19,094 aircraft, warm-started from the previous weights. Scored on aircraft held out of training, the same moments for both:
  - business jets top choice 50.5% -> 50.9%, top three 66.6% -> 66.7%;
  - large-cabin jets 43.6% -> 44.4%, no history at all 30.8% -> 31.9%, trips over 3,000 km 33.2% -> 34.0%;
  - other LADD aircraft 67.9% -> 68.8% (pistons 71.5% -> 72.7%, turboprops 60.9% -> 60.6%).
  - A fit without the three new terms scores the same (50.9%). The gain is the newer data; the new terms add almost nothing on these moments.
- **The shown odds recalibrated** for business jets on held-out aircraft: stated against right off by 1.3 points on average (8.0 uncalibrated). Other classes keep theirs.
- **Versions.** This is 1.0.0. The 22.x versions are the betas, labelled B: B22.31.12 in the changelog, the window and the dashboard. On GitHub, once 1.0.0 is out, the release workflow titles every earlier release "B<version> (beta)", marks it a pre-release, and marks 1.0.0 the latest. GitHub would otherwise rank 22.31.12 above 1.0.0, and the README's "latest" download links would stay on it.

### Tests
- `unit_archive`, the archive index:
  - each file's place in the whole tar;
  - an aircraft not in the day gives null, a day with no index gives undefined;
  - the day's note keeps the list out;
  - `/atrace` returns one range of the right part with the file's own bytes;
  - a file the parts are cut through is fetched as both ranges, joined;
  - 404 not in the archive, 409 no index, 400 nonsense, 502 when GitHub fails;
  - `/status` counts the days indexed;
  - a day read before the index existed is next in line, gets the same index, and nothing is read or built again.
- `unit_netfetch`, an ordinary aircraft with both sites walling:
  - all 50 days are asked of the monitor once each, including a day older than adsb.lol's site keeps;
  - the sites aren't asked;
  - the log page says 1 day not read yet (the one with no index), not 50;
  - that day is read once its index exists;
  - a single past file comes from the archive too;
  - a monitor from before 1.0 isn't asked, and a bare 404 never makes a day without flights.
- New `unit_datalink`:
  - a line of each feed read the same;
  - every message form read, but not operations messages, two codes in other text, an unknown airport, or the same airport twice;
  - a route sent again merged, at most 8 per aircraft, gone after 36 hours;
  - zstd read by Node's own and by the small decoder kept for Node 18;
  - the day's new files listed;
  - the monitor's round reads only new files, and skips an hour over 36 hours old without downloading it;
  - `/datalink`, `/status` and `/surge` answer;
  - in the browser: routes asked for together and kept ten minutes, and a route taken only when it is this flight's (wrong origin, off the way, an earlier flight's report, a plan over 12 hours old: not taken).
  - It also runs on CI's Node 18 job, without the browser part.
- `unit_dash`: a beta's installs shown as B22.0.0.
- `fit2 --drop=`: a fit without chosen terms, to see what they add.

## [B22.31.12] - 2026-10-23

### Fixed
- **Pages lost the monitor while it read adsb.lol's archives**, so the log page, live figures and panels all fell back to the walled sites. On 22.31.11, HB-IXL's log page said "209 days not read yet". Panels lost their progress bar and time zones, and other flights read "N/A" until a page refresh.
  - The cause: 22.31.11 had the monitor read 220 days of archives (3.8 GB each), two at a time. On the 1 GB VM that ran it into swap, and its answers took longer than the browser waits. One late answer made the browser treat the monitor as gone, for everything, until it checked again.
  - **The monitor now reads one day at a time** (`archiveJobs` 1). The archive waits while the server is slow to answer (event loop over 200 ms late) or memory is short (less than `archiveFreeMb`, 120 MB, available). The wait is at most a minute at a time. Memory is read as Linux's MemAvailable, because Node 18's `os.freemem()` leaves out the page cache.
  - **The browser keeps using a busy monitor.** It waits 10 s for `/status` (was 4 s). It gives the monitor up only after three requests in a row go unanswered and none has been answered for two minutes. A refusal (an HTTP error) still counts as an answer.
  - **The log page says when the monitor isn't answering**, and why, instead of saying nothing.
- **A blocked flight's route stays in FR24's panel through a moment without data.** A route that comes out empty while the aircraft is in the air no longer replaces the one the page has. This holds for half an hour at most. Before, the panel lost its airports, time zones and progress bar until the next route.

### Changed
- **Ready for 1.0.0.** The next release is 1.0.0. The versions before it, 22.31.12 and earlier, become the betas ("B22.31.12"). Until now every check compared versions number by number, so 1.0.0 would have looked older than 22.31.12 and never been offered. 1.0.0 and later now count as newer than every beta. This affects:
  - the update banner on FR24 and the LADD Unblock window;
  - the extension's update page and its "what's new" list, which also reads "B" headings;
  - the monitor's "behind" check and its count of outdated installs;
  - the monitor's dashboard.
- **Update to this version before 1.0.0 comes out.** An older install can't tell that 1.0.0 is newer.
- **Userscript users:** userscript managers compare versions themselves, so they won't update 22.x to 1.0.0 on their own. Use the banner's Update and confirm the install once. The manager may call it a downgrade, and the window now says so.

### Tests
- `unit_archive`:
  - one day at a time;
  - no wait on a quiet server;
  - waits while the event loop is late, and at most a minute when memory is short;
  - the reader paced every 200 traces, the ones not taken included.
- `unit_netfetch`:
  - a monitor that misses three answers but answered within two minutes is still used;
  - after two minutes with no answer it is given up, and the log page says so;
  - used again once it answers;
  - an HTTP refusal counts as an answer.
- `unit_shared`: a route that comes out empty mid-flight leaves the page's route in place; the next route replaces it.
- `unit_installs`: 1.0.0 newer than 22.31.12 and "B22.31.11"; 1.0.1, 1.10.0 and 2.0.0 in order; '' older than both lines.
- `unit_selfupdate`: the extension updates itself from this beta to a "v1.0.0". The banner says it is out, the update page offers it, and the folder is updated and reloaded. The "what's new" list skips the beta's "B" heading.
- `unit_native` and `unit_hello` use an older beta (22.0.0) as their "older version", in place of 1.0.0.

## [B22.31.11] - 2026-10-23

### Fixed
- **Flight logs work with both sites walled.** The user's browser is shown adsb.lol's proof-of-work page and Cloudflare's block page by airplanes.live ("Attention Required!"), so it can read neither site's files. The monitor already had 39 of the last 40 days from adsb.lol's archives, but the log still said "221 days not fully read". The monitor only served days the aircraft flew, so every other day was asked of the walled sites.
  - **The monitor serves every day its archives cover.** A day the aircraft isn't in the archive is served as one without flights, as adsb.lol knows it.
  - **The browser takes those days** as read from adsb.lol alone. A day with no flights from the monitor used to be read again from both sites (airplanes.live has had flights adsb.lol missed, TC-ACN on 13 Sep). It still is when the aircraft is looked at and airplanes.live answers this browser. When airplanes.live has walled this browser within the hour, the day stays as the monitor has it, with nothing asked.
  - **"Not read yet"** now counts only days with nothing at all. A day with adsb.lol's flights and airplanes.live's still to add isn't a hole.
- **Today's flights with both sites walled.** The monitor's new `/trace` gives an aircraft's positions over the last 26 hours, from its own polling of adsb.lol's API, which has no verification page. It uses adsb.lol's trace format.
  - The browser reads it with both sites for the aircraft looked at.
  - For other blocked, LADD and military aircraft, it reads it when adsb.lol's file doesn't come.

### Changed
- **The monitor reads adsb.lol's archives for 220 days, two at a time** (`archiveDays` 220, `archiveJobs` 2), newest first. 220 days is the whole log page. Archives exist back to January.
  - Days in that range are left to the archive loop, not asked of adsb.lol's site one aircraft at a time.
  - A day's job waits for its archive, however old the day.
- **Military aircraft's days are also built from the archives** (not followed live), and the browser asks the monitor for them as for LADD aircraft.

### Tests
- `unit_archive`:
  - a military aircraft taken and not made blocked;
  - an aircraft not in a day's archive served that day as one without flights;
  - days 30 and 219 back "to come", day 300 not covered;
  - filling a log queues nothing the archives cover;
  - two days read at once, the same aircraft's file written by both;
  - `/trace`.
- `unit_netfetch`, both sites walled as in the user's browser:
  - the monitor's days (a flight and 11 days without) are the whole log, with nothing asked of the sites;
  - no "not read yet" for those days;
  - today's crossing read from the monitor's positions;
  - a military aircraft's log asked of the monitor;
  - an ordinary aircraft's positions not asked of the monitor in the background.
- `unit_histgap`: "not asked again next time" allows for days that ended under 6 hours ago, which are read again by design. It failed between 00:00 and 06:00 UTC.

## [B22.31.10] - 2026-10-22

### Fixed
- **The flight log page's layout.** 22.31.9's notice under the log (a verification page, the days not fully read) was one long line in a table cell that FR24 keeps on one line, so it stretched the whole table far past FR24's page. The footer now wraps inside the table, and the notices are on a line of their own, shorter.
- **A verification page is recognised by what it is.** 22.31.9 took any refusal or error page that mentioned "verify" or "challenge" for one. Now only adsb.lol's proof-of-work page and Cloudflare's challenge count. Anything else is said as what it is, with its status and the page's title: "refused (HTTP 403, "403 Forbidden")", "server error (HTTP 502)".

### Added
- **What the two networks actually send this browser**, readable in the console: `__tweeksLaddBridge.stats.net`. For each network: the counts of files, "no file", verification pages and failures, and the last answer that wasn't a file (address, status, page title, first words).
- **The log page says how far the monitor has got with adsb.lol's archives** ("the monitor has 12 of the last 40 days from adsb.lol's archives (reading 2026-10-10)"), or that it runs an older version and needs **Update monitor**. `/status` now counts the archive days read (`archive.have`).

### Tests
- `unit_netfetch`:
  - pages mentioning "verify" or "challenge" that aren't verification pages;
  - the status and title in the reason;
  - the diagnostics handed to the page;
  - the footer notices in their own wrapping block.

## [B22.31.9] - 2026-10-22

### Fixed
- **Recent flights: FR24 now asks for the list at a new address.** The panel's "Recent <reg> flights" request moved from `api.flightradar24.com/common/v1/flight/list.json` to `www.flightradar24.com/common/v2/flight/list.json`, with the session's token. The script only recognised the old one, so it never saw the request and the list stayed "No flights available" for every aircraft. Both are now recognised, on any FR24 host and any version, with fetch and with XHR.
  - The token is blanked out of the request log kept for diagnosis (`stats.reqLog`, `stats.lastList`), since those are pasted into bug reports.
- **Recent flights now include today's earlier flights.** When an aircraft's log was already saved, today's trace was never read for the list. So the flight before the one on screen was missing, such as N73VR's night crossing New Haven → Luton before its departure from Luton. Today's trace is now always read for the list, and the list is sent again when it arrives.
- **Flight logs: the networks' answers are read for what they are.** adsb.lol now shows a proof-of-work verification page ("Verifying connection") to clients that ask too much, too fast, and Cloudflare shows one in front of airplanes.live. Those answers were failed requests at best, and gaps in the logs. The trace reader is rewritten in the browser and on the monitor:
  - **Each answer is told apart:**
    - the file;
    - no file (a day the network heard nothing of the aircraft);
    - a verification page, with a 403 or 200 status;
    - a refusal to slow down (waited out, twice);
    - a file cut short, or another aircraft's file;
    - a server error, or no answer (tried once more).

    Only the file and "no file" count as answers about the day. Nothing else is ever taken for a day without flights: those days are read again later, and the reason is kept.
  - **A verification page stops the asking.**
    - The browser stops asking that network for 10 minutes. Requests already waiting their turn aren't sent.
    - While a network hasn't answered well lately, one request goes first and the others wait for its answer.
    - The sources pop-over and the log page say so, with a link to open the site once (which clears it for the browser).
  - **Gentler on both networks.** The browser asks adsb.lol three files at a time, a quarter of a second apart (it was eight, 30 ms apart), and airplanes.live two at a time. The background takes one.
  - **One refusal no longer turns airplanes.live off.** A single 403 used to stop every airplanes.live request for 30 minutes, and every day asked in that time became a gap.
  - **Today's trace comes from both networks** for the aircraft being looked at: airplanes.live had N73VR's crossing when adsb.lol's file didn't come. The background asks adsb.lol alone.
- **Monitor: adsb.lol's days are read from its daily archives.** adsb.lol now shows servers its verification page, so every day the monitor asked for failed. adsb.lol publishes every day's traces on GitHub (`adsblol/globe_history_<year>`), one tar a day in parts of about 1.9 GB.
  - The monitor reads each finished day of the last `archiveDays` (40) as it downloads, never writing it to disk, and builds every blocked aircraft's day from it. It also builds every aircraft the archive flags LADD, adding it to the blocked list.
  - Real 21 Oct archive: 3.8 GB, 68,294 traces, 4,259 LADD aircraft, 4 minutes, 141 MB of memory.
  - A day's job waits for its archive, up to a day and a half after the day ends. Once the archive is in, nothing is asked of adsb.lol's site for that day.
  - Days built this way are marked as adsb.lol only, so a browser looking at the aircraft adds airplanes.live.
  - `/status` shows what each network answered (`nets`) and the archives read (`archive`).
- **Every saved flight log is deleted again and rebuilt with the new reader**, in the browser and on the monitor. The log version goes up to 7 on both, so a monitor not yet updated has its days ignored.

### Tests
- New `unit_netfetch` (browser), based on N73VR's real 21 Oct trace from adsb.lol's archive plus today's crossing to Luton. It covers:
  - every kind of answer;
  - a 429 waited out;
  - a verification page remembered: adsb.lol asked once in all, the background included, and said in the sources pop-over and on the log page;
  - a walled day built from airplanes.live and marked to read again;
  - days neither network answered never taken as days without flights;
  - both networks with no file: a day without flights;
  - the background never asking airplanes.live;
  - today's crossing read from airplanes.live;
  - "Recent N73VR flights" listing New Haven → Luton and Morristown → New Haven.
- New `unit_archive` (monitor):
  - a day's archive made as adsb.lol makes them, cut into two parts mid-file and read in chunks of every size;
  - the parts found, including a release published again (`-1`);
  - only blocked and LADD-flagged aircraft taken; a broken file counted;
  - learning rows written once; the day noted;
  - jobs once the archive is in asking nothing; before it is out, waiting for it;
  - an unpublished day retried after an hour;
  - adsb.lol's verification page pausing it for an hour and never making a day without flights.
- `unit_recentlist`: FR24's v2 address on the www host, with fetch, XHR and a relative address; a flight number's list left alone; the token never kept.

## [B22.31.8] - 2026-10-22

### Fixed
- **The deletion of every saved log could be skipped if the tab was closed during it.** 22.31.7 noted "done" in the browser before the deletion had run, so a tab closed half way left the old logs saved, and the next start took them for already deleted. It is now noted once the deletion has finished. A second tab opened in those first seconds may delete again, which loses only what was built in them.

### Tests
- `unit_recent` sets up its aircraft's logs only after the first-run deletion is done: it deleted the test's logs, and the test failed six times in eight.

## [B22.31.7] - 2026-10-22

### Fixed
- **Every saved flight log is deleted, once, and rebuilt from scratch**, in the browser and on the monitor. 22.31.6 made old logs unusable but left them saved until each aircraft's log was next loaded, so the log pages still showed what the old build had read.
  - **Browser:** on the first run of this version, the saved logs (IndexedDB), today's tracks and every aircraft's compact recent flights are deleted. What was learned (the self-learning tables), the airport boards and the aircraft's identity records are kept. Loading a log waits for the deletion, so nothing built meanwhile is deleted after it.
  - **Monitor:** on the first start of this version, the files of its `hist/` folder are deleted. What it learned (`learn/`, `learn-crowd/`), its tracks and its names are kept. `hist-reset.txt` in its store notes it, so it is not done again.
  - **When asked:** the LADD Unblock window has **Rebuild flight logs** under "This browser", and the owner's secret adds **Delete saved logs** for the monitor (`POST /admin/reset-logs`). Each takes a second click within 5 seconds, so nothing is deleted by a stray click.
- **Recent flights: FR24's requests are now kept for diagnosis.** On one FR24 the panel's list never reached the script's hook (`listAsked` never set), so the list could not be filled whatever the log held. The last sixty FR24 requests of the page are now kept in memory, readable in the console as `__tweeksLaddBridge.stats.reqLog`, so which request carries the list can be read straight off.

### Tests
- New `unit_logreset`: a real IndexedDB with an older build's logs, today's tracks, learned data, boards and an aircraft record. The first run deletes the logs and tracks and empties the compact recent flights, and keeps the rest of the record, the learned data and the boards. The reset is noted, so the next start keeps a log built since. The window's button asks on the first click and deletes on the second.
- `unit_monitor2`: the monitor's first start with an older (or no) reset note deletes `hist/` and keeps `learn/`; the next start keeps the logs built since; the owner's action deletes the files.

## [B22.31.6] - 2026-10-22

### Fixed
- **Panel photos: "Aircraft photo not available" for an aircraft JetPhotos has photos of** (HB-IGO: four on JetPhotos, two on its FR24 aircraft page). The lookup asks FR24's registration list first. For a blocked aircraft FR24 answers but holds the photos back, and that empty answer was taken for "JetPhotos has none"; JetPhotos itself was asked only when FR24's lookup failed outright. Now, when FR24's lookup has no photos:
  - FR24's own page of the aircraft is read next. Its header shows the airframe's JetPhotos photos, with their photo pages and credits, for blocked aircraft too.
  - Then JetPhotos itself, then Planespotters.
  - JetPhotos is asked once per registration for both the photos and the serial number; it was asked twice.
  - Every aircraft wrongly settled as having no photos is looked up again (photo pipeline version 10).
- **"Recent <reg> flights" said "No flights available" for a blocked aircraft whose log has flights.** FR24 draws that list once, from its first answer, and the page holds that answer nine seconds at most. The list was handed over only once every day of the log had been read from the networks, which takes longer than that for an aircraft whose log is not kept yet. It is now handed over the moment it has flights to list; the monitor's days come in one request. A list read slowly from the networks reaches the page within two seconds, where it never arrived before.
- **Flight logs: much more thorough, in the browser and on the monitor, and rebuilt from scratch.** HB-IGO's log jumped from 15 Jul to 17 Oct.
  - **Both networks for every day.** adsb.lol's file (the last 40 days) and airplanes.live's are merged, so a whole flight one network never heard is in the log. Before, airplanes.live was asked only when adsb.lol had no file, or a take-off or landing was missing. In the browser this applies when the aircraft is looked at; the background still asks adsb.lol only.
  - **A day is done only when every network asked has answered.** A network refusing or timing out is never taken for "no flights": the day is read again later, and the log page says how many days are not fully read yet and why.
  - **Each day records where it came from.** A day read from adsb.lol alone, or with one network refusing, is read again with both the next time the aircraft is looked at.
  - **The last three days are read again** if they were read before that day's files could be complete (six hours after it ended).
  - **The monitor reads every day from both networks**, and builds an aircraft's whole 220-day log when someone looks at it, not just the last 40 days. A day it built while one network refused is passed to browsers marked as partial. A day it heard the aircraft fly with no file anywhere stays unknown.
  - **Every log is discarded and rebuilt**, in the browser (log version 6) and on the monitor (once it is updated). Until a log is rebuilt, the panel's predictions keep using the aircraft's compact recent flights.

### Tests
- New `unit_photopage`: FR24's lookup holding the photos back, so they come from FR24's aircraft page (each with its own photo page and credit, large size). With none there either, JetPhotos itself. With photos in FR24's lookup, nothing else is asked.
- New `unit_recentfast`: networks taking 20 s a file, the monitor holding the aircraft's flights. The list reaches the page in under two seconds and the full list follows. 22.31.5's code never delivers it in time.
- `unit_histgap`: an older build's log is rebuilt from scratch, both networks. A day read from adsb.lol alone is read again with both once the aircraft is looked at. In the background, adsb.lol having no file is never taken for "no flights".
- `unit_monitor2`: adsb.lol and airplanes.live both asked for a day. With airplanes.live refusing, adsb.lol's flights are kept and the day is marked partial; when it answers, the day is complete. An older build's log is not used. The fill covers 220 days. `unit_monlive` and `unit_store` use the new day builder.

## [B22.31.5] - 2026-10-22

### Fixed
- **A map click closed the window only after FR24 had redrawn it: the window went, came back, then closed.** FR24 redraws the open window a quarter of a second after every map click, and 22.31.4 pressed the window's X only once it had been still for most of a second after the click. Its X is now pressed the moment the mouse is let go, before FR24 hears of the click, so the window closes once, as its X closes it, and FR24 has nothing open to redraw.
  - Should it come back anyway, it is closed again after a quarter of a second rather than most of one (four presses at most within eight seconds).
  - Playback's window is still closed a moment later, so a flight picked on its map leaves it open.

### Tests
- `unit_barlook`, on the test page built from the real FR24 recording: the window is gone within half a second of the click (its own closing fade) and is never drawn again. 22.31.4's code fails this: FR24 redraws the window and it closes only 1.6 s after the click.

## [B22.31.4] - 2026-10-22

### Fixed
- **A click on the map still did nothing to a bottom-bar window; it flashed and stayed open.** A recording on the real FR24 map showed two things. First, the flash is FR24's own: about a quarter of a second after a map click, FR24 draws the open window afresh (the old one removed, a new one added at the same moment). Second, this script pressed nothing at all. It decided a window was open from the bar's buttons, and only when exactly one of them looked unlike the rest. On FR24 that never held, so no window was ever found open. Now:
  - A window counts as open when it is on the page as FR24 draws its windows: a header with the title in the middle, and a button holding only an X icon at its right.
  - The bar's buttons are no longer looked at for this. A bar's own labels are never taken for a window's title, even for a bar this script didn't put its button on.

### Tests
- `unit_barlook` has a test page with FR24's real title bar, the window drawn afresh a quarter of a second after the click, and a bar whose buttons' looks tell nothing. Filters, Weather, Settings and LADD Unblock are each put away by their X; a drag of the map or a click in the window leaves them open. 22.31.3's code leaves Filters open there and presses nothing, as on the real map.

## [B22.31.3] - 2026-10-22

### Fixed
- **A click on the map put a bottom-bar window away and it came straight back.** FR24 answers every click on its map by trying to select a flight; its aircraft layer asks for one that is not there ("Flight not found!" in the console, then "Missing parameters: flightId"). Selecting a flight puts the open window away, and the failed try brings it back a moment later. With LADD Unblock open, what came back was FR24's own Widgets window, which is why Widgets appeared when LADD Unblock closed. 22.31.2 looked at the window 0.6 s after the click, found FR24 had already put it away, did nothing, and FR24 then brought it back; spamming the map hid the gap.
  - The window is now watched for eight seconds from the click. When it is open and not coming in or going out for most of a second, its own X is pressed (three times at most). Never a bar button.
  - For LADD Unblock, FR24's Widgets window is watched and put away too.
  - Watching stops as soon as a bar button is pressed after the click, so the person's own choice is never undone. In playback, nothing is pressed once a flight is picked.
  - After FR24 puts LADD Unblock's window away and brings it back, the script keeps the window's title, so it can be closed by its X again.

### Tests
- `unit_barlook` has a mode that behaves like FR24's real map: the window goes away at once and comes back 0.9 s later. For each window of the bar, and LADD Unblock, it must end away and stay away. A bar button pressed just after the click is left alone. 22.31.2's code fails this: the window comes back and stays, and FR24's Widgets appears in LADD Unblock's place.

## [B22.31.2] - 2026-10-22

### Fixed
- **A click on the map closed a bottom-bar window and opened it again, over and over, and could open Widgets from another window.** FR24 puts its window away itself on a map click. 22.31.0 then pressed the window's bar button, which opened it again. 22.31.1 pressed the window's X, but when it didn't recognise FR24's X it still pressed the bar button, or any picture-only button it found level with the title, even outside the window (one opened Widgets).
  - A map click no longer presses any bar button.
  - The window and its button are watched from the moment the map is pressed. If FR24 puts the window away, or redraws it or its button, it is left to FR24.
  - Only a window FR24 leaves exactly as it was is closed, by its own X. The X is looked for only in the window's title band, as a button or as a picture with a click on it.
  - If no X is found there, nothing is pressed.
- **Photos: a thin stock picture first, the carousel later.** The panel drew our photos over FR24's picture only after a second and a half, and FR24's thin stock picture or sideview showed until then.
  - Photos already known are drawn the moment the panel opens.
  - While they are still being looked up (the monitor's cache, JetPhotos, Planespotters), an empty frame of FR24's photo size shows instead of the thin picture.
  - FR24's own stock picture is shown only once the lookup has found none (or after 10 seconds without an answer).
- **An FR24 tab already open did not see a new version for up to half an hour.** 22.31.0 still said "up to date" after 22.31.1 was merged: the tab had last asked GitHub before the merge, and asked again only every 30 minutes (GitHub's copy can also be up to 5 minutes old). It now also asks on coming back to the FR24 tab, when its last answer is over two minutes old, and every 10 minutes otherwise. Opening FR24 still asks at once.

### Tests
- `unit_barlook`, on an FR24 that puts its window away itself on a map click and draws its button at rest a while after. Its X is tried as a button, a picture, and one that opens what it closes, with a picture-only button of the page beside the windows that opens Widgets. Three windows and LADD Unblock are each put away and nothing opens again; 22.31.1's code reopened them and opened Widgets. On an FR24 that leaves the window open, its X is pressed; with a close button it can't recognise, nothing is pressed.
- `unit_panelphoto`: photos known as the panel opens are drawn at once and FR24's slideshow takes over. While they are looked up, an empty frame at FR24's photo size shows, never the fallback, then the photos. Looked up with none found, FR24's fallback shows.
- `unit_hello`: a version merged while FR24 is open. Coming back to the tab within two minutes of the last answer doesn't ask again; later, it does and the update banner comes up.

## [B22.31.1] - 2026-10-22

### Fixed
- **A click on the map put a bottom-bar window away and opened it again at once.** It was put away by pressing its bar button a moment after the click. FR24 was already putting it away itself and draws the button at rest only a while after, so that press opened it again. The click now presses the window's own X, which only ever closes, and does nothing to a window FR24 is already putting away. Should it come back a moment later with nothing pressed on the bar, its X is pressed once more. This applies to LADD Unblock and to FR24's Settings, Weather, Filters, Widgets and now Playback. Playback is left open when the click picks a flight on its map.
- **The LADD Unblock icon no longer thickens under the mouse.** It takes FR24's hover colour only. Selected, it is drawn at the width it used to have under the mouse (2.3, from 1.5 at rest), in FR24's open yellow, whether or not the mouse is over it.
- **Flight logs still had gaps in the last 40 days.** TC-ACN's London to Istanbul of 13 September and Larnaca to Istanbul of 26 September are on airplanes.live but were missing from its log, and N1876T's log had nothing between 15 October and 10 September. The log page takes the days the monitor already has, and the monitor called a day "no flights" when adsb.lol had no file of it, or when it watched the aircraft all day and didn't hear it fly. adsb.lol can miss what airplanes.live hears, so those days were wrong, and the log page took them at once (which is why it loaded instantly with the same holes). The browser now takes only the days the monitor has flights for. Days without flights are read in the browser from both networks, and logs that took them from the monitor have those days read again. The monitor also builds those days itself when someone looks at the aircraft.
- **The "Recent flights" list in the panel said "No flights available"** with the aircraft's flights in its log (N1876T). The list was filled only when FR24's answer came in its usual shape with too few flights. It is now filled whatever FR24 answers: no list at all, an error, or something that isn't JSON. FR24's own lists of ordinary aircraft are left alone. It is also filled when FR24 asks with XHR rather than fetch, without making FR24's own list wait. The last request is noted for diagnosis: `__tweeksLaddBridge.stats.lastList` in the page's console.

### Tests
- `unit_barlook`: an FR24 that puts its window away itself on the map's click and draws its button at rest a while after. Weather and LADD Unblock stay away; the old way opened both again. Playback is put away by its X, and left open when a flight is picked. Under the mouse the icon keeps its line width; open, it is 2.3.
- New `unit_recentlist`: FR24's usual empty answer, no list, a refusal, a page that isn't JSON, and FR24's own list of an ordinary aircraft, over both fetch and XHR.
- `unit_histgap`: the monitor's days with a flight taken as they are, its days "without flights" read from both networks, and a log kept by 22.31.0 read again.

## [B22.31.0] - 2026-10-22

### Added
- **The monitor builds the logs of LADD aircraft and shares them.** When anyone looks at a blocked aircraft (its panel, its "Recent flights" list or its log page), the monitor builds any of its last 40 days it doesn't have yet. From then on every browser gets them at once from the monitor.
- **Blocked aircraft's pictures are shared through the monitor.** Pictures a browser finds are sent to the monitor with its regular report, and every other browser gets them at once instead of looking them up again. Only addresses on JetPhotos' and Planespotters' own sites are accepted, three per aircraft.

### Fixed
- **Flight logs had a hole covering the last 40 days.** N527P's log jumped from 10 September to 21 October, though airplanes.live has all its flights. Every day adsb.lol had no file for was recorded as a day without flights and never read again, and the last 40 days are the ones read from adsb.lol. A day is now recorded as having no flights only when airplanes.live has no file for it either. Logs saved by earlier versions have those days read again, and the monitor's saved days are re-checked the same way.
- **The "Recent flights" list in the panel was empty.** It is built from the last 21 days, which were the empty ones. It now loads like the log page does when you open it, and it also works for aircraft FR24 shows with no history of their own, such as military and N/A flights (FAMUS62, 06-6165).
- **A blocked aircraft's panel showed FR24's stock picture of its type instead of its photos.** N50JE showed a generic Gulfstream credited to Flightradar24, while JetPhotos has pictures of it. That stock picture was taken for FR24's own photo of the aircraft. It is now never treated as a photo of the aircraft, never saved, and the aircraft's JetPhotos pictures are shown in its place. Aircraft saved with it by earlier versions are looked up again.
- **airplanes.live playback links now open the flight's whole day, with every other day reachable.** Before, stepping to another day often showed nothing until you searched for the aircraft again. airplanes.live keeps a link's start and end times for every day you move to, so the other days only showed those hours. Links now open the flight's day and nothing else; the flight is one of that day's legs.
- **FR24's Most tracked list also gets predicted destinations when FR24 asks for the list with fetch**, not only with XHR.
- **The update banner appears the moment FR24 opens on an out-of-date version.** It only came up once the LADD Unblock window was opened. The newest version is now checked as FR24 opens, and the last answer is kept so the banner shows at once. It was also hidden while any of FR24's map widgets were up, because they count as dialogs; it now hides only for real pop-ups.
- **The update page downloads the right zip, and has been redesigned to match the project's GitHub page.** The download link pointed at GitHub's "latest release", which lags behind and could hand back the version you already had. The page now downloads the exact version on offer and names the file for it. It also lists what's new since your version, and in Brave it explains how to turn on one-click updates.
- **A blocked flight opened before FR24 had drawn its panel no longer loses its strip.** If the script looked at the page in the moment between the flight being opened and its panel appearing, it found no panel and forgot which flight was open, so the strip was never drawn unless the flight was also in the page address. A flight opened in the last 3 seconds is now kept while its panel is being drawn.
- **The LADD Unblock icon now gets clearly thicker on hover and when open**, and the dot drawn on it when an update was out has been removed. The update banner says so instead.

### Tests
- New `unit_histgap`: with no adsb.lol files, a looked-at log gets its flights from airplanes.live and both networks' "no file" counts as no flights. A background load records no day as empty and doesn't ask again at once. Logs saved by older versions are read again.
- New `unit_photocache`: the monitor's picture store (sites accepted, stock pictures dropped, a browser's budget, kept on disk); the browser takes the monitor's pictures with no lookup, and sends pictures it finds.
- `unit_monitor2`: days asked for to fill a log, airplanes.live refusing, old saved "no flights" days, `/hist` queueing the missing days, and `/report` with `/photos`. `unit_flightmsg`: FR24's stock picture dropped from a blocked aircraft's panel. `unit_mosttracked`: Most tracked over fetch. `unit_selfupdate`: the by-hand download and what's new. `unit_barlook`: the icon on an FR24 whose icons don't thicken. `unit_pbbuttons` / `unit_pbnative`: day-only playback links.

## [B22.30.3] - 2026-10-21

### Added
- **FR24's Most tracked flights list shows predicted destinations.** A flight that FR24 lists with no destination now shows the one worked out here, as it would on the flight's panel and the airport boards. For example, AF1 out of Andrews showed "ADW – N/A" and now shows GSP. A flight not yet worked out is worked out from FR24's own track of it, fetched in the background, wherever it is in the world, and appears the next time FR24 refreshes the list. FR24's own destinations are left as they are.
- **Route searches list the flights worked out on that route.** Searching for a route such as "LPL-EIS" (or "EGGP-TUPJ" in ICAO codes) lists every flight in the air on it, as FR24 lists its own: blocked aircraft such as M-PORT, and flights FR24 shows without a destination. Each comes with its flight card and dropdown, and its callsign follows it in the list, linking to its flight-number page (MPORT). This also works when FR24's search returns nothing for the route.
- **FR24's own search results get the predicted destination** of a flight FR24 has none for, in the result and its route line.

### Fixed
- **A click on the map closes the bottom bar's open window, as its X does.** This covers LADD Unblock and FR24's own Settings, Weather, Filters and Widgets windows. Dragging the map, clicking inside the window, and FR24's Playback are left alone.
- **The LADD Unblock icon changes like FR24's other bar icons.** It gets thicker and changes colour on hover, and thicker and yellow when open. The thickness and colours are read from FR24's own buttons in each state; the icon used to stay the same throughout.
- **The LADD Unblock window's switches slide across when turned**, as FR24's do, using the speed and easing of FR24's own switches when they can be read. The window used to be redrawn on every change, so a switch only appeared in its new position. The window now changes only what differs, which also keeps text typed into its fields.
- **The tooltip with the reasons for a predicted destination stays up while you read it.** The aircraft panel's strip was redrawn every time it was updated, several times a second, which closed the tooltip. Only what changed is updated now, and the tooltip's text updates once the mouse leaves.

### Tests
- New `unit_barlook` (real Chromium, on the Vue page made like FR24's, with Google's map under it): a map click closes FR24's window and LADD Unblock's, but not after a drag, a click in the window, or with playback open. A switch slides part-way across on each frame and stays the same element. The icon at rest, on hover and open matches FR24's icons. A tooltip being read stays up.
- New `unit_mosttracked` (the built userscript in jsdom, both halves): Most tracked (Feed/TopFlights and JSON) is filled, FR24's own destinations are kept, and unworked flights are requested and then worked out from FR24's track. Route searches are tested in IATA and ICAO codes, with FR24 failing, and are not listed after landing or for another route. FR24's own search row gets the destination.

## [B22.30.2] - 2026-10-17

### Fixed
- **A flight that came down in a hole in coverage and flew on is two flights, not one from where the first began.** N6012C (a Gulfstream G600) was heard at cruise over central Asia, not heard for hours, and heard again over the Black Sea: it had landed at Baku and flown on, and the panel said it took off from Hanoi, 8,000 km back. A hole at cruise is now a stop when the ground across it, at the slower of the aircraft's two speeds either side, leaves three quarters of an hour and a quarter more time than the flight needed (flying straight through leaves a few minutes: none of the holes in over 300,000 real trace points changes), or when the aircraft is found climbing from 8,000 ft or more below where it was lost, or was lost going down at 8,000 ft or more below where it is found. The aircraft's log no longer joins the flights either side of such a hole.
- **The flight in progress begins after that hole**, in the userscript and in the monitor. FR24 keeps one flight id through a stop, and its trail, with the ADS-B in front of it, held the flight before; the track is now cut at the last take-off or hole it came down in, as the log's flights are. The departure is then the field that fits both ends of the hole, said to be "out of ADS-B coverage", or none: never the take-off of the flight before.
- **A browser's own answer stands over another browser's.** "Worked out by another browser" took the place of the destination this browser had worked out itself, with the aircraft's log or its take-off seen, whenever the other put its odds 10 points higher; and what this browser had worked out was not sent to the monitor. A browser that has the aircraft's log, or saw its take-off on the ground, now keeps its own answer whatever odds the other put on its own; another's fills a panel that has no destination, or has neither of those and a destination 10 points less sure, and a destination confirmed in another browser still stands. Its own answer goes to the monitor to be kept and handed to the others.
- **The departure of the flight before is dropped wherever it is kept**: by the browser for the flight id, in the route another browser sent (the departure that came with a wrong destination), and on the monitor in its own answer and in the route it hands out.
- **The odds were worked out for the wrong flight.** With the departure of the flight before, the distance flown, the line flown and the range left were those of a flight from Hanoi, so the destinations it weighed lay along that line and none stood out. They are now worked out for the flight it is on. A jet still thousands of kilometres out, on a line a dozen airports share (across the Atlantic to the US East Coast), keeps near-equal odds for them: that is what is known until it is nearer.

### Tests
- New `unit_n6012c`: the hole rules (a stop, a hole flown straight through, climbing out and going down), with over 300,000 real trace points checked to keep their flights whole; the flight in progress cut at the hole in the userscript and the monitor; the built userscript on N6012C as FR24 and adsb.lol could have given it (FR24's first point on the ground at Baku, climbing, at 26,400 ft, none; one flight id from Hanoi; today's trace only), its log, its own route standing over another's and being sent to the monitor, and the departures of the flight before dropped from the browser's record, the shared route and the monitor's rows.

## [B22.30.1] - 2026-10-16

### Fixed
- **Playback on a blocked flight opens its track on airplanes.live again**, in a new tab - from the flight cards on airport boards, the aircraft panel (its Playback button and the one in More), search results and the rows of the panel's recent flights - not FR24's map playback, which 22.30.0 used by mistake. The track runs from five minutes before take-off to five minutes after landing (or until now). FR24's own playback is opened only by the Playback button on the bottom bar, and every flight FR24 knows keeps FR24's Playback.
- **The LADD Unblock button is on the bottom bar from the first frame the bar is drawn**, instead of up to a second after, when it could be seen appearing. It is put there in the same turn FR24 draws the bar, before the browser paints it.
- **The LADD Unblock button changes size with FR24's other bar buttons.** FR24 draws the bar's buttons small while its playback is open and larger when it is put away; the button was made once and stayed as it was (small beside large buttons once the playback was closed). It is now made again the same way as theirs whenever theirs change.

### Tests
- `unit_native` checks, in every layout of the mock page, that the button is on the bar in the first frame of a bar built late and drawn with FR24's buttons in no frame apart while the playback opens and closes; `unit_pbbuttons`, `unit_pbnative` and `e2e` check the airplanes.live address.

## [B22.30.0] - 2026-10-16

### Fixed
- **A predicted destination has to fit the way the aircraft is flying.** An airport far behind or off to the side of a steady, level aircraft that isn't getting closer to it is marked down hard, so the past record of an airframe no longer wins over where it is heading (SE-RLZ shown going to Angelholm while flying towards Warsaw). Aircraft turning, climbing out, near an airport or squawking an emergency are not judged this way, nor are helicopters, light aircraft or military flights other than business jets.
- **A destination worked out by another browser or the monitor is checked again on every update.** It is dropped once the aircraft flies away from it, or, unless it was confirmed, when its arrival time has passed by 15 minutes (more on long flights) and the aircraft is still in the air far from it. A single position never drops one on its own (TC-AKB stuck on "Le Bourget 74%" while descending south near Turin). The monitor drops such destinations at once too, and `/status` counts them (`destsDropped`).
- **No arrival time in the past is shown**, and the route of the flight shown keeps updating while its log is loading.
- **Playback on a blocked flight plays it in FR24's own map playback**, in the same tab: from the flight cards on airport boards, the aircraft panel's Playback button and search results. It starts 3 minutes before take-off over the departure airfield (or 10 minutes before landing, or a few minutes ago at its position), with the flight selected on the map. Middle-click or Ctrl/Cmd-click opens it in a new tab. Other flights keep FR24's own playback.
- **The bottom bar's Playback button opens FR24's playback window again**, as it does without the extension.
- **A blocked aircraft's picture is FR24's full size with one photo credit**, instead of a short strip (JNY5, T7OKS). FR24's own picture elements are no longer changed; the extension shows its own picture in their place until FR24 has one.
- **No airline logo on a private flight.** An airport's boards guessed a flight's airline from other flights in its schedule, which put Jet2's logo on Gulfstream N358V arriving at East Midlands. The airline is now taken only from the same flight number, and boards saved with the wrong logo are cleaned.

### Tests
- New: `unit_heading` (destinations off the aircraft's track), `unit_pbbuttons` and `unit_pbnative` (Playback buttons, the last in Chromium on a Vue page), `unit_logos` and `unit_panelphoto` (the picture in FR24's panel, in Chromium).

## [B22.29.0] - 2026-10-16

### Added
- **Update is one click for the extension (Chrome, Edge), with nothing to download or unzip by hand.** Update opens the extension's own update page next to Flightradar24. It downloads the new version's files from this repository's release, checks each against the SHA-256 the release lists (`files.json`), writes them over the old ones and deletes the old version's files the new one no longer has, touching nothing else in the folder. It then says it's done and offers **Refresh page**, which restarts the extension and loads Flightradar24 again with the new version. The first time, Chrome asks you to choose the extension's folder and allow it to be edited; it never lets an extension write files without that. Browsers that don't allow it (Brave) get the zip as before.
- **A banner at the top of Flightradar24's map when a newer version is out**, with Update and Later, so it's seen without opening the LADD Unblock window. It says when this update is required, and shows the monitor owner's notice when there is one.
- **An anonymous count of installs.** Each install says hello to the monitor at most every 12 hours with a random id and the version, install type, browser and system by name, and nothing else (see [PRIVACY.md](PRIVACY.md#counting-installs)). The monitor counts one person per network, so one person's browsers are not counted twice, and keeps no IP address with the count. The switch "Count this install (anonymous)" in the LADD Unblock window turns it off. The README shows the count as a badge, from the monitor's `/badge`.
- **The monitor's dashboard is an admin panel** with five pages:
  - Overview: health, versions, disk space, Update monitor and Restart.
  - Users: people and installs, active per day, versions, browsers and systems.
  - Traffic.
  - Logs.
  - Options: whether the monitor is public, its rate limit, counting installs, the notice shown on every map, and the lowest version still supported.
- Tests: `unit_selfupdate` runs the whole update in Chromium, from the banner to the new version running. `unit_installs` and `unit_dash` cover the monitor's count and admin panel.

## [B22.28.9] - 2026-10-15

### Fixed
- **The bottom of the LADD Unblock window is no longer cut off once it has finished opening.** The window was held above the bottom bar's top edge, a few moments after it opened, although FR24's windows reach lower, beside the bar (which is in the middle). It now ends where FR24's own windows end, such as Settings and Weather.

## [B22.28.8] - 2026-10-15

### Fixed
- **The LADD Unblock window no longer turns into FR24's Widgets list by itself.** When FR24 redrew its window while LADD Unblock was open (its data refreshing), the new window came up as plain Widgets and LADD Unblock vanished without being closed. The redrawn window is now given the title and content as it comes in, so the window stays, with FR24's own movement for the swap. Pressing another button, a flight, Widgets or the close button still puts it away.

## [B22.28.7] - 2026-10-15

### Fixed
- **The LADD Unblock window's colours are FR24's again.** In FR24's own window its body was dark, the grey of the title bar, so the dark words on it could not be seen. It now has the light grey body of FR24's other windows (Weather, Filters) under the dark text.

## [B22.28.6] - 2026-10-15

### Changed
- **LADD Unblock now opens in FR24's own window, like every other option on the bar.** Pressing it opens FR24's Widgets window under the name "LADD Unblock", with the script's switches in it: so it is FR24's size, title bar, text and movement at any zoom, whatever window was open drops back with FR24's own animation, and only LADD Unblock is lit on the bar. Opening a flight, an airport or another option closes it the way FR24 closes its own, and pressing Widgets brings Widgets back. If FR24's window is ever not found, a copy of it is used instead.
- Tests: `unit_native` runs the window in Chromium on a Vue 3 page built like FR24's (`test/fixtures/fr24mock.html`), in seven layouts, frame by frame, in CI.

### Fixed
- **Playback on a LADD flight opens its airplanes.live track from every airport board and from search.** N600EB's departure from LaGuardia on Tuesday opened the aircraft's FR24 page: only today's rows of a flight still flying were known. Rows kept from earlier days, the flight or the aircraft found in the search, and a middle-click now open the track, from take-off to landing. Other flights keep FR24's playback.
- **The empty bar between "Disruptions" and "Airport statistics" on airport panels is gone.** It was the box the latest events sat in, still counted as showing something because of an empty box FR24 keeps beside them. Any box in that list with nothing in it to see is hidden before it is drawn, and comes back when FR24 puts something in it.
- **FR24's Bookmarks widget is switched off in FR24's own Widgets list**, so FR24 no longer puts it on the map at all; anywhere it would still be put in, it is hidden before the page is drawn, never for a moment.

## [B22.28.5] - 2026-10-15

### Changed
- **The LADD Unblock window's text is now as large as FR24's own, and its title bar matches theirs.** The text, which was about three quarters of the size of the bottom bar's, is now the same size; the grey title bar has FR24's lettering and a larger, thinner close button.
- **A "Text size" option in the window** (S, M, L, XL), kept between visits.
- **It takes the place of FR24's panels instead of lying over them.** While the window is open, the widget panels FR24 always shows on the map go away, and opening it closes any other bottom-bar window that is open (Settings, Weather, Filters, Widgets). Closing it brings the widget panels back.

### Removed
- **FR24's Bookmarks widget, completely:** its panel on the map and its entry in the Widgets window.
- **The empty space left under "Disruptions" on every airport's panel.** It comes back by itself if there is ever something in it.

## [B22.28.4] - 2026-10-15

### Fixed
- **A LADD aircraft's slideshow no longer opens on a short picture with "© name - JetPhotos" burnt into its bottom.** JVW739 (OE-GAB) showed it on first click. When FR24 has its own pictures of a blocked airframe, it sends them in the panel's first answer, and they were passed on as FR24 sent them, in JetPhotos' credit-bar size. They are now given to the slideshow the same way the script's own pictures are: the clean large picture, drawn like every other slide. As a second guard, any JetPhotos picture in its credit-bar size that reaches the page by any other route is switched to the clean size as it is drawn.

## [B22.28.3] - 2026-10-15

### Fixed
- **One row for a flight that was planned again, and its card filled in.** Liverpool's departures showed Cranwell FTU's CWL52 to Glasgow twice: FR24's own row at 15:30 (estimated 15:40) with an empty card - airline N/A, aircraft N/A - and the schedule's at 16:15 (16:25) with a filled card. The two were exactly 45 minutes apart, and a flight counted as the same one only when its times were *less than* 45 minutes apart. Now the same callsign to the same airport within two hours is one row (FR24's own), when the flight has not been flown yet; two flights already flown 45 minutes apart (circuits, shuttles) are still two. The kept row's operator and aircraft go into the card FR24 leaves empty - and a card is filled from what is kept of a flight even when its aircraft is not known.
- **The wrong airline's logo on a row.** That second row carried Ryanair's logo on Cranwell FTU's flight. An airline id is now used only where it is the airline the row names; where the two disagree the name stands, with the logo FR24 lists under it, or none.
- **Place names without their county.** "Rotherham, South Yorkshire" (OurAirports' name for the town by Wentworth Private Airstrip, which was on a board row as "Rotherham, S...") is now Rotherham, and "Private site near Rotherham, South Yorkshire" is "Private site near Rotherham". A place is the part before its first comma, on boards, in panels, in playback and in search: landing places, airfields, heliports, owners' towns. Two different places that would read the same - "Newport, Wales" and "Newport, Isle of Wight" - keep their whole names. Landing places kept by an older version are cut when shown.

### Changed
- `ENGINE.placeShort` (and `ENGINE.placeLabels` for a list) is the one cut for place names; the page half has the same three lines and `test/unit_places.cjs` checks they agree.
- Tests: `unit_dupes`, `unit_places`.

## [B22.28.2] - 2026-10-15

### Changed
- **The LADD Unblock window now copies FR24's own windows instead of guessing at them.** It is the width of Widgets and sits where Widgets does, its title bar is as tall as FR24's on screen (so its text and switches are the same size as theirs, whatever zoom FR24's page uses), and it opens and closes with the same movement as FR24's windows. It learns all of this by watching the first FR24 window you open from the bottom bar, and keeps it. Before then, it uses the size of Widgets as it appears in a screenshot and simply appears.
- Its section titles, dividers, corners and switches are drawn in Widgets' colours and sizes.

## [B22.28.1] - 2026-10-15

### Fixed
- **A flight FR24 has no destination for, in map playback, gets one where FR24's own track ended.** CAPTR33, a Hawk out of Leeming on 15 Oct, was heard only by multilateration and lost out over the Irish Sea, so its public track had no landing and the panel said "QKG → N/A". Where the public track has no end, FR24's own track of the flight (its free playback) is read at the same time, and an end of it down at a field (low and slow, within 7 km of an airport or 2 km of a strip; a landing site for a helicopter or light aircraft) is the destination or origin. It goes into FR24's panel answer, which now waits for the route as well as the track (1.5 s at most). One that comes after FR24 has drawn the panel is written into its own "N/A" boxes, with the city under the code.
- **Playback panels the page never identified are filled from the panel itself.** When the page's message about a flight's aircraft did not arrive, nothing was filled in: no route, the serial number and squawk padlocked, the age "N/A". The ICAO address on the panel is now used once it is the new flight's (not the one before, still on screen for a moment).
- **The serial number, age, country and squawk in playback are filled where FR24 shows "N/A" as well as where it shows a padlock.** The squawk comes from the flight's track at the moment shown. Everything written for one flight is taken out again when another is opened.
- **"Private Site" is shown in the playback header of an aircraft's page.** G-FRGP's row read Liverpool → Private Site, but the header of its playback said "To: -". FR24 builds that panel when Play is pressed and fills it from its own request, after the page's checks had run. The header's "-" ends are now checked as the playback runs, and are read from the row itself when needed.
- **A LADD aircraft's pictures in playback come in about a second instead of tens of seconds.** They were asked for only after the register lookups had finished, and then at the back of the queue. They are now asked for the moment the flight is opened or named, at the front of the queue, in parallel with the registers. FR24's panel answer waits for them (2.5 s at most), and pictures that come later are put into the slideshow. Blocked aircraft named on the playback map have theirs fetched in the background (40 at most), so the one clicked usually has them already.

## [B22.28.0] - 2026-10-15

### Added
- **The LADD Unblock window says when this version is out of date.** A small amber dot appears on the bottom bar's LADD Unblock button when a newer version is out, and the window's **Updates** says so in a line of its own. The newest version is looked up a little after FR24 opens and every 6 hours.
- **A short "what's new" note after an update.** The first time the window is opened after an update, a small note at its top gives the new version's main changes, with a link to all of them. It stays until it is dismissed with its ✕. Until the window is opened, the button has a small blue dot.
- **The monitor's own figures in the window.** A new **Monitor** section shows its version (and whether it is behind), how long it has been running, the live list and how old the LADD list is, blocked aircraft and flights kept, FR24's scan and how many of its flights are named, flights waiting to be named, lookups served to browsers, owners known, its queues, its errors and any hosts it is leaving alone. With the owner's secret it also shows its memory, load, requests a minute and browsers. These come from the monitor only, every 20 seconds while the window is open; the data services are not asked anything more.
- **Controls for the monitor, with the owner's secret.** **Update monitor** does what `deploy.sh` does on the server: the newest version from GitHub, restarted, checked, and put back if it does not answer. **Restart** saves everything and starts it again. **Log** shows its latest log lines and how the last update went. Each button needs a second click to act. The monitor needs updating once on the server (`bash ~/fr24-ladd/monitor/deploy.sh`) for these to appear.
- **This browser's own figures:** flights identified, routes worked out, flights the monitor named, blocked aircraft live, and requests answered and failed since FR24 was opened. Each data source under **Data sources** also counts its answers and failures.

### Monitor
- `POST /admin/update`, `POST /admin/restart` and `GET /admin/log`, only with the secret (never on a monitor without one). `/status` and `/stats` give the monitor's version and commit.

## [B22.27.2] - 2026-10-15

### Changed
- **The Firefox add-on's id is now `ladd-unblocker@finlayc1.github.io`.** Firefox Add-ons would not take the old id (`fr24-ladd-unblocker@finlayc1.github.io`) for a new listing ("Duplicate add-on ID found"), because the self-distributed upload of 22.27.0 holds it. With a new id the Firefox build goes on as a new, listed add-on. Nothing else changes, and Chrome and Edge are not affected.

## [B22.27.1] - 2026-10-15

### Changed
- The same as 22.27.0, under a new version number, so the Firefox build can go on Firefox Add-ons as a listed add-on (the site takes each version number only once, and 22.27.0 went up as a self-distributed one).

## [B22.27.0] - 2026-10-15

### Added
- **A Firefox build of the extension, ready for Firefox Add-ons.** The extension zip failed addons.mozilla.org's check with three errors: its background was a service worker only (Firefox runs a background script instead), it had no add-on id, and its script, at 8 MB, was too large for the check to read. Each release now also has `fr24-ladd-unblocker-firefox.zip`, which passes Mozilla's own check (addons-linter) with no errors:
  - its background is `background.js` as a background script;
  - its add-on id is `fr24-ladd-unblocker@finlayc1.github.io`, and it says what it sends (what FR24's page shows, to the shared monitor, as set out in PRIVACY.md);
  - it needs Firefox 140 or later, on the desktop.
- In Firefox, the LADD Unblock window's **Updates** shows "Firefox add-on": Firefox updates it from Firefox Add-ons by itself, so **Update** downloads nothing.

### Changed
- **The extension's learned tables are in files of their own** (`data-1.js` and so on, beside `content.js`), each well under the 5 MB Firefox's check reads; `content.js` is now about 1 MB. The Chrome and Edge extension works as before. To update an unpacked one, unzip the new zip over the old folder as usual (the new files are added) and click **Reload extension**.

## [B22.26.1] - 2026-10-15

### Fixed
- **Made-up flights on the airport boards: both ends are checked now, for every jet FR24 shows itself.**
  - Biggin Hill's departures were full of easyJets, a China Southern 787, a Norwegian, an Iberia Express and BA CityFlyers "departed Biggin Hill -> Gatwick". These were Gatwick's arrivals, heard for the first time at a few thousand feet over Biggin Hill on the way in. A board that is opened has the monitor listen around that airport, so jets passing low over it are first or last heard there. 22.25.1 checked only the far end of a flight, and these did land at Gatwick, so they got through.
  - Luton's departures had rows showing a callsign only, going to "N/A", next to FR24's own: NetJets, VistaJet, Wizz, Wizz Malta, and jets flying under their registration. Business jets "to Stansted" and "to Biggin Hill" came from legs first heard over Luton.
  - Now a row the script makes of an aircraft that is not blocked (a flight FR24 shows itself) is kept only when both its ends were seen. An airliner's take-off and landing must both be seen on the ground. A business jet's or turboprop's ends may also be seen low, under 3,000 ft within 15 km of the field, but not as a landing guessed inside a hole in coverage. A row with an end unknown ("N/A") goes too, followed live or not, because FR24's own row says the same. A registration's real return to the field it left, seen at both ends, stays.
  - A light aircraft or glider, blocked or not, is on an airport's board only when it was seen there, on the ground or low beside the field. G-RDGE, a glider out of Chester, was "departed Liverpool": it was first heard soaring 25 km away.
  - Rows already kept are removed when a board is opened, or when the monitor or an aircraft's log sends them again.
- **FR24's own row of a flight and the script's row of it, side by side.** On Liverpool's arrivals, U281 from Belfast showed "Scheduled 14:40, A320", with EZY89VK (the A319 G-EZBX) landed from Belfast at 14:42 beside it. FR24's flight-number list was read before the flight flew, so its row had no callsign to match. The two are now one row when the airline, the other airport and the time (within 45 minutes) agree. That row is FR24's own, with what was seen added: landed at 14:42, the A319 that flew it, its callsign.
- **The wrong airline logo on a row.** G-NBCA, a PC-12 flying as GNBCA, showed easyJet's logo on Liverpool's arrivals. A row's operator came from the last callsign the aircraft's record had, not from the flight's own callsign. It now comes from the flight's own callsign, and an airline's from its callsign as before.
- **A glider shown as a "Business jet"** with no type when its type code was not known. A glider is now shown as FR24 shows one, as type GLID in the glider category, going by its model (DG-1000S, ASK 21, Discus and so on).

## [B22.26.0] - 2026-10-15

### Added
- **LADD Unblock on FR24's bottom bar.** A new button after Playback, with its own icon (an aircraft with an open padlock), opens a window drawn like FR24's own Widgets and Weather windows. It holds every setting in one place:
  - **Enable LADD Unblock**, to switch the whole thing off and leave FR24 as it is. The button and window stay so it can be switched back on. Applies after a reload.
  - A switch for each feature: the aircraft panel details (the strip under the photo), airport boards, search, aircraft and flight pages, take-off and landing alerts, and hiding ads and upgrade prompts. Each takes effect at once except where it says otherwise.
  - **Updates**: the version installed and the latest one. For the userscript, **Update** opens the new file and your userscript manager offers to update. An unpacked extension cannot replace its own files, so **Update** downloads the new zip; unzip it over the old folder and click **Reload extension**, which loads it again and reloads FR24.
  - **Data sources**: which feeds are answering, the monitor, and the ADS-B Exchange and FAA NOTAM keys. These used to be behind **sources** on the strip, which is gone; the version number on the strip now opens this window.
- The button is found by the bar's labels and copies one of FR24's own buttons, so it takes the bar's look. If FR24 draws the bar again, the button is put back. The window takes the place and width of FR24's own windows once one of them has been opened.
- The userscript names its update address (`@updateURL`, `@downloadURL`), so userscript managers check for new versions on their own.
## [B22.25.2] - 2026-10-15

### Fixed
- **A take-off seen by FR24 was lost, and the departure shown as "unknown, first seen at FL368".** KSK16, a Challenger 605 out of Ankara (Etimesgut) for Nairobi, had FR24's own trail from the runway climbing out south-west of Ankara, yet the panel had no departure. FR24 leaves out a height it does not have, so such a point of its trail reads 0 ft. One of them after the climb was taken for the aircraft down low, the hole in coverage after it for a landing, and the take-off before it for an earlier flight, which was cut off. A point of FR24's trail at 0 ft is now read as having no height when the aircraft is moving at speed away from every airfield, or was heard more than 3,000 ft above the field under it within the previous three minutes. A take-off or landing roll at 0 ft on a runway is read as before, at fields high up too (Etimesgut is at 2,600 ft). This is worked out in the browser, so the monitor does not need updating for it.
- **A helicopter "took off from Manchester" eleven minutes into a flight FR24 was already showing in Wales.** G-IOOS, an A109 at 137 kt over Swansea Bay at 08:33Z, was shown as "took off from MAN, 08:09Z": 230 km in 24 minutes. A departure the aircraft cannot have made is now neither kept for the flight nor shown. The test is whether, at any speed the aircraft has flown (half as fast again, plus 30 km), it could have got from that airport at that time to where it is now. A departure worked out once for a flight is kept for it and stands over weaker answers later, so a wrong one stayed. How Manchester came in the first place could not be traced from here. One sign is that the panel's true airspeed (414 kt) cannot be an A109's, so public ADS-B reports from another aircraft were likely mixed in under G-IOOS's address. Reports placing it at Manchester in the middle of the flight are already dropped from its track (checked in the test). This is worked out in the browser too.

## [B22.25.1] - 2026-10-15

### Fixed
- **Made-up flights on the airport boards, again.** Luton's arrivals had easyJets and Wizz jets "from Stansted" and a Ryanair "from Liverpool", none of which flew those routes. Each was a real landing at Luton given an origin nobody saw it leave. These jets were first heard in the air near Stansted, in the hold the two airports share, and the place they were first heard was taken for where they took off. 22.24.0's fix covered only an end close by, and it trusted any row whose landing was seen. Now a row the script makes of an airline's jet flying its own flight number (a flight FR24 shows itself, with its real route) is kept only when its other end was seen: the take-off there on the ground for an arrival (or FR24's own origin, for one followed live), and the landing there on the ground for a departure. A departure "to Palma" whose landing nobody saw goes too. Business jets, light aircraft, and blocked or military aircraft are not affected. Rows already kept are removed when a board is opened, and rows the monitor sends are checked the same way, so the monitor does not need updating for this.

## [B22.25.0] - 2026-10-15

The monitor keeps working on a flight until it can name it, and what one browser works out reaches every other. Update the monitor with this release: an older monitor ignores what browsers share, and nothing breaks.

### Added
- **The monitor keeps working on a flight until it can name it.** A playback flight it had no name for, and a callsign-less flight in its own FR24 scans that it could not name live, now go on a waiting list and are tried again and again: at once when a browser asks about a new moment of it, a minute later, then less and less often, up to ten minutes apart while the flight is recent and an hour apart after that (six hours when no aircraft the monitor follows has been anywhere near it). Each moment a browser asks about adds to the flight's path. The path is laid against every blocked aircraft's track as that track grows (live ADS-B, the day rebuilds a day later, FR24's own trails). A flight is named when one aircraft of its type fits it everywhere it can be placed, at its height, and no other comes close. Two flights where one aircraft could be: neither, for now. Kept three days.
- **Dead reckoning across the holes in a track.** An aircraft out of hearing over the ocean for two hours is carried along the great circle between where it was last heard and where it was heard again. Past its last point over open water it is carried on at its own speed and track for up to three hours (a quarter of an hour over land, where airways turn). A playback flight in such a hole is now named, as "monitor (its track, carried across a gap)".
- **A playback left open asks the monitor again** every 45 seconds about the flights still unnamed (for a quarter of an hour after its last frame), so a name the monitor works out meanwhile appears without scrubbing.
- **Routes worked out in one browser show in every other.** When a flight the monitor names is opened, the route the browser works out with the aircraft's whole log (or with its take-off seen, or a destination confirmed) goes to the monitor with the browser's next report. Every other browser gets it with the names: on the map at once, and in the panel when the flight is opened there before that browser has the aircraft's log, marked "worked out by another browser". A destination confirmed in one browser is "confirmed in another browser" in all of them and stands over guesses. A browser's own route stays where it is about as good (within ten points). A browser never sends back a route it got from another, nor a landing (every browser sees where the aircraft is). Each end of a route is kept on its own, so a browser that sends only an origin leaves another browser's destination in place. A shared origin lasts the whole flight; a shared destination lasts until, an hour on, the flight has come no nearer to it (a confirmed one stays).
- **Every browser's engine learns from every browser's flights.** The completed flights a browser rebuilds from public ADS-B (including aircraft the monitor does not follow) go to the monitor, are learned there with its own, and reach every browser's engine with the next /learned. Each flight counts once: the browser that sent it leaves its own copy out once the monitor's learning has it. A flight the monitor did not take (refused, or past a browser's hourly share) goes on being learned in that browser.

### Monitor
- New `waiting.cjs` (the waiting list) and dead reckoning in `tracks.cjs` (`estimate`, `atAll`, `around`). /pbmatch tries the moment's unnamed flights against the tracks at once, within a time budget shared by all browsers, and leaves the rest to the background (every 15 s). Names worked out later are kept with how they were found and given to later playback asks.
- /report takes `routes` and `learn` from browsers, up to 600 an hour each from anyone's browser (`routesPerHour`, `learnPerHour`). Each is checked: a destination behind the flight is refused, and a learned flight must read as a real one. The reply says what was taken. /fr24ids rows have three more columns: whose route it is (0 the monitor's, 1 a browser's, 2 confirmed in a browser), the destination's word, and whether the origin is a browser's.
- /status and the dashboard show the flights waiting, the ones named later, and what browsers shared.

### Fixed
- The monitor's rough destination showed its chance as under 1% on the page: it was sent as a fraction where the page expects a percentage.

## [B22.24.1] - 2026-10-15

### Fixed
- **The flight an aircraft is flying now showed up in its own "Recent flights" list** as a past flight, "Manchester -> N/A, Unknown" (N212AP as WWI21 to Teterboro, VQ-BXF as PEX28F to London City). For a flight FR24 routes itself, the script has no route of its own, so it took the aircraft to be on the ground. It now goes by FR24's own plan of the flight (departed, not arrived) or by where the aircraft is (in the air within the last 20 minutes). Where the aircraft is wins: one on the ground after landing still has its last flight listed first, even when FR24's plan never says it arrived.
- In the same list, an older flight last heard high (lost from hearing in the air) was left out while the aircraft was flying. Only the flight on screen is left out now.
- **A short picture with a second credit burnt into it** opened an aircraft's slideshow the first time ("© Boltushkina Anastasia - Kazakhstan Spotting Club - JetPhotos" under FR24's own credit). It was FR24's own picture of the blocked airframe in JetPhotos' credit-bar size: arriving while the script waited for Planespotters, it was taken for Planespotters' answer and shown uncleaned while JetPhotos was still slow. It is no longer taken for that answer, every picture is cleaned before it is shown or kept, and the page strips the credit-bar size as well.

## [B22.24.0] - 2026-10-15

Playback names flights at once with no N/A or padlocks, and the airport boards lose their made-up flights.

### Changed
- **Playback names flights at once.** The browser no longer waits for the monitor before it looks for itself. As soon as a playback shows its first frame, it fetches adsb.lol's record of that half hour (the heatmap) and matches it at the same time as it asks the monitor. Whichever answers first names the flight, so a monitor that is slow or down costs nothing.
  - A matched aircraft that the browser already knows (its registration and type) is named right away. Its callsign follows when its track arrives. Before, each match waited for that aircraft's track of the day, one after another.
  - The heatmap file is fetched as soon as the playback opens, with no two-minute wait, and the next half hour's file too near its end. The last two stay in memory and the last six finished half hours stay on disk (the browser's cache storage), so a playback opened again, even after a reload, has its names at once.
  - A flight that was not matched is tried again two minutes further on, instead of never again that half hour.
  - Matching against the heatmap is about four times faster: each moment's flights are indexed by map cell (the same results; `heatMatch`).
- **No "N/A" for Mach or temperature in playback.** The track's own Mach and outside air temperature are now used. Where the track has none, Mach is worked out from the indicated airspeed and altitude, and the temperature from the true airspeed and Mach (only at Mach 0.395 and above, and only within 35 °C of the standard atmosphere). Against the aircraft's own figures in the test tracks, both are typically within 0.001 Mach and 1 °C.
- **No padlocks on country, serial number and age in playback.** FR24 sends a playback panel only once, often before the registers have answered. These cells are now filled in as the answers arrive, as on a live flight.

### Fixed
- Owner names: "LLC" stayed on a name that is only a number ("756J LLC" is now 756J). Dubai free-zone forms are taken off too ("MAPA AVIATION DWC-LLC" is Mapa Aviation; also FZE, FZCO, FZ-LLC and DMCC).
- The airport panel: the "Latest events" part left an empty box under the weather, and it and the plea to improve coverage showed for a moment before they were removed. They are now removed as FR24 adds them, before the browser draws them, and the box they sat in goes with them.
- **Made-up flights on the airport boards.** Biggin Hill's arrivals were full of easyJets "from Gatwick", and Manchester's departures had Ryanairs and a Qatar 787 "to Manchester" and "to Liverpool". These were jets climbing out of the airport next door, given a landing they never made:
  - A flight lost from hearing while still climbing was given a landing at the field below or ahead of it. A jet is now only landed where it was heard coming down (`climbingAt` in the engine). Flights kept by earlier versions and by the monitor are checked again before they reach a board (`climbedOut`).
  - The live prediction routed an airline's departing jet to the next airport along its departure. An airline's jet flying its own flight number is no longer routed back to the field it left, or to one within 80 km.
  - Rows already kept of such flights are removed when a board is opened. A row of an airline's jet is never kept with the field it left as its other end, with a field within 80 km unless it was seen landing there, or with no other end at all (FR24 shows that flight itself).
  - A jet lost at cruise or climbing away no longer gets a "private site" under where it was lost as its destination.
- FR24's "Remove ads" button, and the empty slot it sat in, stayed in the airport boards' lists. They are now removed as FR24 adds them, so the rows close up, on the boards' own pages too.
- An aircraft FR24 names itself was taken over as a blocked one when its transponder sent no callsign (G-EZWZ, an easyJet on the stand at Liverpool). A flight is now only treated as blocked when FR24 has neither a callsign nor a registration for it, as the monitor already did. One taken over before is let go and shown as FR24 shows it.
- The monitor now keeps each flight's end height, how it ended and the rules it was built with (`endAlt`, `how`, `endRules`), so browsers can tell its new flights from the ones it kept before this version.
- Tests: `unit_tracks` failed when it ran in the hour or so after midnight UTC.

## [B22.23.0] - 2026-10-14

Playback names blocked flights the moment they are shown, and the monitor keeps 90 days of tracks and learns from them.

### Added
- **The monitor keeps every blocked aircraft's track for 90 days** (`trackDays`), thinned to a point a minute in the air and one every five minutes on the ground, in `tracks/YYYY-MM-DD.json.gz`. That covers the 7 days of FR24's default playback many times over.
- **Instant playback names (`POST /pbmatch`).** The browser sends the moment and the unnamed flights it is showing in one request, and the monitor names each one from the names it gave live, or from where each blocked aircraft was heard at that moment. It names a flight from a track only when one aircraft of a fitting type alone fits it. The flight's route comes back with it, so the panel fills at once. A monitor without it falls back to `/names`.
- **Learning over 90 days (`GET /learned`).** The monitor learns the destination engine's tables from its last 90 days of learning rows (`learnDays`) and sends them as one snapshot. The browser keeps it and applies it on the next page load, then learns only the rows the snapshot does not cover.

### Changed
- **The live LADD list stays fresh while days are rebuilt.** The rebuild workers wait while adsb.lol is paused or the LADD list is more than three polls old (`backfillWaits` in `/status`).
- **Estimated airspeeds are marked.** Figures the monitor works out from the weather model show as "≈ 460 kts" in the panel, with a tooltip saying where they came from. An aircraft's own figures show as before.
- **A monitor of your own, in the extension.** Any https address now works: setting one in *Sources* opens a page where the browser asks you to allow it, once.
- A public monitor takes at most 4 new places to poll (`/area`) and 300 new aircraft to follow (`/seed`) an hour from any one address other than the owner's (`areaPerHour`, `seedPerHour`).

### Fixed
- **Releases publish themselves.** Once every test passes on `main` with a version not yet released, `v<version>` is published with the extension and the userscript attached, so the README's *Download the extension* button always gets the newest tested build.
- The extension's health warnings (FR24 refusing the unlocked fields, a changed data format, an unrecognised live feed) never appeared: the script could not read the page part's counters from the extension's own world.
- The browser sent the monitor's own airspeed figures, estimates included, back to it as its own poll, where they were kept without their mark.
- Tests: `unit_public`'s rate check failed when it ran across a minute's turn. `unit_extension` now runs in CI.

## [B22.22.1] - 2026-10-14

### Added
- **Airspeeds, Mach, wind and temperature over the US and the oceans.** Public ADS-B has them only where radars ask aircraft for them (Mode S EHS: Europe), so over the US those fields stayed "N/A" (JCO55 over South Dakota). The monitor now works them out (`monitor/wx.cjs`):
  - wind and temperature at the aircraft's height come from NOAA's GFS weather model, via Open-Meteo (CC BY 4.0), for 5-degree cells where such aircraft fly, refreshed every 12 hours;
  - true airspeed is the ground speed less the wind, then Mach, indicated airspeed, wind and temperature follow from it.
  - These are estimates, typically within about 10 kt and 2 °C. An aircraft's own figures always win.
  - The weather requests keep under Open-Meteo's free limits a minute, an hour and a day (450, 4,000 and 7,000 weighted calls; 20 cells a request), so a busy moment no longer earns a refusal and an hour's pause. A cell answered without usable levels is let go for an hour instead of being asked for again at once. Tested in `unit_wx`.
- The browser keeps the monitor's airspeed figures for two minutes when its own newer poll has none, instead of blanking them every other poll.

## [B22.22.0] - 2026-10-14

Every copy now shares one monitor, padlocks are gone, and airport boards no longer invent flights.

### Added
- **Every copy connects to the shared monitor by default.** It needs no setup and no secret. The strip's *Sources* menu can point it at your own monitor, or turn it off.
  - A monitor is public unless set otherwise (`"public": false` or `MON_PUBLIC=0`). Reading needs no secret; the owner's secret opens the dashboard's numbers and the full answers. Each address gets 300 requests a minute; the owner is never limited.
  - Reports from strangers are checked before they are used:
    - A name is taken from one browser only when the monitor's own ADS-B data puts that aircraft where FR24 draws the flight. If its own data says otherwise, the name is refused however many browsers send it. Otherwise two browsers must agree.
    - Owners need two browsers sending the very same findings.
    - A stranger's FR24 positions never overwrite the monitor's own scan.
  - The shared monitor names an owner only when the register shows an organisation. Private individuals' names and towns are withheld.
  - The flights it logs are offered under the ODbL (`/export/legs?day=`).
- **No padlocks.** Every padlock FR24 draws for a free account is cleared, on any aircraft: vertical speed, GPS altitude, airspeeds, Mach, wind, temperature, squawk and airspace.
  - The values come from public ADS-B. The monitor keeps the newest report of every aircraft it hears (`monitor/tel.cjs`, `/tel`, and full figures in `/near`).
  - An aircraft clicked is asked of the monitor and of the browser's own source at once, and the first answer is drawn.
  - With no public report, the vertical speed is worked out from FR24's own altitudes (seeded from the panel's trail), and the airspace from the FIR/UIR boundaries. Nothing is made up: a vertical speed nothing tells yet stays FR24's own for a flight's first seconds.
  - On FR24's flight-history pages (`/data/aircraft/…` and now `/data/flights/…`), the playback panel's padlocked figures and serial number are filled in. The padlocked **KML** and **CSV** buttons become working downloads of the flight's public ADS-B track (adsb.lol / airplanes.live, ODbL), in FR24's own CSV columns.
- **Shared polling (50/50).**
  - The map's view is polled from the monitor every other time, halving each browser's own requests to adsb.lol and adsb.fi.
  - What a browser's own polls found goes back to the monitor every 30 s and serves every other browser. Rows are checked: physical values only, fresh, never over the monitor's own report of the last minute, never far from where the monitor heard the aircraft.
  - The monitor's own area polls alternate between adsb.lol and adsb.fi, and it follows 8 of the places browsers look at (was 3).
- **Names found in playback are kept for good.** A browser that names an FR24 flight in playback reports it. The monitor keeps it with the day of the flight (`names/YYYY-MM-DD.jsonl`), and any later playback of it, by anyone, is named from the archive at once. It is taken from one browser when the monitor's own log has the aircraft in the air then, otherwise from two.
- **A standby monitor**, ready for one: the browser uses the first shared monitor that answers, and moves to the next when it stops answering.
- Dashboard rows for public mode, names from browsers, the names archive and the figures held.
- Tests: `unit_boards`, `unit_padlocks`, `unit_public`, `unit_vectoring`.

### Changed
- A monitor that stops answering is looked at again after 30 s, not 5 minutes.
- Browsers send FR24's feed headers (its device id for that browser) only to a monitor of their own, never to the shared one.
- A public monitor's dashboard keeps request paths without their query, so where a map was and which aircraft was opened are not kept against an address. Reporters' addresses are kept in memory for 30 minutes (live names) or 6 hours (playback names, owners) at most.
- `deploy.sh` limits the server's system log, including the web server's access log, to 14 days.
- [PRIVACY.md](PRIVACY.md), [docs/legal.md](docs/legal.md), [LICENSE](LICENSE) §2(b) and [docs/monitor.md](docs/monitor.md) describe the shared monitor.
- **The GitHub page:** a new download-style README with light and dark graphics in FR24's own charcoal and blue, a GitHub Pages site (`site/`, `.github/workflows/pages.yml`) and new extension icons.

### Fixed
- **False "Liverpool → Liverpool, landed" flights on airport boards.** EI-EVN, as RYR8SF at 17:33, an hour before it left for Szczecin, was one of many. FR24's own flights with an origin but no destination yet sat through a long taxi. On the take-off roll FR24's ground flag flickered: "airborne" at 110 kt, then "on the ground" again. The take-off time had been taken from the second report of the taxi, so the roll passed for an approach to the field being left and the flicker for a landing there. The same-field check then let it through because its take-off time was 0. Now:
  - a flight is routed only once it has been seen flying, at least two reports off the ground at flying speed;
  - its take-off is the first of them;
  - an approach or a landing must come in from further out;
  - a flight back where it began needs a seen take-off and a real flight: up long enough, high enough, far enough (`ENGINE.localFlew`; light aircraft, helicopters and fast jets can fly real circuits);
  - rows an older version kept of such flights are removed when the board is read;
  - the monitor's own boards apply the same rule.
- **"Possible destination: RAF Valley" while N99GY was being vectored for Dublin.** The alternatives' odds were scaled up when the shown odds of the destination were capped, which turned a hundredth of a percent into 10%. That scaling is now capped, alternatives under 2% are never offered, and a destination held at 90% or more on the way down is kept while the aircraft is vectored round for its runway.
- The monitor's check of a browser's name used a list of aircraft up to 10 s old, so an aircraft heard in between was not checked at all. Each name is now checked against the aircraft as heard at that moment.
- Owner findings waiting for a second browser were never let go. They are now dropped after 6 hours.

## [B22.21.0] - 2026-10-14

### Added
- **A permanent log of every blocked aircraft's departures and arrivals.**
  - Flights are kept on disk for good. A day's file is only ever added to, and the last 90 days are also held in memory.
  - Airport boards for any range of days, anywhere in the world, read older days from disk.
  - Flights that only FR24 sees, with no public ADS-B receiver hearing them, are logged from FR24's own track. FR24's trail is fetched as the aircraft lands. An ADS-B record of the same flight replaces the FR24 one when it comes.
  - Every blocked aircraft's completed flights feed the browsers' destination engine as learning rows (`/learn`).
- **Owners and operators looked up once, on the server** (`monitor/owners.cjs`).
  - Sources: hexdb, adsbdb and each aircraft's own register (FAA, UK G-INFO, Isle of Man, Swiss FOCA). The aircraft flying now are looked up first, gently.
  - Results are kept for good and refreshed after 60 days.
  - Browsers ask the monitor before any register (`/owners`). What a browser finds itself, including FR24's operator, goes back with its next report.
  - The names table carries each aircraft's owner and operator.
- `src/registry.js`: the register code, shared verbatim by the userscript and the monitor.
- **The map's airport panel, filled in:**
  - *Movements per day*: FR24's own schedule counted by local day, plus the blocked flights it does not show.
  - *Runway usage*: the runways the tracked flights used, worked out from each take-off and landing's track.
  - *Airport & runway details*: every runway in full (width, lighting, each end's heading, elevation and displaced threshold) and the airport's radio frequencies.
  - The *Latest events* part and the plea to help FR24's ground coverage are taken out.
- **Runway data:** `monitor/mkdata.cjs` builds `runway_info.json` (9,446 runways at 6,352 of FR24's 6,944 airports) and `freqs.json` (5,138 airports) from OurAirports, and refreshes `runways.json` / `runway_len.json`.
- Monitor endpoints `/owners` and `/airport`. Dashboard rows for owners and for flights logged from FR24 only.
- Tests: `unit_store`, `unit_registry`, `unit_panel`.

### Changed
- Every take-off and landing in the log records the runway used.

### Fixed
- **The LADD tag is always shown on an LADD aircraft.** A record made from a source without adsb.lol's database flags said "not LADD". It overrode the flag known from elsewhere when the tag was drawn, and overwrote it when saved: OK-VOS, a Gulfstream G600 on the LADD list, showed "ADS-B". Now:
  - LADD, PIA and military flags are sticky;
  - they are learned from every answer that carries them;
  - an aircraft named before its flag was known gets it at once, in the browser and in the monitor's names.
- OurAirports rows with commas inside quoted fields (10 runways) were split wrongly by the engine's CSV reader.

## [B22.20.0] - 2026-10-14

The monitor names every blocked flight FR24 draws, anywhere in the world, and hands every name to a browser the moment FR24 opens.

### Added
- **FR24 world scan on the server** (`monitor/fr24.cjs`): FR24's whole map every two minutes, with a back-off when FR24 refuses.
- **Naming on the server** (`monitor/ident.cjs`). Every flight FR24 draws without a callsign or registration is matched against public ADS-B: the lists, address lookups, targeted area lookups, dead reckoning, FR24's trail and parked aircraft. Names are withdrawn on disagreement.
- **Rough destinations on the server** (`monitor/dest.cjs`): every named airborne flight, with an estimated arrival, using the same engine and learned weights as the browser.
- `/fr24ids`: the whole names table on connect, then every 20 s what changed (new names, moved positions, withdrawn names). The browser hands names straight to the page, so FR24's first frame of any of those flights is drawn named.
- `POST /report`: browsers pass on FR24's feed headers, the callsign-less flights they see, and the names they found themselves.
- **Browser extension** for Chrome and Edge (Manifest V3), built from the same script into `dist/extension/` and a zip.

### Changed
- Faster public ADS-B:
  - the LADD list every 10 s and the military list every 30 s;
  - recently heard blocked aircraft by address every 30 s (the rest every 10 minutes);
  - browsers take the live list's changes every 5 s.
- The browser's own world scan runs only while the monitor's FR24 scan is not working.

### Removed
- The local `127.0.0.1` monitor: the userscript uses the shared monitor only (no `@connect 127.0.0.1` / `localhost`).

## [B22.19.1] - 2026-10-14

### Added
- **Backup data sources for the monitor**, each used only when the one before it fails:
  - adsb.fi's military list and area query while adsb.lol rate-limits;
  - ADS-B Exchange, with the user's own key only and at most 150 requests a day;
  - an OpenSky Network world snapshot, keeping the blocked aircraft in it, while adsb.lol's LADD list has been silent for 3 minutes (at most every 15 minutes).
- Dashboard rows for the backups.

### Changed
- Area queries to adsb.fi use its current `v3` endpoint, falling back to the deprecated `v2` one.

## [B22.19.0] - 2026-10-14

The monitor becomes the primary worldwide identifier and the source of flight history.

### Added
- Monitor polls adsb.lol's worldwide **military** and **PIA** lists, as well as the LADD list.
- `/live`: every LADD, military, PIA and blocked aircraft heard in the last 5 minutes, with each list's age.
- `/hist`: each blocked aircraft's finished days, rebuilt from adsb.lol's full day traces in the userscript's own log format. Days watched without a gap and not heard flying are reported as having no flights.
- Hard cap of 20 adsb.lol API requests a minute.
- `monitor/deploy.sh`: update, verify and automatic rollback on the server.
- `monitor/vm-setup.sh`: run the service from a git checkout, with compressed HTTPS.
- `monitor/merge-store.cjs`: merge another monitor's flights and blocked aircraft without duplicates.
- Dashboard: list ages, request rate, live list size, day-log progress.

### Changed
- With a shared monitor configured, the userscript never asks a monitor on `127.0.0.1`.
- The userscript takes the monitor's live list (every 20 s, in idle slices) instead of polling the LADD and military lists itself. It falls back to its own requests when the monitor is down or stale.
- Flight logs of blocked aircraft take the monitor's days first, asked for in batches. Only the remaining days are fetched from adsb.lol.

### Fixed
- The monitor saves its state on `SIGTERM`. Previously a `systemctl restart` could lose up to 2 minutes of data.
- An aircraft that leaves the LADD programme moves to address lookups instead of going unwatched.

## [B22.18.3] - 2026-10-13
### Added
- Shared monitor on a server: an HTTPS address and a secret in the strip's *sources* pop-over.
- Monitor secret (`X-Monitor-Token`) and per-client rate limit.
- `/dash` dashboard and `/stats`.

## [B22.17.0] - 2026-10-11
### Added
- Free runway data on airport pages.
- Search results for blocked aircraft and their callsigns.
- Movements tables.
- Naming of private landing sites from OpenStreetMap.

### Fixed
- Tables built by the script were hidden by FR24's stylesheet on old data pages.

## [B22.16.0] - 2026-10-10
### Added
- Airport data pages: boards, statistics and routes include blocked flights.
- Playback telemetry synchronised to FR24's frame time.
- Flight-number pages answered from the monitor.

### Changed
- Learned private landing sites are never drawn as map pins (22.16.2).
- No data-source credit on the strip (22.16.1).

## [B22.15.0] - 2026-10-10
### Added
- Identification in FR24's map **playback**, from adsb.lol's heatmaps.
- Logos for operators FR24 lacks.
- Learned landing places on boards.

### Changed
- Playback links go to airplanes.live's globe.

## [B22.14.0] - 2026-10-08
### Added
- **Ocean identification**: FR24's trail laid against adsb.lol traces and heatmaps (22.14.2–22.14.3).
- Identification of parked aircraft from the monitor's `/parked` (22.14.4).
- Approach-path table v3 (99.85% right on held-out jets).
- Swiss register.

## [B22.13.0] - 2026-10-07
### Added
- **Permanent monitor** (`monitor/monitor.cjs`): adsb.lol polling, flights per day, `/board`, `/legs`, `/last`.
- Airport boards merged into one ±3-day list.
- Links strip for N/A flights.

## [B22.12.0] - 2026-10-02
### Added
- Split flights rejoined.
- Trustee owners replaced by operators.
- 90-day log rows and airport-board archive.
- Learned arrival paths (22.12.2).

## [B22.10.0] - 2026-10-01
### Changed
- Route engine retrained on 63 days of worldwide traffic. Accuracy on held-out aircraft rose from 60.4% to 67.6%; for LADD aircraft from 52.2% to 56.3%.

### Added
- Weather and NOTAM evidence.
- Odds calibration.

## [B22.9.0] - 2026-09-27
### Added
- Advertisements and the advert sidebar removed seamlessly.

## [B22.8.0] - 2026-09-25
### Added
- Destination prediction for every N/A flight (military, private, GA, helicopters), with private landing sites.

Earlier versions: see [docs/maintainers/notes](docs/maintainers/notes/).
