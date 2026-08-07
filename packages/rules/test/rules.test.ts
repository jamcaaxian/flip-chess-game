import { describe, expect, it } from "vitest";
import {
    CENTER,
    MAX_LANDS,
    applyMove,
    checkWinner,
    createInitialState,
    getValidMoves,
    pieceAt,
    randomSafeMove
} from "../src/index";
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

const at = (state: GameState, x: number, y: number) => pieceAt(state.pieces, { x, y });

describe("初始布阵（《游戏规则.md》§4）", () => {
    const state = createInitialState();

    it("双方各 7 子，共 14 子", () => {
        expect(state.pieces).toHaveLength(14);
        expect(state.pieces.filter(p => p.team === "black")).toHaveLength(7);
        expect(state.pieces.filter(p => p.team === "white")).toHaveLength(7);
    });

    it("黑方在下、白方在上，位置与朝向正确", () => {
        const black = state.pieces.filter(p => p.team === "black");
        const white = state.pieces.filter(p => p.team === "white");
        for (const p of black) expect(p.pos!.y).toBeGreaterThanOrEqual(4);
        for (const p of white) expect(p.pos!.y).toBeLessThanOrEqual(4);

        expect(at(state, 1, 4)?.side).toBe(0); // 黑 a 反
        expect(at(state, 2, 5)?.side).toBe(1); // 黑 b 正
        expect(at(state, 4, 7)?.side).toBe(1); // 黑 d 正
        expect(at(state, 1, 1)?.side).toBe(1); // 白 a 正
        expect(at(state, 2, 1)?.side).toBe(0); // 白 b 反
        expect(at(state, 7, 4)?.side).toBe(1); // 白 g 正
    });

    it("黑方先手，无已上岛棋子", () => {
        expect(state.turn).toBe("black");
        expect(state.landCount).toBe(0);
        expect(state.pieces.every(p => !p.landed)).toBe(true);
    });
});

