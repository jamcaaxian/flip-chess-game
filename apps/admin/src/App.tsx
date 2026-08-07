import { useState } from "react";
import { Activity, BarChart3, Bot, Database, ListOrdered, LogOut, MessageSquareText, Moon, Sun } from "lucide-react";
import { Button, ThemeToggle } from "@flip/ui";
import { useI18n } from "./i18n";
import { getToken } from "./api";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import AiConfig from "./pages/AiConfig";
import Games from "./pages/Games";
import LlmLogs from "./pages/LlmLogs";
import Telemetry from "./pages/Telemetry";
import ExportPage from "./pages/Export";
import { cn } from "@flip/ui";

type Page = "dashboard" | "ai" | "games" | "llm" | "telemetry" | "export";

const NAV_ICONS: Record<Page, typeof BarChart3> = {
    dashboard: BarChart3,
    ai: Bot,
    games: ListOrdered,
    llm: MessageSquareText,
    telemetry: Activity,
    export: Database
};

export default function App() {
    const { t, lang, setLang } = useI18n();
    const [authed, setAuthed] = useState(() => getToken() !== "");
    const [page, setPage] = useState<Page>("dashboard");

    if (!authed) return <Login onSuccess={() => setAuthed(true)} />;

    const nav: Array<{ id: Page; label: string }> = [
        { id: "dashboard", label: t("navDashboard") },
        { id: "ai", label: t("navAiConfig") },
        { id: "games", label: t("navGames") },
        { id: "llm", label: t("navLlmLogs") },
        { id: "telemetry", label: t("navTelemetry") },
        { id: "export", label: t("navExport") }
    ];

    return (
        <div className="flex min-h-screen bg-muted/30">
            {/* 侧边栏（毛玻璃） */}
            <aside className="sticky top-0 flex h-screen w-56 shrink-0 flex-col border-r border-border/60 bg-card/70 backdrop-blur-xl">
                <div className="flex items-center gap-2 border-b border-border/60 px-4 py-4">
                    <div className="flex size-8 items-center justify-center rounded-lg bg-linear-to-br from-orange-400 to-orange-600 text-sm font-black text-white shadow">
                        F
                    </div>
                    <span className="font-bold tracking-tight">{t("brand")}</span>
                </div>

                <nav className="flex-1 space-y-1 p-2">
                    {nav.map(n => {
                        const Icon = NAV_ICONS[n.id];
                        return (
                            <button
                                key={n.id}
                                onClick={() => setPage(n.id)}
                                className={cn(
                                    "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                                    page === n.id ?
                                        "bg-primary text-primary-foreground shadow-sm"
                                    :   "text-muted-foreground hover:bg-muted hover:text-foreground"
                                )}
                            >
                                <Icon className="size-4" />
                                {n.label}
                            </button>
                        );
                    })}
                </nav>

                <div className="flex items-center justify-between gap-1 border-t p-3">
                    <Button
                        variant="outline"
                        size="icon"
                        onClick={() => setLang(lang === "zh-CN" ? "en-US" : "zh-CN")}
                        aria-label="语言"
                    >
                        {lang === "zh-CN" ? "EN" : "中"}
                    </Button>
                    <ThemeToggle labels={{ light: t("themeLight"), dark: t("themeDark"), system: t("themeSystem") }} />
                    <Button
                        variant="outline"
                        size="icon"
                        onClick={() => {
                            localStorage.removeItem("flip.adminToken");
                            location.reload();
                        }}
                        aria-label={t("logout")}
                    >
                        <LogOut className="size-4" />
                    </Button>
                </div>
            </aside>

            {/* 内容区 */}
            <main className="flex-1 overflow-auto p-6">
                <div className="mx-auto max-w-5xl space-y-6">
                    {page === "dashboard" && <Dashboard />}
                    {page === "ai" && <AiConfig />}
                    {page === "games" && <Games />}
                    {page === "llm" && <LlmLogs />}
                    {page === "telemetry" && <Telemetry />}
                    {page === "export" && <ExportPage />}
                </div>
            </main>
        </div>
    );
}
