/**
 * 8 位数字棋谱编解码（总纲 §6.2，对齐 v0 格式）：
 * [1] 走子方 0=白 / 1=黑
 * [2-3] 起点 x, y（上岛步为原位置）
 * [4-5] 终点 x, y（上岛步为岛位）
 * [6] 上岛标志 0=否 / 1=是
 * [7-8] 被翻转棋子位置（无翻转则为 0）
 */
import type { GameState, Move, Pos, RecordEntry, Team } from "./types";
import { flipSide } from "./rules";
import { pieceAt } from "./board";
import { createInitialState, islandOrder } from "./state";

/**
 * 一步 Move + 走子方 → 8 位数字串。
 * 上岛步的落点为按偏好选出的第一个空岛位（与 applyMove 一致），并记于 to 与 flip。
 */
export function moveToRecord(state: GameState, move: Move, team: Team): string {
    let to = move.to;
    let flip = move.flip;
    const landed = move.type === "land";

    if (landed) {
        const island = islandOrder(team).find(pos => !pieceAt(state.pieces, pos));
        if (!island) return "";
        to = island;
        flip = island;
    }

    const d = [
        team === "black" ? 1 : 0,
        move.from.x,
        move.from.y,
        to.x,
        to.y,
        landed ? 1 : 0,
        flip ? flip.x : 0,
        flip ? flip.y : 0
    ];
    return d.join("");
}

/** 8 位数字串 → 记录条目（用于回放） */
export function recordToEntry(record: string): RecordEntry {
    const d = record.split("").map(Number);
    const team: Team = d[0] === 1 ? "black" : "white";
    const from: Pos = { x: d[1] ?? 0, y: d[2] ?? 0 };
    const to: Pos = { x: d[3] ?? 0, y: d[4] ?? 0 };
    const landed = d[5] === 1;
    const flip = (d[6] ?? 0) !== 0 || (d[7] ?? 0) !== 0 ? { x: d[6] ?? 0, y: d[7] ?? 0 } : null;
    return { team, from, to, landed, flip };
}

/**
 * 按棋谱记录回放一步，返回新状态。
 * 与 v0 回放语义一致：直接移动 from→to；上岛则标记 landed 并翻正；存在翻转位则翻转该棋子。
 */
export function applyRecord(state: GameState, record: string): GameState {
    const entry = recordToEntry(record);
    const fromPiece = pieceAt(state.pieces, entry.from);
    if (!fromPiece || !fromPiece.pos) return state;

    const pieces = state.pieces.map(p => ({ ...p, pos: p.pos ? { ...p.pos } : null }));
    // 棋子 id 在双方重复（黑 a–g / 白 a–g），须按 id + team 定位
    const moving = pieces.find(p => p.id === fromPiece.id && p.team === fromPiece.team) as (typeof pieces)[number];

    moving.pos = { ...entry.to };

    if (entry.landed) {
        // 上岛：标记 landed 并占用名额；翻正由下方 flip 位（=岛位）完成，与 v0 回放语义一致
        moving.landed = true;
    }

    if (entry.flip) {
        const flipped = pieceAt(pieces, entry.flip);
        if (flipped) flipped.side = flipSide(flipped.side);
    }

    return {
        ...state,
        pieces,
        landCount: entry.landed ? state.landCount + 1 : state.landCount,
        turn: entry.team === "black" ? "white" : "black"
    };
}

/** 将一局棋谱（数组）回放为状态序列，返回每个状态（含初始态） */
export function replayRecords(records: readonly string[]): GameState[] {
    const states: GameState[] = [];
    let state: GameState = createInitialState();
    states.push(state);
    for (const record of records) {
        state = applyRecord(state, record);
        states.push(state);
    }
    return states;
}