describe("合法走法（《游戏规则.md》§6）", () => {
    it("初始黑方总合法走法 = 13（反棋每方向仅滑至尽头）", () => {
        const moves = getValidMoves(createInitialState(), "black");
        expect(moves.length).toBe(13);
        expect(moves.filter(m => m.type === "land").length).toBe(0);
        expect(moves.filter(m => m.type === "jump").length).toBe(5);
    });

    it("黑 a（反棋）仅能滑至各方向尽头", () => {
        const state = createInitialState();
        const a = at(state, 1, 4)!;
        const moves = getValidMoves(state, "black").filter(m => m.from.x === 1 && m.from.y === 4);
        const targets = moves.map(m => `${m.to.x},${m.to.y}`).sort();
        // 上：尽头 (1,2)（(1,1) 白子挡路）；右上：尽头 (6,4)（(7,4) 白子挡路，途中滑过中央）
        expect(targets).toEqual(["1,2", "6,4"]);
        expect(moves.some(m => m.type === "land")).toBe(false);
        expect(a.side).toBe(0); // 反棋
    });

    it("黑 g（反棋）滑至尽头；中央非终点时不可上岛", () => {
        const state = createInitialState();
        const moves = getValidMoves(state, "black").filter(m => m.from.x === 7 && m.from.y === 7);
        const targets = moves.map(m => `${m.to.x},${m.to.y}`).sort();
        // 上：尽头 (7,5)（(7,4) 白子挡路）；左上：尽头 (2,2)（(1,1) 白子挡路，途中滑过中央）
        expect(targets).toEqual(["2,2", "7,5"]);
        expect(moves.some(m => m.type === "land")).toBe(false);
    });

    it("正棋跳跃 2 格、不能跳入中央、跨越即翻转", () => {
        const state = createInitialState();
        // 黑 b (2,5) 正 → (4,5)（中格 (3,5) 空）
        const jump = getValidMoves(state, "black").find(
            m => m.type === "jump" && m.from.x === 2 && m.from.y === 5 && m.to.x === 4 && m.to.y === 5
        );
        expect(jump).toBeDefined();
        expect(jump!.flip).toBeNull();

        // 正棋不能跳入中央格：构造白 d 于 (4,1) 正，其下跳 (4,3) 合法（中格 (4,2)）
        const s2 = makeState(
            [
                { team: "white", id: "d", x: 4, y: 1, side: 1 },
                { team: "black", id: "x", x: 1, y: 4, side: 0 }
            ],
            { turn: "white" }
        );
        const jumps = getValidMoves(s2, "white").filter(m => m.type === "jump");
        expect(jumps.some(m => m.to.x === 4 && m.to.y === 3)).toBe(true);
        expect(jumps.some(m => m.to.x === 4 && m.to.y === 4)).toBe(false);
    });

    it("反棋滑过中央格并停在更远的尽头", () => {
        const state = createInitialState();
        // 黑 a (1,4) 反 右上滑行：途中经过中央 (4,4)，尽头 (6,4)（(7,4) 白子挡路）
        const moves = getValidMoves(state, "black").filter(m => m.from.x === 1 && m.from.y === 4);
        expect(moves.some(m => m.to.x === 6 && m.to.y === 4)).toBe(true);
        // 中央不是尽头时不可停在中央，也不可停在途中
        expect(moves.some(m => m.to.x === 4 && m.to.y === 4)).toBe(false);
        expect(moves.some(m => m.to.x === 5 && m.to.y === 4)).toBe(false);
    });

    it("中央为尽头且名额未满时反棋可上岛", () => {
        const state = makeState(
            [
                { team: "black", id: "a", x: 1, y: 4, side: 0 },
                { team: "white", id: "blk", x: 5, y: 4, side: 1 },
                { team: "white", id: "a", x: 1, y: 1, side: 1 }
            ],
            { turn: "black", landCount: 0 }
        );
        // 黑 a 右上滑行：(2,4)(3,4)(4,4 中央)(5,4 挡路) → 尽头为中央 → 上岛
        const moves = getValidMoves(state, "black");
        expect(moves.some(m => m.type === "land" && m.to.x === 4 && m.to.y === 4)).toBe(true);
    });

    it("名额用尽后反棋不可停在中央（该方向作废），其它方向仍可滑至尽头", () => {
        const state = makeState(
            [
                { team: "black", id: "a", x: 1, y: 4, side: 0 },
                { team: "white", id: "blk", x: 5, y: 4, side: 1 },
                { team: "white", id: "a", x: 1, y: 1, side: 1 }
            ],
            { turn: "black", landCount: MAX_LANDS }
        );
        const moves = getValidMoves(state, "black");
        expect(moves.some(m => m.type === "land")).toBe(false);
        // 右上尽头为中央，名额满 → 该方向不可走
        expect(moves.some(m => m.to.x === 4 && m.to.y === 4)).toBe(false);
        // 上方向尽头 (1,2) 仍可走
        expect(moves.some(m => m.to.x === 1 && m.to.y === 2)).toBe(true);
    });
});

