/**
 * 规则引擎核心：合法走法、走子执行、胜负判定（《游戏规则.md》§5–§8）
 */
import { CENTER, DIRECTIONS, MAX_LANDS, inDirection, isInBoard, pieceAt, samePos } from "./board";
import { islandOrder } from "./state";
import type { GameState, Move, Piece, Pos, Side, Team, Winner } from "./types";

/** 翻转棋子朝向 */
export function flipSide(side: Side): Side {
    return (side ^ 1) as Side;
}

/** 某队在棋盘上的棋子（不含已上岛） */
export function piecesOnBoard(state: GameState, team: Team): Piece[] {
    return state.pieces.filter(p => p.team === team && !p.landed && p.pos !== null);
}

function nextTurn(turn: Team): Team {
    return turn === "black" ? "white" : "black";
}

/**
 * 计算某队当前的全部合法走法（《游戏规则.md》§6）：
 * - 反棋：沿 6 方向直线滑行，**必须滑到尽头**（途中最后一个空格，其后一格是棋子或棋盘边界）；
 *   不能停在途中任意位置；尽头恰为中央格时上岛（名额 < 6 时），否则滑过中央格到真正尽头。
 * - 正棋：沿 6 方向恰好跳 2 格，目标格须为空且非中央格；中间格有子则翻转。
 */
export function getValidMoves(state: GameState, team: Team): Move[] {
    const moves: Move[] = [];

    for (const piece of piecesOnBoard(state, team)) {
        const from = piece.pos as Pos;

        for (const dir of DIRECTIONS) {
            if (piece.side === 0) {
                // —— 反棋滑行：滑到尽头（最后一格空格，其后是棋子或边界）——
                let end: Pos | null = null;
                let step = 1;
                for (;;) {
                    const next = inDirection(from, dir, step);
                    if (!isInBoard(next)) break; // 出界
                    if (pieceAt(state.pieces, next)) break; // 被棋子挡住
                    end = next; // 记录最后一个空格
                    step += 1;
                }
                if (end) {
                    if (samePos(end, CENTER)) {
                        // 尽头恰为中央格 → 上岛（仅名额未满时可停）
                        if (state.landCount < MAX_LANDS) {
                            moves.push({ type: "land", from, to: end, flip: null });
                        }
                    } else {
                        moves.push({ type: "slide", from, to: end, flip: null });
                    }
                }
            } else {
                // —— 正棋跳跃 ——
                const target = inDirection(from, dir, 2);
                if (!isInBoard(target)) continue;
                if (pieceAt(state.pieces, target)) continue; // 目标格必须为空
                if (samePos(target, CENTER)) continue; // 不能跳入中央格
                const middle = inDirection(from, dir, 1);
                const middlePiece = pieceAt(state.pieces, middle);
                moves.push({ type: "jump", from, to: target, flip: middlePiece ? middle : null });
            }
        }
    }

    return moves;
}

/** 某队是否可走（用于"无合法走法即平局"判定） */
export function hasValidMove(state: GameState, team: Team): boolean {
    return getValidMoves(state, team).length > 0;
}

/**
 * 执行一步走子，返回新状态（不可变）。
 * - land：移出棋盘、翻正、按偏好落空岛位、名额 +1（《游戏规则.md》§7）
 * - jump：移动并翻转中间格棋子（§6.3）
 * - slide：仅移动
 */
export function applyMove(state: GameState, move: Move): GameState {
    const fromPiece = pieceAt(state.pieces, move.from);
    if (!fromPiece || !fromPiece.pos) return state;

    // 深拷贝棋子
    const pieces: Piece[] = state.pieces.map(p => ({ ...p, pos: p.pos ? { ...p.pos } : null }));
    // 棋子 id 在双方重复（黑 a–g / 白 a–g），须按 id + team 定位
    const moving = pieces.find(p => p.id === fromPiece.id && p.team === fromPiece.team) as Piece;

    if (move.type === "land") {
        // 反棋停中央 → 上岛
        const island = islandOrder(fromPiece.team).find(pos => !pieceAt(pieces, pos));
        if (!island) return state; // 无空岛位（不应发生）
        moving.pos = { ...island };
        moving.landed = true;
        moving.side = flipSide(moving.side); // 翻正
        return { ...state, pieces, landCount: state.landCount + 1, turn: nextTurn(state.turn) };
    }

    // 普通移动（slide / jump）
    moving.pos = { ...move.to };

    if (move.type === "jump" && move.flip) {
        const flipped = pieceAt(pieces, move.flip);
        if (flipped) flipped.side = flipSide(flipped.side);
    }

    return { ...state, pieces, turn: nextTurn(state.turn) };
}

/**
 * 胜负判定（《游戏规则.md》§8）：
 * - 黑胜：黑方在盘棋子全正，或白方在盘棋子全反
 * - 白胜：白方在盘棋子全正，或黑方在盘棋子全反
 * - 平局：轮到的一方无合法走法
 */
export function checkWinner(state: GameState): Winner {
    const black = piecesOnBoard(state, "black");
    const white = piecesOnBoard(state, "white");

    const allPositive = (list: Piece[]) => list.length > 0 && list.every(p => p.side === 1);
    const allNegative = (list: Piece[]) => list.length > 0 && list.every(p => p.side === 0);

    if (allPositive(black) || allNegative(white)) return "black";
    if (allPositive(white) || allNegative(black)) return "white";

    if (!hasValidMove(state, state.turn)) return "draw";
    return null;
}

/** 随机安全走法（用于 LLM 失败降级） */
export function randomSafeMove(state: GameState, team: Team): Move | null {
    const moves = getValidMoves(state, team);
    if (moves.length === 0) return null;
    return moves[Math.floor(Math.random() * moves.length)] ?? null;
}
