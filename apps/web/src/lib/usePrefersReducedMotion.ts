import { useEffect, useState } from "react";

/**
 * 系统是否开启"减弱动态"（prefers-reduced-motion）。
 * 用于在 JS 侧给关键动效提供"更温和而非禁用"的降级分支。
 */
export function usePrefersReducedMotion(): boolean {
    const [reduce, setReduce] = useState(
        () =>
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    useEffect(() => {
        const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
        const onChange = (e: MediaQueryListEvent) => setReduce(e.matches);
        mq.addEventListener("change", onChange);
        return () => mq.removeEventListener("change", onChange);
    }, []);
    return reduce;
}
