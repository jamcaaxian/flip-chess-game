/**
 * 光标控制器：键盘方向键 + 回车，以及手柄（左摇杆 + A 键）
 */
import { useEffect, useRef, useState } from "react";
import { Y_RANGE, type Pos } from "@flip/rules";

export function useCursorController(onClick: (pos: Pos) => void): Pos | null {
    const [cursor, setCursor] = useState<Pos | null>(null);
    const cursorRef = useRef<Pos | null>(null);
    const clickRef = useRef(onClick);
    clickRef.current = onClick;

    useEffect(() => {
        let accumX = 0;
        let accumY = 0;
        let aPressed = false;

        const move = (dir: Pos) => {
            setCursor(c => {
                const base = c ?? { x: 4, y: 4 };
                const next = { x: base.x + dir.x, y: base.y + dir.y };
                const range = Y_RANGE[next.x];
                if (!range || next.y < range[0] || next.y > range[1]) return base;
                cursorRef.current = next;
                return next;
            });
        };

        const onKey = (e: KeyboardEvent) => {
            const dirs: Record<string, Pos> = {
                ArrowUp: { x: 0, y: -1 },
                ArrowRight: { x: 1, y: 0 },
                ArrowDown: { x: 0, y: 1 },
                ArrowLeft: { x: -1, y: 0 }
            };
            const dir = dirs[e.key];
            if (dir) {
                e.preventDefault();
                move(dir);
            } else if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                if (cursorRef.current) clickRef.current(cursorRef.current);
            }
        };
        window.addEventListener("keydown", onKey);

        let raf = 0;
        const poll = () => {
            const pads = navigator.getGamepads?.() ?? [];
            for (const pad of pads) {
                if (!pad) continue;
                const lx = pad.axes[0] ?? 0;
                const ly = pad.axes[1] ?? 0;
                const mag = Math.hypot(lx, ly);
                if (mag > 0.45) {
                    accumX += lx * 0.09;
                    accumY += ly * 0.09;
                    if (Math.abs(accumX) > 0.5) {
                        move({ x: Math.sign(accumX), y: 0 });
                        accumX = 0;
                    }
                    if (Math.abs(accumY) > 0.5) {
                        move({ x: 0, y: Math.sign(accumY) });
                        accumY = 0;
                    }
                }
                const a = pad.buttons[0]?.pressed ?? false;
                if (a && !aPressed) {
                    aPressed = true;
                    if (cursorRef.current) clickRef.current(cursorRef.current);
                } else if (!a) {
                    aPressed = false;
                }
            }
            raf = requestAnimationFrame(poll);
        };
        raf = requestAnimationFrame(poll);

        return () => {
            window.removeEventListener("keydown", onKey);
            cancelAnimationFrame(raf);
        };
    }, []);

    return cursor;
}
