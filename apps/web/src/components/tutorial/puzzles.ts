/**
 * 教程谜题定义（依据《docs/玩法教程.md》L0–L6 与挑战卡）
 */
import {
    checkWinner,
    createInitialState,
    getValidMoves,
    randomSafeMove,
    type GameState,
    type Move,
    type Piece,
    type Side,
    type Team
} from "@flip/rules";
import type { MessageKey } from "../../i18n/messages";

function makeState(seed: Array<{ team: Team; id: string; x: number; y: number; side: Side }>, turn: Team): GameState {
    const pieces: Piece[] = seed.map(s => ({
        id: s.id,
        team: s.team,
        side: s.side,
        pos: { x: s.x, y: s.y },
        landed: false
    }));
    return { pieces, landCount: 0, turn };
}

export interface Puzzle {
    id: string;
    titleKey: MessageKey;
    objectiveKey: MessageKey;
    setup: GameState;
    team: Team;
    goal: (s: GameState, moveCount: number) => boolean;
    correctFirstMove?: Move;
    maxMoves?: number;
    /** 玩家走子后轮到对方时自动行动的对手（L3 回合 / L6 完整对局） */
    opponent?: (s: GameState) => Move | null;
}

const at = (s: GameState, x: number, y: number) =>
    s.pieces.find(p => !p.landed && p.pos && p.pos.x === x && p.pos.y === y);

/** 无害白方回应：白 a (1,1) 正 → (1,3)，不干扰挡位；异常时随机降级 */
function harmlessWhiteMove(s: GameState): Move | null {
    const wa = s.pieces.find(p => p.team === "white" && p.id === "a");
    if (wa && !wa.landed && wa.pos && wa.pos.x === 1 && wa.pos.y === 1 && wa.side === 1) {
        const m = getValidMoves(s, "white").find(
            x => x.type === "jump" && x.from.x === 1 && x.from.y === 1 && x.to.x === 1 && x.to.y === 3
        );
        if (m) return m;
    }
    return randomSafeMove(s, s.turn);
}

/* ---------------- L1 滑行 ---------------- */
const L1: Puzzle = {
    id: "L1",
    titleKey: "tL1Title",
    objectiveKey: "tL1Obj",
    setup: makeState(
        [
            { team: "black", id: "a", x: 1, y: 4, side: 0 },
            { team: "white", id: "a", x: 1, y: 1, side: 1 }
        ],
        "black"
    ),
    team: "black",
    goal: s => {
        const p = s.pieces.find(x => x.team === "black" && x.id === "a")!;
        return p.pos?.x === 1 && p.pos?.y === 2;
    },
    correctFirstMove: { type: "slide", from: { x: 1, y: 4 }, to: { x: 1, y: 2 }, flip: null }
};

/* ---------------- L2 跳跃与翻转 ---------------- */
const L2: Puzzle = {
    id: "L2",
    titleKey: "tL2Title",
    objectiveKey: "tL2Obj",
    setup: makeState(
        [
            { team: "white", id: "a", x: 1, y: 1, side: 1 },
            { team: "black", id: "a", x: 1, y: 2, side: 0 }
        ],
        "white"
    ),
    team: "white",
    goal: s => {
        const p = s.pieces.find(x => x.team === "black" && x.id === "a")!;
        return p.side === 1;
    },
    correctFirstMove: { type: "jump", from: { x: 1, y: 1 }, to: { x: 1, y: 3 }, flip: { x: 1, y: 2 } }
};

/* ---------------- L3 回合与选择 ---------------- */
const L3: Puzzle = {
    id: "L3",
    titleKey: "tL3Title",
    objectiveKey: "tL3Obj",
    setup: makeState(
        [
            { team: "black", id: "a", x: 1, y: 4, side: 0 },
            { team: "white", id: "a", x: 1, y: 1, side: 1 }
        ],
        "black"
    ),
    team: "black",
    goal: (_s, moveCount) => moveCount >= 2,
    opponent: s => randomSafeMove(s, s.turn),
    correctFirstMove: { type: "slide", from: { x: 1, y: 4 }, to: { x: 1, y: 2 }, flip: null }
};

/* ---------------- L4 上岛 ---------------- */
const L4: Puzzle = {
    id: "L4",
    titleKey: "tL4Title",
    objectiveKey: "tL4Obj",
    // 黑 g 左上滑行：途中经过中央，尽头被 (3,3) 白子挡住 → 尽头即中央 → 上岛
    setup: makeState(
        [
            { team: "black", id: "g", x: 7, y: 7, side: 0 },
            { team: "white", id: "blk", x: 3, y: 3, side: 1 }
        ],
        "black"
    ),
    team: "black",
    goal: s => s.pieces.find(x => x.team === "black" && x.id === "g")!.landed,
    correctFirstMove: { type: "land", from: { x: 7, y: 7 }, to: { x: 4, y: 4 }, flip: null }
};

