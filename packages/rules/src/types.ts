/**
 * FLIP 阴阳怪棋 — 领域类型
 * 依据《docs/游戏规则.md》与总纲 §5 定义。
 */

/** 队伍：black=黑方（先手/进攻方），white=白方（后手/防守方） */
export type Team = "black" | "white";

/** 朝向：0=反面（可滑行），1=正面（可跳跃并翻转跨越棋子） */
export type Side = 0 | 1;

/** 挑战 AI 难度分级 */
export type Difficulty = "easy" | "normal" | "hard";

/** 对局模式 */
export type GameMode = "local" | "online" | "challenge_ai";

/** 对局结果 */
export type Winner = "black" | "white" | "draw" | null;

/** 棋盘坐标 (x, y)：x 为列 1–7，y 为列内序号（见《游戏规则.md》§3.3） */
export interface Pos {
    x: number;
    y: number;
}

/** 棋子 */
export interface Piece {
    /** 棋子编号 a–g */
    id: string;
    team: Team;
    side: Side;
    /** 所在格；null 表示已上岛（在棋盘外） */
    pos: Pos | null;
    /** 是否已上岛（已上岛棋子不参与走棋与胜负计数） */
    landed: boolean;
}

/** 对局状态 */
export interface GameState {
    pieces: Piece[];
    /** 全局上岛名额已用数量（0–6） */
    landCount: number;
    /** 当前轮到谁 */
    turn: Team;
}

/** 一次合法走子 */
export interface Move {
    /** slide=反棋滑行；jump=正棋跳跃；land=上岛（反棋停中央） */
    type: "slide" | "jump" | "land";
    from: Pos;
    to: Pos;
    /** 跳跃时被翻转的棋子位置（无则为 null） */
    flip: Pos | null;
}

/** 单步棋谱记录（8 位数字串，见总纲 §6.2） */
export interface RecordEntry {
    /** 走子方（记录第 1 位：0=白，1=黑） */
    team: Team;
    from: Pos;
    to: Pos;
    landed: boolean;
    flip: Pos | null;
}
