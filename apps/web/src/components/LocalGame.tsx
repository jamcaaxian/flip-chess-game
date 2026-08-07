import { useEffect, useRef } from "react";
import { useGame } from "../store/game";
import { track } from "../api/client";
import GameScreen from "./GameScreen";

export default function LocalGame() {
    const mode = useGame(s => s.mode);
    const inited = useRef(false);

    useEffect(() => {
        if (mode !== "local" && !inited.current) {
            inited.current = true;
            useGame.getState().newGame("local");
            track("game_start", { mode: "local" });
        }
    }, [mode]);

    if (mode !== "local") return null;
    return <GameScreen />;
}
