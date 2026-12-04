# Prevention Services Insight (formerly CO/ED Division Insight, Education Division Insight / EDI)

School inspection and monthly prevention statistics dashboard for the Harris County Fire Marshal's Office (HCFMO), Prevention Bureau, County Operations and Education (CO/ED) Division. Renamed Nov 4 2026; build.py swaps the name in base.html. Owner: Capt. Cameron Wharton.

Live today as a claude.ai Artifact: **https://claude.ai/artifact/G97SvvhwHuddo6Ve8Bcy5n** (private, shared by Cameron from its Share menu). Its data lives in that artifact's database, not in this repo.

Read this file, then `docs/roles.md` (who sees what, decided Nov 3 2026), then `docs/domain.md` before touching inspections, coverage or the board.

## How Cameron works (follow this)

- Direct, opinionated recommendations, not menus of hedged options. Every number must hold up when questioned: say where it comes from.
- One decision at a time. Lock it, build it, ship it, then the next. He tests by using the page.
- No em dashes anywhere: UI copy, commit messages, replies. Plain words, short sentences.
- He often works from his phone. Keep replies short and give steps he can do in a phone browser.
- Real records and people's photos never go in git. `data/` is ignored. The repo is private.

## Layout

```
dashboard/base.html        the original single-file app (markup, CSS, JS). Treat as read-only: change it through hooks in build.py
dashboard/parts/           modules spliced in at build time (CSS and JS, concatenated in the order build.py lists)
  stats.js/.css            Emergency Reporting (ER) import, the monthly board, outcomes, hours panel, uploads grid
  detail.js/.css           district logos, street maps around schools, tap-to-call/email (telHref)
  people.js/.css           team, profiles, header identity chip, divisions, district assignments
  actions.js               action codes: board mapping, inspection assist check, report detail modal
  county.js/.css           County facilities page (#county): FSS owners, inspection months, county map with Downtown zoom, unassigned buildings
  calendar.js/.css         Inspection calendar page (#calendar) and profile panel: one block of the school year per district per inspector
  command.js/.css          supervisor "Needs attention" panel, flag explain/accept/send back, Command summary page + print
  bureau.js/.css           Prevention Services bureau view (#bureau, home) and division views (#div-<k>[.tab]), the menu (navHTML), access list editor (Data > Access)
  work.js/.css             Inspectors page (#work): a supervisor's page for one person, Send list email, follow-up rules (fuIndex)
dashboard/build.py         splices parts into base.html via exact-match rep() hooks, injects assets/geo_map.json -> dist/tracker.html
dashboard/harness.py       dist/test.html (data/seed) or dist/live.html (data/live) with a fake database for Playwright
dashboard/tests/           smoke.js (every view, fails on page errors), mock_head.html (fake db + claude.use shim)
dashboard/assets/          geo_map.json (Census TIGER), logos/<org>/, streets/<org>.json. Published next to the page
tools/er/                  Python parsers proven on October 2026: inspection report PDFs, action-code report PDF, reconcile, assist check
firebase/                  Firebase/PWA port started Oct 29, then tabled. Its src/app.html is STALE (predates stats, actions, command).
                           When the app move happens, regenerate it from dist/tracker.html; keep its shim, rules and build.
docs/                      roles.md (role decisions), domain.md (inspection rules)
data/  (not in git)        seed/ and live/ database snapshots for local testing
dist/  (not in git)        build output
```

`build.py` asserts every hook matches exactly once. If base.html text a hook targets is missing, the build stops: fix the hook, never loosen the assert.

## Build, test, publish

```
python3 dashboard/build.py                      # dist/tracker.html (+ logos/, streets/)
python3 dashboard/harness.py live               # dist/live.html from data/live
node dashboard/tests/smoke.js live              # Playwright; needs `playwright` resolvable (NODE_PATH=$(npm root -g))
```
Refresh `data/live` before testing against real data: ArtifactData `list` each collection with `out_dir: data/live` (collections below).
Publish: Artifact publish `file_path: dist/tracker.html` with `url` set to the artifact above. Team photos (`team/*.jpg`) are already published on the artifact and are kept between publishes; don't remove them.
Screenshot what you changed before publishing. Check a printed page with `page.pdf` when touching print styles (Command summary must stay one letter page).

## The app (Nov 9 2026): GitHub Pages + Firebase

