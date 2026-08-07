/** 管理后台 i18n（zh-CN / en-US） */
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

const messages = {
    "zh-CN": {
        brand: "FLIP 管理台",
        login: "登录",
        loginTitle: "请输入访问口令",
        tokenPlaceholder: "访问口令",
        tokenError: "口令错误或无权限",
        logout: "退出",
        navDashboard: "仪表盘",
        navAiConfig: "AI 配置",
        navGames: "对局明细",
        navLlmLogs: "LLM 日志",
        navTelemetry: "行为分析",
        navExport: "数据导出",
        statsTitle: "统计概览",
        total: "总数",
        statGames: "对局总数",
        statLlmCalls: "LLM 调用",
        statLlmSuccess: "LLM 成功率",
        statLlmLatency: "平均延迟",
        byMode: "模式分布",
        byWinner: "胜负分布",
        telemetryTypes: "埋点类型分布",
        modeLocal: "本地对战",
        modeOnline: "在线对战",
        modeAi: "挑战 AI",
        gamesTitle: "对局明细",
        gamesEmpty: "暂无对局",
        gameDetail: "对局详情",
        stepReplay: "步进回放",
        prevStep: "上一步",
        nextStep: "下一步",
        back: "返回",
        aiConfigTitle: "AI 配置",
        newProvider: "新增 Provider",
        providerId: "ID",
        baseUrl: "Base URL",
        model: "模型",
        apiKeyRef: "API Key 引用（Secrets 名称）",
        enabled: "启用",
        isDefault: "默认",
        disabled: "停用",
        aiConfigHint: "API key 只存 Secrets 引用，保存后热更新生效",
        prompts: "三难度提示词",
        maxRetries: "最大重试",
        timeoutMs: "超时(ms)",
        save: "保存",
        close: "关闭",
        delete: "删除",
        edit: "编辑",
        cancel: "取消",
        llmLogsTitle: "LLM 调用日志",
        llmLogsEmpty: "暂无日志",
        viewPrompt: "查看 Prompt/Response",
        telemetryTitle: "行为埋点",
        telemetryEmpty: "暂无埋点",
        exportTitle: "数据导出（训练数据集）",
        exportType: "导出类型",
        exportGames: "对局集（Game + Move + 棋盘快照）",
        exportLlm: "LLM 调用集",
        exportHint: "导出为 NDJSON 格式，字段与总纲第 5 章一致，可直接被训练脚本消费。",
        download: "下载",
        exporting: "导出中…",
        confirmDelete: "确认删除该配置？",
        refresh: "刷新",
        status: "状态",
        provider: "Provider",
        difficulty: "难度",
        latency: "耗时",
        tokens: "Tokens",
        ts: "时间",
        game: "对局",
        winner: "胜者",
        moveCount: "步数",
        seq: "步序",
        player: "走子方",
        from: "起点",
        to: "终点",
        flip: "翻转",
        landed: "上岛",
        success: "成功",
        invalid_move: "非法走子",
        timeout: "超时",
        error: "错误",
        themeLight: "浅色",
        themeDark: "深色",
        themeSystem: "跟随系统",
        black: "黑",
        white: "白",
        draw: "平局",
        none: "无",
        lang: "语言"
    },
    "en-US": {
        brand: "FLIP Admin",
        login: "Login",
        loginTitle: "Enter access token",
        tokenPlaceholder: "Access token",
        tokenError: "Invalid token or no permission",
        logout: "Logout",
        navDashboard: "Dashboard",
        navAiConfig: "AI Config",
        navGames: "Games",
        navLlmLogs: "LLM Logs",
        navTelemetry: "Telemetry",
        navExport: "Export",
        statsTitle: "Overview",
        total: "Total",
        statGames: "Games",
        statLlmCalls: "LLM Calls",
        statLlmSuccess: "LLM Success Rate",
        statLlmLatency: "Avg Latency",
        byMode: "By Mode",
        byWinner: "By Winner",
        telemetryTypes: "Event Types",
        modeLocal: "Local",
        modeOnline: "Online",
        modeAi: "Challenge AI",
        gamesTitle: "Games",
        gamesEmpty: "No games yet",
        gameDetail: "Game Detail",
        stepReplay: "Step Replay",
        prevStep: "Prev",
        nextStep: "Next",
        back: "Back",
        aiConfigTitle: "AI Config",
        newProvider: "New Provider",
        providerId: "ID",
        baseUrl: "Base URL",
        model: "Model",
        apiKeyRef: "API Key Ref (Secret name)",
        enabled: "Enabled",
        isDefault: "Default",
        disabled: "Disabled",
        aiConfigHint: "API keys are stored as Secrets refs; saves apply hot.",
        prompts: "Difficulty prompts",
        maxRetries: "Max retries",
        timeoutMs: "Timeout (ms)",
        save: "Save",
        close: "Close",
        delete: "Delete",
        edit: "Edit",
        cancel: "Cancel",
        llmLogsTitle: "LLM Call Logs",
        llmLogsEmpty: "No logs",
        viewPrompt: "View Prompt/Response",
        telemetryTitle: "Telemetry",
        telemetryEmpty: "No events",
        exportTitle: "Export (training dataset)",
        exportType: "Export type",
        exportGames: "Games (Game + Move + snapshots)",
        exportLlm: "LLM calls",
        exportHint: "Exports NDJSON with fields per master spec §5, consumable by training scripts.",
        download: "Download",
        exporting: "Exporting…",
        confirmDelete: "Delete this config?",
        refresh: "Refresh",
        status: "Status",
        provider: "Provider",
        difficulty: "Difficulty",
        latency: "Latency",
        tokens: "Tokens",
        ts: "Time",
        game: "Game",
        winner: "Winner",
        moveCount: "Moves",
        seq: "Seq",
        player: "Player",
        from: "From",
        to: "To",
        flip: "Flip",
        landed: "Landed",
        success: "Success",
        invalid_move: "Invalid move",
        timeout: "Timeout",
        error: "Error",
        themeLight: "Light",
        themeDark: "Dark",
        themeSystem: "System",
        black: "Black",
        white: "White",
        draw: "Draw",
        none: "None",
        lang: "Language"
    }
} as const;

export type Lang = keyof typeof messages;
export type MessageKey = keyof (typeof messages)["zh-CN"];

interface I18n {
    lang: Lang;
    setLang: (l: Lang) => void;
    t: (k: MessageKey) => string;
}

const Ctx = createContext<I18n | null>(null);

function detectLang(): Lang {
    const saved = localStorage.getItem("flip.adminLang") as Lang | null;
    if (saved === "zh-CN" || saved === "en-US") return saved;
    return navigator.language.toLowerCase().startsWith("zh") ? "zh-CN" : "en-US";
}

export function I18nProvider({ children }: { children: ReactNode }) {
    const [lang, setLangState] = useState<Lang>(detectLang);
    const value = useMemo<I18n>(() => {
        const setLang = (l: Lang) => {
            localStorage.setItem("flip.adminLang", l);
            setLangState(l);
        };
        const t = (k: MessageKey) => messages[lang][k] ?? k;
        return { lang, setLang, t };
    }, [lang]);
    return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
    const v = useContext(Ctx);
    if (!v) throw new Error("useI18n outside provider");
    return v;
}
