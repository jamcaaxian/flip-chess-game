/**
 * 主题：light / dark / system
 * 通过 document.documentElement 的 `.dark` class 切换；localStorage 持久化；
 * system 模式跟随 prefers-color-scheme。
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Theme = "light" | "dark" | "system";

interface ThemeContextValue {
    theme: Theme;
    resolvedTheme: "light" | "dark";
    setTheme: (t: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function systemPrefersDark(): boolean {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function resolveTheme(theme: Theme): "light" | "dark" {
    return (
        theme === "system" ?
            systemPrefersDark() ? "dark"
            :   "light"
        :   theme
    );
}

export function applyThemeClass(theme: Theme): void {
    const root = document.documentElement;
    root.classList.toggle("dark", resolveTheme(theme) === "dark");
}

interface ThemeProviderProps {
    children: ReactNode;
    defaultTheme?: Theme;
    storageKey?: string;
}

export function ThemeProvider({ children, defaultTheme = "system", storageKey = "flip.theme" }: ThemeProviderProps) {
    const [theme, setThemeState] = useState<Theme>(() => {
        try {
            const saved = localStorage.getItem(storageKey) as Theme | null;
            return saved === "light" || saved === "dark" || saved === "system" ? saved : defaultTheme;
        } catch {
            return defaultTheme;
        }
    });

    useEffect(() => {
        applyThemeClass(theme);
        const mq = window.matchMedia("(prefers-color-scheme: dark)");
        const onChange = () => {
            if (theme === "system") applyThemeClass("system");
        };
        mq.addEventListener("change", onChange);
        return () => mq.removeEventListener("change", onChange);
    }, [theme]);

    const value: ThemeContextValue = {
        theme,
        resolvedTheme: resolveTheme(theme),
        setTheme: t => {
            try {
                localStorage.setItem(storageKey, t);
            } catch {
                /* 忽略 */
            }
            setThemeState(t);
        }
    };

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
    const ctx = useContext(ThemeContext);
    if (!ctx) throw new Error("useTheme 必须在 ThemeProvider 内使用");
    return ctx;
}
