# Presentation and implementation defense preparation
Use this as a planning guide (not a substitute for your own code understanding). The official pages were not reachable during this update; coverage is based on the pasted official rubric. Read the actual Q&A guide for exact prompts. Fill all named speakers, timestamps and real evidence after deployment.

## Architecture anchor: required demonstration (Santa)
1. Use a fresh authenticated test account. Open PHP/JS source and Codd MySQL CLI. Start a 3×3 run; document run ID, starting board and stored solution path using `sql/evidence.sql`. Show a legal chain move and rejected non-aligned move with unchanged board/move count. Complete the run.
2. Complete two more saved runs. Record each ID, board size, difficulty, elapsed, moves, shuffle steps, normalized performance. From the three `sw_skill.performance` values calculate mean manually, classify Easy/Normal/Hard using README thresholds, and compare the Next Challenge card.
3. Start fourth run; record its generated difficulty. Make a move or wait, then abandon. Read sw_runs and sw_skill again. There should be four runs, three completed skill samples (plus any earlier reset/abandon rows if used); the estimate must be unchanged.
4. Explain why `finishRun` is invoked from the solved branch of the authoritative `move` operation, inside the transaction. A timer, screen event, reset or abandon is not a completion. Show failed/repeated revision rejection and exact unchanged skill count.
5. For a new run, use that predicted difficulty and inspect its shuffle length and assistance allowance. Use the actual measured outputs, not sample numbers.

Record these values:
| Run ID | Start board | Size | Difficulty | Shuffle actions | Moves | Seconds | Performance | Status |
|---|---|---|---|---|---|---|---|---|
| [actual 1] | | | | | | | | |
| [actual 2] | | | | | | | | |
| [actual 3] | | | | | | | | |
| [abandoned] | | | | | | | N/A | |

Prediction before abandoned run: [actual]  
Prediction after abandoned run: [actual]  
Source and recording timestamp: [actual]

## Q1–Q11 preparation (at least one each)
| Block | Relevant source | What to demonstrate / explain |
|---|---|---|
| Q1 Puzzle logic | js/rules.js slide, options; api/rules.php | Known 4×4 row chain: [1..15,0] → slide index 12 → final row [0,13,14,15]. Underlying adjacent swaps preserve solvability. Invalid index 0 produces null. Compare chain O(n) versus adjacent O(1) swap; number of user actions differs. |
| Q2 Data flow | js/app.js move, api/index.php move | Browser validates legality, then sends run ID/revision/index. Server returns authoritative board. Replay same revision after success: 409; refresh. Client busy lock alone cannot protect two tabs. |
| Q3 Persistence | sql/schema.sql, api/index.php finishRun | Explain FK relationships, run/skill uniqueness, atomic completion. Execute evidence.sql manually; compare EXPLAIN plan or measure actual leaderboard query before proposing index changes. No invented timing. |
| Q4 Validation | api/bootstrap.php, api/index.php | Send malformed JSON (400), wrong field type (422), unauthorized operation (401/403). Verify unchanged row. Validation has purpose: strict JSON types; membership check; user ownership; revision; move; solved state. |
| Q5 Accessibility | index.html, css.css, fillBoard | Tab then Enter on movable tile; use status announcement and focus; test day/night and prefers reduced motion. Keeping tile nodes stable avoids losing keyboard focus on legal moves. Verify manually. |
| Q6 Responsive | css.css, tests/browser.test.js | Run at actual 390px and 1440px. Compare CSS transforms vs rebuild grid on every action (stable identity/keyboard focus vs simpler DOM). Test all five board sizes and labelled scroll regions. |
| Q7 Planning | docs/JOURNAL.md | Trace plan from API migration risk to requirements, issue/acceptance test and your actual team review. Compare plan/actual and record evidence. |
| Q8 Iteration | docs/JOURNAL.md, tests/rules.test.js | Show starter move-time difficulty behavior (5th move raises difficulty without completion); revised completion-only rule. Discuss cross-layer risk of stale revisions. Record actual commits and failing/passing checks. |
| Q9 Collaboration | docs/JOURNAL.md | Identify actual teammate activity/handoff, issue/review and resulting change; do not substitute fake contributions. In-app social feature is not evidence of team collaboration. |
| Q10 Architecture | api/index.php, js/app.js | Compare trusting client scores (simpler/faster but forgeable) vs server authoritative move-by-move (more requests, protects state). Evaluate actual request latency and polling tradeoff. |
| Q11 Release | README, schema, tests, browser/network | Show deployed revision and real database read/write, app-only outage simulation and recovery. Explain credentials, grading access and remaining limits. |

