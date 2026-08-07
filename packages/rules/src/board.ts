/**
 * 棋盘几何：坐标、方向、中央格、岛位（《游戏规则.md》§3）
 */
import type { Piece, Pos } from "./types";

/** 中央格（传送门） */
export const CENTER: Pos = { x: 4, y: 4 };

/** 全局上岛名额上限 */
export const MAX_LANDS = 6;

/** 7 列各自的有效 y 范围（棋盘形状 4/5/6/7/6/5/4） */
export const Y_RANGE: Readonly<Record<number, readonly [number, number]>> = {
    1: [1, 4],
    2: [1, 5],
    3: [1, 6],
    4: [1, 7],
    5: [2, 7],
    6: [3, 7],
    7: [4, 7]
};

/** 6 个方向：上、右上、右下、下、左下、左上 */
export const DIRECTIONS: readonly Pos[] = [
    { x: 0, y: -1 }, // 上
    { x: 1, y: 0 }, // 右上
    { x: 1, y: 1 }, // 右下
    { x: 0, y: 1 }, // 下
    { x: -1, y: 0 }, // 左下
    { x: -1, y: -1 } // 左上
];

/** 全部 6 个岛位（棋盘外落点） */
export const ISLANDS: readonly Pos[] = [
    { x: 1, y: 6 },
    { x: 1, y: 7 },
    { x: 2, y: 7 },
    { x: 7, y: 1 },
    { x: 7, y: 2 },
    { x: 6, y: 1 }
];

/**
 * 各队落岛偏好顺序（先己方侧，后对侧，见《游戏规则.md》§7）。
 * 与 v0 实现一致：黑方优先 (1,6)(1,7)(2,7)；白方优先 (7,2)(7,1)(6,1)。
 */
export const ISLAND_ORDER: Readonly<Record<"black" | "white", readonly Pos[]>> = {
    black: [
        { x: 1, y: 6 },
        { x: 1, y: 7 },
        { x: 2, y: 7 },
        { x: 7, y: 2 },
        { x: 7, y: 1 },
        { x: 6, y: 1 }
    ],
    white: [
        { x: 7, y: 2 },
        { x: 7, y: 1 },
        { x: 6, y: 1 },
        { x: 1, y: 6 },
        { x: 1, y: 7 },
        { x: 2, y: 7 }
    ]
};

/** 坐标是否在棋盘有效范围内 */
export function isInBoard(pos: Pos): boolean {
    const range = Y_RANGE[pos.x];
    if (!range) return false;
    return pos.y >= range[0] && pos.y <= range[1];
}

/** 沿方向走 steps 步 */
export function inDirection(from: Pos, dir: Pos, steps: number): Pos {
    return { x: from.x + dir.x * steps, y: from.y + dir.y * steps };
}

/** 坐标相等 */
export function samePos(a: Pos, b: Pos): boolean {
    return a.x === b.x && a.y === b.y;
}

/** 查找某格上的棋子（无则 undefined） */
export function pieceAt(pieces: readonly Piece[], pos: Pos): Piece | undefined {
    return pieces.find(p => p.pos !== null && samePos(p.pos, pos));
}
