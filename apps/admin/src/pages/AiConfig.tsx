import { useEffect, useState } from "react";
import { CheckCircle2, Pencil, Plus, RefreshCw, Trash2, XCircle } from "lucide-react";
import {
    Badge,
    Button,
    Card,
    CardContent,
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    Input,
    Label,
    Switch,
    Textarea
} from "@flip/ui";
import { useI18n } from "../i18n";
import { api, AuthError } from "../api";

interface Config {
    id: string;
    baseURL: string;
    model: string;
    apiKeyRef: string;
    enabled: boolean;
    prompts: { easy: string; normal: string; hard: string };
    maxRetries: number;
    timeoutMs: number;
    isDefault: boolean;
    updatedAt: string;
}

const EMPTY: Config = {
    id: "",
    baseURL: "",
    model: "",
    apiKeyRef: "",
    enabled: true,
    prompts: { easy: "", normal: "", hard: "" },
    maxRetries: 1,
    timeoutMs: 15000,
    isDefault: false,
    updatedAt: ""
};

export default function AiConfig() {
    const { t } = useI18n();
    const [configs, setConfigs] = useState<Config[]>([]);
    const [editing, setEditing] = useState<Config | null>(null);
    const [error, setError] = useState("");

    const load = async () => {
        try {
            setConfigs((await api.configs()) as Config[]);
        } catch (e) {
            if (e instanceof AuthError) location.reload();
            else setError(String(e));
        }
    };

    useEffect(() => {
        void load();
    }, []);

    const save = async () => {
        if (!editing) return;
        setError("");
        try {
            if (editing.id && configs.some(c => c.id === editing.id)) {
                await api.updateConfig(editing.id, editing as unknown as Record<string, unknown>);
            } else {
                await api.createConfig(editing as unknown as Record<string, unknown>);
            }
            setEditing(null);
            await load();
        } catch (e) {
            setError(String(e));
        }
    };

    const remove = async (id: string) => {
        if (!window.confirm(t("confirmDelete"))) return;
        try {
            await api.deleteConfig(id);
            await load();
        } catch (e) {
            setError(String(e));
        }
    };

    const setPrompt = (d: "easy" | "normal" | "hard", v: string) =>
        setEditing(e => (e ? { ...e, prompts: { ...e.prompts, [d]: v } } : e));

    return (
        <>
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold">{t("aiConfigTitle")}</h2>
                    <p className="text-sm text-muted-foreground">{t("brand")}</p>
                </div>
                <div className="flex gap-2">
                    <Button onClick={() => setEditing({ ...EMPTY, id: `cfg_${Date.now()}` })}>
                        <Plus className="size-4" />
                        {t("newProvider")}
                    </Button>
                    <Button variant="outline" size="icon" onClick={() => void load()} aria-label={t("refresh")}>
                        <RefreshCw className="size-4" />
                    </Button>
                </div>
            </div>

            {error && <Badge variant="destructive">{error}</Badge>}

            {configs.length === 0 && (
                <Card>
                    <CardContent className="p-8 text-center text-sm text-muted-foreground">{t("none")}</CardContent>
                </Card>
            )}

            <div className="grid gap-3">
                {configs.map(c => (
                    <Card key={c.id} className="transition-colors hover:border-amber-500/40">
                        <CardContent className="flex items-center gap-4 p-4">
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold">{c.id}</span>
                                    {c.isDefault && <Badge variant="brand">★ {t("isDefault")}</Badge>}
                                    {c.enabled ?
                                        <Badge variant="success">
                                            <CheckCircle2 className="size-3" />
                                            {t("enabled")}
                                        </Badge>
                                    :   <Badge variant="outline">
                                            <XCircle className="size-3" />
                                            {t("disabled")}
                                        </Badge>
                                    }
                                </div>
                                <div className="mt-1 truncate text-sm text-muted-foreground">
                                    {c.baseURL} · {c.model}
                                </div>
                                <div className="mt-0.5 text-xs text-muted-foreground/70">
                                    keyRef: {c.apiKeyRef || "—"} · retry: {c.maxRetries} · timeout: {c.timeoutMs}ms · v
                                    {c.updatedAt}
                                </div>
                            </div>
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={() => setEditing({ ...c, prompts: { ...c.prompts } })}
                                aria-label={t("edit")}
                            >
                                <Pencil className="size-4" />
                            </Button>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive hover:text-destructive"
                                onClick={() => void remove(c.id)}
                                aria-label={t("delete")}
                            >
                                <Trash2 className="size-4" />
                            </Button>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* 编辑弹窗 */}
            <Dialog open={!!editing} onOpenChange={o => !o && setEditing(null)}>
                <DialogContent className="sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle>{editing?.id ? t("edit") : t("newProvider")}</DialogTitle>
                        <DialogDescription>{t("aiConfigHint")}</DialogDescription>
                    </DialogHeader>
                    {editing && (
                        <div className="grid gap-4">
                            <div className="grid gap-2">
                                <Label>{t("providerId")}</Label>
                                <Input value={editing.id} disabled />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div className="grid gap-2">
                                    <Label>{t("baseUrl")}</Label>
                                    <Input
                                        value={editing.baseURL}
                                        onChange={e => setEditing({ ...editing, baseURL: e.target.value })}
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label>{t("model")}</Label>
                                    <Input
                                        value={editing.model}
                                        onChange={e => setEditing({ ...editing, model: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="grid gap-2">
                                <Label>{t("apiKeyRef")}</Label>
                                <Input
                                    value={editing.apiKeyRef}
                                    onChange={e => setEditing({ ...editing, apiKeyRef: e.target.value })}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div className="grid gap-2">
                                    <Label>{t("maxRetries")}</Label>
                                    <Input
                                        type="number"
                                        min={0}
                                        max={5}
                                        value={editing.maxRetries}
                                        onChange={e => setEditing({ ...editing, maxRetries: Number(e.target.value) })}
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label>{t("timeoutMs")}</Label>
                                    <Input
                                        type="number"
                                        min={1000}
                                        step={1000}
                                        value={editing.timeoutMs}
                                        onChange={e => setEditing({ ...editing, timeoutMs: Number(e.target.value) })}
                                    />
                                </div>
                            </div>
                            <div className="flex items-center gap-6">
                                <label className="flex items-center gap-2 text-sm">
                                    <Switch
                                        checked={editing.enabled}
                                        onCheckedChange={v => setEditing({ ...editing, enabled: v })}
                                    />
                                    {t("enabled")}
                                </label>
                                <label className="flex items-center gap-2 text-sm">
                                    <Switch
                                        checked={editing.isDefault}
                                        onCheckedChange={v => setEditing({ ...editing, isDefault: v })}
                                    />
                                    {t("isDefault")}
                                </label>
                            </div>
                            <div className="grid grid-cols-3 gap-3">
                                {(["easy", "normal", "hard"] as const).map(d => (
                                    <div key={d} className="grid gap-2">
                                        <Label>
                                            {t("prompts")} · {d}
                                        </Label>
                                        <Textarea
                                            rows={6}
                                            value={editing.prompts[d]}
                                            onChange={e => setPrompt(d, e.target.value)}
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setEditing(null)}>
                            {t("cancel")}
                        </Button>
                        <Button onClick={() => void save()}>{t("save")}</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
