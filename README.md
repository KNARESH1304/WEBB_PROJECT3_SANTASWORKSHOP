# Santa's Workshop — Project 3 (Winter 2026)
**Selected version:** 01 · Santa's Workshop  
**Target track:** Graduate / CSC 6370 (assumed from the supplied graduate starter and master's program).  
**Student/team:** add your actual approved team roster and names before submission.

A revised project based on the supplied Christmas Puzzle starter. It retains the three festive picture assets and music/sound effects, but replaces the Node/Express server and disconnected screens with a same-origin HTML/CSS/JS + PHP + MySQL implementation.

## 1. Deploy to your course-assigned Codd database

Use the assigned Codd SSH/SFTP credentials and course MySQL username/database; never include passwords in Git, recordings, the ZIP or submission text. This package does not contain real credentials, does not create a database, and does not use a hosted replacement.

1. Unzip this archive. Copy **the contents of** the project directory into the Codd web folder for your project (example: `~/public_html/Project3/`). Keep `index.html`, `css.css`, `js/`, `assets/` and `api/` together. SQL, docs and tests may remain in your private checkout; don't publish configuration or database dumps.
2. SSH to Codd using the host and username provided by your course. From your private checkout run (replace placeholders; the CLI prompts for the password):
   ```bash
   mysql -h localhost -u YOUR_ASSIGNED_MYSQL_USER -p YOUR_ASSIGNED_DATABASE < sql/schema.sql
   ```
   Use the actual course-provided database host if it differs. Review the hand-written SQL before executing it. It only creates project-prefixed tables in the selected database. No Workbench/phpMyAdmin/automated schema generator is needed. Do not use the original starter's CREATE DATABASE command.
3. Copy `api/config.example.php` to `~/sw-config.php` (outside the web root).
   ```bash
   cp api/config.example.php ~/sw-config.php
   chmod 600 ~/sw-config.php
   ```
   Edit that private file with your assigned host/database/user/password. The default resolution assumes `~/public_html/Project3/api/`; if your folder depth is different, configure `SW_CONFIG` to the absolute private file path. Alternatively supply `SW_DB_HOST`, `SW_DB_NAME`, `SW_DB_USER`, `SW_DB_PASSWORD` using a secure server configuration approved by your instructor. PHP must be able to read the file; follow Codd's permissions guidance rather than exposing it publicly. PHP 7.3+ and PDO MySQL required.
4. On Codd, verify PHP syntax:
   ```bash
   for f in api/*.php tests/*.php; do php -l "$f" || exit 1; done
   php tests/rules.test.php
   ```
5. Open the actual course website URL, for example `https://codd.cs.gsu.edu/~YOUR_CODD_USERNAME/Project3/`. Register a test player, complete a real puzzle, reload, and verify the run and leaderboard in MySQL. Make a second test account for social verification.

If PHP responded with non-JSON, confirm that the deployed PHP is executed by Codd, not served as static text. If MySQL cannot connect, check assigned host/database/user, permission to read the private config and PDO driver. The UI reports errors and permits **visit-only practice**, which never claims to save scores.

## 2. Local verification and Codd test

Node tests do not need dependencies: `node tests/rules.test.js`. For PHP rules: `php tests/rules.test.php`.
For a local *practice-only* browser test, use a private static copy containing ONLY index.html, css.css, assets/ and js/ (never publicly serve the PHP source). Run a static HTTP server on port 8765 for that directory and use `node tests/browser.test.js` from the project root. Install Playwright in your own local development environment and set `CHROMIUM=/path/to/chrome` or use its installed browser. This test expects the API to be unavailable and exercises local practice; it is not an integration test.

Codd integration smoke test, only against your own app, intentionally creates real test data:
```bash
python3 tests/codd_smoke.py "https://codd.cs.gsu.edu/~YOUR_CODD_USERNAME/Project3/" --write-test-data
```
It creates two new test accounts, performs legal/rejected/duplicate actions, records three completions and abandons a fourth, exercises preference, gift share, magic, story and collaboration. It prints actual IDs/inputs, not passwords. The test leaves rows intact for your evidence. Verify the actual results in the MySQL CLI using the queries in `sql/evidence.sql`; do not delete unrelated rows.

### What was verified here
- JS syntax and 12 unit-test groups, including 450 solvable puzzles, replayed solution paths, rejected move, thresholds and regression.
- Python smoke test syntax.
- Browser test attempt blocked by missing Chromium executable. PHP CLI, PDO MySQL and Codd credentials unavailable in the editing workspace. The PHP/API/SQL flows are implemented but **not runtime-verified here**. Run the Codd test, PHP lint and manual browser checks before submitting. Do not represent unexecuted tests as passed.

## 3. Player workflow

- Choose 3×3, 4×4 (default), 6×6, 8×8 or 10×10; choose Auto, Santa, Reindeer or Elf imagery.
- Register/sign in for authoritative saved play. New delivery uses the predicted difficulty. Click or Tab/Enter a highlighted tile in the blank's row/column to slide the intervening chain. Invalid tiles do not change state. Timer starts at new run creation and stops on completion/abandon; one chain action = one move.
- Reset restores the exact stored starting board in a new run ID and abandons the old run, retaining account balance (spent magic is not refunded). New delivery abandons any previous active saved run. Abandon explicitly ends without skill update.
- Start music from the button; volume and playback rate increase during active play. Stop pauses music and effects. No reload autoplay. Reduced-motion CSS disables transitions/celebration animations.
- Hints cost 2 magic (greedy Manhattan suggestion, not optimal guarantee), previews cost 3 magic. Each lasts 3 seconds. Easy/Normal/Hard allow 3/2/1 hints and 2/1/1 previews. Starting/resetting creates fresh quotas; spending is not refunded. Every saved solo completion earns 4 magic and 100 XP.
- Appearance saves auto/manual picture preference and day/night palette to MySQL. Automatic theme maps Easy→Santa, Normal→Reindeer, Hard→Elf; explicit picture overrides Auto on the next solo run. Branching story puzzle configuration takes precedence. This is independent of page palette.
- Finish a 3×3 story run to unlock forest (3×3 reindeer) or toyshop (4×4 elf), then choose sled rescue (4×4 reindeer) or lantern trail (6×6 Santa). Story progress is persisted.
- Share earned gifts with accepted friends. Send invitation by username; recipient accepts. Invite a friend to a 3×3 collaborative board, then recipient accepts. Two clients poll every 1.8 seconds; participation and revision checked server-side. Collaborative results are separate from solo progression and scores.
- Ranking compares **completed solo runs of one size, difficulty and assistance class**, sorted by time seconds, then moves, then run ID. Practice results are never in MySQL.

## 4. Architecture and adaptation

`js/rules.js` pure operations and in-memory fallback; `js/app.js` UI state/rendering, async request boundary; `api/rules.php` authoritative matching rules; `api/index.php` validated operations; `api/bootstrap.php` PDO/authentication/session/CSRF; `sql/schema.sql` normalized table schema. Public API details are in `docs/API.md`.

Server owns board, start/end, move count, run status, allowances, gifts, skill and collaboration revision. All persisted solo modifications lock the account and run inside one transaction. A completion is only accepted when the server calculates the solved board from a legal action, not from a submitted score or screen event. Unique skill/run and gift keys enforce once-only effects; stale or repeated move/spend revisions return 409. Profile and leaderboard use real reads. Never retry an ambiguous timed-out write blindly: refresh the authoritative active run/history.

**Prediction (named rule: rolling three-run normalized performance):**
```
performance = min(10, .65 * moves / shuffle_steps
                      + .35 * elapsed_seconds / (12 * shuffle_steps))
estimate = mean(last up to 3 completed performances), cold-start 1.00
estimate <= .85 -> Hard
estimate <= 1.45 -> Normal
otherwise -> Easy
```
The estimated difficulty drives **generation**: 3/6/10 legal chain actions respectively, plus max(0, size−4). Generated boards start solved and each shuffle action preserves solvability; reverse actions form a stored solution path. Immediate reversals are skipped and a solved outcome is re-shuffled once. Shuffle step count is not guaranteed to equal optimal solution length. The adaptive estimate is updated only in the successful completion transaction, not abandon, reset, timer, preview, or collab. Prediction errors compare the pre-completion rolling estimate against actual performance, with fixed 1.00 baseline (chronological replay / online one-step-ahead evaluation; not a claim of universal predictive accuracy).

## 5. Known limitations and disclosure
- Full end-to-end verification requires real Codd PHP/MySQL, two accounts/clients, and deployment. No real deployment, URLs, fabricated scores, video, commit history or user contribution evidence is supplied.
- Hints are a bounded greedy strategy, not an optimal solver. No requirement for exhaustive solver in Santa version. Large boards can remain difficult.
- Timing uses server wall-clock seconds, including tab inactivity; score comparisons are separated by difficulty, size and assistance rather than by exact initial board. No anti-automation guarantee; browser clients can compute moves. Add rate limiting and stronger account abuse protection before wider public use. 
- Collaboration polls rather than using WebSockets; waits up to the poll interval for changes and intentionally rejects stale moves. Network failures may occur after a commit; refresh instead of assuming rollback.
- An authenticated run with a network error is not silently converted into a saved/fallback run. Practice is a separate, volatile mode. Login/session is same-origin, with HttpOnly, SameSite cookie, HTTPS secure flag where detectable, CSRF token and password hash.
- The code update was assisted by ChatGPT; verify, understand, review and adapt source yourself, especially SQL, and disclose assistance according to course policy. The supplied image/audio assets are reused from the starter; their original license details were not included. Verify redistribution permission before public publishing.
- Team names, approved proposal, Git repository, journal contributions, recorded video timestamps, and Codd deployment details must be supplied by the actual team. Keep the journal honest.

## 6. Submission
This ZIP contains deployment source and supporting materials, not the required iCollege final link text. The pasted rubric requires each member to upload a separate .txt containing the accessible live Codd URL, GitHub repository link and 20–25 minute video link. Use `docs/submission-links.txt` only as a template. Record 1080p, each member on camera explaining their attributable work, actual live Codd interactions and VS Code walkthrough. Title: Project3_[TeamName]_CSC6370 (or CSC4370_6370 for mixed level). Review the official course guide and verify grader access before December 14, 2026, 11:59 PM Eastern.
