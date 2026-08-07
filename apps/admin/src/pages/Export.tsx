import { useState } from "react";
import { Database, Download, Loader2 } from "lucide-react";
import {
    Button,
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    Label,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from "@flip/ui";
import { useI18n } from "../i18n";
import { downloadExport, AuthError } from "../api";

export default function ExportPage() {
    const { t } = useI18n();
    const [type, setType] = useState<"games" | "llm-logs">("games");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const doExport = async () => {
        setBusy(true);
        setError("");
        try {
            await downloadExport(type);
        } catch (e) {
            if (e instanceof AuthError) location.reload();
            else setError(String(e));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="mx-auto max-w-lg">
            <Card className="shadow-card">
                <CardHeader className="items-center text-center">
                    <div className="mb-2 flex size-12 items-center justify-center rounded-full bg-linear-to-br from-orange-400 to-orange-600 text-white shadow-md">
                        <Database className="size-6" />
                    </div>
                    <CardTitle>{t("exportTitle")}</CardTitle>
                    <CardDescription>{t("exportHint")}</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4">
                    <div className="grid gap-2">
                        <Label>{t("exportType")}</Label>
                        <Select value={type} onValueChange={v => setType(v as "games" | "llm-logs")}>
                            <SelectTrigger className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="games">{t("exportGames")}</SelectItem>
                                <SelectItem value="llm-logs">{t("exportLlm")}</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    {error && <div className="text-sm text-destructive">{error}</div>}
                    <Button onClick={() => void doExport()} disabled={busy}>
                        {busy ?
                            <Loader2 className="size-4 animate-spin" />
                        :   <Download className="size-4" />}
                        {busy ? t("exporting") : t("download")}
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
}
