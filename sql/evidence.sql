-- Run manually in your assigned  Codd MySQL CLI after real gameplay.
-- Inspect your own username (replace YOUR_TEST_USERNAME only).
SELECT DATABASE();
SHOW TABLES LIKE 'sw_%';
SELECT id,username,magic,xp,theme,palette,story_stage,story_branch
FROM sw_users WHERE username='YOUR_TEST_USERNAME';
SELECT r.id,r.status,p.board_size,p.difficulty,r.moves,r.elapsed,r.assisted,r.revision,
       p.initial_board,p.solution_path,r.board,r.action_path
FROM sw_runs r JOIN sw_puzzles p ON p.id=r.puzzle_id
JOIN sw_users u ON u.id=r.user_id WHERE u.username='YOUR_TEST_USERNAME'
ORDER BY r.id;
SELECT s.run_id,s.performance,s.predicted,s.next_difficulty FROM sw_skill s
JOIN sw_users u ON u.id=s.user_id WHERE u.username='YOUR_TEST_USERNAME' ORDER BY s.run_id;
SELECT COUNT(*) AS unexpected FROM sw_skill s JOIN sw_runs r ON r.id=s.run_id
WHERE r.status <> 'completed';
SELECT g.gift,g.shared,g.run_id FROM sw_gifts g JOIN sw_users u ON u.id=g.user_id
WHERE u.username='YOUR_TEST_USERNAME';
SELECT m.run_id,m.revision,m.delta,m.reason FROM sw_magic_events m
JOIN sw_users u ON u.id=m.user_id WHERE u.username='YOUR_TEST_USERNAME' ORDER BY m.id;
SELECT c.id,c.status,c.revision,c.moves,c.board FROM sw_collabs c ORDER BY c.id DESC LIMIT 10;
SELECT c.collab_id,c.revision,c.user_id,c.tile_index FROM sw_collab_moves c ORDER BY c.collab_id,c.revision;
EXPLAIN SELECT u.username,r.id,r.moves,r.elapsed
FROM sw_runs r JOIN sw_users u ON u.id=r.user_id JOIN sw_puzzles p ON p.id=r.puzzle_id
WHERE r.status='completed' AND p.board_size=4 AND p.difficulty=2 AND r.assisted=0
ORDER BY r.elapsed,r.moves,r.id LIMIT 20;
