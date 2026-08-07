/**
 * 主题切换按钮（浅色 / 深色 / 跟随系统）
 */
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type Theme } from "../theme";
import { Button } from "./button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./dropdown-menu";

const OPTIONS: Array<{ value: Theme; label: string; icon: typeof Sun }> = [
    { value: "light", label: "浅色", icon: Sun },
    { value: "dark", label: "深色", icon: Moon },
    { value: "system", label: "跟随系统", icon: Monitor }
];

const DEFAULT_LABELS = { light: "浅色", dark: "深色", system: "跟随系统" };

export function ThemeToggle({ labels = DEFAULT_LABELS }: { labels?: { light: string; dark: string; system: string } }) {
    const { theme, setTheme } = useTheme();
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label="切换主题">
                    {theme === "dark" ?
                        <Moon className="size-4" />
                    : theme === "light" ?
                        <Sun className="size-4" />
                    :   <Monitor className="size-4" />}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {OPTIONS.map(o => (
                    <DropdownMenuItem key={o.value} onClick={() => setTheme(o.value)}>
                        <o.icon className="size-4" />
                        {labels[o.value]}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
