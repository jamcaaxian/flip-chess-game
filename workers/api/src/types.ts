/**
 * 后端共享类型（总纲 §5 实体映射 + 接口 DTO）
 */
import type { Difficulty, Team } from "@flip/rules";

export type { Difficulty, Team } from "@flip/rules";

/** Worker 环境绑定 */
export interface Env {
    FLIP_DB: D1Database;
    FLIP_KV: KVNamespace;
    FLIP_GAME_OBJECT: DurableObjectNamespace;
    ASSETS: Fetcher;
    ADMIN_TOKEN: string;
    LLM_RATE_LIMIT_PER_MIN?: string;
}

/** POST /api/llm/move 请求体 */
export interface LlmRequest {
    gameId: string;
    seq: number;
    difficulty: Difficulty;
    player: Team;
    board: number[][];
    history: string[];
    config?: { provider?: string; model?: string };
}

/** LLM 代理返回（move 为空时携带 status 降级信号） */
export interface AiMoveResult {
    move: { from: [number, number]; to: [number, number] } | null;
    status: "invalid" | "timeout" | "error" | "fallback" | "success";
}

/** AIConfig（总纲 §5） */
export interface AIConfig {
    id: string;
    baseURL: string;
    model: string;
    apiKeyRef: string;
    enabled: boolean;
    prompts: Record<Difficulty, string>;
    maxRetries: number;
    timeoutMs: number;
    isDefault: boolean;
    updatedAt: string;
}

/** PlayerRef（总纲 §5） */
export interface PlayerRef {
    id: string;
    nickname: string | null;
    color: Team;
    type: "human" | "llm" | "random";
}

/** Game DTO（客户端上报 / 管理 API 输出） */
export interface GameDto {
    id: string;
    mode: string;
    status: string;
    winner: string | null;
    moveCount: number;
    difficulty: string | null;
    roomId: string | null;
    aiMeta: unknown | null;
    players: PlayerRef[];
    startedAt: string;
    endedAt: string | null;
}

/** Move DTO（客户端上报 / 管理 API 输出） */
export interface MoveDto {
    id?: string;
    gameId: string;
    seq: number;
    player: string;
    from: { x: number; y: number } | null;
    to: { x: number; y: number };
    flip: { x: number; y: number } | null;
    landed: boolean;
    boardBefore: number[][];
    boardAfter: number[][];
    ts: string;
}

/** 埋点事件（总纲 §5） */
export interface TelemetryEventDto {
    id?: string;
    sessionId: string;
    eventType: string;
    data: unknown | null;
    ts: string;
}

/** LLMCallLog（总纲 §5） */
export interface LlmCallLogDto {
    id: string;
    gameId: string | null;
    provider: string;
    model: string;
    difficulty: Difficulty | null;
    promptVersion: string;
    prompt: string;
    response: string | null;
    status: "success" | "invalid_move" | "timeout" | "error";
    latencyMs: number;
    promptTokens: number;
    completionTokens: number;
    ts: string;
}
