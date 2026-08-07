/**
 * 后端客户端：LLM 走子、对局上报、埋点（离线时本地队列）
 */
import { serializeBoard, type Difficulty, type GameState } from "@flip/rules";

const API = (import.meta.env.VITE_API_BASE as string | undefined) ?? "";

export interface AiMoveResult {
    move: { from: [number, number]; to: [number, number] } | null;
    status: string;
}

/* ---------- 会话与对局 ID ---------- */
let currentGameId = "";
let seq = 0;

export function beginGame(): string {
    currentGameId = `g_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    seq = 0;
    return currentGameId;
}

function sessionId(): string {
    let id = localStorage.getItem("flip.session");
    if (!id) {
        id = `s_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        localStorage.setItem("flip.session", id);
    }
    return id;
}

/* ---------- 挑战 AI 走子 ---------- */
export async function requestAiMove(
    state: GameState,
    difficulty: Difficulty,
    history: string[]
): Promise<AiMoveResult | null> {
    try {
        const res = await fetch(`${API}/api/llm/move`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                gameId: currentGameId,
                seq: ++seq,
                difficulty,
                player: state.turn,
                board: serializeBoard(state),
                history
            })
        });
        if (!res.ok) return null;
        return (await res.json()) as AiMoveResult;
    } catch {
        return null;
    }
}

/* ---------- 对局上报 ---------- */
export async function reportGame(game: Record<string, unknown>, moves: Record<string, unknown>[]): Promise<boolean> {
    try {
        const res = await fetch(`${API}/api/games`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ game, moves })
        });
        return res.ok;
    } catch {
        return false;
    }
}

/* ---------- 埋点（本地队列 + 批量上报） ---------- */
const TELEMETRY_KEY = "flip.telemetry";

export function track(eventType: string, data: Record<string, unknown> = {}): void {
    const queue = readQueue();
    queue.push({
        id: `e_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sessionId: sessionId(),
        eventType,
        data,
        ts: new Date().toISOString()
    });
    writeQueue(queue);
    void flushTelemetry();
}

export async function flushTelemetry(): Promise<void> {
    const queue = readQueue();
    if (queue.length === 0) return;
    try {
        const res = await fetch(`${API}/api/telemetry`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ events: queue })
        });
        if (res.ok) writeQueue([]);
    } catch {
        /* 离线：保留队列，下次再报 */
    }
}

function readQueue(): unknown[] {
    try {
        return JSON.parse(localStorage.getItem(TELEMETRY_KEY) ?? "[]") as unknown[];
    } catch {
        return [];
    }
}

function writeQueue(q: unknown[]): void {
    localStorage.setItem(TELEMETRY_KEY, JSON.stringify(q.slice(-200)));
}
