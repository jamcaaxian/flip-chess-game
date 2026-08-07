/**
 * 管理 API：/api/admin/*，统一 Bearer 访问口令鉴权
 */
import type { AIConfig, Env } from "./types";
import { deleteConfig, invalidateConfigs, json, listConfigs, uuid, writeConfig } from "./store";

function unauthorized(): Response {
    return json({ error: "unauthorized" }, 401);
}

function parseId(path: string, prefix: string): string | null {
    if (!path.startsWith(prefix)) return null;
    const rest = path.slice(prefix.length).replace(/^\/+/, "");
    return rest.length > 0 ? decodeURIComponent(rest) : null;
}

function rowToJson(row: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = { ...row };
    for (const key of ["ai_meta", "players", "board_before", "board_after", "prompts", "data"]) {
        if (typeof out[key] === "string") {
            try {
                out[key] = JSON.parse(out[key] as string);
            } catch {
                /* 保留原文 */
            }
        }
    }
    return out;
}

export async function handleAdmin(request: Request, env: Env, url: URL): Promise<Response> {
    if (request.method === "OPTIONS") {
        return new Response(null, {
            status: 204,
            headers: {
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
                "Access-Control-Allow-Headers": "Content-Type,Authorization"
            }
        });
    }

    const token = (request.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (token !== env.ADMIN_TOKEN || !env.ADMIN_TOKEN) return unauthorized();

    const path = url.pathname;
    const method = request.method;

    /* ---- 统计仪表盘 ---- */
    if (path === "/api/admin/stats" && method === "GET") {
        return json(await buildStats(env));
    }

    /* ---- AI 配置 ---- */
    if (path === "/api/admin/ai-config" && method === "GET") {
        return json(await listConfigs(env.FLIP_DB, env.FLIP_KV));
    }
    if (path === "/api/admin/ai-config" && method === "POST") {
        const body = (await request.json().catch(() => null)) as Partial<AIConfig> | null;
        if (!body || !body.baseURL || !body.model) return json({ error: "baseURL and model required" }, 400);
        const cfg: AIConfig = {
            id: body.id ?? `cfg_${uuid("")}`,
            baseURL: body.baseURL,
            model: body.model,
            apiKeyRef: body.apiKeyRef ?? "",
            enabled: body.enabled ?? true,
            prompts: {
                easy: body.prompts?.easy ?? "",
                normal: body.prompts?.normal ?? "",
                hard: body.prompts?.hard ?? ""
            },
            maxRetries: body.maxRetries ?? 1,
            timeoutMs: body.timeoutMs ?? 15000,
            isDefault: body.isDefault ?? false,
            updatedAt: new Date().toISOString()
        };
        await writeConfig(env.FLIP_DB, cfg);
        await invalidateConfigs(env.FLIP_KV);
        return json({ ok: true, config: cfg });
    }
    const configId = parseId(path, "/api/admin/ai-config");
    if (configId && method === "PUT") {
        const body = (await request.json().catch(() => null)) as Partial<AIConfig> | null;
        if (!body) return json({ error: "invalid body" }, 400);
        const existing = (await listConfigs(env.FLIP_DB, env.FLIP_KV)).find(c => c.id === configId);
        if (!existing) return json({ error: "not found" }, 404);
        const cfg: AIConfig = {
            ...existing,
            ...body,
            prompts: { ...existing.prompts, ...(body.prompts ?? {}) },
            updatedAt: new Date().toISOString()
        };
        await writeConfig(env.FLIP_DB, cfg);
        await invalidateConfigs(env.FLIP_KV);
        return json({ ok: true, config: cfg });
    }
    if (configId && method === "DELETE") {
        await deleteConfig(env.FLIP_DB, configId);
        await invalidateConfigs(env.FLIP_KV);
        return json({ ok: true });
    }

    /* ---- 对局明细 ---- */
    if (path === "/api/admin/games" && method === "GET") {
        const limit = clamp(Number(url.searchParams.get("limit") ?? 50), 1, 200);
        const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0));
        const { results } = await env.FLIP_DB.prepare("SELECT * FROM games ORDER BY started_at DESC LIMIT ? OFFSET ?")
            .bind(limit, offset)
            .all();
        const total = await env.FLIP_DB.prepare("SELECT COUNT(*) AS n FROM games").first();
        return json({
            total: Number((total as { n?: number } | null)?.n ?? 0),
            games: (results as unknown as Record<string, unknown>[]).map(rowToJson)
        });
    }
    const gameId = parseId(path, "/api/admin/games");
    if (gameId && method === "GET") {
        const game = await env.FLIP_DB.prepare("SELECT * FROM games WHERE id = ?").bind(gameId).first();
        if (!game) return json({ error: "not found" }, 404);
        const { results } = await env.FLIP_DB.prepare("SELECT * FROM moves WHERE game_id = ? ORDER BY seq ASC")
            .bind(gameId)
            .all();
        return json({
            game: rowToJson(game as unknown as Record<string, unknown>),
            moves: (results as unknown as Record<string, unknown>[]).map(rowToJson)
        });
    }

    /* ---- LLM 日志 ---- */
    if (path === "/api/admin/llm-logs" && method === "GET") {
        const limit = clamp(Number(url.searchParams.get("limit") ?? 50), 1, 200);
        const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0));
        const { results } = await env.FLIP_DB.prepare("SELECT * FROM llm_call_logs ORDER BY ts DESC LIMIT ? OFFSET ?")
            .bind(limit, offset)
            .all();
        return json({ logs: results as unknown as Record<string, unknown>[] });
    }
    const logId = parseId(path, "/api/admin/llm-logs");
    if (logId && method === "GET") {
        const log = await env.FLIP_DB.prepare("SELECT * FROM llm_call_logs WHERE id = ?").bind(logId).first();
        if (!log) return json({ error: "not found" }, 404);
        return json({ log });
    }

    /* ---- 行为埋点 ---- */
    if (path === "/api/admin/telemetry" && method === "GET") {
        const limit = clamp(Number(url.searchParams.get("limit") ?? 50), 1, 500);
        const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0));
        const eventType = url.searchParams.get("eventType");
        if (eventType) {
            const { results } = await env.FLIP_DB.prepare(
                "SELECT * FROM telemetry_events WHERE event_type = ? ORDER BY ts DESC LIMIT ? OFFSET ?"
            )
                .bind(eventType, limit, offset)
                .all();
            return json({ events: (results as unknown as Record<string, unknown>[]).map(rowToJson) });
        }
        const { results } = await env.FLIP_DB.prepare(
            "SELECT * FROM telemetry_events ORDER BY ts DESC LIMIT ? OFFSET ?"
        )
            .bind(limit, offset)
            .all();
        return json({ events: (results as unknown as Record<string, unknown>[]).map(rowToJson) });
    }

    /* ---- 导出（NDJSON，分片） ---- */
    if (path === "/api/admin/export" && method === "GET") {
        const type = url.searchParams.get("type") ?? "games";
        return exportNdjson(env, type);
    }

    return json({ error: "not found" }, 404);
}

