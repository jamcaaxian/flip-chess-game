/** 六边形棋盘几何：坐标 → 像素（与 v0 布局一致） */
import { ISLANDS, Y_RANGE, type Pos } from '@flip/rules';

export const SQRT3 = Math.sqrt(3);
/** 列基准偏移（列 1–7） */
const BASE = [4.5, 4, 3.5, 3, 2.5, 2, 1.5];

export interface Point {
  x: number;
  y: number;
}

/** 逻辑坐标 (x,y) → 像素中心 */
export function hexCenter(pos: Pos): Point {
  return {
    x: (pos.x - 4) * SQRT3,
    y: (BASE[pos.x - 1]! + pos.y - 1) * 2,
  };
}

/** 六边形 6 个顶点 */
export function hexCorners(center: Point, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i;
    pts.push(`${center.x + r * Math.cos(a)},${center.y + r * Math.sin(a)}`);
  }
  return pts.join(' ');
}

/** 棋盘上所有有效格（37 格） */
export function boardCells(): Pos[] {
  const cells: Pos[] = [];
  for (let x = 1; x <= 7; x++) {
    const [y0, y1] = Y_RANGE[x]!;
    for (let y = y0; y <= y1; y++) cells.push({ x, y });
  }
  return cells;
}

export const ISLAND_CELLS: Pos[] = [...ISLANDS];
export const CENTER_CELL: Pos = { x: 4, y: 4 };

/** 计算 SVG viewBox（含岛位与边距） */
export function boardViewBox(): { minX: number; minY: number; width: number; height: number } {
  const all: Point[] = [...boardCells(), CENTER_CELL, ...ISLAND_CELLS].map(hexCenter);
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  const minX = Math.min(...xs) - 2;
  const maxX = Math.max(...xs) + 2;
  const minY = Math.min(...ys) - 2;
  const maxY = Math.max(...ys) + 2;
  return { minX, minY, width: maxX - minX, height: maxY - minY };
}

/** 判断某格是否岛位 */
export function isIsland(pos: Pos): boolean {
  return ISLANDS.some((p) => p.x === pos.x && p.y === pos.y);
}
