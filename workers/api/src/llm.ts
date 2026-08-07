/**
 * LLM 代理：ChatCompletion 兼容调用、结构化 JSON 走子、合法性校验、重试/超时/降级、日志落库
 */
import {
    getValidMoves,
    recordToEntry,
    replayRecords,
    serializeBoard,
    type GameState,
    type Move,
    type Piece,
    type Pos,
    type Side,
    type Team
} from "@flip/rules";
import type { AIConfig, AiMoveResult, Env, LlmCallLogDto, LlmRequest } from "./types";
import { getDefaultConfig, insertLlmLog, listConfigs, uuid } from "./store";

const DIFFICULTIES: Array<keyof AIConfig["prompts"]> = ["easy", "normal", "hard"];

/* ---------------- 局面重建（history 权威，board 兜底） ---------------- */

export function reconstructState(req: LlmRequest): GameState | null {
    if (req.history && req.history.length > 0) {
        const states = replayRecords(req.history);
        return states[states.length - 1] ?? null;
    }
    return stateFromBoard(req.board, req.player);
}

function stateFromBoard(board: number[][], turn: Team): GameState | null {
    const ids = ["a", "b", "c", "d", "e", "f", "g"];
    const pieces: Piece[] = [];
    const teams: Team[] = ["black", "white"];
    for (const team of teams) {
        const found: Array<{ x: number; y: number; side: Side }> = [];
        for (let x = 0; x < 7; x++) {
            const col = board[x];
            if (!col) continue;
            for (let y = 0; y < 7; y++) {
                const v = col[y];
                if (team === "black" && (v === 1 || v === 2)) {
                    found.push({ x: x + 1, y: y + 1, side: v === 1 ? 1 : 0 });
                } else if (team === "white" && (v === 3 || v === 4)) {
                    found.push({ x: x + 1, y: y + 1, side: v === 3 ? 1 : 0 });
                }
            }
        }
        found.forEach((p, i) => {
            pieces.push({ id: ids[i] ?? "x", team, side: p.side, pos: { x: p.x, y: p.y }, landed: false });
        });
    }
    return { pieces, landCount: 0, turn };
}

/* ---------------- 提示词 ---------------- */

function boardText(state: GameState): string {
    const board = serializeBoard(state);
    const lines: string[] = ["      y=1  y=2  y=3  y=4  y=5  y=6  y=7"];
    for (let x = 0; x < 7; x++) {
        const col = board[x] ?? [];
        const row = col
            .map(v =>
                v === -1 ? " . "
                : v === 0 ? " · "
                : v === 1 ? " B "
                : v === 2 ? " b "
                : v === 3 ? " W "
                : " w "
            )
            .join("");
        lines.push(`x=${x + 1}: ${row}`);
    }
    return lines.join("\n");
}

function historyText(history: string[]): string {
    const last = history.slice(-10);
    return last
        .map((r, i) => {
            const e = recordToEntry(r);
            return `move ${history.length - last.length + i + 1}: ${e.team} from (${e.from.x},${e.from.y}) to (${e.to.x},${e.to.y})${e.landed ? " LAND" : ""}${e.flip ? ` flip (${e.flip.x},${e.flip.y})` : ""}`;
        })
        .join("\n");
}

function difficultyStrategy(difficulty: string, custom?: string): string {
    if (custom && custom.trim()) return custom.trim();
    if (difficulty === "easy") {
        return "You play simply: prefer a jump that flips an opponent piece if available, otherwise slide safely. Avoid risky moves.";
    }
    if (difficulty === "hard") {
        return "Play at a high level: think several moves ahead. Maximize flipping opponent pieces while minimizing your own flips, control the center and island landings, and consider forcing the opponent into bad positions.";
    }
    return "Play solidly: flip opponent pieces when safe, protect your positive pieces from being flipped, and consider landing a reversed piece on the center when it helps.";
}

