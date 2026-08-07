/**
 * 棋盘序列化：供 LLM 走子请求与 Move 快照使用。
 * 7×7 矩阵，取值：-1=棋盘外，0=空，1=黑正，2=黑反，3=白正，4=白反。
 */
import { isInBoard } from "./board";
import type { GameState } from "./types";

const CODE: Record<string, number> = { "black:1": 1, "black:0": 2, "white:1": 3, "white:0": 4 };

/** 序列化当前局面为 7×7 矩阵 */
export function serializeBoard(state: GameState): number[][] {
    const board: number[][] = Array.from({ length: 7 }, (_, x) =>
        Array.from({ length: 7 }, (_, y) => (isInBoard({ x: x + 1, y: y + 1 }) ? 0 : -1))
    );

    for (const piece of state.pieces) {
        if (!piece.pos) continue;
        const row = board[piece.pos.x - 1];
        if (!row) continue;
        row[piece.pos.y - 1] = CODE[`${piece.team}:${piece.side}`] ?? 0;
    }

    return board;
}

/** 将 7×7 矩阵解析为简单棋盘视图（LLM 提示词用） */
export function boardToText(board: number[][]): string {
    return board
        .map(row =>
            row
                .map(v =>
                    v === -1 ? "."
                    : v === 0 ? "·"
                    : String(v)
                )
                .join(" ")
        )
        .join("\n");
}
