# PHP API contract
Base: same-origin `api/index.php?action=ACTION`. GET is read-only. POST requires JSON object, content type application/json, and X-CSRF-Token from GET session (or later authentication response). Send cookies with requests. Integer JSON fields are actual integers, not numeric strings. No client-provided final score is accepted.

All successes: HTTP 200 `{"ok":true,...}`. Failures: `{"ok":false,"error":"safe message"}`, HTTP 400 malformed JSON, 401 no authentication/invalid login, 403 CSRF or forbidden friendship action, 404 unknown resource, 405 wrong HTTP method, 409 stale/conflicting/closed/duplicate action, 413 oversized request, 415 wrong content type, 422 invalid values or non-legal move, 503 database unavailable, 500 internal error. Network timeout is a client condition (not a confirmation of database failure). No raw SQL/credentials returned.

| Action | Method | Required data / response |
|---|---|---|
| session | GET | csrf, signedIn |
| register/login | POST | username (3–32 letters/numbers/underscore), password (8–72 bytes); csrf, profile |
| logout | POST | {}; fresh csrf |
| profile | GET | profile (user, stats, prediction, evaluation, history, gifts, active run) |
| preferences | POST | theme auto/santa/reindeer/elf, palette day/night; profile |
| start | POST | size 3/4/6/8/10, mode auto/santa/reindeer/elf, kind solo/story; run, profile |
| reset, abandon | POST | id, revision; run (null for abandon), profile |
| move | POST | id, revision, index; run, profile; next on completion |
| assist | POST | id, revision, kind hint/preview; run, profile; hint index for hint |
| story_choice | POST | choice forest/toyshop or sled/lantern depending on saved stage; profile |
| share_gift | POST | gift, shared 0/1; profile |
| friend_request | POST | username; profile |
| friend_accept | POST | sender user ID; profile |
| social | GET | friends, shared friends' gifts, collabs |
| invite | POST | friend user ID; collab, profile |
| collab_accept | POST | id; collab, profile |
| collab_move | POST | id, revision, index; collab, profile |
| collab | GET | query id; collab |
| leaderboard | GET | query size, difficulty 1–3, assisted 0/1; scores |

A move response includes run ID, status, board size, current board array (0 blank), theme, difficulty, elapsed seconds, move count, hint/preview consumption, revision and shuffle_steps. Reset starts a new run using original puzzle ID. The public run object intentionally excludes the stored solution path and action history; instructors can inspect these with the assigned database CLI.

Example trace: inspect actual browser Network entry for move; record request id/revision/index and returned board/revision/status. The server locks user row, selects run by authenticated user+ID, validates revision and legal chain, calculates updated board, writes run. If solved, the same transaction writes unique skill row, gift(s), earned magic, XP, story transition; then response returns actual profile/board. Compare to CLI records.
