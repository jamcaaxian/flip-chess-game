import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { GameState, Move, Piece, Pos } from "@flip/rules";
import {
    boardViewBox,
    CENTER_CELL,
    hexCenter,
    hexPath,
    isIsland,
} from "../lib/hex";
import { usePrefersReducedMotion } from "../lib/usePrefersReducedMotion";
import { cn } from "@flip/ui";

const R = 1.0; // 六边形外接圆半径（viewBox 单位）
const PIECE_R = 0.62;
/** 六边形格子微圆角（比例） */
const CORNER_R = R * 0.18;

export interface HighlightState {
    selected?: Pos | null;
    validMoves?: Move[];
    moveFrom?: Pos | null;
    moveTo?: Pos | null;
    /** 额外高亮（教程用）：pos → color */
    extra?: Record<string, string>;
    /** 悬停格 */
    cursor?: Pos | null;
}

interface BoardProps {
    state: GameState;
    highlights?: HighlightState;
    onCellClick?: (pos: Pos) => void;
    disabled?: boolean;
    cellSize?: number; // 像素每单位（影响导出尺寸）
    /** 自适应模式：填满容器并按 viewBox 等比缩放（棋盘页无滚动条布局用） */
    fill?: boolean;
}

const key = (p: Pos) => `${p.x},${p.y}`;

function cellFill(pos: Pos): string {
    if (pos.x === CENTER_CELL.x && pos.y === CENTER_CELL.y)
        return "var(--flip-land)";
    if (isIsland(pos)) return "var(--flip-land)";
    return "var(--flip-hex)";
}

function cellStroke(
    pos: Pos,
    highlights: HighlightState | undefined,
): string | undefined {
    if (!highlights) return undefined;
    const k = key(pos);
    if (highlights.extra?.[k]) return highlights.extra[k];
    if (
        highlights.moveTo &&
        highlights.moveTo.x === pos.x &&
        highlights.moveTo.y === pos.y
    ) {
        return "var(--flip-highlight-move-to)";
    }
    if (
        highlights.moveFrom &&
        highlights.moveFrom.x === pos.x &&
        highlights.moveFrom.y === pos.y
    ) {
        return "var(--flip-highlight-move-from)";
    }
    if (
        highlights.selected &&
        highlights.selected.x === pos.x &&
        highlights.selected.y === pos.y
    ) {
        return "var(--flip-highlight-select)";
    }
    if (
        highlights.cursor &&
        highlights.cursor.x === pos.x &&
        highlights.cursor.y === pos.y
    ) {
        return "var(--flip-highlight-cursor)";
    }
    if (
        highlights.validMoves?.some((m) => m.to.x === pos.x && m.to.y === pos.y)
    ) {
        return "var(--flip-highlight-predict)";
    }
    return undefined;
}

function CellPolygon({
    pos,
    highlights,
    onCellClick,
    disabled,
}: {
    pos: Pos;
    highlights?: HighlightState;
    onCellClick?: (pos: Pos) => void;
    disabled?: boolean;
}) {
    const c = hexCenter(pos);
    const stroke = cellStroke(pos, highlights);
    const isCenter = pos.x === CENTER_CELL.x && pos.y === CENTER_CELL.y;
    const isLandCell = isCenter || isIsland(pos);
    return (
        <path
            d={hexPath(c, R, CORNER_R)}
            fill={cellFill(pos)}
            fillOpacity={isLandCell ? 0.92 : 0.55}
            stroke={stroke ?? "var(--flip-hex-edge)"}
            strokeWidth={stroke ? 0.16 : 0.12}
            strokeLinejoin="round"
            className={cn(isLandCell && "land-cell")}
            onClick={
                disabled || !onCellClick
                    ? undefined
                    : (e) => {
                          e.stopPropagation();
                          onCellClick(pos);
                      }
            }
            style={{ cursor: disabled || !onCellClick ? "default" : "pointer" }}
        >
            <title>{`(${pos.x}, ${pos.y})`}</title>
        </path>
    );
}

