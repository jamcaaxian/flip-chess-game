-- FLIP 阴阳怪棋 — D1 初始表结构
-- 依据总纲 docs/PRD.md 第 5 章实体定义映射
CREATE TABLE
    IF NOT EXISTS games (
        id TEXT PRIMARY KEY,
        mode TEXT NOT NULL,
        status TEXT NOT NULL,
        winner TEXT,
        move_count INTEGER NOT NULL DEFAULT 0,
        difficulty TEXT,
        room_id TEXT,
        ai_meta TEXT,
        players TEXT NOT NULL DEFAULT '[]',
        started_at TEXT NOT NULL,
        ended_at TEXT
    );

CREATE TABLE
    IF NOT EXISTS moves (
        id TEXT PRIMARY KEY,
        game_id TEXT NOT NULL,
        seq INTEGER NOT NULL,
        player TEXT NOT NULL,
        from_x INTEGER,
        from_y INTEGER,
        to_x INTEGER NOT NULL,
        to_y INTEGER NOT NULL,
        flip_x INTEGER,
        flip_y INTEGER,
        landed INTEGER NOT NULL DEFAULT 0,
        board_before TEXT NOT NULL,
        board_after TEXT NOT NULL,
        ts TEXT NOT NULL,
        UNIQUE (game_id, seq)
    );

CREATE INDEX IF NOT EXISTS idx_moves_game ON moves (game_id, seq);

CREATE TABLE
    IF NOT EXISTS llm_call_logs (
        id TEXT PRIMARY KEY,
        game_id TEXT,
        provider TEXT NOT NULL,
        model TEXT NOT NULL,
        difficulty TEXT,
        prompt_version TEXT,
        prompt TEXT NOT NULL,
        response TEXT,
        status TEXT NOT NULL,
        latency_ms INTEGER,
        prompt_tokens INTEGER DEFAULT 0,
        completion_tokens INTEGER DEFAULT 0,
        ts TEXT NOT NULL
    );

CREATE INDEX IF NOT EXISTS idx_llm_ts ON llm_call_logs (ts);

CREATE INDEX IF NOT EXISTS idx_llm_game ON llm_call_logs (game_id);

CREATE TABLE
    IF NOT EXISTS ai_configs (
        id TEXT PRIMARY KEY,
        base_url TEXT NOT NULL,
        model TEXT NOT NULL,
        api_key_ref TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        prompts TEXT NOT NULL DEFAULT '{}',
        max_retries INTEGER NOT NULL DEFAULT 1,
        timeout_ms INTEGER NOT NULL DEFAULT 15000,
        is_default INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
    );

CREATE TABLE
    IF NOT EXISTS telemetry_events (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        data TEXT,
        ts TEXT NOT NULL
    );

CREATE INDEX IF NOT EXISTS idx_telemetry_ts ON telemetry_events (ts);

CREATE INDEX IF NOT EXISTS idx_telemetry_type ON telemetry_events (event_type);