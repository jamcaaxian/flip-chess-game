/**
 * 存储层：D1 写入/查询、KV 配置缓存、通用工具
 */
import type { AIConfig, Difficulty, GameDto, LlmCallLogDto, MoveDto, TelemetryEventDto } from "./types";

export function uuid(prefix = ""): string {
    return `${prefix}${crypto.randomUUID()}`;
}

export function json(data: unknown, status = 200, extra?: Record<string, string>): Response {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type,Authorization",
            ...extra
        }
    });
}

/* ---------------- 对局 ---------------- */

export async function upsertGame(db: D1Database, game: GameDto): Promise<void> {
    const existing = await db.prepare("SELECT id FROM games WHERE id = ?").bind(game.id).first();
    if (existing) return; // 幂等键 gameId

    await db
        .prepare(
            `INSERT INTO games (id, mode, status, winner, move_count, difficulty, room_id, ai_meta, players, started_at, ended_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
            game.id,
            game.mode,
            game.status,
            game.winner,
            game.moveCount,
            game.difficulty,
            game.roomId,
            game.aiMeta ? JSON.stringify(game.aiMeta) : null,
            JSON.stringify(game.players ?? []),
            game.startedAt,
            game.endedAt
        )
        .run();
}

export async function upsertMoves(db: D1Database, moves: MoveDto[]): Promise<void> {
    if (moves.length === 0) return;
    const stmt = db.prepare(
        `INSERT OR IGNORE INTO moves
       (id, game_id, seq, player, from_x, from_y, to_x, to_y, flip_x, flip_y, landed, board_before, board_after, ts)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const m of moves) {
        await stmt
            .bind(
                m.id ?? uuid(),
                m.gameId,
                m.seq,
                m.player,
                m.from?.x ?? null,
                m.from?.y ?? null,
                m.to.x,
                m.to.y,
                m.flip?.x ?? null,
                m.flip?.y ?? null,
                m.landed ? 1 : 0,
                JSON.stringify(m.boardBefore),
                JSON.stringify(m.boardAfter),
                m.ts
            )
            .run();
    }
}

/* ---------------- 埋点 ---------------- */

export async function upsertTelemetry(db: D1Database, events: TelemetryEventDto[]): Promise<void> {
    if (events.length === 0) return;
    const stmt = db.prepare(
        "INSERT OR IGNORE INTO telemetry_events (id, session_id, event_type, data, ts) VALUES (?, ?, ?, ?, ?)"
    );
    for (const e of events) {
        await stmt.bind(e.id ?? uuid(), e.sessionId, e.eventType, e.data ? JSON.stringify(e.data) : null, e.ts).run();
    }
}

/* ---------------- LLM 调用日志 ---------------- */

export async function insertLlmLog(db: D1Database, log: LlmCallLogDto): Promise<void> {
    await db
        .prepare(
            `INSERT INTO llm_call_logs
         (id, game_id, provider, model, difficulty, prompt_version, prompt, response, status, latency_ms, prompt_tokens, completion_tokens, ts)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
            log.id,
            log.gameId,
            log.provider,
            log.model,
            log.difficulty,
            log.promptVersion,
            log.prompt,
            log.response,
            log.status,
            log.latencyMs,
            log.promptTokens,
            log.completionTokens,
            log.ts
        )
        .run();
}

/* ---------------- AIConfig（KV 缓存） ---------------- */

const CONFIGS_KV_KEY = "ai:configs";

function rowToConfig(row: Record<string, unknown>): AIConfig {
    return {
        id: String(row.id ?? ""),
        baseURL: String(row.base_url ?? ""),
        model: String(row.model ?? ""),
        apiKeyRef: String(row.api_key_ref ?? ""),
        enabled: Number(row.enabled ?? 1) === 1,
        prompts: (() => {
            try {
                return JSON.parse(String(row.prompts ?? "{}")) as Record<Difficulty, string>;
            } catch {
                return { easy: "", normal: "", hard: "" };
            }
        })(),
        maxRetries: Number(row.max_retries ?? 1),
        timeoutMs: Number(row.timeout_ms ?? 15000),
        isDefault: Number(row.is_default ?? 0) === 1,
        updatedAt: String(row.updated_at ?? "")
    };
}

/** 读取全部配置（KV 缓存优先，miss 时回源 D1 并回填） */
export async function listConfigs(db: D1Database, kv: KVNamespace): Promise<AIConfig[]> {
    const cached = await kv.get(CONFIGS_KV_KEY, "json");
    if (cached && Array.isArray(cached)) return cached as AIConfig[];
    const { results } = await db.prepare("SELECT * FROM ai_configs ORDER BY is_default DESC, updated_at DESC").all();
    const configs = (results as unknown as Record<string, unknown>[]).map(rowToConfig);
    await kv.put(CONFIGS_KV_KEY, JSON.stringify(configs), { expirationTtl: 300 });
    return configs;
}

/** 取默认（或第一个启用）配置 */
export async function getDefaultConfig(db: D1Database, kv: KVNamespace): Promise<AIConfig | null> {
    const configs = await listConfigs(db, kv);
    return configs.find(c => c.enabled && c.isDefault) ?? configs.find(c => c.enabled) ?? null;
}

/** 配置变更后使 KV 缓存失效（热更新） */
export async function invalidateConfigs(kv: KVNamespace): Promise<void> {
    await kv.delete(CONFIGS_KV_KEY);
}

/** 管理后台：写入配置 */
export async function writeConfig(db: D1Database, cfg: AIConfig): Promise<void> {
    await db
        .prepare(
            `INSERT INTO ai_configs (id, base_url, model, api_key_ref, enabled, prompts, max_retries, timeout_ms, is_default, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         base_url=excluded.base_url, model=excluded.model, api_key_ref=excluded.api_key_ref,
         enabled=excluded.enabled, prompts=excluded.prompts, max_retries=excluded.max_retries,
         timeout_ms=excluded.timeout_ms, is_default=excluded.is_default, updated_at=excluded.updated_at`
        )
        .bind(
            cfg.id,
            cfg.baseURL,
            cfg.model,
            cfg.apiKeyRef,
            cfg.enabled ? 1 : 0,
            JSON.stringify(cfg.prompts),
            cfg.maxRetries,
            cfg.timeoutMs,
            cfg.isDefault ? 1 : 0,
            cfg.updatedAt
        )
        .run();
}

export async function deleteConfig(db: D1Database, id: string): Promise<void> {
    await db.prepare("DELETE FROM ai_configs WHERE id = ?").bind(id).run();
}