/* ---------------- L5 胜利目标 ---------------- */
const L5: Puzzle = {
    id: "L5",
    titleKey: "tL5Title",
    objectiveKey: "tL5Obj",
    setup: makeState(
        [
            { team: "black", id: "a", x: 1, y: 2, side: 1 },
            { team: "white", id: "a", x: 1, y: 1, side: 0 },
            { team: "white", id: "b", x: 2, y: 2, side: 1 },
            { team: "white", id: "c", x: 3, y: 1, side: 0 },
            { team: "white", id: "d", x: 4, y: 1, side: 0 },
            { team: "white", id: "e", x: 5, y: 2, side: 0 },
            { team: "white", id: "f", x: 6, y: 3, side: 0 },
            { team: "white", id: "g", x: 7, y: 4, side: 0 }
        ],
        "black"
    ),
    team: "black",
    goal: s => {
        const white = s.pieces.filter(p => p.team === "white" && !p.landed);
        return white.every(p => p.side === 0);
    },
    correctFirstMove: { type: "jump", from: { x: 1, y: 2 }, to: { x: 3, y: 2 }, flip: { x: 2, y: 2 } }
};

/* ---------------- 挑战卡 ---------------- */
const C1: Puzzle = {
    id: "C1",
    titleKey: "tC1Title",
    objectiveKey: "tC1Obj",
    setup: L5.setup,
    team: "black",
    goal: s => {
        const white = s.pieces.filter(p => p.team === "white" && !p.landed);
        return white.every(p => p.side === 0);
    },
    correctFirstMove: L5.correctFirstMove,
    maxMoves: 2
};

const C2: Puzzle = {
    id: "C2",
    titleKey: "tC2Title",
    objectiveKey: "tC2Obj",
    setup: makeState(
        [
            { team: "black", id: "a", x: 1, y: 2, side: 1 },
            { team: "white", id: "x", x: 2, y: 2, side: 0 },
            { team: "white", id: "g", x: 7, y: 4, side: 1 },
            { team: "white", id: "a", x: 1, y: 1, side: 1 }
        ],
        "black"
    ),
    team: "black",
    goal: s => s.pieces.find(x => x.team === "white" && x.id === "x")!.side === 1,
    correctFirstMove: { type: "jump", from: { x: 1, y: 2 }, to: { x: 3, y: 2 }, flip: { x: 2, y: 2 } },
    maxMoves: 1
};

const C3: Puzzle = {
    id: "C3",
    titleKey: "tC3Title",
    objectiveKey: "tC3Obj",
    // 双上岛：黑 a 右上尽头为中央（(5,4) 挡路）、黑 g 左上尽头为中央（(3,3) 挡路）
    setup: makeState(
        [
            { team: "black", id: "a", x: 1, y: 4, side: 0 },
            { team: "black", id: "g", x: 7, y: 7, side: 0 },
            { team: "white", id: "a", x: 1, y: 1, side: 1 },
            { team: "white", id: "g", x: 7, y: 4, side: 1 },
            { team: "white", id: "b1", x: 5, y: 4, side: 1 },
            { team: "white", id: "b2", x: 3, y: 3, side: 1 }
        ],
        "black"
    ),
    team: "black",
    goal: s => s.landCount >= 2,
    maxMoves: 4,
    // 白方自动回应：白 a 跳到 (1,3)（无害），避免随机走子破坏挡位
    opponent: harmlessWhiteMove
};

const C4: Puzzle = {
    id: "C4",
    titleKey: "tC4Title",
    objectiveKey: "tC4Obj",
    setup: makeState(
        [
            { team: "black", id: "a", x: 4, y: 2, side: 0 },
            { team: "black", id: "b", x: 3, y: 2, side: 1 },
            { team: "black", id: "c", x: 7, y: 7, side: 1 },
            { team: "white", id: "a", x: 1, y: 1, side: 1 },
            { team: "white", id: "g", x: 7, y: 4, side: 1 },
            { team: "white", id: "d", x: 4, y: 1, side: 0 }
        ],
        "black"
    ),
    team: "black",
    goal: s => {
        const black = s.pieces.filter(p => p.team === "black" && !p.landed);
        return black.every(p => p.side === 1);
    },
    correctFirstMove: { type: "jump", from: { x: 3, y: 2 }, to: { x: 5, y: 2 }, flip: { x: 4, y: 2 } },
    maxMoves: 1
};

/* ---------------- L6：完整对局（黑方 vs 随机 AI） ---------------- */
const L6: Puzzle = {
    id: "L6",
    titleKey: "tL6Title",
    objectiveKey: "tL6Obj",
    setup: createInitialState(),
    team: "black",
    goal: s => checkWinner(s) !== null,
    opponent: s => randomSafeMove(s, s.turn)
};

/* ---------------- 导出 ---------------- */
export const TUTORIAL_UNITS: Puzzle[] = [L1, L2, L3, L4, L5];

export const CHALLENGE_CARDS: Puzzle[] = [C1, C2, C3, C4];

/** L6：完整对局（黑方 vs 随机 AI）——用初始局面 */
export const L6_SETUP: GameState = createInitialState();
export { L6 };