describe("走子执行（applyMove）", () => {
    it("滑行：移动棋子并交换回合", () => {
        const state = createInitialState();
        const move = getValidMoves(state, "black").find(
            m => m.from.x === 1 && m.from.y === 4 && m.to.x === 1 && m.to.y === 2
        )!;
        const next = applyMove(state, move);
        expect(at(next, 1, 2)?.team).toBe("black");
        expect(at(next, 1, 4)).toBeUndefined();
        expect(next.turn).toBe("white");
    });

    it("跳跃：翻转中间格棋子", () => {
        // 白 a (1,1) 正跳向 (1,3)，中格 (1,2) 黑 a（反→正）
        const state = makeState(
            [
                { team: "white", id: "wa", x: 1, y: 1, side: 1 },
                { team: "black", id: "ba", x: 1, y: 2, side: 0 }
            ],
            { turn: "white" }
        );
        const move = getValidMoves(state, "white").find(
            m => m.type === "jump" && m.from.x === 1 && m.from.y === 1 && m.to.x === 1 && m.to.y === 3
        )!;
        expect(move.flip).toEqual({ x: 1, y: 2 });
        const next = applyMove(state, move);
        expect(at(next, 1, 3)?.team).toBe("white");
        expect(at(next, 1, 2)?.side).toBe(1); // 黑 a 被翻正
    });

    it("上岛：翻正、落空岛位（黑方优先黑方侧）、名额 +1", () => {
        // 黑 g (7,7) 反，左上滑行尽头为中央（(3,3) 白子挡路）→ 上岛
        const state = makeState(
            [
                { team: "black", id: "g", x: 7, y: 7, side: 0 },
                { team: "white", id: "blk", x: 3, y: 3, side: 1 }
            ],
            { turn: "black" }
        );
        const move = getValidMoves(state, "black").find(m => m.type === "land" && m.from.x === 7 && m.from.y === 7)!;
        const next = applyMove(state, move);
        expect(next.landCount).toBe(1);
        const landed = next.pieces.find(p => p.id === "g" && p.team === "black")!;
        expect(landed.landed).toBe(true);
        expect(landed.side).toBe(1); // 翻正
        expect(landed.pos).toEqual({ x: 1, y: 6 }); // 黑方侧第一空岛
        expect(at(next, 4, 4)).toBeUndefined(); // 中央格不落子
    });

    it("上岛落点按偏好顺延（黑方侧 3 岛优先）", () => {
        const state = makeState(
            [
                { team: "black", id: "g", x: 7, y: 7, side: 0 },
                { team: "black", id: "p1", x: 4, y: 6, side: 1 },
                { team: "black", id: "p2", x: 4, y: 5, side: 1 },
                { team: "white", id: "wg", x: 7, y: 4, side: 1 },
                { team: "white", id: "wa", x: 1, y: 1, side: 1 },
                { team: "white", id: "blk", x: 3, y: 3, side: 1 }
            ],
            { turn: "black", landCount: 2 }
        );
        // 已占黑方侧 (1,6)(1,7)
        state.pieces.find(p => p.id === "p1")!.pos = { x: 1, y: 6 };
        state.pieces.find(p => p.id === "p1")!.landed = true;
        state.pieces.find(p => p.id === "p2")!.pos = { x: 1, y: 7 };
        state.pieces.find(p => p.id === "p2")!.landed = true;

        const move = getValidMoves(state, "black").find(m => m.type === "land" && m.from.x === 7 && m.from.y === 7)!;
        const next = applyMove(state, move);
        const g = next.pieces.find(p => p.id === "g")!;
        expect(g.pos).toEqual({ x: 2, y: 7 }); // 黑方侧 3 岛前两个已满 → 顺延 (2,7)
        expect(g.landed).toBe(true);
        expect(g.side).toBe(1);
        expect(next.landCount).toBe(3);
    });

    it("不可执行非法走法（源格无棋子时原样返回）", () => {
        const state = createInitialState();
        const next = applyMove(state, { type: "slide", from: { x: 2, y: 4 }, to: { x: 2, y: 3 }, flip: null });
        expect(next).toBe(state);
    });

    it("上岛但无空岛位时（防御）原样返回", () => {
        const state = makeState(
            [
                { team: "black", id: "g", x: 7, y: 7, side: 0 },
                { team: "white", id: "wg", x: 7, y: 4, side: 1 },
                { team: "white", id: "wa", x: 1, y: 1, side: 1 }
            ],
            { turn: "black" }
        );
        // 占满全部 6 岛位
        const islands = [
            { x: 1, y: 6 },
            { x: 1, y: 7 },
            { x: 2, y: 7 },
            { x: 7, y: 1 },
            { x: 7, y: 2 },
            { x: 6, y: 1 }
        ];
        islands.forEach((pos, i) => {
            state.pieces.push({ id: `is${i}`, team: "black", side: 1, pos, landed: true });
        });
        const next = applyMove(state, { type: "land", from: { x: 7, y: 7 }, to: { x: 4, y: 4 }, flip: null });
        expect(next).toBe(state);
    });
});

