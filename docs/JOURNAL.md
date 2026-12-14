# Development journal — starter audit and team template
This document records the actual assisted revision; fill in your own team work, review dates, evidence and commit IDs. Do not claim unperformed work.

## Starter audit (provided ZIP)
- Original source: Christmas_Puzzle_Project3-main (1).zip; archive comment commit 08038bb49b4f0e459ec9cfa367cdf9ad142c48d5.
- Existing Node/Express, mysql2 backend, multiple disconnected frontend pages, JavaScript puzzle class, festive assets and SQL schema.
- Original backend created a separate database and inserted powerup seed entries twice; not appropriate for course-assigned Codd schema.
- Original puzzle generated a random permutation until parity and complexity target matched; termination not guaranteed. Difficulty was adjusted during play every fifth move, not after successful completion. Original auth/user and progress depended on localStorage and backend localhost-oriented routes.
- Changes made with ChatGPT assistance: retained and converted starter images to consistently typed WebP, retained supplied audio; implemented Santa-only frontend and pure chain-slide rules; replaced backend with PHP PDO and prefixed hand-written SQL; added transactional completed-run adaptation, persisted preferences/social/story/gifts/magic, revision-controlled collaboration; added tests and setup/defense documentation.
- Verified here: twelve JS unit test groups pass, including 450 generated and reversed boards. Browser runtime unavailable, PHP/MySQL runtime unavailable. Live Codd/API and browser tests are pending. No fabricated deployment or commits.

## Team work (add actual records)
| Date/milestone | Issue / acceptance criterion | Owner | Actual changes and commit | Test evidence | Review / feedback |
|---|---|---|---|---|---|
| Requirements / proposal | Version 01, correct track, anchor | | | | |
| Game logic | Known transition, no mutation on reject, legal shuffle | | | | |
| PHP/DB | Auth + real read/write and duplicate prevention | | | | |
| UI + accessibility | 390/1440, all sizes, reduced motion | | | | |
| Graduate features | Six persisted feature demonstrations | | | | |
| Integration/release | Codd actual deployment, outage/recovery | | | | |
| 2026-12-14 / UI polish | Favicon and page metadata; shared board stops polling in hidden tabs; practice leaderboard orders P10 after P9; guest palette persists across reloads | Sattwik Bhattacharjee | Commits: "Add favicon, meta description…", "Pause collaborative board polling…", "Fix practice leaderboard tie-break…", "Remember page palette…" (AI-assisted with Claude, reviewed by me) | `node tests/rules.test.js` 12 groups pass; `php -l` clean on api/ and tests/; `php tests/rules.test.php` passes | |

## Attribution & reflection
- Record individual contributions and corresponding real Git commits, reviews and question selections. Do not invent history or claim the assistant-authored update as unassisted team work. Disclose assistant support and supplied asset origin per course policy.
- Record one personally reproduced bug and before/after outcome, failed alternative, actual fix and regression check.
- Reflect on an observed limitation and your next measurable improvement, using actual evidence.
