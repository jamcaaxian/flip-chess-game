/**
 * 对局状态：初始布阵与上岛落点（《游戏规则.md》§4、§7）
 */
import { ISLAND_ORDER } from "./board";
import type { GameState, Piece, Pos, Side, Team } from "./types";

/** 初始布阵（黑方在下，白方在上；0=反，1=正） */
const INITIAL_SETUP: ReadonlyArray<{ team: Team; id: string; x: number; y: number; side: Side }> = [
    // 黑方（attacker，先手）
    { team: "black", id: "a", x: 1, y: 4, side: 0 },
    { team: "black", id: "b", x: 2, y: 5, side: 1 },
    { team: "black", id: "c", x: 3, y: 6, side: 0 },
    { team: "black", id: "d", x: 4, y: 7, side: 1 },
    { team: "black", id: "e", x: 5, y: 7, side: 0 },
    { team: "black", id: "f", x: 6, y: 7, side: 1 },
    { team: "black", id: "g", x: 7, y: 7, side: 0 },
    // 白方（defender，后手）
    { team: "white", id: "a", x: 1, y: 1, side: 1 },
    { team: "white", id: "b", x: 2, y: 1, side: 0 },
    { team: "white", id: "c", x: 3, y: 1, side: 1 },
    { team: "white", id: "d", x: 4, y: 1, side: 0 },
    { team: "white", id: "e", x: 5, y: 2, side: 1 },
    { team: "white", id: "f", x: 6, y: 3, side: 0 },
    { team: "white", id: "g", x: 7, y: 4, side: 1 }
];

/** 创建初始对局状态（黑方先手） */
export function createInitialState(): GameState {
    const pieces: Piece[] = INITIAL_SETUP.map(p => ({
        id: p.id,
        team: p.team,
        side: p.side,
        pos: { x: p.x, y: p.y },
        landed: false
    }));
    return { pieces, landCount: 0, turn: "black" };
}

/** 某队上岛时的落点偏好顺序（见 board.ISLAND_ORDER） */
export function islandOrder(team: Team): readonly Pos[] {
    return ISLAND_ORDER[team];
}
