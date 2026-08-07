import { useEffect, type ReactNode } from "react";
import { ArrowLeft, Play, Trophy } from "lucide-react";
import {
    Button,
    Card,
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    ThemeToggle,
} from "@flip/ui";
import { useI18n } from "../i18n";
import { useGame } from "../store/game";
import { track, reportGame } from "../api/client";
import { buildGameReport } from "../lib/report";
import { useCursorController } from "../lib/gamepad";
import Board from "./Board";
import StatusBar from "./StatusBar";
import RecordBar from "./RecordBar";
import { go } from "../App";
import type { Pos } from "@flip/rules";

export default function GameScreen({
    footer,
    onCellClick,
    roomId,
}: {
    footer?: ReactNode;
    onCellClick?: (pos: Pos) => void;
    roomId?: string;
}) {
    const { t } = useI18n();
    const mode = useGame((s) => s.mode);
    const state = useGame((s) => s.state);
    const selected = useGame((s) => s.selected);
    const validMoves = useGame((s) => s.validMoves);
    const moveFrom = useGame((s) => s.moveFrom);
    const moveTo = useGame((s) => s.moveTo);
    const thinking = useGame((s) => s.thinking);
    const winner = useGame((s) => s.winner);
    const record = useGame((s) => s.record);
    const gameId = useGame((s) => s.gameId);
    const difficulty = useGame((s) => s.difficulty);
    const newGame = useGame((s) => s.newGame);

    // 对局结束：上报数据 + 埋点（Phase 9）
    useEffect(() => {
        if (!winner || !mode) return;
        track("game_end", { mode, winner, moveCount: record.length });
        if (record.length > 0) {
            const { game, moves } = buildGameReport({
                gameId,
                mode,
                record,
                winner,
                difficulty,
                roomId,
            });
            void reportGame(
                game,
                moves as unknown as Record<string, unknown>[],
            );
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [winner]);

    const sharedClick = (pos: Pos) => {
        const g = useGame.getState();
        if (g.winner || g.thinking) return;
        const target = g.validMoves.find(
            (m) => m.to.x === pos.x && m.to.y === pos.y,
        );
        if (target) {
            g.performMove(target);
        } else {
            g.selectPos(pos);
        }
    };

    const effectiveClick = onCellClick ?? sharedClick;
    const cursor = useCursorController(effectiveClick);

    const replay = () => {
        if (!mode) return;
        track("game_start", { mode, replay: true });
        newGame(
            mode,
            mode === "challenge_ai"
                ? { difficulty, humanTeam: useGame.getState().humanTeam }
                : {},
        );
    };

    return (
        <div className="flex h-dvh w-full flex-col items-center gap-3 overflow-hidden px-4 py-4">
            {/* 顶部操作区（毛玻璃） */}
            <div className="flex w-full max-w-xl shrink-0 items-center gap-2 rounded-2xl border border-border/60 bg-background/60 px-3 py-2 shadow-card backdrop-blur-xl">
                <Button
                    variant="outline"
                    size="icon"
                    onClick={() => go("home")}
                    aria-label={t("back")}
                >
                    <ArrowLeft className="size-4" />
                </Button>
                <StatusBar
                    turn={state.turn}
                    thinking={thinking}
                    winner={winner}
                    mode={mode ?? ""}
                />
                <div className="flex-1" />
                <ThemeToggle
                    labels={{
                        light: t("themeLight"),
                        dark: t("themeDark"),
                        system: t("themeSystem"),
                    }}
                />
            </div>

            {/* 棋盘：占满剩余空间，自适应缩放，绝无滚动 */}
            <div className="flex min-h-0 min-w-0 w-full flex-1 items-center justify-center">
                <Card className="flex h-full min-h-0 w-full max-w-3xl items-center justify-center border-border/60 p-4 shadow-card">
                    <Board
                        state={state}
                        highlights={{
                            selected,
                            validMoves,
                            moveFrom,
                            moveTo,
                            cursor,
                        }}
                        onCellClick={effectiveClick}
                        disabled={!!winner || thinking}
                        fill
                    />
                </Card>
            </div>

            <div className="shrink-0">
                <RecordBar />
            </div>
            {footer && (
                <div className="flex w-full max-w-xl shrink-0 justify-center">
                    {footer}
                </div>
            )}

            {/* 胜负弹窗 */}
            <Dialog open={!!winner} onOpenChange={() => undefined}>
                <DialogContent showCloseButton={false} className="sm:max-w-sm">
                    <DialogHeader className="items-center text-center">
                        <div className="mb-2 flex size-14 items-center justify-center rounded-full bg-linear-to-br from-orange-400 to-orange-600 text-white shadow-lg trophy-pop">
                            <Trophy className="size-7" />
                        </div>
                        <DialogTitle className="text-xl">
                            {winner === "black"
                                ? t("blackWins")
                                : winner === "white"
                                  ? t("whiteWins")
                                  : t("draw")}
                        </DialogTitle>
                        <DialogDescription>
                            {t("moveCount")}: {record.length}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="sm:justify-center">
                        <Button variant="outline" onClick={() => go("home")}>
                            {t("back")}
                        </Button>
                        <Button variant="brand" onClick={replay}>
                            <Play className="size-4" />
                            {t("playAgain")}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
