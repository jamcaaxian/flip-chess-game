import { useState } from "react";
import { Copy, Loader2, RotateCcw, Upload } from "lucide-react";
import { Button } from "@flip/ui";
import { useI18n } from "../i18n";
import { useGame } from "../store/game";
import { track } from "../api/client";

export default function RecordBar({ onLoad }: { onLoad?: () => void }) {
    const { t } = useI18n();
    const record = useGame(s => s.record);
    const undo = useGame(s => s.undo);
    const [busy, setBusy] = useState(false);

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
                maxRaw && Number.isInteger(Number(maxRaw)) ? Math.min(Number(maxRaw), parsed.length) : parsed.length;
            const stepRaw = prompt(t("intervalSec"));
            const interval =
                stepRaw && !Number.isNaN(Number(stepRaw)) && Number(stepRaw) >= 0 ? Number(stepRaw) * 1000 : 0;
            void replayStepwise(parsed.slice(0, max), interval, setBusy);
            track("load_record");
            onLoad?.();
        } catch {
            alert(t("recordFormatError"));
        }
    };

    return (
        <div className="flex w-full max-w-xl items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void copy()} disabled={record.length === 0}>
                <Copy className="size-4" />
                {t("copyRecord")}
            </Button>
            <Button variant="outline" size="sm" onClick={load} disabled={busy}>
                {busy ?
                    <Loader2 className="size-4 animate-spin" />
                :   <Upload className="size-4" />}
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

            {/* 棋谱 */}
            <div className="min-w-0 flex-1">
                {record.length === 0 ?
                    <div className="text-xs text-muted-foreground">—</div>
                :   <div className="flex flex-wrap items-center gap-1">
                        {record.slice(-12).map((r, i) => (
                            <span
                                key={`${r}-${i}`}
                                className="inline-flex items-center gap-1 rounded-md border bg-muted/50 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
                                title={r}
                            >
                                <span className="opacity-50">{Math.max(1, record.length - 11 + i)}</span>
                                <span className="font-semibold text-foreground/70">{r}</span>
                            </span>
                        ))}
                    </div>
                }
            </div>
        </div>
    );
}

async function replayStepwise(records: string[], interval: number, setBusy: (v: boolean) => void) {
    const apply = useGame.getState().applyRecordList;
    setBusy(true);
    for (let i = 0; i < records.length; i++) {
        apply(records.slice(0, i + 1));
        if (interval > 0 && i < records.length - 1) {
            await new Promise(r => setTimeout(r, interval));
        }
    }
    setBusy(false);
}
