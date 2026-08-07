import { useEffect, useState } from "react";
import { Bot, Globe, GraduationCap, Loader2, Users } from "lucide-react";
import {
    Badge,
    Button,
    Card,
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    Label,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    ThemeToggle
} from "@flip/ui";
import { useI18n } from "../i18n";
import { useGame } from "../store/game";
import { go } from "../App";
import type { Difficulty, Team } from "@flip/rules";
import { track } from "../api/client";
import { cn } from "@flip/ui";

export default function Home() {
    const { t, lang, setLang } = useI18n();
    const newGame = useGame(s => s.newGame);
    const [aiSetup, setAiSetup] = useState(false);
    const [team, setTeam] = useState<Team>("black");
    const [difficulty, setDifficulty] = useState<Difficulty>("normal");

    useEffect(() => {
        track("page_view", { page: "home" });
    }, []);

    const startLocal = () => {
        newGame("local");
        track("mode_select", { mode: "local" });
        go("local");
    };
    const startAi = () => {
        newGame("challenge_ai", { difficulty, humanTeam: team });
        track("mode_select", { mode: "challenge_ai", difficulty, team });
        go("ai");
    };
    const startOnline = () => {
        newGame("online");
        track("mode_select", { mode: "online" });
        go("online");
    };
    const startTutorial = () => {
        track("mode_select", { mode: "tutorial" });
        go("tutorial");
    };

    const modes = [
        {
            key: "local",
            title: t("modeLocal"),
            desc: t("modeLocalDesc"),
            icon: Users,
            action: startLocal,
            accent: "from-orange-400 to-amber-500"
        },
        {
            key: "ai",
            title: t("modeAi"),
            desc: t("modeAiDesc"),
            icon: Bot,
            action: () => setAiSetup(true),
            accent: "from-amber-400 to-yellow-500"
        },
        {
            key: "online",
            title: t("modeOnline"),
            desc: t("modeOnlineDesc"),
            icon: Globe,
            action: startOnline,
            accent: "from-emerald-400 to-teal-500"
        },
        {
            key: "tutorial",
            title: t("modeTutorial"),
            desc: t("modeTutorialDesc"),
            icon: GraduationCap,
            action: startTutorial,
            accent: "from-sky-400 to-indigo-500"
        }
    ];

    return (
        <div className="relative flex min-h-screen w-full flex-col items-center overflow-hidden px-4 py-6">
            {/* 背景装饰 */}
            <div className="pointer-events-none absolute inset-0 -z-10">
                <div className="absolute inset-0 bg-linear-to-b from-background via-background to-muted/40" />
                <div className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-amber-500/20 blur-3xl dark:bg-amber-500/10" />
                <div className="absolute bottom-0 left-10 h-64 w-64 rounded-full bg-orange-400/10 blur-3xl" />
            </div>

            {/* 顶栏 */}
            <header className="flex w-full max-w-3xl items-center justify-between">
                <div className="flex items-center gap-2">
                    <div className="flex size-9 items-center justify-center rounded-full bg-linear-to-br from-orange-400 to-amber-600 text-lg font-black text-white shadow-md">
                        F
                    </div>
                    <span className="text-lg font-bold tracking-widest">{t("appTitleSub")}</span>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="icon"
                        onClick={() => setLang(lang === "zh-CN" ? "en-US" : "zh-CN")}
                        aria-label="语言"
                    >
                        {lang === "zh-CN" ? "EN" : "中"}
                    </Button>
                    <ThemeToggle labels={{ light: t("themeLight"), dark: t("themeDark"), system: t("themeSystem") }} />
                </div>
            </header>

            {/* Hero */}
            <div className="mt-14 flex flex-col items-center text-center">
                <Badge variant="brand" className="mb-4 gap-1.5 px-3 py-1 text-xs">
                    阴阳 · FLIP
                </Badge>
                <h1 className="bg-linear-to-br from-foreground to-foreground/70 bg-clip-text text-5xl font-extrabold tracking-[0.3em] text-transparent sm:text-6xl">
                    {t("appTitle")}
                </h1>
                <p className="mt-3 text-sm text-muted-foreground">{t("appTitleSub")} · 六边形翻转棋对战平台</p>
            </div>

            {/* 模式卡片 */}
            <div className="mt-12 grid w-full max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
                {modes.map(m => (
                    <Card
                        key={m.key}
                        className="group cursor-pointer overflow-hidden border-border/60 transition-all duration-200 hover:-translate-y-1 hover:border-amber-500/40 hover:shadow-card-hover"
                        onClick={m.action}
                    >
                        <div className="p-6">
                            <div
                                className={cn(
                                    "mb-4 flex size-12 items-center justify-center rounded-xl bg-linear-to-br text-white shadow-md transition-transform group-hover:scale-110",
                                    m.accent
                                )}
                            >
                                <m.icon className="size-6" />
                            </div>
                            <h3 className="text-lg font-semibold">{m.title}</h3>
                            <p className="mt-1 text-sm text-muted-foreground">{m.desc}</p>
                        </div>
                    </Card>
                ))}
            </div>

            {/* AI 设置弹窗 */}
            <Dialog open={aiSetup} onOpenChange={setAiSetup}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>{t("modeAi")}</DialogTitle>
                        <DialogDescription>{t("modeAiSetupHint")}</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-2">
                        <div className="grid gap-2">
                            <Label>{t("chooseTeam")}</Label>
                            <Select value={team} onValueChange={v => setTeam(v as Team)}>
                                <SelectTrigger className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="black">{t("black")}</SelectItem>
                                    <SelectItem value="white">{t("white")}</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid gap-2">
                            <Label>{t("difficulty")}</Label>
                            <Select value={difficulty} onValueChange={v => setDifficulty(v as Difficulty)}>
                                <SelectTrigger className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="easy">{t("difficultyEasy")}</SelectItem>
                                    <SelectItem value="normal">{t("difficultyNormal")}</SelectItem>
                                    <SelectItem value="hard">{t("difficultyHard")}</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setAiSetup(false)}>
                            {t("cancel")}
                        </Button>
                        <Button variant="brand" onClick={startAi}>
                            <Loader2 className="size-4" />
                            {t("start")}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