describe("胜负判定（《游戏规则.md》§8）", () => {
    it("黑方全正 → 黑胜", () => {
        const state = createInitialState();
        for (const p of state.pieces) if (p.team === "black") p.side = 1;
        expect(checkWinner(state)).toBe("black");
    });

    it("白方全反 → 黑胜", () => {
        const state = createInitialState();
        for (const p of state.pieces) if (p.team === "white") p.side = 0;
        expect(checkWinner(state)).toBe("black");
    });

    it("白方全正 → 白胜", () => {
        const state = createInitialState();
        for (const p of state.pieces) if (p.team === "white") p.side = 1;
        expect(checkWinner(state)).toBe("white");
    });

    it("黑方全反 → 白胜", () => {
        const state = createInitialState();
        for (const p of state.pieces) if (p.team === "black") p.side = 0;
        expect(checkWinner(state)).toBe("white");
    });

    it("已上岛棋子不参与胜负计数", () => {
        const state = createInitialState();
        // 黑方一个反棋上岛（被排除），其余全正 → 黑胜
        const landed = state.pieces.find(p => p.team === "black")!;
        landed.landed = true;
        landed.pos = null;
        for (const p of state.pieces) if (p.team === "black" && p !== landed) p.side = 1;
        expect(checkWinner(state)).toBe("black");
    });

    it("无合法走法 → 平局", () => {
        // 白方两子（正/反混合）全部被黑子封死
        const state = makeState(
            [
                { team: "white", id: "w1", x: 4, y: 1, side: 1 },
                { team: "white", id: "w2", x: 7, y: 4, side: 0 },
                { team: "black", id: "b1", x: 4, y: 3, side: 0 },
                { team: "black", id: "b2", x: 2, y: 1, side: 1 },
                { team: "black", id: "b3", x: 7, y: 5, side: 0 },
                { team: "black", id: "b4", x: 6, y: 4, side: 1 },
                { team: "black", id: "b5", x: 6, y: 3, side: 0 }
            ],
            { turn: "white" }
        );
        expect(checkWinner(state)).toBe("draw");
    });
});

describe("随机安全走法（LLM 降级用）", () => {
    it("有走法时返回合法走法", () => {
        const state = createInitialState();
        const move = randomSafeMove(state, "black");
        expect(move).not.toBeNull();
        expect(getValidMoves(state, "black").some(m => JSON.stringify(m) === JSON.stringify(move))).toBe(true);
    });

    it("无走法时返回 null", () => {
        const state = makeState(
            [
                { team: "white", id: "w1", x: 4, y: 1, side: 1 },
                { team: "black", id: "b1", x: 4, y: 3, side: 0 },
                { team: "black", id: "b2", x: 2, y: 1, side: 1 },
                { team: "black", id: "b3", x: 6, y: 3, side: 0 }
            ],
            { turn: "white" }
        );
        expect(randomSafeMove(state, "white")).toBeNull();
    });
});

describe("中央格不落子", () => {
    it("任何时刻中央格无棋子", () => {
        const state = makeState(
            [
                { team: "black", id: "g", x: 7, y: 7, side: 0 },
                { team: "white", id: "blk", x: 3, y: 3, side: 1 }
            ],
            { turn: "black" }
        );
        const move = getValidMoves(state, "black").find(m => m.type === "land")!;
        const next = applyMove(state, move);
        expect(at(next, CENTER.x, CENTER.y)).toBeUndefined();
    });
});
