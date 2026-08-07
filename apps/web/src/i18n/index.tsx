import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { messages, type Lang, type MessageKey } from "./messages";

const LANG_KEY = "flip.lang";

function detectLang(): Lang {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === "zh-CN" || saved === "en-US") return saved;
    return navigator.language.toLowerCase().startsWith("zh") ? "zh-CN" : "en-US";
}

interface I18nCtx {
    lang: Lang;
    setLang: (l: Lang) => void;
    t: (key: MessageKey) => string;
}

const Ctx = createContext<I18nCtx>({ lang: "zh-CN", setLang: () => {}, t: k => messages["zh-CN"][k] });

export function I18nProvider({ children }: { children: ReactNode }) {
    const [lang, setLangState] = useState<Lang>(detectLang);

    const value = useMemo<I18nCtx>(() => {
        const setLang = (l: Lang) => {
            localStorage.setItem(LANG_KEY, l);
            setLangState(l);
        };
        const t = (key: MessageKey) => messages[lang][key] ?? key;
        return { lang, setLang, t };
    }, [lang]);

    return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18nCtx {
    return useContext(Ctx);
}
