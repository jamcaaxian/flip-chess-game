import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, RefreshCw } from "lucide-react";
import {
    Badge,
    Button,
    Card,
    CardContent,
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow
} from "@flip/ui";
import { useI18n } from "../i18n";
import { api, AuthError } from "../api";

interface LogRow {
    id: string;
    game_id: string | null;
    provider: string;
    model: string;
    difficulty: string | null;
    prompt_version: string;
    prompt: string;
    response: string | null;
    status: string;
    latency_ms: number;
    prompt_tokens: number;
    completion_tokens: number;
    ts: string;
}

const PAGE = 20;

function StatusBadge({ status }: { status: string }) {
    const { t } = useI18n();
    const variant =
        status === "success" ? "success"
        : status === "invalid_move" ? "outline"
        : "destructive";
    const label =
        status === "success" ? t("success")
        : status === "invalid_move" ? t("invalid_move")
        : status === "timeout" ? t("timeout")
        : t("error");
    return <Badge variant={variant}>{label}</Badge>;
}

export default function LlmLogs() {
    const { t } = useI18n();
    const [logs, setLogs] = useState<LogRow[]>([]);
    const [offset, setOffset] = useState(0);
    const [detail, setDetail] = useState<LogRow | null>(null);

    const load = useCallback(async (off: number) => {
        try {
            const d = await api.llmLogs(PAGE, off);
            setLogs((d.logs as unknown as LogRow[]) ?? []);
            setOffset(off);
        } catch (e) {
            if (e instanceof AuthError) location.reload();
        }
    }, []);

    useEffect(() => {
        void load(0);
    }, [load]);

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold">{t("llmLogsTitle")}</h2>
                    <p className="text-sm text-muted-foreground">{t("brand")}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => void load(offset)}>
                    <RefreshCw className="size-4" />
                    {t("refresh")}
                </Button>
            </div>

            <Card>
                <CardContent className="p-0">
                    {logs.length === 0 ?
                        <div className="p-8 text-center text-sm text-muted-foreground">{t("llmLogsEmpty")}</div>
                    :   <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>{t("provider")}</TableHead>
                                    <TableHead>{t("model")}</TableHead>
                                    <TableHead>{t("difficulty")}</TableHead>
                                    <TableHead>{t("status")}</TableHead>
                                    <TableHead>{t("latency")}</TableHead>
                                    <TableHead>{t("tokens")}</TableHead>
                                    <TableHead>{t("ts")}</TableHead>
                                    <TableHead></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {logs.map(l => (
                                    <TableRow key={l.id}>
                                        <TableCell>{l.provider}</TableCell>
                                        <TableCell>{l.model}</TableCell>
                                        <TableCell>{l.difficulty ?? "—"}</TableCell>
                                        <TableCell>
                                            <StatusBadge status={l.status} />
                                        </TableCell>
                                        <TableCell>{l.latency_ms}ms</TableCell>
                                        <TableCell>
                                            {l.prompt_tokens}/{l.completion_tokens}
                                        </TableCell>
                                        <TableCell>{new Date(l.ts).toLocaleString()}</TableCell>
                                        <TableCell>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => setDetail(l)}
                                                aria-label={t("viewPrompt")}
                                            >
                                                <Eye className="size-4" />
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    }
                </CardContent>
            </Card>

            <div className="flex items-center justify-center gap-2">
                <Button
                    variant="outline"
                    size="icon"
                    disabled={offset === 0}
                    onClick={() => void load(Math.max(0, offset - PAGE))}
                >
                    <ChevronLeft className="size-4" />
                </Button>
                <span className="text-sm text-muted-foreground">{offset / PAGE + 1}</span>
                <Button
                    variant="outline"
                    size="icon"
                    disabled={logs.length < PAGE}
                    onClick={() => void load(offset + PAGE)}
                >
                    <ChevronRight className="size-4" />
                </Button>
            </div>

            {/* 详情弹窗 */}
            <Dialog open={!!detail} onOpenChange={o => !o && setDetail(null)}>
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle className="break-all font-mono text-sm">{detail?.id}</DialogTitle>
                        <DialogDescription>
                            {detail && (
                                <span className="flex flex-wrap gap-1.5">
                                    <StatusBadge status={detail.status} />
                                    <Badge variant="outline">{detail.latency_ms}ms</Badge>
                                    <Badge variant="outline">
                                        {detail.provider} · {detail.model} · {detail.difficulty ?? "—"}
                                    </Badge>
                                    <Badge variant="outline">game {detail.game_id ?? "—"}</Badge>
                                </span>
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4">
                        <div>
                            <div className="mb-1 text-sm font-medium">Prompt</div>
                            <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-xs">
                                {detail?.prompt}
                            </pre>
                        </div>
                        <div>
                            <div className="mb-1 text-sm font-medium">Response</div>
                            <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-xs">
                                {detail?.response ?? "—"}
                            </pre>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