export function buildPrompt(state: GameState, req: LlmRequest, cfg: AIConfig): string {
    const team = req.player;
    const minePos = team === "black" ? "B/b" : "W/w";
    const strategy = difficultyStrategy(req.difficulty, cfg.prompts[req.difficulty] ?? "");
    const history = req.history && req.history.length > 0 ? `\nRecord so far:\n${historyText(req.history)}\n` : "";
    return [
        `You are playing FLIP, a strategy board game on a hexagonal board. You are the ${team} player (your pieces are ${minePos}).`,
        "",
        "Board (x = column, y = row). Legend: B = your positive piece, b = your reversed piece, W = opponent positive, w = opponent reversed, · = empty, . = outside the board.",
        "",
        boardText(state),
        history,
        "Rules for your turn:",
        "- Reversed pieces (b/w) MUST slide to the END of their line in one of 6 directions (up, up-right, down-right, down, down-left, up-left): the last empty cell before a blocking piece or the board edge. They cannot stop on intermediate cells.",
        "- Positive pieces (B/W) jump exactly 2 cells in one of 6 directions. The destination must be empty and must NOT be the center cell (4,4). If the cell in between contains a piece, that piece is flipped (positive <-> reversed).",
        '- If a reversed piece\'s slide ENDS on the center (4,4), it leaves the board ("lands") and becomes positive — usually a strong move.',
        "- You win when all your pieces on the board are positive, or all opponent pieces on the board are reversed.",
        "",
        strategy,
        "",
        'Return ONLY a JSON object in this exact shape: {"from": [x, y], "to": [x, y]}',
        "Choose a legal move for your turn. from = one of your pieces, to = its destination."
    ].join("\n");
}

/* ---------------- ChatCompletion 调用 ---------------- */

interface ChatResult {
    content: string;
    promptTokens: number;
    completionTokens: number;
}