- Live at https://cameronawharton.github.io/edi-dashboard/ . The repo is PUBLIC (Cameron's choice): never commit records, photos or keys.
- `.github/workflows/pages.yml` runs on every push to main: `dashboard/build.py` -> `firebase/scripts/build.mjs` (wraps dist/tracker.html with PWA tags, the Firebase shim, logos, streets, sw.js) -> publishes `firebase/public`.
- Firebase project `hcfmo-insight`, owned by cameronawharton@gmail.com (Spark, free). Firestore nam5. Email and password sign-in since Dec 4 2026 (the free plan sends only 5 sign-in link emails a day for the whole project, which locked people out): first time, the person sets a password and clicks one verification email (rules require email_verified); an existing account or a forgotten password gets a reset email. Old links still finish. Authorized domain cameronawharton.github.io.
- `firebase/config.public.js`: web config (public by design), `openRead: false` since Nov 17 2026 (locked: sign-in required, and rules allow reads only for the owner and addresses in Firestore `access/leaders`.emails, kept on Data > Access), owners = Cameron.Wharton@fmo.hctx.net.
- `firebase/firestore.rules`: read on app collections for viewer() (owner or access/leaders), writes only by the owner's verified county address; leaders (chief, captain, lieutenant, sergeant, manager) may link their own team profile and send feedback. Rules are published by pasting into the console (no CLI access from the sandbox; Firebase APIs are blocked here).
- Data: `ArtifactData list ... out_dir data/fresh` then `python3 tools/app/bundle.py` -> data/bundle.json (drops photos and Claude userIds). The owner loads it in the app: "Sign in to edit", then "Load data".
- The Claude artifact keeps running on its own database until Cameron moves the team over; the two do not sync.
- Renamed Prevention Services Insight (Nov 9 2026). Roster from the bureau org chart: tools/app/org_2026_11.py -> data/team-bundle.json (merge mode), 34 people under Asst. Chief Howell (command, Education, FSS/County, General Inspections East/West, Administrative Services) plus Madison Davis (S.E.R.G./F.S.C.). team.tester is no longer read (Nov 10 refocus). New roles chief, manager, liaison, admin; new divisions general, serg, admin, command (command = leadership row, not a tab). team.emailLc (first.last@fmo.hctx.net, guessed by pattern) links a signed-in leader to their profile; rules allow linking only to the profile with your own address, and only for leader roles.
- Data files for "Load data" go to Cameron's PC: `C:\Users\Cameron.Wharton\Desktop\Stat Tracking\Website Data` (device bridge, device_commit_files). Name them insight-<what>-<date>.json.
- Org (Nov 9 2026, Cameron): Howell > Wharton > Lt. Kennedy over CO/ED (Sgt. Regalado Education, Sgt. Solis FSS/County) and Lt. Kronenberger over General Occupancies (Sgt. Lawhorn East, Sgt. Kveton West); Perez over admin; Harrell on Alternative Methods plan review (division amr). The Team page org tree is drawn from team.reportsTo.
- Group views (Nov 9 2026, parts/groups.js): Overview is per group (Schools = education, County = county, General Occupancies = general); leaders switch with chips and start on their own group. Schools and County open with Needs attention for the latest uploaded month (no "districts behind pace" box there; the calendar alert is the measure). Schools: behind-schedule alert, this week's district per inspector, campuses still due (ISDs, then charters/privates/daycares as totals), construction projects, Today, month snapshot, old coverage overview under "District coverage detail". County: re-inspections owed, annual and semi-annual buildings due this month with systems, Today, snapshot. General: roster until their ER data arrives. The Inspectors page adds Today (events with the person's last name) and "Everything uploaded so far" (every month, totals).
- Today = a calendar export (.ics) a supervisor uploads per group, stored in config/schedule-<group> (events from 7 days back to 60 ahead; weekly repeats expanded). Only the owner can write it under the current rules.
- Feedback page (#feedback, leaders only; rules check the sender's linked team profile role): suggestion / bug / data correction to Firestore `feedback`; the owner sees all, sets status, and "Export for Claude" saves insight-feedback-<date>.json to his Downloads folder, which Claude reads over the device bridge.
- Test: `SEED_DIR=fresh node firebase/tests/app-smoke.mjs` (fake Firestore, every view, desktop and phone).

## Prevention Services structure (Nov 17 2026, Cameron)

- The app is a supervisory tool for Cameron, Chief Howell, Lts. Kronenberger (General Occupancies) and Kennedy (CO/ED), and Sgts. Kveton, Lawhorn (General), Solis (County), Regalado (Education). All see all; uploads stay with their own division (cosmetic until per-person write rules). Viewing is locked to that list.
- Home is the bureau view (#bureau): totals, one card per division (General Occupancies, Education, County Facilities, Administrative, Alternative Methods and Design Requests as a later placeholder), 12-month inspections by division. Default month = latest finished month with uploads.
- Division view (#div-general, #div-education, #div-county; `.tab` deep links): Summary, Inspections (dates, start times, types, by inspector), Findings (pass/fail, follow-ups owed, most cited code sections from report PDFs), Action codes and hours, Calendar, plus Schools (Education: old school pages linked) and Buildings (County). Admin and AMR are placeholders.
- A person's month counts under the division stamped on their ER/action-code upload for that month (buPersonDiv), so work before a transfer stays with the old division. hoursPanel and attentionPanel use the same rule.
- Division hues: --dv-general #2a78d6, --dv-education #eb6834, --dv-county #1baf7a (dark #3987e5/#d95926/#199e70), validated all-pairs with the dataviz validator; every chart has a table view.
- Build order Cameron approved: 1 bureau and division views (done), 2 Uploads page with action codes importing in the app, 3 findings from report PDFs uploaded in the app, 4 Outlook calendar sets days worked, 5 Administrative monthly form.

## School progress (Dec 4 2026, Cameron)

- One page per school inspector (#progress, #progress-<id>; parts/progress.js): ISD campuses done this season against the season's elapsed share, a card per district (calendar window status, contact, campuses still due), and the shared pool. Education has an "Inspector progress" tab with all five.
- Assignments (SCHOOL_PLAN, Nov 20 2026): Deanna Cy-Fair, Alief; Donald Aldine, Galena Park, Channelview, Sheldon; Mason Goose Creek, Pasadena, Crosby, Huffman, Clear Creek; Matt Waller, Tomball, Katy, Spring; Isela Humble, Klein. The owner applies them once with "Apply the new assignments" on that tab (assignLog kept); then Redraft from today on the Inspection calendar.
- Pool: every non-ISD operator (privates, charters, licensed daycares) is shared, assignedTo null, no claiming; who did what comes from ledger visits.
- Inspector sign-in (on hold, Cameron Dec 4 2026: supervisor tool for now; rules published, no inspectorAccess entries): Firestore inspectorAccess/<email lower> {member}. The shim sets window.EDI_SCOPE; platform.js then reads only orgs, ledgers, projects, team, windows, config, and er/actions filtered to that member (rules refuse anything wider). The app forces the progress view, one menu item, no header chip or Log button. Owner adds them on Data > Access, "School inspectors". Isela is a leader and keeps full access ("My districts" in the menu).
- Sign-in probe (Dec 4 2026 fix): refresh the token and retry once before showing "not on the access list"; a fresh email-link sign-in could be refused for a moment.

## Data (artifact database collections)

| collection | doc id | holds |
|---|---|---|
| orgs | org slug | district/operator: name, type (ISD, Charter, Private, Daycare), facilities, contacts[{role,name,phone,email}], assignedTo, logo |
| ledgers | `<org>__<season>` e.g. `klein-isd__2026-27` | visits {id: {facility,date,kind,result,coi,inspector,source,erKey,...}} |
| er | `<YYYY-MM>__<member>` | one inspector's month from the ER export: rows[{k,id,occ,addr,city,date,tin,tout,mins,add,type,row,coi,res,fac,org,rot, src,rt,fl,nx,po}] |
| actions | `<YYYY-MM>__<member>` | action-code entries: rows[{c,cn,id,occ,addr,date,desc,h,hs}] |
| flags | `<YYYY-MM>__<member>__<date>__<occ>__<hash>` | assist flag review: note, noteBy, status (explained, accepted, sentback), reviewBy |
| stats | `<division>-<year>` | board as entered (board.k.MM), manual entries (manual.k.MM), days worked (days.member.MM), boardIssues |
| team | person slug | name, preferred, role (captain, lieutenant, sergeant, inspector, specialist), division (education, county), field, unit, userId, photo |
| log | `<member>__<YYYY-MM>` | activity log entries. RETIRED as an input (Nov 3): everything goes through ER |
| cfac (status removed = taken off by a sergeant or the owner, with removedReason/By/At; restorable) | building slug (`oce-` prefix = on the OCE map only) | county building: name, address, city, zip, section, fss (member id or null), sqft, bda, systems, brands, annualMonth, semiMonth (1-12), monthsReview, src (fss/oce), oce {program, region, pct, use, year}, lat, lng, ownerLog |
| windows | season e.g. `2026-27` | inspection calendar: start, end, breaks[{label,start,end}], lanes{member:[{id,label,orgs[],start,end}]}, draft, draftedAt/By, editedAt/By |
| projects, config, inbox | | construction projects, settings, intake |

Write with ArtifactData. Pin `if_version` on every existing doc. Prefer one `batch` per change. When importing, run the app's own logic (erPlan, renderERI, erSave) in the harness and write the docs it produces, instead of hand-building records.

## Rules that are settled

- **Season** runs Aug 1 to May 31. **No rotation (Nov 4 2026):** with four inspectors, every ISD campus, charter, private and daycare is due every season, target 100%. build.py forces settings().targets to 1 and target(org) to 1, makes every active facility required, and hides rotation letters, chips and columns. Rotation is fully removed from every page (dashboard/derotate.json holds the exact base.html fragments removed: explorer facet and column, group by, CSV columns, insights Q5/Q6, settings anchor, map labels and chips, facility form, Balance rotation button). The rotation letter data stays on facilities but nothing reads it. map.js, explorer.js and insights.js were dead copies and were deleted; base.html holds the live code for those pages.
- **ER export** ("Completed Inspections for Inspectors per Inspection Type"): a row is a date under an `Inspection Type:` heading. Check the footer count against rows read. Digits-only occupancy IDs get `FMO-`. Result is read from the notes text (`erResult`). Reimporting a month for a person replaces it.
- **School visits that count toward coverage** (code still calls them rotation visits): 352-Annual School, 352-School Follow-up, and 352-Customer Request (Licensed) for daycares only. 233 construction types link to the school but never count toward rotation.
- **Inspection report PDFs** (one per approved inspection, TCPDF) carry the overall result text, failed checklist items with notes, next inspection. October 2026 matched the export 72 of 72; 5 more were approved after the export. Strip "Printed on..." and "Inspection Topics:" lines from failed items.
- **Action codes -> board**: INSP Inspection Assist (row 39), VISIT Site Visit (40), KNOX (41), FMO Issued (46), FMO cleared (47), VIOL (48), FPSN Fire Protection Notifications (44). COI, COC, CCOC, NTF (note to file), OCR, SWO, Occupant Certificate are shown but never summed.
- **County Operations** (decided Nov 4 2026): Victor King and Priscilla Gonzales: 233 inspections go to the matching 233 line (233-County Owned Building counts as 233-CFCC), everything else to County Buildings Annual Inspections. FSS specialists (Bowdoin, Darjean, Eldridge, Gabriel): every inspection goes to FSS Activities, Inspections (fss4) and nowhere else. Their non-FSS action codes use the same mapping as Education.
- **FSS codes -> FSS Activities**: FSS-V Site Visit (fss3), FSS-COS Call Out For Service = On call (fss5), FSS-TW Trirga Work Task = Tririga received (fss1), FSS-TS Tririga Status = Tririga cleared (fss2) only when the entry says closed/cleared/completed/resolved, otherwise Other request; every other FSS code (Administration, Assist Other Groups, Consultation, Plan Review x3, Training/CE) is Other request (fss6). FSS codes count on whichever division the person belongs to.
- **ER exports must be one inspector per file.** A multi-inspector export is grouped by inspection type and has no inspector per row; do not attribute rows from signatures.
- **Action codes export** (.xls "Occupancies for Action Codes for Date Range") covers the whole bureau with a name per row: `tools/er/action_codes_xls.py` keeps team members only. It may omit codes not selected in ER (CCOC, OCR); keep those rows from an earlier source when replacing a month.
- **Days worked** default to 20 per person per month. A whole-team number per division and month (stats.daysAll.MM) overrides the default; a person's own number (stats.days.member.MM) overrides both. Target 6.5 hours per day for everyone, both divisions, except supervisors flagged team.hoursExempt (Solis, Regalado, Kennedy): their hours show with an "exempt" tag and no target, and they are left out of Needs attention, the hours highlight and the Command summary hours range.
- **Prevention action source precedence**: monthly hand entry > action codes > team log > board as entered.
- **Hours**: ER on-site + additional minutes, plus hours written in action-code descriptions ("- 2 hours", "30 min", "8:00 AM to 10:00 AM"). An action-code entry with no time written counts as 15 minutes (ACT_BASELINE_H, decided Nov 4 2026), for every code; Needs attention lists each person with their count of such entries by code. Target 6.5 per day. Days worked: see County Operations rules above (default 20).
- **Assist check**: match the named person (last name, first name, or nickname such as Matt) on the same date and occupancy ID; within 30 minutes of their on-site time is a match. Categories: match, no hours, longer, shorter, different location, no inspection that day, outside team, no name.
- **Leaders only (Nov 10 2026, Cameron):** a supervisory and management tool that frees leaders' time. Users are chief, captain, lieutenant, sergeant, manager (SUP_ROLES, isLeaderRole). Inspectors and specialists have no account; their work reaches them as a list the sergeant sends. Removed: inspector landing and trimmed nav, Preview as, inspector profile claiming, hours hidden between peers, Add to Outlook, Email to schedule. Captain and chief land on the Command summary, everyone else on their group's Overview. When IT moves it, viewing is locked to the same list.
- **Inspectors page (#work, was My work):** pick a person (defaults to the first in your group). Calendar window and campuses left (FSS: buildings due), Follow-ups owed, Fix in ER, Everything uploaded so far, Today, Numbers. "Send list" opens a pre-filled email to team.email/emailLc with follow-ups and ER fixes (mailto capped near 1,800 characters); "Copy list" copies the full text.
- **Follow-up rule (Nov 10 2026):** at each occupancy (ER id + occupancy name) the latest inspection with a pass or fail written decides it. Fail, or conditional with a next date, and nothing after it on a later date: owed by whoever did it. A later inspection with no pass or fail in its notes closes it and goes to Fix in ER as "No result written" for whoever did the later one. Owed items older than 180 days stay listed, folded as "older than 6 months, never re-inspected in ER".
- **Highlights** on the Command summary: a person is named only if they meet two of four in the month (6.5 h/day with every flag cleared; best first-visit pass rate, min 5; fastest hazard closure, min 2; rotation finished in all assigned districts). Otherwise division numbers only.

## Open items, in order

1. Inspection email route: ER emails a PDF per approved inspection. Send them to a mailbox the app reads so stats land within minutes, no monthly upload.
2. App move to county IT (Azure): viewing locked to the leader list, real per-person sign-in.
3. Outlook calendar (.ics) upload for days worked, leave and training.
4. Action-code importer in the page (today they are loaded by script from the PDF).
5. "Create EDU": standardize the team's action codes to one board line each, hours always written the same way.
6. Contacts: Text option, "Log this call" onto the school record, call/email on team profiles.
7. County facilities (built Nov 4 2026): 190 buildings from the FSS building list (owners: East Kaley Bowdoin 55, Downtown Bryan Darjean 27, West Dillon Eldridge 50, South Jimmie Gabriel 58) merged with the OCE Facilities and Regions map (145 buildings, OCR'd; 124 matched by address or name). 21 OCE-only buildings have no owner and show in Needs attention until a sergeant assigns one. Annual/semi-annual months for East, Downtown and South are flagged monthsReview (Cameron: leave for the team to set); saving months in the building popup clears the flag. 11 addresses did not geocode (Census). The map shades four FSS sections computed in the page (each point goes to the owner of most of its 7 nearest buildings, weighted by distance, clipped to the county line); they are drawn boundaries for orientation, not official ones, and they move when owners change. Zoom chips: whole county, each section, Downtown close-up. Rebuild with tools/county/build_county.py; coordinates came from the Census one-line geocoder run in Chrome.
   School assignments were rebalanced Nov 4 2026 ("Balance it"): whole ISDs kept together, privates/charters by nearest inspector. Deanna 139 (Cy-Fair, Katy, Alief), Matt 135 (Spring, Tomball, Waller, Klein + north charters), Mason 131 (Humble, Crosby, Goose Creek, Huffman, Clear Creek, Pasadena, Galena Park, Channelview, ISD Daycares + east/south privates and charters), Donald 116 (Aldine, Sheldon + central privates and charters). History is in each org's assignLog.
8. School inspection calendar (drafted Nov 4 2026, Cameron: "draft it"): weeks Nov 2 2026 to May 28 2027; Thanksgiving (Nov 23-27), winter break (Dec 21-Jan 1) and spring break (Mar 15-19) are left open for catch-up (Cameron's choice). Each inspector's ISDs get one block each, their charters and privates one shared block, finished districts none; weeks split by campuses still due, at least one week each, ordered nearest district next starting from the one with most due. Sergeants and up move a block's dates in its popup; "Redraft from today" rebuilds it. Status per block: done, in window, behind pace (more than 10 points under the elapsed share of the window), window passed, upcoming. Break dates are the common Houston-area ones; districts differ.
9. Question waiting on Cameron: board line for 233-Special Events.
