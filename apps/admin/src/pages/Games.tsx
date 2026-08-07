import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import {
    Badge,
    Button,
    Card,
    CardContent,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow
} from "@flip/ui";
import { useI18n } from "../i18n";
import { api, AuthError } from "../api";

interface GameRow {
    id: string;
    mode: string;
    status: string;
    winner: string | null;
    move_count: number;
    difficulty: string | null;
    started_at: string;
    ended_at: string | null;
}

interface MoveRow {
    seq: number;
    player: string;
    from_x: number | null;
    from_y: number | null;
    to_x: number;
    to_y: number;
    flip_x: number | null;
    flip_y: number | null;
    landed: number;
    board_before: number[][] | string;
    board_after: number[][] | string;
    ts: string;
}

const PAGE = 20;

function parseBoard(b: number[][] | string): number[][] {
    if (Array.isArray(b)) return b;
    try {
        return JSON.parse(b) as number[][];
    } catch {
        return [];
    }
}

function cellStyle(v: number): { bg: string; fg: string; mark: string; border: boolean } {
    if (v === -1) return { bg: "transparent", fg: "", mark: "", border: false };
    if (v === 0) return { bg: "bg-muted/60", fg: "", mark: "", border: true };
    if (v === 1 || v === 2)
        return {
            bg: "bg-stone-800 dark:bg-stone-300",
            fg: "text-white dark:text-stone-900",
            mark: v === 1 ? "正" : "反",
            border: true
        };
    return {
        bg: "bg-stone-100 dark:bg-stone-700",
        fg: "text-stone-900 dark:text-stone-100",
        mark: v === 3 ? "正" : "反",
        border: true
    };
}

/** 7×7 棋盘快照（矩形简化视图） */
function MiniBoard({ board, highlight }: { board: number[][]; highlight?: Array<[number, number]> }) {
    const cells: Array<{ x: number; y: number; v: number }> = [];
    for (let x = 0; x < 7; x++) {
        for (let y = 0; y < 7; y++) {
            cells.push({ x, y, v: board[x]?.[y] ?? -1 });
        }
    }
    return (
        <div className="grid grid-cols-7 gap-1">
            {cells.map(c => {
                const s = cellStyle(c.v);
                const hl = highlight?.some(([hx, hy]) => hx === c.x + 1 && hy === c.y + 1);
                return (
                    <div
                        key={`${c.x}-${c.y}`}
                        className={`flex size-8 items-center justify-center rounded text-[11px] ${s.bg} ${s.fg} ${s.border ? "border" : ""} ${hl ? "ring-2 ring-amber-500" : ""}`}
                        title={`(${c.x + 1},${c.y + 1})`}
                    >
                        {s.mark}
                    </div>
                );
            })}
        </div>
    );
}

