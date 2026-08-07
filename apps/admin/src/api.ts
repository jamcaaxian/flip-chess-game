/** 管理 API 客户端（Bearer 口令鉴权） */
const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? "";
const ADMIN = `${BASE}/api/admin`;
const TOKEN_KEY = "flip.adminToken";

export class AuthError extends Error {}

export function getToken(): string {
    return localStorage.getItem(TOKEN_KEY) ?? "";
}

export function setToken(t: string): void {
    localStorage.setItem(TOKEN_KEY, t);
}

export function clearToken(): void {
    localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = getToken();
    const res = await fetch(`${ADMIN}${path}`, {
        ...init,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(init.headers ?? {})
        }
    });
    if (res.status === 401) throw new AuthError("unauthorized");
    if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `HTTP ${res.status}`);
    }
    return (await res.json()) as T;
}

export const api = {
    stats: () => request<Record<string, unknown>>("/stats"),
    configs: () => request<unknown[]>("/ai-config"),
    createConfig: (cfg: Record<string, unknown>) =>
        request<{ ok: boolean }>("/ai-config", { method: "POST", body: JSON.stringify(cfg) }),
    updateConfig: (id: string, cfg: Record<string, unknown>) =>
        request<{ ok: boolean }>(`/ai-config/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(cfg) }),
    deleteConfig: (id: string) =>
        request<{ ok: boolean }>(`/ai-config/${encodeURIComponent(id)}`, { method: "DELETE" }),
    games: (limit = 50, offset = 0) =>
        request<{ total: number; games: Array<Record<string, unknown>> }>(`/games?limit=${limit}&offset=${offset}`),
    game: (id: string) =>
        request<{ game: Record<string, unknown>; moves: Array<Record<string, unknown>> }>(
            `/games/${encodeURIComponent(id)}`
        ),
    llmLogs: (limit = 50, offset = 0) =>
        request<{ logs: Array<Record<string, unknown>> }>(`/llm-logs?limit=${limit}&offset=${offset}`),
    telemetry: (limit = 100, eventType?: string) =>
        request<{ events: Array<Record<string, unknown>> }>(
            `/telemetry?limit=${limit}${eventType ? `&eventType=${encodeURIComponent(eventType)}` : ""}`
        )
};

/** NDJSON 导出（带鉴权头，Blob 下载） */
export async function downloadExport(type: string): Promise<void> {
    const token = getToken();
    const res = await fetch(`${ADMIN}/export?type=${type}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (res.status === 401) throw new AuthError("unauthorized");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${type}-export.ndjson`;
    a.click();
    URL.revokeObjectURL(url);
}