function clamp(n: number, min: number, max: number): number {
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
}

async function buildStats(env: Env): Promise<Record<string, unknown>> {
    const db = env.FLIP_DB;
    const [gameTotal, byMode, byWinner, llmStatus, llmAgg, telemetry] = await Promise.all([
        db.prepare("SELECT COUNT(*) AS n FROM games").first(),
        db.prepare("SELECT mode, status, COUNT(*) AS n FROM games GROUP BY mode, status").all(),
        db.prepare("SELECT winner, COUNT(*) AS n FROM games GROUP BY winner").all(),
        db.prepare("SELECT status, COUNT(*) AS n FROM llm_call_logs GROUP BY status").all(),
        db
            .prepare(
                "SELECT COUNT(*) AS n, AVG(latency_ms) AS avg_latency, SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) AS ok FROM llm_call_logs"
            )
            .first(),
        db.prepare("SELECT event_type, COUNT(*) AS n FROM telemetry_events GROUP BY event_type ORDER BY n DESC").all()
    ]);

    const llmTotal = Number((llmAgg as { n?: number } | null)?.n ?? 0);
    return {
        games: {
            total: Number((gameTotal as { n?: number } | null)?.n ?? 0),
            byMode: byMode.results,
            byWinner: byWinner.results
        },
        llm: {
            total: llmTotal,
            byStatus: llmStatus.results,
            successRate:
                llmTotal > 0 ?
                    Number((((llmAgg as { ok?: number } | null)?.ok ?? 0) / llmTotal) * 100).toFixed(1)
                :   null,
            avgLatencyMs:
                llmAgg ? Math.round(Number((llmAgg as { avg_latency?: number } | null)?.avg_latency ?? 0)) : null
        },
        telemetry: telemetry.results
    };
}

async function exportNdjson(env: Env, type: string): Promise<Response> {
    const db = env.FLIP_DB;
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
            try {
                if (type === "llm-logs") {
                    const pageSize = 500;
                    let offset = 0;
                    for (;;) {
                        const { results } = await db
                            .prepare("SELECT * FROM llm_call_logs ORDER BY ts ASC LIMIT ? OFFSET ?")
                            .bind(pageSize, offset)
                            .all();
                        const rows = results as unknown as Record<string, unknown>[];
                        if (rows.length === 0) break;
                        for (const r of rows) {
                            controller.enqueue(encoder.encode(`${JSON.stringify(r)}\n`));
                        }
                        if (rows.length < pageSize) break;
                        offset += pageSize;
                    }
                } else {
                    // games：对局 + 全部 Move
                    const pageSize = 200;
                    let offset = 0;
                    for (;;) {
                        const { results } = await db
                            .prepare("SELECT * FROM games ORDER BY started_at ASC LIMIT ? OFFSET ?")
                            .bind(pageSize, offset)
                            .all();
                        const rows = results as unknown as Record<string, unknown>[];
                        if (rows.length === 0) break;
                        for (const g of rows) {
                            const gameId = String(g.id);
                            const { results: moveRows } = await db
                                .prepare("SELECT * FROM moves WHERE game_id = ? ORDER BY seq ASC")
                                .bind(gameId)
                                .all();
                            controller.enqueue(
                                encoder.encode(
                                    `${JSON.stringify({ game: rowToJson(g), moves: (moveRows as unknown as Record<string, unknown>[]).map(rowToJson) })}\n`
                                )
                            );
                        }
                        if (rows.length < pageSize) break;
                        offset += pageSize;
                    }
                }
            } catch (e) {
                controller.enqueue(
                    encoder.encode(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }))
                );
            } finally {
                controller.close();
            }
        }
    });

    return new Response(stream, {
        headers: {
            "Content-Type": "application/x-ndjson; charset=utf-8",
            "Content-Disposition": `attachment; filename="${type}-export.ndjson"`
        }
    });
}
