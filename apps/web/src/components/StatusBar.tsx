import { Brain, CircleDot, Flag, type LucideIcon, Swords } from "lucide-react";
import { Badge, cn } from "@flip/ui";
import { useI18n } from "../i18n";
import type { Team, Winner } from "@flip/rules";

function turnStyle(turn: Team): string {
    return turn === "black"
        ? "border-transparent bg-stone-800 text-stone-50 dark:bg-stone-100 dark:text-stone-900"
        : "border-transparent bg-stone-100 text-stone-900 dark:bg-stone-800 dark:text-stone-100";
}

export default function StatusBar({
    turn,
    thinking,
    winner,
    mode,
}: {
    turn: Team;
    thinking: boolean;
    winner: Winner;
    mode: string;
}) {
    const { t } = useI18n();

    let Icon: LucideIcon = CircleDot;
    let label = turn === "black" ? t("turnBlack") : t("turnWhite");
    let cls = turnStyle(turn);

    if (thinking) {
        Icon = Brain;
        label = t("aiTurnHint");
        cls =
            "border-transparent bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200";
    } else if (winner === "black") {
        Icon = Flag;
        label = t("blackWins");
        cls = "border-transparent bg-emerald-600 text-white";
    } else if (winner === "white") {
        Icon = Flag;
        label = t("whiteWins");
        cls = "border-transparent bg-emerald-600 text-white";
    } else if (winner === "draw") {
        Icon = Swords;
        label = t("draw");
        cls = "border-transparent bg-muted text-muted-foreground";
    }

    return (
        <Badge
            key={`${turn}-${thinking ? 1 : 0}-${winner ?? "none"}`}
            variant="outline"
            className={cn(
                "gap-1.5 px-3 py-1 text-sm font-medium status-pop",
                cls,
            )}
        >
            {" "}
            <Icon className="size-4" />
            {label}
            {mode === "challenge_ai" && !winner && (
                <span className="opacity-70">
                    · {turn === "black" ? t("black") : t("white")}
                </span>
            )}
        </Badge>
    );
}
