import { describe, expect, it } from "vitest";
import {
    applyMove,
    applyRecord,
    createInitialState,
    getValidMoves,
    moveToRecord,
    recordToEntry,
    replayRecords
} from "../src/index";
import type { GameState, Move, Piece, Side, Team } from "../src/index";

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

describe("8 位棋谱编解码（总纲 §6.2）", () => {
    it("滑行 → 编码正确", () => {
        const state = createInitialState();
        const move = getValidMoves(state, "black").find(
            m => m.from.x === 1 && m.from.y === 4 && m.to.x === 1 && m.to.y === 2
        )!;
        expect(moveToRecord(state, move, "black")).toBe("11412000");
    });

    it("跳跃翻转 → 编码正确", () => {
        // 黑 a (1,4)反 → (1,2) 后，白 a (1,1)正 → (1,3) 翻转中格黑 a
        let state = createInitialState();
        const blackMove = getValidMoves(state, "black").find(
            m => m.from.x === 1 && m.from.y === 4 && m.to.x === 1 && m.to.y === 2
        )!;
        state = applyMove(state, blackMove);
        const move = getValidMoves(state, "white").find(
            m => m.type === "jump" && m.from.x === 1 && m.from.y === 1 && m.to.x === 1 && m.to.y === 3
        )!;
        expect(moveToRecord(state, move, "white")).toBe("01113012");
    });

    it("上岛 → 编码正确（落点=偏好空岛位，翻转位=岛位）", () => {
        // 黑 g (7,7) 反，左上滑行尽头为中央（(3,3) 白子挡路）→ 可上岛
        const state = makeState(
            [
                { team: "black", id: "g", x: 7, y: 7, side: 0 },
                { team: "white", id: "blk", x: 3, y: 3, side: 1 }
            ],
            { turn: "black" }
        );
        const move = getValidMoves(state, "black").find(m => m.type === "land" && m.from.x === 7 && m.from.y === 7)!;
        // 实盘上岛落黑方侧第一空岛 (1,6)
        expect(moveToRecord(state, move, "black")).toBe("17716116");
    });

    it("解码往返一致", () => {
        const records = ["11412000", "01113012", "17716116"];
        for (const r of records) {
            const entry = recordToEntry(r);
            expect(entry.team).toBe(r[0] === "1" ? "black" : "white");
            expect(entry.landed).toBe(r[5] === "1");
        }
        expect(recordToEntry("01113012").flip).toEqual({ x: 1, y: 2 });
        expect(recordToEntry("17716116").to).toEqual({ x: 1, y: 6 });
    });
});

describe("棋谱回放（与《游戏规则.md》§10 示例对局一致）", () => {
    it("示例三步回放：滑行至尽头 → 跳跃 → 上岛", () => {
        // 1. 黑 a (1,4)反 → (1,2)（上滑至尽头，(1,1) 白 a 挡路）
        // 2. 白 a (1,1)正 → (3,3)（右下跳 2 格，中格 (2,2) 空，无翻转）
        // 3. 黑 g (7,7)反 → 上岛 (1,6)（左上滑行，尽头为中央，(3,3) 白 a 挡路）
        const records = ["11412000", "01133000", "17716116"];
        const states = replayRecords(records);

        expect(states).toHaveLength(4);
        const s1 = states[1]!;
        const s2 = states[2]!;
        const s3 = states[3]!;

        // 步 1 后：黑 a 在 (1,2)，轮到白
        expect(s1.pieces.find(p => p.team === "black" && p.id === "a")!.pos).toEqual({ x: 1, y: 2 });
        expect(s1.turn).toBe("white");

        // 步 2 后：白 a 在 (3,3)，无翻转，轮到黑
        expect(s2.pieces.find(p => p.team === "white" && p.id === "a")!.pos).toEqual({ x: 3, y: 3 });
        expect(s2.pieces.find(p => p.team === "black" && p.id === "a")!.side).toBe(0);
        expect(s2.turn).toBe("black");

        // 步 3 后：黑 g 上岛 (1,6)、翻正，名额 1
        const blackG = s3.pieces.find(p => p.team === "black" && p.id === "g")!;
        expect(blackG.landed).toBe(true);
        expect(blackG.side).toBe(1);
        expect(blackG.pos).toEqual({ x: 1, y: 6 });
        expect(s3.landCount).toBe(1);
        expect(s3.turn).toBe("white");
    });
});

describe("实盘走子与回放一致性", () => {
    it("同一序列：applyMove 与 applyRecord 逐局面等价", () => {
        const records: string[] = [];
        const liveStates = [createInitialState()];
        let live = liveStates[0]!;
        let step = 0;

        while (step < 20) {
            const moves = getValidMoves(live, live.turn);
            if (moves.length === 0) break;
            const move: Move = moves[step % moves.length] ?? moves[0]!;
            const team: Team = live.turn;
            records.push(moveToRecord(live, move, team));
            live = applyMove(live, move);
            liveStates.push(live);
            step += 1;
        }

        const replayed = replayRecords(records);
        expect(replayed).toHaveLength(liveStates.length);

        for (let i = 0; i < liveStates.length; i++) {
            const a = liveStates[i]!;
            const b = replayed[i]!;
            expect(b.turn).toBe(a.turn);
            // 每枚棋子的位置与朝向一致；上岛步的岛位由记录决定，也应一致
            for (const piece of b.pieces) {
                const other = a.pieces.find(p => p.team === piece.team && p.id === piece.id)!;
                expect(piece.pos).toEqual(other.pos);
                expect(piece.side).toBe(other.side);
                expect(piece.landed).toBe(other.landed);
            }
        }
    });
});

it("applyRecord 对无效记录（源格无子）不改变状态", () => {
    const state = createInitialState();
    expect(applyRecord(state, "19090000")).toBe(state);
});

it("applyRecord：flip 指向空格时无副作用", () => {
    const state = createInitialState();
    // 黑 a (1,4)→(1,2)，flip 指向空格 (1,3)
    const next = applyRecord(state, "11412013");
    expect(next.pieces.find(p => p.team === "black" && p.id === "a")!.pos).toEqual({ x: 1, y: 2 });
    expect(next.turn).toBe("white");
});

it("replayRecords 空棋谱 → 仅初始态", () => {
    const states = replayRecords([]);
    expect(states).toHaveLength(1);
    expect(states[0]!.turn).toBe("black");
    expect(states[0]!.landCount).toBe(0);
});

it("moveToRecord：上岛但无空岛位时返回空串", () => {
    const state = createInitialState();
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
    const record = moveToRecord(state, { type: "land", from: { x: 7, y: 7 }, to: { x: 4, y: 4 }, flip: null }, "black");
    expect(record).toBe("");
});