function GameDetail({ id, onBack }: { id: string; onBack: () => void }) {
    const { t } = useI18n();
    const [game, setGame] = useState<Record<string, unknown> | null>(null);
    const [moves, setMoves] = useState<MoveRow[]>([]);
    const [step, setStep] = useState(0);

    useEffect(() => {
        void api
            .game(id)
            .then(d => {
                setGame(d.game);
                setMoves((d.moves as unknown as MoveRow[]) ?? []);
                setStep(0);
            })
            .catch(e => console.error(e));
    }, [id]);

    const at =
        step === 0 ? parseBoard((game?.board_before as never) ?? []) : parseBoard(moves[step - 1]?.board_after ?? []);
    const highlight: Array<[number, number]> = [];
    if (step > 0) {
        const m = moves[step - 1]!;
        if (m.from_x != null) highlight.push([m.from_x, m.from_y!]);
        highlight.push([m.to_x, m.to_y]);
        if (m.flip_x != null) highlight.push([m.flip_x, m.flip_y!]);
    }

    const winner = (game?.winner as string | null) ?? "";

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={onBack}>
                    <ChevronLeft className="size-4" />
                    {t("back")}
                </Button>
                <h3 className="text-lg font-semibold">{t("gameDetail")}</h3>
                <Badge variant="outline">
                    {t("winner")}: {winner || "—"}
                </Badge>
                <Badge variant="outline">
                    {t("moveCount")}: {moves.length}
                </Badge>
            </div>

            <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
                <Card className="w-fit">
                    <CardContent className="p-4">
                        <div className="mb-3 flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="icon"
                                disabled={step === 0}
                                onClick={() => setStep(s => Math.max(0, s - 1))}
                                aria-label={t("prevStep")}
                            >
                                <ArrowLeft className="size-4" />
                            </Button>
                            <span className="text-sm font-medium">
                                {t("stepReplay")}: {step} / {moves.length}
                            </span>
                            <Button
                                variant="outline"
                                size="icon"
                                disabled={step >= moves.length}
                                onClick={() => setStep(s => Math.min(moves.length, s + 1))}
                                aria-label={t("nextStep")}
                            >
                                <ArrowRight className="size-4" />
                            </Button>
                        </div>
                        <MiniBoard board={at} highlight={highlight} />
                    </CardContent>
                </Card>

                <Card>
                    <CardContent className="max-h-104 overflow-auto p-0">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>{t("seq")}</TableHead>
                                    <TableHead>{t("player")}</TableHead>
                                    <TableHead>{t("from")}</TableHead>
                                    <TableHead>{t("to")}</TableHead>
                                    <TableHead>{t("flip")}</TableHead>
                                    <TableHead>{t("landed")}</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {moves.map(m => (
                                    <TableRow key={m.seq} className={m.seq === step ? "bg-amber-500/10" : undefined}>
                                        <TableCell>{m.seq}</TableCell>
                                        <TableCell>{m.player === "black" ? t("black") : t("white")}</TableCell>
                                        <TableCell>{m.from_x != null ? `(${m.from_x},${m.from_y})` : "—"}</TableCell>
                                        <TableCell>
                                            ({m.to_x},{m.to_y})
                                        </TableCell>
                                        <TableCell>{m.flip_x != null ? `(${m.flip_x},${m.flip_y})` : "—"}</TableCell>
                                        <TableCell>{m.landed ? "✓" : ""}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

export default function Games() {
    const { t } = useI18n();
    const [games, setGames] = useState<GameRow[]>([]);
    const [total, setTotal] = useState(0);
    const [offset, setOffset] = useState(0);
    const [detailId, setDetailId] = useState<string | null>(null);
    const [error, setError] = useState("");

    const load = useCallback(async (off: number) => {
        try {
            const d = await api.games(PAGE, off);
            setGames((d.games as unknown as GameRow[]) ?? []);
            setTotal(d.total);
            setOffset(off);
        } catch (e) {
            if (e instanceof AuthError) location.reload();
            else setError(String(e));
        }
    }, []);

    useEffect(() => {
        void load(0);
    }, [load]);

    if (detailId) return <GameDetail id={detailId} onBack={() => setDetailId(null)} />;

    const modeLabel = (m: string) =>
        m === "local" ? t("modeLocal")
        : m === "online" ? t("modeOnline")
        : m === "challenge_ai" ? t("modeAi")
        : m;
    const winnerLabel = (w: string | null) =>
        w === "black" ? t("black")
        : w === "white" ? t("white")
        : w === "draw" ? t("draw")
        : "—";
    const pages = Math.max(1, Math.ceil(total / PAGE));

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold">{t("gamesTitle")}</h2>
                    <p className="text-sm text-muted-foreground">
                        {t("total")}: {total}
                    </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => void load(offset)}>
                    <RefreshCw className="size-4" />
                    {t("refresh")}
                </Button>
            </div>

            {error && <Badge variant="destructive">{error}</Badge>}

            <Card>
                <CardContent className="p-0">
                    {games.length === 0 ?
                        <div className="p-8 text-center text-sm text-muted-foreground">{t("gamesEmpty")}</div>
                    :   <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>ID</TableHead>
                                    <TableHead>{t("game")}</TableHead>
                                    <TableHead>{t("status")}</TableHead>
                                    <TableHead>{t("winner")}</TableHead>
                                    <TableHead>{t("moveCount")}</TableHead>
                                    <TableHead>{t("ts")}</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {games.map(g => (
                                    <TableRow key={g.id} className="cursor-pointer" onClick={() => setDetailId(g.id)}>
                                        <TableCell className="font-mono text-xs">{g.id}</TableCell>
                                        <TableCell>{modeLabel(g.mode)}</TableCell>
                                        <TableCell>{g.status}</TableCell>
                                        <TableCell>{winnerLabel(g.winner)}</TableCell>
                                        <TableCell>{g.move_count}</TableCell>
                                        <TableCell>{new Date(g.started_at).toLocaleString()}</TableCell>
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
                <span className="text-sm text-muted-foreground">
                    {offset / PAGE + 1} / {pages}
                </span>
                <Button
                    variant="outline"
                    size="icon"
                    disabled={offset + PAGE >= total}
                    onClick={() => void load(offset + PAGE)}
                >
                    <ChevronRight className="size-4" />
                </Button>
            </div>
        </div>
    );
}
