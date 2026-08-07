import { useEffect, useState } from "react";
import { Gauge, RefreshCw } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Badge } from "@flip/ui";
import { useI18n } from "../i18n";
import { api, AuthError } from "../api";

interface Stats {
    games?: {
        total?: number;
        byMode?: Array<{ mode: string; n: number }>;
        byWinner?: Array<{ winner: string | null; n: number }>;
    };
    llm?: {
        total?: number;
        successRate?: string | null;
        avgLatencyMs?: number | null;
        byStatus?: Array<{ status: string; n: number }>;
    };
    telemetry?: Array<{ event_type: string; n: number }>;
}

function Bar({ label, value, max }: { label: string; value: number; max: number }) {
    return (
        <div className="flex items-center gap-3">
            <span className="w-28 shrink-0 truncate text-sm">{label}</span>
            <div className="h-4 flex-1 overflow-hidden rounded bg-muted">
                <div
                    className="h-4 rounded bg-linear-to-r from-amber-500 to-orange-500"
                    style={{ width: `${max > 0 ? Math.max(3, (value / max) * 100) : 0}%` }}
                />
            </div>
            <span className="w-8 text-right text-sm font-medium">{value}</span>
        </div>
    );
}

export default function Dashboard() {
    const { t } = useI18n();
    const [stats, setStats] = useState<Stats | null>(null);
    const [error, setError] = useState("");

    const load = async () => {
        try {
            setStats((await api.stats()) as Stats);
        } catch (e) {
            if (e instanceof AuthError) {
                location.reload();
            } else {
                setError(String(e));
            }
        }
    };

    useEffect(() => {
        void load();
    }, []);

    const g = stats?.games;
    const llm = stats?.llm;
    const byMode = g?.byMode ?? [];
    const byWinner = g?.byWinner ?? [];
    const telemetry = stats?.telemetry ?? [];
    const maxMode = Math.max(1, ...byMode.map(x => x.n));
    const maxWinner = Math.max(1, ...byWinner.map(x => x.n));
    const maxTele = Math.max(1, ...telemetry.map(x => x.n));

    const modeLabel = (m: string) =>
        m === "local" ? t("modeLocal")
        : m === "online" ? t("modeOnline")
        : m === "challenge_ai" ? t("modeAi")
        : m;
    const winnerLabel = (w: string | null | undefined) =>
        w === "black" ? t("black")
        : w === "white" ? t("white")
        : w === "draw" ? t("draw")
        : t("none");

    const statCards = [
        { label: t("statGames"), value: g?.total ?? 0 },
        { label: t("statLlmCalls"), value: llm?.total ?? 0 },
        { label: t("statLlmSuccess"), value: llm?.successRate ? `${llm.successRate}%` : "—" },
        { label: t("statLlmLatency"), value: llm?.avgLatencyMs != null ? `${llm.avgLatencyMs}ms` : "—" }
    ];

    return (
        <>
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold">{t("statsTitle")}</h2>
                    <p className="text-sm text-muted-foreground">{t("brand")}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => void load()}>
                    <RefreshCw className="size-4" />
                    {t("refresh")}
                </Button>
            </div>

            {error && <Badge variant="destructive">{error}</Badge>}

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {statCards.map(c => (
                    <Card key={c.label}>
                        <CardContent className="p-5">
                            <div className="text-2xl font-bold">{c.value}</div>
                            <div className="mt-1 text-sm text-muted-foreground">{c.label}</div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Gauge className="size-4 text-amber-500" />
                            {t("byMode")}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                        {byMode.length === 0 ?
                            <div className="text-sm text-muted-foreground">{t("none")}</div>
                        :   byMode.map(x => <Bar key={x.mode} label={modeLabel(x.mode)} value={x.n} max={maxMode} />)}
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Gauge className="size-4 text-amber-500" />
                            {t("byWinner")}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                        {byWinner.length === 0 ?
                            <div className="text-sm text-muted-foreground">{t("none")}</div>
                        :   byWinner.map(x => (
                                <Bar key={String(x.winner)} label={winnerLabel(x.winner)} value={x.n} max={maxWinner} />
                            ))
                        }
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Gauge className="size-4 text-amber-500" />
                            {t("telemetryTypes")}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                        {telemetry.length === 0 ?
                            <div className="text-sm text-muted-foreground">{t("none")}</div>
                        :   telemetry.map(x => (
                                <Bar key={x.event_type} label={x.event_type} value={x.n} max={maxTele} />
                            ))
                        }
                    </CardContent>
                </Card>
            </div>
        </>
    );
}
