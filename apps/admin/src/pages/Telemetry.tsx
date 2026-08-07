import { useEffect, useState } from "react";
import { Activity, RefreshCw } from "lucide-react";
import {
    Badge,
    Button,
    Card,
    CardContent,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow
} from "@flip/ui";
import { useI18n } from "../i18n";
import { api, AuthError } from "../api";

interface EventRow {
    id: string;
    session_id: string;
    event_type: string;
    data: unknown | null;
    ts: string;
}

export default function Telemetry() {
    const { t } = useI18n();
    const [events, setEvents] = useState<EventRow[]>([]);
    const [filter, setFilter] = useState("");
    const [error, setError] = useState("");

    const load = async (eventType?: string) => {
        try {
            const d = await api.telemetry(200, eventType);
            setEvents((d.events as unknown as EventRow[]) ?? []);
        } catch (e) {
            if (e instanceof AuthError) location.reload();
            else setError(String(e));
        }
    };

    useEffect(() => {
        void load();
    }, []);

    const types = Array.from(new Set(events.map(e => e.event_type)));

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h2 className="text-2xl font-bold">{t("telemetryTitle")}</h2>
                    <p className="text-sm text-muted-foreground">
                        {t("total")}: {events.length}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Select
                        value={filter}
                        onValueChange={v => {
                            setFilter(v === "__all" ? "" : v);
                            void load(v === "__all" ? undefined : v);
                        }}
                    >
                        <SelectTrigger className="w-44">
                            <SelectValue placeholder={t("none")} />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="__all">{t("none")}</SelectItem>
                            {types.map(ty => (
                                <SelectItem key={ty} value={ty}>
                                    {ty}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Button
                        variant="outline"
                        size="icon"
                        onClick={() => void load(filter || undefined)}
                        aria-label={t("refresh")}
                    >
                        <RefreshCw className="size-4" />
                    </Button>
                </div>
            </div>

            {error && <Badge variant="destructive">{error}</Badge>}

            <Card>
                <CardContent className="p-0">
                    {events.length === 0 ?
                        <div className="flex flex-col items-center gap-2 p-10 text-center text-muted-foreground">
                            <Activity className="size-8 opacity-40" />
                            <div className="text-sm">{t("telemetryEmpty")}</div>
                        </div>
                    :   <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>{t("ts")}</TableHead>
                                    <TableHead>event</TableHead>
                                    <TableHead>session</TableHead>
                                    <TableHead>data</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {events.map(e => (
                                    <TableRow key={e.id}>
                                        <TableCell>{new Date(e.ts).toLocaleString()}</TableCell>
                                        <TableCell>
                                            <Badge variant="outline">{e.event_type}</Badge>
                                        </TableCell>
                                        <TableCell className="font-mono text-xs">{e.session_id}</TableCell>
                                        <TableCell className="max-w-xs truncate font-mono text-xs">
                                            {e.data ? JSON.stringify(e.data) : "—"}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    }
                </CardContent>
            </Card>
        </div>
    );
}