function PieceView({ piece }: { piece: Piece }) {
    const pos = piece.pos;
    if (!pos) return null;
    const c = hexCenter(pos);
    const black = piece.team === "black";
    const reduce = usePrefersReducedMotion();

    /* —— 移动：从上一格平移到当前格（transform-only） —— */
    // StrictMode 安全：ref 在 rAF 动画起始时才更新（双调用不会把"上一位置"提前吞掉）
    const prevPosRef = useRef<Pos>(pos);
    const [moveState, setMoveState] = useState({
        offset: { x: 0, y: 0 },
        moving: false,
    });

    useLayoutEffect(() => {
        const prev = prevPosRef.current;
        if (prev.x === pos.x && prev.y === pos.y) return;
        if (reduce) return;
        const pc = hexCenter(prev);
        // 先置于旧格（无过渡；布局效应在绘制前同步生效，用户看不到新格闪现）
        setMoveState({
            offset: { x: pc.x - c.x, y: pc.y - c.y },
            moving: false,
        });
        // 下一帧开启过渡归位，并在此刻才更新 ref
        const raf = requestAnimationFrame(() => {
            prevPosRef.current = pos;
            setMoveState({ offset: { x: 0, y: 0 }, moving: true });
        });
        return () => cancelAnimationFrame(raf);
    }, [pos.x, pos.y, c.x, c.y, reduce]);

    /* —— 翻面：scaleY 硬币式原位翻转，200ms 中途换色 —— */
    const [displaySide, setDisplaySide] = useState(piece.side);
    const displaySideRef = useRef(piece.side);
    const [flipping, setFlipping] = useState(false);
    useEffect(() => {
        if (displaySideRef.current === piece.side) return;
        if (reduce) {
            // 减弱动态：直接换面（颜色变化即时，无位移/缩放）
            displaySideRef.current = piece.side;
            setDisplaySide(piece.side);
            return;
        }
        setFlipping(true);
        // 100ms 时在 scaleY≈0 的临界点换色，200ms 时结束翻转
        const swap = setTimeout(() => {
            displaySideRef.current = piece.side;
            setDisplaySide(piece.side);
        }, 100);
        const done = setTimeout(() => setFlipping(false), 200);
        return () => {
            clearTimeout(swap);
            clearTimeout(done);
        };
    }, [piece.side, reduce]);

    return (
        // 外层 g：移动（translate）；内层 g：翻面（scaleY）。两者互不冲突。
        <g
            transform={`translate(${moveState.offset.x} ${moveState.offset.y})`}
            className={cn(moveState.moving && "piece-move")}
            style={{
                pointerEvents: "none",
                filter: "drop-shadow(0 0.1 0.18 rgb(0 0 0 / 0.32))",
            }}
        >
            {/* 翻转必须以棋子自身中心为轴：SVG 默认 transform-box=view-box，
                CSS `center` 会解析到整板中心导致翻转时位置跳动，故内联指定精确中心 */}
            <g
                className={cn(flipping && "piece-flip")}
                style={{ transformOrigin: `${c.x}px ${c.y}px` }}
            >
                <circle
                    cx={c.x}
                    cy={c.y}
                    r={PIECE_R}
                    fill={black ? "var(--flip-black)" : "var(--flip-white)"}
                    stroke={
                        black
                            ? "var(--flip-piece-stroke-black)"
                            : "var(--flip-piece-stroke-white)"
                    }
                    strokeWidth={0.07}
                />
                {/* 高光（高级感光泽） */}
                <ellipse
                    cx={c.x - PIECE_R * 0.26}
                    cy={c.y - PIECE_R * 0.3}
                    rx={PIECE_R * 0.46}
                    ry={PIECE_R * 0.28}
                    fill="rgba(255,255,255,0.3)"
                    transform={`rotate(-32 ${c.x} ${c.y})`}
                />
                {/* 反面：内圈标记 */}
                {displaySide === 0 && (
                    <circle
                        cx={c.x}
                        cy={c.y}
                        r={PIECE_R * 0.45}
                        fill="none"
                        stroke={
                            black
                                ? "var(--flip-piece-stroke-black)"
                                : "var(--flip-piece-stroke-white)"
                        }
                        strokeWidth={0.1}
                    />
                )}
            </g>
        </g>
    );
}

/** 六边形棋盘视图（SVG） */
export default function Board({
    state,
    highlights,
    onCellClick,
    disabled = false,
    cellSize = 42,
    fill = false,
}: BoardProps) {
    const vb = boardViewBox();
    const cells: Pos[] = [];
    for (let x = 1; x <= 7; x++) {
        for (let y = 1; y <= 7; y++) {
            const p = { x, y };
            // 棋盘外格不渲染（island 除外）
            if (isIsland(p)) cells.push(p);
        }
    }
    // 有效棋盘格
    const boardCells: Pos[] = [];
    for (let x = 1; x <= 7; x++) {
        const range: [number, number] =
            x === 1
                ? [1, 4]
                : x === 2
                  ? [1, 5]
                  : x === 3
                    ? [1, 6]
                    : x === 4
                      ? [1, 7]
                      : x === 5
                        ? [2, 7]
                        : x === 6
                          ? [3, 7]
                          : [4, 7];
        for (let y = range[0]; y <= range[1]; y++) boardCells.push({ x, y });
    }

    return (
        <svg
            viewBox={`${vb.minX} ${vb.minY} ${vb.width} ${vb.height}`}
            width={fill ? undefined : vb.width * cellSize}
            height={fill ? undefined : vb.height * cellSize}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="FLIP 六边形棋盘"
            className={cn("board-svg max-w-full", fill && "h-full w-full")}
        >
            {/* 岛位 */}
            {cells.map((p) => (
                <CellPolygon
                    key={key(p)}
                    pos={p}
                    highlights={highlights}
                    onCellClick={onCellClick}
                    disabled={disabled}
                />
            ))}
            {/* 棋盘格 */}
            {boardCells.map((p) => (
                <CellPolygon
                    key={key(p)}
                    pos={p}
                    highlights={highlights}
                    onCellClick={onCellClick}
                    disabled={disabled}
                />
            ))}
            {/* 棋子 */}
            {state.pieces.map((p) => (
                <PieceView key={`${p.team}-${p.id}`} piece={p} />
            ))}
        </svg>
    );
}
