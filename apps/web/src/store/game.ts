/**
 * 对局核心 store（zustand）——本地对战 / 挑战 AI / 在线对战共用
 */
import { create } from "zustand";
import {
    applyMove,
    applyRecord,
    checkWinner,
    createInitialState,
    getValidMoves,
    moveToRecord,
    type Difficulty,
    type GameMode,
    type GameState,
    type Move,
    type Pos,
    type Team,
    type Winner
} from "@flip/rules";
import { beginGame } from "../api/client";

interface GameStore {
    mode: GameMode | null;
    gameId: string;
    state: GameState;
    record: string[];
    selected: Pos | null;
    validMoves: Move[];
    moveFrom: Pos | null;
    moveTo: Pos | null;
    winner: Winner;
    thinking: boolean;
    humanTeam: Team;
    difficulty: Difficulty;

    newGame: (mode: GameMode, opts?: { difficulty?: Difficulty; humanTeam?: Team }) => void;
    selectPos: (pos: Pos) => void;
    performMove: (move: Move) => void;
    applyRecordList: (records: string[]) => void;
    undo: () => void;
    setThinking: (v: boolean) => void;
}

export const useGame = create<GameStore>((set, get) => ({
    mode: null,
    gameId: "",
    state: createInitialState(),
    record: [],
    selected: null,
    validMoves: [],
    moveFrom: null,
    moveTo: null,
    winner: null,
    thinking: false,
    humanTeam: "black",
    difficulty: "normal",

    newGame: (mode, opts = {}) =>
        set({
            mode,
            gameId: beginGame(),
            state: createInitialState(),
            record: [],
            selected: null,
            validMoves: [],
            moveFrom: null,
            moveTo: null,
            winner: null,
            thinking: false,
            humanTeam: opts.humanTeam ?? "black",
            difficulty: opts.difficulty ?? "normal"
        }),

    selectPos: pos => {
        const { state, selected, mode, humanTeam } = get();
        if (mode === "challenge_ai") {
            // 挑战 AI：仅当前回合玩家可操作
            if (state.turn !== humanTeam) return;
        }
        const piece = state.pieces.find(p => !p.landed && p.pos && p.pos.x === pos.x && p.pos.y === pos.y);
        if (!piece || piece.team !== state.turn) {
            set({ selected: null, validMoves: [] });
            return;
        }
        if (selected && selected.x === pos.x && selected.y === pos.y) {
            set({ selected: null, validMoves: [] });
            return;
        }
        const validMoves = getValidMoves(state, state.turn).filter(m => m.from.x === pos.x && m.from.y === pos.y);
        set({ selected: pos, validMoves });
    },

    performMove: move => {
        const { state, record } = get();
        const next = applyMove(state, move);
        if (next === state) return;
        const rec = moveToRecord(state, move, state.turn);
        const winner = checkWinner(next);
        set({
            state: next,
            record: [...record, rec],
            selected: null,
            validMoves: [],
            moveFrom: move.from,
            moveTo: move.to,
            winner
        });
    },

    applyRecordList: records => {
        let s: GameState = createInitialState();
        for (const r of records) s = applyRecord(s, r);
        set({
            state: s,
            record: [...records],
            selected: null,
            validMoves: [],
            winner: checkWinner(s),
            thinking: false
        });
    },

    undo: () => {
        const { record } = get();
        get().applyRecordList(record.slice(0, -1));
    },

    setThinking: v => set({ thinking: v })
}));
