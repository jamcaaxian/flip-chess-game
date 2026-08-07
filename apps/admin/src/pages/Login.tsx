import { useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label } from "@flip/ui";
import { useI18n } from "../i18n";
import { setToken, AuthError, api } from "../api";

export default function Login({ onSuccess }: { onSuccess: () => void }) {
    const { t } = useI18n();
    const [token, setTokenVal] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setToken(token.trim());
        if (!token.trim()) return;
        setBusy(true);
        try {
            await api.stats(); // 用 stats 探活鉴权
            onSuccess();
        } catch (err) {
            if (err instanceof AuthError) {
                setTokenVal("");
                setToken("");
                setError(t("tokenError"));
            } else {
                setError(String(err));
            }
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4">
            <Card className="w-full max-w-sm shadow-card">
                <CardHeader className="items-center text-center">
                    <div className="mb-2 flex size-12 items-center justify-center rounded-full bg-linear-to-br from-orange-400 to-orange-600 text-white shadow-md">
                        <KeyRound className="size-6" />
                    </div>
                    <CardTitle>{t("loginTitle")}</CardTitle>
                    <CardDescription>{t("brand")}</CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={submit} className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="token">{t("tokenPlaceholder")}</Label>
                            <Input
                                id="token"
                                type="password"
                                value={token}
                                onChange={e => setTokenVal(e.target.value)}
                                placeholder={t("tokenPlaceholder")}
                                autoFocus
                            />
                        </div>
                        {error && <div className="text-sm text-destructive">{error}</div>}
                        <Button type="submit" disabled={busy || !token.trim()}>
                            {busy ?
                                <Loader2 className="size-4 animate-spin" />
                            :   null}
                            {t("login")}
                        </Button>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
