import { useEffect, useRef } from "react";
import { BrainCircuit } from "lucide-react";
import { useI18n } from "../i18n";
import { useGame } from "../store/game";
import { requestAiMove, track } from "../api/client";
import { getValidMoves, randomSafeMove, type Team } from "@flip/rules";
import GameScreen from "./GameScreen";

export default function AiGame() {
    const { t } = useI18n();
    const mode = useGame((s) => s.mode);
    const state = useGame((s) => s.state);
    const winner = useGame((s) => s.winner);
    const thinking = useGame((s) => s.thinking);
    const humanTeam = useGame((s) => s.humanTeam);
    const inited = useRef(false);

    useEffect(() => {
        if (mode !== "challenge_ai" && !inited.current) {
            inited.current = true;
            useGame.getState().newGame("challenge_ai", {
                difficulty: "normal",
                humanTeam: "black",
            });
            track("game_start", { mode: "challenge_ai" });
        }
    }, [mode]);

    const aiTeam: Team = humanTeam === "black" ? "white" : "black";

    // AI 回合：请求后端 LLM 走子，失败/非法则安全随机降级
    useEffect(() => {
        if (mode !== "challenge_ai" || winner || thinking) return;
        if (state.turn !== aiTeam) return;
        let cancelled = false;

        const run = async () => {
            useGame.getState().setThinking(true);
            try {
                const g = useGame.getState();
                const res = await requestAiMove(
                    g.state,
                    g.difficulty,
                    g.record,
                );
                if (cancelled) return;
                const cur = useGame.getState();
                if (cur.winner || cur.state.turn !== aiTeam) return;

                let applied = false;
                if (res?.move) {
                    const [fx, fy] = res.move.from;
                    const [tx, ty] = res.move.to;
                    const candidate = getValidMoves(
                        cur.state,
                        cur.state.turn,
                    ).find(
                        (m) =>
                            m.from.x === fx &&
                            m.from.y === fy &&
                            m.to.x === tx &&
                            m.to.y === ty,
                    );
                    if (candidate) {
                        cur.performMove(candidate);
                        applied = true;
                    }
                }
                if (!applied) {
                    // 降级：安全随机走法，不中断对局
                    const fallback = randomSafeMove(cur.state, cur.state.turn);
                    if (fallback) {
                        cur.performMove(fallback);
                        track("llm_move", { status: "fallback" });
                    }
                }
            } finally {
                if (!cancelled) useGame.getState().setThinking(false);
            }
        };

        void run();
        return () => {
            cancelled = true;
        };
    }, [mode, state, winner, thinking, aiTeam]);

    if (mode !== "challenge_ai") return null;
    return (
        <GameScreen
            footer={
                thinking ? (
                    <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-50 px-4 py-2.5 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
                        <BrainCircuit className="size-4 animate-pulse" />
                        <span>{t("aiTurnHint")}</span>
                        <span className="flex gap-1">
                            <span className="size-1.5 animate-pulse rounded-full bg-current [animation-delay:0ms]" />
                            <span className="size-1.5 animate-pulse rounded-full bg-current [animation-delay:150ms]" />
                            <span className="size-1.5 animate-pulse rounded-full bg-current [animation-delay:300ms]" />
                        </span>
                    </div>
                ) : null
            }
        />
    );
}