## Q12 implementation defense (all five)
**D1 — Full feature trace:** Show a real final chain move: HTML tile button/position, JS legality and request payload, PHP run ownership/revision/board update, completion transaction, sw_skill/sw_gifts/sw_magic_events writes and fresh profile/leaderboard reads. Replay same action with old revision; expect 409 and no second reward. Show SQL run ID and response.

**D2 — Bug, fix, evidence:** Starter's `applyVersionEffects` changed difficulty every fifth move based on prior average, violating completion-boundary semantics. The starter also had an unbounded random shuffle/difficulty loop. Revised pure generator constructs a legal path, and PHP only updates skill in `finishRun`. The JS regression test models the old rule (counterexample), then checks unchanged estimate with incomplete play. For grading, reproduce actual original before/after and show your team's Git diff/commits and additional bug if required; the supplied starter defect is not represented as a team-introduced defect.

**D3 — Architecture trade-off:** Compare parity-filtered random permutation versus bounded legal chain shuffle. Random permutation may be solvable when parity is checked but doesn't provide a known replayable path or predictable step budget. Legal shuffle performs a fixed number of chain moves (each at most n−1 swaps), supplies reverse path, guarantees reachability; generation may repeat states and the path is non-optimal. Run the 450-board JS test; record measured runtime using your machine (e.g. `time node tests/rules.test.js`). If greater mixing/target distance is needed, add measured distance filtering with finite retry limit. Also compare server validation tradeoff against client-only scoring.

**D4 — Integrity/rejection:** In the collaborative board, send two requests using the same revision. First accepted updates board and revision; second rejects 409. Check both clients converge with polling. For magic spend, replay same revision after accepted hint; balance unchanged on rejected repeat. Explain unique event key and transaction. If a response times out after commit, refresh; no guaranteed automatic idempotent retry response.

**D5 — Fragile area/refactor:** Current API uses one dispatch file and PHP/JS mirrored rules. Risk: rule divergence, request latency, complex transaction testing. First add cross-language shared fixture tests, then split routes/services without changing request shapes, add transaction/integration regression checks and compare response behavior; finally consider batching noncompetitive input with explicit revision-checked replay. Keep the current tagged release for rollback, measure number of parity discrepancies (target zero), 95th percentile latency and unexpected error count. Do not claim the refactor is completed.

## Smoke evidence and recording outline (20–25 minutes)
- 0–2 min: approved version, track, roster, goal and interface.
- 2–6 min: board movement, invalid move, all sizes, themes, keyboard, reduced motion, audio start/stop; Q1, Q5, Q6.
- 6–11 min: real run completion, DB inspection and leaderboard reload, anchor 3 completions + rejected fourth; Q2–Q4, D1/D4. Prepare tractable 3×3 runs and show actual evidence.
- 11–15 min: advanced themes, magic, gifts, story, two-client collaboration, prediction MAE vs baseline; cite source and actual rows.
- 15–19 min: architecture comparison, regression and code walkthrough; Q7–Q10, D2/D3/D5.
- 19–22 min: release setup, Codd scoped outage/test recovery, limitations, Q11 and contributions. Keep full runtime 1200–1500 seconds.
- Every actual teammate on camera, explaining own work, with accessible 1080p recording.

## Answer index — fill with actual contributors and timestamps
| Question | Speaker | Level | Source/artifact | Video timestamp |
|---|---|---|---|---|
| Q1 | | | | |
| Q2 | | | | |
| Q3 | | | | |
| Q4 | | | | |
| Q5 | | | | |
| Q6 | | | | |
| Q7 | | | | |
| Q8 | | | | |
| Q9 | | | | |
| Q10 | | | | |
| Q11 | | | | |
| Q12 D1 | | | | |
| Q12 D2 | | | | |
| Q12 D3 | | | | |
| Q12 D4 | | | | |
| Q12 D5 | | | | |
