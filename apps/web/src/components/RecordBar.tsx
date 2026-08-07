import { useState } from "react";
import { Copy, List, Loader2, RotateCcw, Upload } from "lucide-react";
import {
    Button,
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@flip/ui";
import { recordToEntry } from "@flip/rules";
import { useI18n } from "../i18n";
import { useGame } from "../store/game";
import { track } from "../api/client";

export default function RecordBar({ onLoad }: { onLoad?: () => void }) {
    const { t } = useI18n();
    const record = useGame((s) => s.record);
    const undo = useGame((s) => s.undo);
    const [busy, setBusy] = useState(false);
    const [showRecord, setShowRecord] = useState(false);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(JSON.stringify(record));
            alert(t("recordCopied"));
            track("copy_record");
        } catch {
            alert(t("recordFormatError"));
        }
    };

    const load = () => {
        const input = prompt(t("loadRecord"));
        if (!input) return;
        try {
            const parsed = JSON.parse(input) as string[];
            if (!Array.isArray(parsed)) throw new Error();
            const maxRaw = prompt(t("loadToStep"));
            const max =
                maxRaw && Number.isInteger(Number(maxRaw))
                    ? Math.min(Number(maxRaw), parsed.length)
                    : parsed.length;
            const stepRaw = prompt(t("intervalSec"));
            const interval =
                stepRaw &&
                !Number.isNaN(Number(stepRaw)) &&
                Number(stepRaw) >= 0
                    ? Number(stepRaw) * 1000
                    : 0;
            void replayStepwise(parsed.slice(0, max), interval, setBusy);
            track("load_record");
            onLoad?.();
        } catch {
            alert(t("recordFormatError"));
        }
    };

    return (
        <div className="flex w-full max-w-xl items-center gap-2">
            <Button
                variant="outline"
                size="sm"
                onClick={() => void copy()}
                disabled={record.length === 0}
            >
                <Copy className="size-4" />
                {t("copyRecord")}
            </Button>
            <Button variant="outline" size="sm" onClick={load} disabled={busy}>
                {busy ? (
                    <Loader2 className="size-4 animate-spin" />
                ) : (
                    <Upload className="size-4" />
                )}
                {t("loadRecord")}
            </Button>
            <Button
                variant="outline"
                size="sm"
                onClick={() => {
                    undo();
                    track("undo");
                }}
                disabled={record.length === 0}
            >
                <RotateCcw className="size-4" />
                {t("undo")}
            </Button>

            {/* 棋谱：默认收起，点击弹出模态框展示（不占用棋盘空间） */}
            <div className="flex-1" />
            <Button
                variant="outline"
                size="sm"
                onClick={() => setShowRecord(true)}
                disabled={record.length === 0}
            >
                <List className="size-4" />
                {t("viewRecord")}
                {record.length > 0 && (
                    <span className="ml-1 rounded-full bg-muted px-1.5 py-0.5 text-[11px] leading-none text-muted-foreground">
                        {record.length}
                    </span>
                )}
            </Button>

            <Dialog open={showRecord} onOpenChange={setShowRecord}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{t("viewRecord")}</DialogTitle>
                        <DialogDescription>
                            {t("moveCount")}: {record.length}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="max-h-[60vh] overflow-y-auto rounded-lg border">
                        {record.map((r, i) => {
                            const entry = /^\d{8}$/.test(r)
                                ? recordToEntry(r)
                                : null;
                            return (
                                <div
                                    key={`${r}-${i}`}
                                    className="flex items-center gap-2 border-b px-3 py-1.5 font-mono text-sm last:border-0"
                                >
                                    <span className="w-7 shrink-0 text-right opacity-50">
                                        {i + 1}.
                                    </span>
                                    {entry ? (
                                        <>
                                            <span
                                                className={
                                                    entry.team === "black"
                                                        ? "shrink-0 font-semibold text-foreground"
                                                        : "shrink-0 font-semibold text-muted-foreground"
                                                }
                                            >
                                                {entry.team === "black"
                                                    ? t("teamBlackShort")
                                                    : t("teamWhiteShort")}
                                            </span>
                                            <span>
                                                ({entry.from.x},{entry.from.y})
                                                → ({entry.to.x},{entry.to.y})
                                            </span>
                                            {(entry.landed || entry.flip) && (
                                                <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">
                                                    {entry.landed && (
                                                        <span className="text-orange-500">
                                                            {t("landed")}
                                                        </span>
                                                    )}
                                                    {entry.flip && (
                                                        <>
                                                            {" "}
                                                            {t("flipAt")}(
                                                            {entry.flip.x},
                                                            {entry.flip.y})
                                                        </>
                                                    )}
                                                </span>
                                            )}
                                        </>
                                    ) : (
                                        <span className="truncate opacity-70">
                                            {r}
                                        </span>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}

async function replayStepwise(
    records: string[],
    interval: number,
    setBusy: (v: boolean) => void,
) {
    const apply = useGame.getState().applyRecordList;
    setBusy(true);
    for (let i = 0; i < records.length; i++) {
        apply(records.slice(0, i + 1));
        if (interval > 0 && i < records.length - 1) {
            await new Promise((r) => setTimeout(r, interval));
        }
    }
    setBusy(false);
}
