import { describe, expect, it } from "vitest";
import { applyMove, boardToText, createInitialState, getValidMoves, serializeBoard } from "../src/index";
import type { GameState, Piece, Side, Team } from "../src/index";

/** 构造自定义局面（测试辅助） */
function makeState(
    seed: Array<{ team: Team; id: string; x: number; y: number; side: Side }>,
    opts?: { turn?: Team; landCount?: number }
): GameState {
    const pieces: Piece[] = seed.map(s => ({
        id: s.id,
        team: s.team,
        side: s.side,
        pos: { x: s.x, y: s.y },
        landed: false
    }));
    return { pieces, landCount: opts?.landCount ?? 0, turn: opts?.turn ?? "black" };
}

describe("棋盘序列化（serializeBoard）", () => {
    it("初始局面：棋子编码正确、棋盘外为 -1、中央为空", () => {
        const board = serializeBoard(createInitialState());
        expect(board).toHaveLength(7);
        for (const row of board) expect(row).toHaveLength(7);

        // 黑 a (1,4) 反 → 2
        expect(board[0]![3]).toBe(2);
        // 黑 b (2,5) 正 → 1
        expect(board[1]![4]).toBe(1);
        // 白 a (1,1) 正 → 3
        expect(board[0]![0]).toBe(3);
        // 白 b (2,1) 反 → 4
        expect(board[1]![0]).toBe(4);
        // 中央 (4,4) 空 → 0
        expect(board[3]![3]).toBe(0);
        // 棋盘外 (1,5) → -1
        expect(board[0]![4]).toBe(-1);
        // 棋盘外 (7,1) → -1（col7 y 范围 4-7）
        expect(board[6]![0]).toBe(-1);
    });

    it("走子后棋盘矩阵更新", () => {
        const state = createInitialState();
        const move = getValidMoves(state, "black").find(
            m => m.from.x === 1 && m.from.y === 4 && m.to.x === 1 && m.to.y === 2
        )!;
        const next = applyMove(state, move);
        const board = serializeBoard(next);
        expect(board[0]![3]).toBe(0); // 原 (1,4) 空
        expect(board[0]![1]).toBe(2); // 黑 a 反 移至 (1,2)
    });

    it("已上岛棋子不出现于矩阵", () => {
        // 黑 g (7,7) 反，左上滑行尽头为中央（(3,3) 白子挡路）→ 可上岛
        const state = makeState(
            [
                { team: "black", id: "g", x: 7, y: 7, side: 0 },
                { team: "black", id: "a", x: 1, y: 4, side: 0 },
                { team: "white", id: "blk", x: 3, y: 3, side: 1 }
            ],
            { turn: "black" }
        );
        const move = getValidMoves(state, "black").find(m => m.type === "land" && m.from.x === 7 && m.from.y === 7)!;
        const next = applyMove(state, move);
        const board = serializeBoard(next);
        // 黑 g 已上岛 (1,6)：棋盘上无 g；岛位在棋盘外
        expect(board[6]![6]).toBe(0); // (7,7) 空
        const values = board.flat();
        expect(values.includes(2) || values.includes(1)).toBe(true); // 仍有其它黑子
    });
});

describe("棋盘文本（boardToText，LLM 提示词用）", () => {
    it("输出 7 行、每行以点表示棋盘外", () => {
        const text = boardToText(serializeBoard(createInitialState()));
        const lines = text.split("\n");
        expect(lines).toHaveLength(7);
        expect(lines[0]).toContain("·");
        expect(lines[0]).toContain(".");
    });
});
