import { create } from "zustand";
import { persist } from "zustand/middleware";

/** 教程单元与挑战卡进度（本地持久化） */
export interface TutorialProgress {
    units: string[]; // 已完成单元 id
    challengeBest: Record<string, number>; // 挑战卡 id → 最佳步数
}

interface SettingsStore {
    tutorial: TutorialProgress;
    completeUnit: (id: string) => void;
    recordChallenge: (id: string, steps: number) => void;
}

export const useSettings = create<SettingsStore>()(
    persist(
        set => ({
            tutorial: { units: [], challengeBest: {} },
            completeUnit: id =>
                set(s => ({
                    tutorial: {
                        ...s.tutorial,
                        units: s.tutorial.units.includes(id) ? s.tutorial.units : [...s.tutorial.units, id]
                    }
                })),
            recordChallenge: (id, steps) =>
                set(s => {
                    const prev = s.tutorial.challengeBest[id];
                    if (prev !== undefined && prev <= steps) return s;
                    return { tutorial: { ...s.tutorial, challengeBest: { ...s.tutorial.challengeBest, [id]: steps } } };
                })
        }),
        { name: "flip.settings" }
    )
);
