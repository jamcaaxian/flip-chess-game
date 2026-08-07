/**
 * @flip/ui — FLIP 设计系统（Tailwind v4 + shadcn/ui 风格组件 + 明暗主题）
 */
export * from "./lib/utils";

/* 主题 */
export { ThemeProvider, useTheme, applyThemeClass, resolveTheme, type Theme } from "./theme";
export { ThemeToggle } from "./components/theme-toggle";

/* 组件 */
export { Button, buttonVariants, type ButtonProps } from "./components/button";
export { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./components/card";
export { Input } from "./components/input";
export { Textarea } from "./components/textarea";
export { Label } from "./components/label";
export { Badge, badgeVariants, type BadgeProps } from "./components/badge";
export { Separator } from "./components/separator";
export {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogOverlay,
    DialogPortal,
    DialogTitle,
    DialogTrigger
} from "./components/dialog";
export {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectSeparator,
    SelectTrigger,
    SelectValue
} from "./components/select";
export { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/tabs";
export {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuShortcut,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger
} from "./components/dropdown-menu";
export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./components/tooltip";
export { Switch } from "./components/switch";
export { Slider } from "./components/slider";
export {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow
} from "./components/table";
