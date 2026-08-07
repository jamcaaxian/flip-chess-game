/**
 * Worker 入口与路由：
 * - /api/llm/move         LLM 代理
 * - /api/ws               在线对战房间（WebSocket → Durable Object）
 * - /api/games            对局上报（幂等）
 * - /api/telemetry        埋点批量上报
 * - /api/admin/*          管理 API（Bearer 口令鉴权）
 * - 其余                  Static Assets 托管
 */
import { isRateLimited, runLlmMove } from "./llm";
import { json, upsertGame, upsertMoves, upsertTelemetry, uuid } from "./store";
import { handleAdmin } from "./admin";
import type { Env, GameDto, MoveDto, TelemetryEventDto } from "./types";

export { FlipGameObject } from "./room";

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        const url = new URL(request.url);
        const path = url.pathname;

        try {
            if (path === "/api/llm/move" && request.method === "POST") {
                return await handleLlmMove(request, env);
            }
            if (path === "/api/ws") {
                return await handleWs(request, env);
            }
            if (path === "/api/games" && request.method === "POST") {
                return await handleGames(request, env);
            }
            if (path === "/api/telemetry" && request.method === "POST") {
                return await handleTelemetry(request, env);
            }
            if (path.startsWith("/api/admin")) {
                return await handleAdmin(request, env, url);
            }
        } catch (e) {
            return json({ error: e instanceof Error ? e.message : "internal error" }, 500);
        }

        // 静态资源（游戏端 / 管理后台）
        return env.ASSETS.fetch(request);
    }
} satisfies ExportedHandler<Env>;

/* ---------------- LLM 代理 ---------------- */

async function handleLlmMove(request: Request, env: Env): Promise<Response> {
    const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
    const limitPerMin = Number(env.LLM_RATE_LIMIT_PER_MIN ?? "30") || 30;
    if (await isRateLimited(env.FLIP_KV, ip, limitPerMin)) {
        return json({ move: null, status: "error", reason: "rate_limited" }, 429);
    }

    let body: Parameters<typeof runLlmMove>[1];
    try {
        body = (await request.json()) as Parameters<typeof runLlmMove>[1];
    } catch {
        return json({ move: null, status: "error", reason: "invalid body" }, 400);
    }
    if (!body || typeof body.gameId !== "string" || typeof body.seq !== "number") {
        return json({ move: null, status: "error", reason: "invalid body" }, 400);
    }

    // 幂等键 gameId+seq：命中缓存直接返回（防重复计费）
    const idemKey = `llm:${body.gameId}:${body.seq}`;
    const cached = await env.FLIP_KV.get(idemKey, "json");
    if (cached) return json(cached);

    const result = await runLlmMove(env, body);

    // 仅成功结果可缓存；失败/降级不缓存（允许重试）
    if (result.move) {
        await env.FLIP_KV.put(idemKey, JSON.stringify(result), { expirationTtl: 60 * 60 * 24 });
    }

    return json(result);
}

/* ---------------- 在线对战房间 ---------------- */

async function handleWs(request: Request, env: Env): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
        return json({ error: "websocket upgrade required" }, 400);
    }
    const url = new URL(request.url);
    const room = url.searchParams.get("room") ?? "default";
    const id = env.FLIP_GAME_OBJECT.idFromName(room);
    const stub = env.FLIP_GAME_OBJECT.get(id);
    return stub.fetch(request);
}

/* ---------------- 数据采集 ---------------- */

async function handleGames(request: Request, env: Env): Promise<Response> {
    const body = (await request.json().catch(() => null)) as {
        game?: Partial<GameDto>;
        moves?: Partial<MoveDto>[];
    } | null;
    if (!body?.game?.id) return json({ ok: false, error: "game.id required" }, 400);

    const game: GameDto = {
        id: body.game.id,
        mode: body.game.mode ?? "local",
        status: body.game.status ?? "finished",
        winner: body.game.winner ?? null,
        moveCount: body.game.moveCount ?? 0,
        difficulty: body.game.difficulty ?? null,
        roomId: body.game.roomId ?? null,
        aiMeta: body.game.aiMeta ?? null,
        players: (body.game.players ?? []) as GameDto["players"],
        startedAt: body.game.startedAt ?? new Date().toISOString(),
        endedAt: body.game.endedAt ?? null
    };
    const moves: MoveDto[] = (body.moves ?? []).map((m, i) => ({
        id: m.id ?? uuid(),
        gameId: game.id,
        seq: m.seq ?? i + 1,
        player: m.player ?? "black",
        from: m.from ?? null,
        to: m.to ?? { x: 0, y: 0 },
        flip: m.flip ?? null,
        landed: m.landed ?? false,
        boardBefore: m.boardBefore ?? [],
        boardAfter: m.boardAfter ?? [],
        ts: m.ts ?? new Date().toISOString()
    }));

    try {
        await upsertGame(env.FLIP_DB, game);
        await upsertMoves(env.FLIP_DB, moves);
        return json({ ok: true });
    } catch (e) {
        return json({ ok: false, error: e instanceof Error ? e.message : "write failed" }, 500);
    }
}

async function handleTelemetry(request: Request, env: Env): Promise<Response> {
    const body = (await request.json().catch(() => null)) as { events?: Partial<TelemetryEventDto>[] } | null;
    const events = body?.events;
    if (!Array.isArray(events)) return json({ ok: false, error: "events required" }, 400);

    const list: TelemetryEventDto[] = events.map(e => ({
        id: e.id ?? uuid(),
        sessionId: e.sessionId ?? "",
        eventType: e.eventType ?? "",
        data: e.data ?? null,
        ts: e.ts ?? new Date().toISOString()
    }));

    try {
        await upsertTelemetry(env.FLIP_DB, list);
        return json({ ok: true });
    } catch (e) {
        return json({ ok: false, error: e instanceof Error ? e.message : "write failed" }, 500);
    }
}
