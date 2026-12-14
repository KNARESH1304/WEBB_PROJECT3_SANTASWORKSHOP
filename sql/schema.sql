-- Review and executed on your assigned Codd database via the MySQL CLI.
-- No CREATE DATABASE, no guessed database name, no destructive DROP.
CREATE TABLE IF NOT EXISTS sw_users (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 username VARCHAR(32) NOT NULL UNIQUE,
 password_hash VARCHAR(255) NOT NULL,
 magic INT UNSIGNED NOT NULL DEFAULT 6,
 xp INT UNSIGNED NOT NULL DEFAULT 0,
 theme VARCHAR(12) NOT NULL DEFAULT 'auto',
 palette VARCHAR(8) NOT NULL DEFAULT 'night',
 story_stage TINYINT UNSIGNED NOT NULL DEFAULT 0,
 story_branch VARCHAR(24) NOT NULL DEFAULT '',
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sw_puzzles (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 board_size TINYINT UNSIGNED NOT NULL,
 difficulty TINYINT UNSIGNED NOT NULL,
 theme VARCHAR(12) NOT NULL,
 initial_board TEXT NOT NULL,
 solution_path TEXT NOT NULL,
 shuffle_steps INT UNSIGNED NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sw_runs (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id INT UNSIGNED NOT NULL,
 puzzle_id BIGINT UNSIGNED NOT NULL,
 board TEXT NOT NULL,
 action_path MEDIUMTEXT NOT NULL,
 status ENUM('active','completed','abandoned') NOT NULL DEFAULT 'active',
 moves INT UNSIGNED NOT NULL DEFAULT 0,
 hints INT UNSIGNED NOT NULL DEFAULT 0,
 previews INT UNSIGNED NOT NULL DEFAULT 0,
 assisted TINYINT UNSIGNED NOT NULL DEFAULT 0,
 revision INT UNSIGNED NOT NULL DEFAULT 0,
 story_stage TINYINT UNSIGNED NULL,
 started_at DATETIME NOT NULL,
 finished_at DATETIME NULL,
 elapsed INT UNSIGNED NOT NULL DEFAULT 0,
 CONSTRAINT sw_run_user FOREIGN KEY (user_id) REFERENCES sw_users(id),
 CONSTRAINT sw_run_puzzle FOREIGN KEY (puzzle_id) REFERENCES sw_puzzles(id),
 INDEX sw_history (user_id,status,id),
 INDEX sw_rank (status,puzzle_id,assisted,elapsed,moves,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sw_skill (
 run_id BIGINT UNSIGNED PRIMARY KEY,
 user_id INT UNSIGNED NOT NULL,
 performance DECIMAL(8,4) NOT NULL,
 predicted DECIMAL(8,4) NOT NULL,
 next_difficulty TINYINT UNSIGNED NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT sw_skill_run FOREIGN KEY (run_id) REFERENCES sw_runs(id),
 CONSTRAINT sw_skill_user FOREIGN KEY (user_id) REFERENCES sw_users(id),
 INDEX sw_skill_history (user_id,run_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sw_gifts (
 user_id INT UNSIGNED NOT NULL,
 gift VARCHAR(40) NOT NULL,
 run_id BIGINT UNSIGNED NOT NULL,
 shared TINYINT UNSIGNED NOT NULL DEFAULT 0,
 earned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,gift),
 FOREIGN KEY (user_id) REFERENCES sw_users(id),
 FOREIGN KEY (run_id) REFERENCES sw_runs(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sw_magic_events (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id INT UNSIGNED NOT NULL,
 run_id BIGINT UNSIGNED NOT NULL,
 revision INT UNSIGNED NOT NULL,
 delta INT NOT NULL,
 reason VARCHAR(16) NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY sw_magic_once (run_id,revision,reason),
 FOREIGN KEY (user_id) REFERENCES sw_users(id),
 FOREIGN KEY (run_id) REFERENCES sw_runs(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sw_friends (
 sender INT UNSIGNED NOT NULL,
 receiver INT UNSIGNED NOT NULL,
 status ENUM('pending','accepted') NOT NULL DEFAULT 'pending',
 PRIMARY KEY(sender,receiver),
 FOREIGN KEY (sender) REFERENCES sw_users(id),
 FOREIGN KEY (receiver) REFERENCES sw_users(id),
 INDEX sw_friend_in (receiver,status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sw_collabs (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 owner_id INT UNSIGNED NOT NULL,
 partner_id INT UNSIGNED NOT NULL,
 puzzle_id BIGINT UNSIGNED NOT NULL,
 board TEXT NOT NULL,
 moves INT UNSIGNED NOT NULL DEFAULT 0,
 revision INT UNSIGNED NOT NULL DEFAULT 0,
 status ENUM('invited','active','completed') NOT NULL DEFAULT 'invited',
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (owner_id) REFERENCES sw_users(id),
 FOREIGN KEY (partner_id) REFERENCES sw_users(id),
 FOREIGN KEY (puzzle_id) REFERENCES sw_puzzles(id),
 INDEX sw_collab_owner (owner_id,status),
 INDEX sw_collab_partner (partner_id,status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sw_collab_moves (
 collab_id BIGINT UNSIGNED NOT NULL,
 revision INT UNSIGNED NOT NULL,
 user_id INT UNSIGNED NOT NULL,
 tile_index INT UNSIGNED NOT NULL,
 PRIMARY KEY(collab_id,revision),
 FOREIGN KEY (collab_id) REFERENCES sw_collabs(id),
 FOREIGN KEY (user_id) REFERENCES sw_users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
