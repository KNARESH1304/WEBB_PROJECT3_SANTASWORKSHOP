# Verification checklist — evidence, not self-awarded points
Local results: see local-rule-results.txt and local-browser-results.txt. Pending means unverified in Codd/browser, not completed grading credit.

| Requirement | Source | Test / expected | Actual status in editing workspace |
|---|---|---|---|
| A1 Three picture modes | assets/images, app.js fillBoard | Choose each; tile crops differ | Assets present; runtime pending |
| A2 Responsive | css.css, browser.test.js | 390/1440, all sizes, no page overflow | Blocked: browser |
| A3 Accessible | stable tile buttons, ARIA, palette and media query | Tab/Enter, focus remains, reduced motion | Pending browser |
| A4 Audio/celebration | app.js, included MP3 | User starts/stops; no reload autoplay; intensity and victory | Pending browser/audio |
| B1 Legal and illegal | rules.js/rules.php | Known board/invalid index; state and count unchanged | JS pass, PHP pending |
| B2 Solvability/reset | generate, reset route | 450 scramble reversals; reset exact stored state | JS pass, real reset pending |
| B3 Sizes | rules.js + UI | 3/4/6/8/10 board counts and one blank | JS pass, browser pending |
| B4 Timer and once-only completion | app.js, API | Start/stop, replay duplicate revision | Pending Codd |
| B5 Row/column shuffle | rules.js/rules.php | Known chain, reverse legal sequence | JS pass |
| C1 Architecture | API.md | trace state/response/render | Pending Codd |
| C2 Adaptation | prediction + finishRun | thresholds, three completed then abandon | JS arithmetic pass, Codd anchor pending |
| C3 Analytics | summary, history | real sample size, units, scope | Pending Codd |
| D1–D4 PHP | API.md, codd_smoke.py | real JSON, strict validation, failure, authentication | Pending Codd |
| E1 Schema | sql/schema.sql | manual CLI import, SHOW TABLES | Pending Codd |
| E2 Ranking | leaderboard query | filter size/difficulty/assist; deterministic ties | Pending Codd |
| E3 Integrity | transactions, unique keys | repeated completion, magic, stale collab rejected | Pending Codd |
| E4 Course DB | README | assigned DB CLI and prepared queries | Pending Codd |
| F1 Resilience | database failure + practice mode | toggled app-only outage and recovery | Pending Codd |
| F2 Regression | local-rule-results, PHP/browser/smoke tests | units and real test records | JS pass; others pending |
| F3 Release | README | deploy, verify accessible app | Pending student deployment |
| G1 Theme | preferences + themeFor | save/read, auto transition, manual override | Pending Codd |
| G2 Gift | sw_gifts, share_gift | earn, share, compare, duplicate prevented | Pending Codd |
| G3 Magic | sw_magic_events | earn, two costs, exhaustion and stale spend | Pending Codd |
| G4 Story | story_choice and start | two stage choices change next puzzle, reload | Pending Codd |
| G5 Social | sw_friends, sw_collabs | two accounts, challenge, stale/converged board | Pending Codd |
| G6 Predictive | sw_skill, summary | real rolling prediction and MAE comparison | Arithmetic pass; measured Codd evaluation pending |
| H Defense | DEFENSE.md, JOURNAL.md | actual speaker, ID, code, SQL, timestamps | Actual team evidence pending |

## Manual Codd verification
1. Run PHP lint, PHP rule tests, the authenticated smoke script and evidence.sql. Save only nonsecret outputs and screenshots. Do not present test accounts as actual independent players.
2. In browser DevTools, inspect valid login and move responses, malformed/invalid request, rejected duplicate. Ensure no secrets in screenshots.
3. Use two separate browser profiles/private windows to register/sign in distinct accounts. Send and accept friendship, share earned gift, invite/accept challenge. Before one client polls, issue a move from the stale client and observe 409; then confirm same board/revision. Record real evidence.
4. App scoped outage: set simulate_failure=true only in your own private config, then refresh scores and attempt a write. Expected explicit 503 and visit-only fallback. Play a visit-only puzzle; no MySQL result is claimed. Set false; reconnect, inspect saved rows and verify no practice result recorded. Never stop or alter shared Codd/MySQL services.
5. Test both viewport sizes, all board sizes, keyboard move, day/night, reduced motion in browser DevTools, sound/music (user-triggered playback, stop), assist 3-second visibility and no interaction with preview overlay (click is blocked by overlay). Capture screenshots of the actual application. Run HTML/CSS validators yourself if course requires.
6. Record actual browser/version, starting state, steps, expected, actual, pass/fail, artifact and timestamp. Complete remaining checks before submitting.

## Manual test table (fill actual results)
| ID | Starting data & steps | Expected | Actual | Pass/fail | Browser/version / artifact |
|---|---|---|---|---|---|
| T1 | New 4×4, legal highlighted tile | One chain, one move | | | |
| T2 | Click non-aligned tile | No state change | | | |
| T3 | Reset after move/hint | Same initial board, count/time/quotas reset; no refund | | | |
| T4 | Complete and repeat old revision | Saved once; 409 repeated | | | |
| T5 | Three completions then abandon | No fourth skill record | | | |
| T6 | Two clients same collab revision | First accepted; second stale; converges | | | |
| T7 | Invalid JSON/invalid score fields | 400/422; no row changed | | | |
| T8 | Application-specific DB outage | 503, unsaved visit-only, then recover | | | |
| T9 | 390px and 1440px all boards | No page-wide overflow; accessible controls | | | |
| T10 | Music play/stop, reduced motion | No autoplay; explicit stop; animation disabled | | | |
