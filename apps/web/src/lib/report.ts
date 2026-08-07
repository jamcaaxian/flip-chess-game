/**
 * 对局结束上报：由棋谱回放生成结构化 Move（含棋盘快照）并上报后端
 */
import { replayRecords, serializeBoard, type Difficulty, type GameMode, type Pos, type Winner } from "@flip/rules";

export interface GameReportMove {
    seq: number;
    player: "black" | "white";
    from: Pos;
    to: Pos;
    flip: Pos | null;
    landed: boolean;
    boardBefore: number[][];
    boardAfter: number[][];
    ts: string;
}

export function buildGameReport(opts: {
    gameId: string;
    mode: GameMode;
    record: string[];
    winner: Winner;
    difficulty?: Difficulty;
    roomId?: string;
}): { game: Record<string, unknown>; moves: GameReportMove[] } {
    const { gameId, mode, record, winner, difficulty, roomId } = opts;
    const states = replayRecords(record);
    const startedAt = new Date(Date.now() - 1000 * record.length * 2).toISOString();
    const moves: GameReportMove[] = record.map((r, i) => {
        const before = states[i]!;
        const after = states[i + 1]!;
        return {
            seq: i + 1,
            player: after.turn === "black" ? "white" : "black", // 走子方 = 上一步之后轮到另一方
            from: { x: Number(r[1]), y: Number(r[2]) },
            to: { x: Number(r[3]), y: Number(r[4]) },
            flip: r[6] !== "0" || r[7] !== "0" ? { x: Number(r[6]), y: Number(r[7]) } : null,
            landed: r[5] === "1",
            boardBefore: serializeBoard(before),
            boardAfter: serializeBoard(after),
            ts: new Date().toISOString()
        };
    });
    const game = {
        id: gameId,
        mode,
        status: "finished",
        winner,
        moveCount: record.length,
        difficulty: mode === "challenge_ai" ? difficulty : null,
        roomId: mode === "online" ? (roomId ?? null) : null,
        startedAt,
        endedAt: new Date().toISOString()
    };
    return { game, moves };
}