export async function chatCompletion(
    baseURL: string,
    model: string,
    apiKey: string,
    systemPrompt: string,
    timeoutMs: number
): Promise<ChatResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(`${baseURL.replace(/\/+$/, "")}/chat/completions`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` },
            body: JSON.stringify({
                model,
                temperature: 0.7,
                max_tokens: 200,
                messages: [{ role: "system", content: systemPrompt }]
            }),
            signal: controller.signal
        });
        if (!res.ok) throw new Error(`chat completion HTTP ${res.status}`);
        const data = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
            usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        const content = data.choices?.[0]?.message?.content ?? "";
        if (!content) throw new Error("empty completion");
        return {
            content,
            promptTokens: data.usage?.prompt_tokens ?? 0,
            completionTokens: data.usage?.completion_tokens ?? 0
        };
    } finally {
        clearTimeout(timer);
    }
}

/** 从 LLM 输出中提取 {from,to} JSON */
export function extractJson(content: string): { from: [number, number]; to: [number, number] } | null {
    const cleaned = content
        .replace(/```json/gi, "")
        .replace(/```/g, "")
        .trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) return null;
    try {
        const obj = JSON.parse(cleaned.slice(start, end + 1)) as { from?: unknown; to?: unknown };
        const from = obj.from;
        const to = obj.to;
        if (
            Array.isArray(from)
            && Array.isArray(to)
            && from.length >= 2
            && to.length >= 2
            && Number.isFinite(Number(from[0]))
            && Number.isFinite(Number(from[1]))
            && Number.isFinite(Number(to[0]))
            && Number.isFinite(Number(to[1]))
        ) {
            return {
                from: [Math.trunc(Number(from[0])), Math.trunc(Number(from[1]))],
                to: [Math.trunc(Number(to[0])), Math.trunc(Number(to[1]))]
            };
        }
    } catch {
        /* 非法 JSON */
    }
    return null;
}

function findMove(validMoves: Move[], from: Pos, to: Pos): Move | null {
    return (
        validMoves.find(m => m.from.x === from.x && m.from.y === from.y && m.to.x === to.x && m.to.y === to.y) ?? null
    );
}

/* ---------------- 主流程 ---------------- */

export async function runLlmMove(env: Env, req: LlmRequest): Promise<AiMoveResult> {
    let cfg: AIConfig | null;
    if (req.config?.provider) {
        const configs = await listConfigs(env.FLIP_DB, env.FLIP_KV);
        cfg = configs.find(c => c.id === req.config?.provider && c.enabled) ?? null;
    } else {
        cfg = await getDefaultConfig(env.FLIP_DB, env.FLIP_KV);
    }
    if (!cfg) return { move: null, status: "error" };

    const apiKey = (env as unknown as Record<string, unknown>)[cfg.apiKeyRef];
    if (typeof apiKey !== "string" || apiKey.length === 0) {
        return { move: null, status: "error" };
    }

    const state = reconstructState(req);
    if (!state) return { move: null, status: "error" };

    const validMoves = getValidMoves(state, req.player);
    if (validMoves.length === 0) {
        // 无合法走法：平局，不调用 LLM
        return { move: null, status: "fallback" };
    }

    const prompt = buildPrompt(state, req, cfg);
    const startedAt = Date.now();
    const attempts = Math.max(1, cfg.maxRetries + 1);
    let lastStatus: AiMoveResult["status"] = "error";
    let lastResponse = "";
    let usedTokens = { prompt: 0, completion: 0 };

    for (let i = 0; i < attempts; i++) {
        let chat: ChatResult | null = null;
        try {
            chat = await chatCompletion(cfg.baseURL, cfg.model, apiKey, prompt, cfg.timeoutMs);
        } catch (e) {
            const name = e instanceof Error ? e.name : "";
            const isTimeout = name === "TimeoutError" || name === "AbortError" || name === "AbortController";
            lastStatus = isTimeout ? "timeout" : "error";
            lastResponse = e instanceof Error ? e.message : String(e);
            continue; // 重试
        }
        lastResponse = chat.content;
        usedTokens = { prompt: chat.promptTokens, completion: chat.completionTokens };
        const parsed = extractJson(chat.content);
        if (!parsed) {
            lastStatus = "invalid";
            continue; // 重试
        }
        const move = findMove(
            validMoves,
            { x: parsed.from[0], y: parsed.from[1] },
            { x: parsed.to[0], y: parsed.to[1] }
        );
        if (move) {
            const latencyMs = Date.now() - startedAt;
            await logCall(
                env,
                req,
                cfg,
                prompt,
                chat.content,
                "success",
                latencyMs,
                usedTokens.prompt,
                usedTokens.completion
            );
            return { move: parsed, status: "success" };
        }
        lastStatus = "invalid";
    }

    const latencyMs = Date.now() - startedAt;
    const logStatus: LlmCallLogDto["status"] =
        lastStatus === "timeout" ? "timeout"
        : lastStatus === "invalid" ? "invalid_move"
        : "error";
    await logCall(env, req, cfg, prompt, lastResponse, logStatus, latencyMs, usedTokens.prompt, usedTokens.completion);
    return { move: null, status: lastStatus };
}

async function logCall(
    env: Env,
    req: LlmRequest,
    cfg: AIConfig,
    prompt: string,
    response: string,
    status: LlmCallLogDto["status"],
    latencyMs: number,
    promptTokens: number,
    completionTokens: number
): Promise<void> {
    const log: LlmCallLogDto = {
        id: uuid(),
        gameId: req.gameId || null,
        provider: cfg.id,
        model: cfg.model,
        difficulty: req.difficulty,
        promptVersion: `v${cfg.updatedAt}`,
        prompt,
        response: response || null,
        status,
        latencyMs,
        promptTokens,
        completionTokens,
        ts: new Date().toISOString()
    };
    try {
        await insertLlmLog(env.FLIP_DB, log);
    } catch {
        /* 日志落库失败不影响走子响应 */
    }
}

/* ---------------- 限流与幂等 ---------------- */

export async function isRateLimited(kv: KVNamespace, ip: string, limitPerMin: number): Promise<boolean> {
    const key = `rl:llm:${ip}`;
    const minute = Math.floor(Date.now() / 60000);
    const raw = await kv.get(key);
    let data: { m: number; n: number };
    try {
        data = raw ? (JSON.parse(raw) as { m: number; n: number }) : { m: minute, n: 0 };
    } catch {
        data = { m: minute, n: 0 };
    }
    if (data.m !== minute) data = { m: minute, n: 0 };
    data.n += 1;
    await kv.put(key, JSON.stringify(data), { expirationTtl: 60 });
    return data.n > limitPerMin;
}

export { DIFFICULTIES };
