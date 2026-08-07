import { useRef, useState } from "react";
import { CheckCircle2, Lightbulb, RotateCcw } from "lucide-react";
import { Button, Card } from "@flip/ui";
import {
    applyMove,
    checkWinner,
    getValidMoves,
    type GameState,
    type Move,
    type Pos,
} from "@flip/rules";
import { useI18n } from "../../i18n";
import Board from "../Board";
import type { Puzzle } from "./puzzles";

function cloneState(s: GameState): GameState {
    return JSON.parse(JSON.stringify(s)) as GameState;
}

const key = (p: Pos) => `${p.x},${p.y}`;

export default function PuzzleBoard({
    puzzle,
    onComplete,
    showHints = true,
}: {
    puzzle: Puzzle;
    onComplete?: (steps: number) => void;
    showHints?: boolean;
}) {
    const { t } = useI18n();
    const [state, setState] = useState<GameState>(() =>
        cloneState(puzzle.setup),
    );
    const [selected, setSelected] = useState<Pos | null>(null);
    const [moves, setMoves] = useState(0);
    const [hint, setHint] = useState(0);
    const [done, setDone] = useState(false);
    const doneRef = useRef(false);

    const finish = (steps: number) => {
        if (doneRef.current) return;
        doneRef.current = true;
        setDone(true);
        onComplete?.(steps);
    };

    const reset = () => {
        doneRef.current = false;
        setDone(false);
        setState(cloneState(puzzle.setup));
        setSelected(null);
        setMoves(0);
        setHint(0);
    };

    const click = (pos: Pos) => {
        if (state.turn !== puzzle.team || doneRef.current) return;
        const legal = getValidMoves(state, puzzle.team);
        const target = legal.find((m) => m.to.x === pos.x && m.to.y === pos.y);
        if (target) {
            const steps = moves + 1;
            const afterPlayer = applyMove(state, target);
            setMoves(steps);
            setSelected(null);
            setHint(0);

            if (puzzle.goal(afterPlayer, steps)) {
                setState(afterPlayer);
                finish(steps);
                return;
            }

            // 对手自动回应
            if (puzzle.opponent && afterPlayer.turn !== puzzle.team) {
                const oppMove: Move | null = puzzle.opponent(afterPlayer);
                if (oppMove) {
                    const afterOpp = applyMove(afterPlayer, oppMove);
                    if (puzzle.goal(afterOpp, steps)) finish(steps);
                    setState(afterOpp);
                } else {
                    // 对手无合法走法 → 平局/终局
                    if (checkWinner(afterPlayer) !== null) finish(steps);
                    setState(afterPlayer);
                }
                return;
            }
            setState(afterPlayer);
            return;
        }

        // 选中/取消己方棋子
        const piece = state.pieces.find(
            (p) =>
                !p.landed &&
                p.pos &&
                p.pos.x === pos.x &&
                p.pos.y === pos.y &&
                p.team === puzzle.team,
        );
        if (piece && selected && selected.x === pos.x && selected.y === pos.y) {
            setSelected(null);
        } else if (piece) {
            setSelected(pos);
        } else {
            setSelected(null);
        }
    };

    // 提示高亮
    const legal =
        state.turn === puzzle.team && !done
            ? getValidMoves(state, puzzle.team)
            : [];
    const extras: Record<string, string> = {};
    if (hint >= 1) {
        for (const m of legal)
            extras[key(m.to)] = "var(--flip-highlight-predict)";
    }
    if (hint >= 2 && puzzle.correctFirstMove) {
        const cf = puzzle.correctFirstMove;
        extras[key(cf.from)] = "var(--flip-highlight-select)";
        extras[key(cf.to)] = "var(--flip-highlight-select)";
    }

    return (
        <div className="flex h-full min-h-0 w-full max-w-xl flex-col items-center gap-2">
            {/* 工具条 */}
            <div className="flex w-full shrink-0 items-center gap-2">
                {showHints && (
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setHint((h) => (h >= 2 ? 0 : h + 1))}
                        disabled={done}
                    >
                        <Lightbulb className="size-4" />
                        {hint === 0
                            ? t("hintLevel1")
                            : hint === 1
                              ? t("hintLevel2")
                              : t("hintOff")}
                    </Button>
                )}
                <Button variant="outline" size="sm" onClick={reset}>
                    <RotateCcw className="size-4" />
                    {t("reset")}
                </Button>
                <div className="flex-1" />
                <span className="rounded-md bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                    {t("moveCount")}: {moves}
                </span>
            </div>

            {/* 棋盘：占满剩余空间，自适应缩放 */}
            <div className="flex min-h-0 min-w-0 w-full flex-1 items-center justify-center">
                <Card className="flex h-full min-h-0 w-full items-center justify-center border-border/60 p-4 shadow-card">
                    <Board
                        state={state}
                        highlights={{
                            selected,
                            validMoves: legal,
                            extra: extras,
                        }}
                        onCellClick={click}
                        disabled={done}
                        fill
                    />
                </Card>
            </div>

            {/* 完成提示 */}
            {done ? (
                <div className="flex shrink-0 items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300">
                    <CheckCircle2 className="size-4" />
                    {t("puzzleDone")}（{moves} {t("moveCount")}）
                </div>
            ) : null}
        </div>
    );
}
