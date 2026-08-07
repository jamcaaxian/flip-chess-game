import { useMemo, useState } from "react";
import {
    ArrowLeft,
    CheckCircle2,
    ChevronRight,
    Circle,
    Medal,
    Star,
} from "lucide-react";
import {
    Badge,
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "@flip/ui";
import { useI18n } from "../i18n";
import { useSettings } from "../store/settings";
import { track } from "../api/client";
import Board from "./Board";
import PuzzleBoard from "./tutorial/PuzzleBoard";
import {
    CHALLENGE_CARDS,
    L6,
    TUTORIAL_UNITS,
    type Puzzle,
} from "./tutorial/puzzles";
import { go } from "../App";
import type { GameState, Pos } from "@flip/rules";

const EMPTY_STATE: GameState = { pieces: [], landCount: 0, turn: "black" };
const CENTER_NEIGHBORS: Pos[] = [
    { x: 4, y: 3 },
    { x: 5, y: 4 },
    { x: 5, y: 5 },
    { x: 4, y: 5 },
    { x: 3, y: 4 },
    { x: 3, y: 3 },
];

/* ---------------- L0 认识棋盘：点击中央相邻 6 格 ---------------- */
function ExploreLesson({ onDone }: { onDone: () => void }) {
    const { t } = useI18n();
    const [found, setFound] = useState<Pos[]>([]);
    const extra = useMemo(() => {
        const map: Record<string, string> = {
            "4,4": "var(--flip-highlight-select)",
        };
        for (const p of found)
            map[`${p.x},${p.y}`] = "var(--flip-highlight-predict)";
        return map;
    }, [found]);

    const click = (pos: Pos) => {
        const isNeighbor = CENTER_NEIGHBORS.some(
            (p) => p.x === pos.x && p.y === pos.y,
        );
        if (isNeighbor && !found.some((p) => p.x === pos.x && p.y === pos.y)) {
            const next = [...found, pos];
            setFound(next);
            if (next.length === 6) {
                track("tutorial_unit", { unit: "L0" });
                onDone();
            }
        }
    };

    return (
        <div className="flex h-full min-h-0 w-full max-w-xl flex-col items-center gap-3">
            <div className="flex min-h-0 w-full flex-1 items-center justify-center">
                <Card className="flex h-full min-h-0 w-full items-center justify-center border-border/60 p-4 shadow-card">
                    <Board
                        state={EMPTY_STATE}
                        highlights={{ extra }}
                        onCellClick={click}
                        fill
                    />
                </Card>
            </div>
            <div className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
                {t("tL0Obj")}
                <Badge variant="brand">{found.length} / 6</Badge>
            </div>
        </div>
    );
}

/* ---------------- 主界面 ---------------- */
export default function Tutorial() {
    const { t } = useI18n();
    const tutorial = useSettings((s) => s.tutorial);
    const completeUnit = useSettings((s) => s.completeUnit);
    const recordChallenge = useSettings((s) => s.recordChallenge);
    const [view, setView] = useState<"menu" | "lesson" | "challenge">("menu");
    const [lessonIndex, setLessonIndex] = useState(0);
    const [challengeIndex, setChallengeIndex] = useState(0);

    const lessons: Array<{ id: string; titleKey: string; puzzle?: Puzzle }> = [
        { id: "L0", titleKey: "tL0Title" },
        ...TUTORIAL_UNITS.map((p) => ({
            id: p.id,
            titleKey: p.titleKey,
            puzzle: p,
        })),
        { id: "L6", titleKey: "tL6Title", puzzle: L6 },
    ];

    const onLessonComplete = (id: string) => {
        completeUnit(id);
        track("tutorial_unit", { unit: id });
    };

    /* ---- 菜单 ---- */
    if (view === "menu") {
        return (
            <div className="flex w-full max-w-xl flex-col items-center gap-4 px-4 py-8">
                <div className="flex w-full items-center gap-2">
                    <Button
                        variant="outline"
                        size="icon"
                        onClick={() => go("home")}
                        aria-label={t("back")}
                    >
                        <ArrowLeft className="size-4" />
                    </Button>
                    <h2 className="text-xl font-bold">{t("tutorialMenu")}</h2>
                </div>

                <Card className="w-full shadow-card">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Circle className="size-4 text-amber-500" />
                            {t("tutorialIntro")}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-1">
                        {lessons.map((l, i) => {
                            const done = tutorial.units.includes(l.id);
                            return (
                                <button
                                    key={l.id}
                                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-muted/60"
                                    onClick={() => {
                                        setLessonIndex(i);
                                        setView("lesson");
                                    }}
                                >
                                    {done ? (
                                        <CheckCircle2 className="size-5 text-emerald-500" />
                                    ) : (
                                        <Circle className="size-5 text-muted-foreground/40" />
                                    )}
                                    <span className="flex-1 font-medium">
                                        {t(l.titleKey as never)}
                                    </span>
                                    <ChevronRight className="size-4 text-muted-foreground" />
                                </button>
                            );
                        })}
                    </CardContent>
                </Card>

                <Card className="w-full shadow-card">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Medal className="size-4 text-amber-500" />
                            {t("challengeCards")}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-1">
                        {CHALLENGE_CARDS.map((c, i) => {
                            const best = tutorial.challengeBest[c.id];
                            return (
                                <button
                                    key={c.id}
                                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-muted/60"
                                    onClick={() => {
                                        setChallengeIndex(i);
                                        setView("challenge");
                                    }}
                                >
                                    <Star className="size-5 text-amber-400" />
                                    <span className="flex-1 font-medium">
                                        {t(c.titleKey)}
                                    </span>
                                    {best !== undefined && (
                                        <Badge variant="outline">
                                            {t("bestSteps")}: {best}
                                        </Badge>
                                    )}
                                    <ChevronRight className="size-4 text-muted-foreground" />
                                </button>
                            );
                        })}
                    </CardContent>
                </Card>
            </div>
        );
    }

    /* ---- 教程单元 ---- */
    if (view === "lesson") {
        const lesson = lessons[lessonIndex]!;
        const isL0 = lesson.id === "L0";
        return (
            <div className="flex h-dvh w-full flex-col items-center gap-2 overflow-hidden px-4 py-4">
                <div className="flex w-full max-w-xl shrink-0 items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setView("menu")}
                    >
                        <ArrowLeft className="size-4" />
                        {t("tutorialBack")}
                    </Button>
                    <h3 className="flex-1 text-lg font-semibold">
                        {t(lesson.titleKey as never)}
                    </h3>
                    {!isL0 && lesson.puzzle && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                                setLessonIndex((i) => (i + 1) % lessons.length)
                            }
                        >
                            {t("nextLesson")}
                        </Button>
                    )}
                </div>
                {!isL0 && lesson.puzzle && (
                    <div className="w-full max-w-xl shrink-0">
                        <div className="rounded-lg border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                            {t(lesson.puzzle.objectiveKey)}
                        </div>
                    </div>
                )}
                <div className="flex min-h-0 min-w-0 w-full flex-1 justify-center">
                    {isL0 ? (
                        <ExploreLesson onDone={() => onLessonComplete("L0")} />
                    ) : lesson.puzzle ? (
                        <PuzzleBoard
                            key={lesson.puzzle.id}
                            puzzle={lesson.puzzle}
                            onComplete={(steps) => {
                                onLessonComplete(lesson.id);
                                track("tutorial_done", {
                                    unit: lesson.id,
                                    steps,
                                });
                            }}
                            showHints={lesson.id !== "L6"}
                        />
                    ) : null}
                </div>
            </div>
        );
    }

    /* ---- 挑战卡 ---- */
    const card = CHALLENGE_CARDS[challengeIndex]!;
    const best = tutorial.challengeBest[card.id];
    return (
        <div className="flex h-dvh w-full flex-col items-center gap-2 overflow-hidden px-4 py-4">
            <div className="flex w-full max-w-xl shrink-0 items-center gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setView("menu")}
                >
                    <ArrowLeft className="size-4" />
                    {t("tutorialBack")}
                </Button>
                <h3 className="flex-1 text-lg font-semibold">
                    {t(card.titleKey)}
                </h3>
                {best !== undefined && (
                    <Badge variant="brand">
                        {t("bestSteps")}: {best}
                    </Badge>
                )}
            </div>
            <div className="w-full max-w-xl shrink-0">
                <div className="rounded-lg border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                    {t(card.objectiveKey)}
                </div>
            </div>
            <div className="flex min-h-0 min-w-0 w-full flex-1 justify-center">
                <PuzzleBoard
                    key={`${card.id}-${challengeIndex}`}
                    puzzle={card}
                    onComplete={(steps) => {
                        recordChallenge(card.id, steps);
                        track("challenge_done", { card: card.id, steps });
                    }}
                />
            </div>
        </div>
    );
}
