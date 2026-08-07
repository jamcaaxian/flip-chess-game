import { useEffect, useRef, useState } from "react";
import { Globe, LogIn, SendHorizonal } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from "@flip/ui";
import { useI18n } from "../i18n";
import { useGame } from "../store/game";
import { track } from "../api/client";
import GameScreen from "./GameScreen";
import type { Pos, Team } from "@flip/rules";

interface ChatMsg {
    id: string;
    self: boolean;
    server: boolean;
    text: string;
}

type ServerMsg =
    | { type: "state"; players: Array<{ id: string; nickname: string; color: Team }>; started: boolean }
    | { type: "record"; playerId: string; record: string[] }
    | { type: "chat"; playerId: string; text: string }
    | { type: "undo"; playerId: string }
    | { type: "error"; message: string };

const playerId = () => {
    let id = localStorage.getItem("flip.playerId");
    if (!id) {
        id = `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        localStorage.setItem("flip.playerId", id);
    }
    return id;
};

export default function OnlineGame() {
    const { t } = useI18n();
    const mode = useGame(s => s.mode);
    const state = useGame(s => s.state);
    const record = useGame(s => s.record);
    const inited = useRef(false);

    // 直达 #/online 时初始化模式
    useEffect(() => {
        if (mode !== "online" && !inited.current) {
            inited.current = true;
            useGame.getState().newGame("online");
        }
    }, [mode]);

    const [room, setRoom] = useState("");
    const [nickname, setNickname] = useState("");
    const [joined, setJoined] = useState(false);
    const [myColor, setMyColor] = useState<Team | null>(null);
    const [chat, setChat] = useState<ChatMsg[]>([]);
    const [status, setStatus] = useState("");
    const [connected, setConnected] = useState(false);
    const wsRef = useRef<WebSocket | null>(null);
    const idRef = useRef(playerId());

    const send = (msg: Record<string, unknown>) => {
        wsRef.current?.send(JSON.stringify(msg));
    };

    const connect = () => {
        if (!room.trim()) return;
        const proto = location.protocol === "https:" ? "wss" : "ws";
        const ws = new WebSocket(
            `${proto}://${location.host}/api/ws?room=${encodeURIComponent(room.trim())}&player=${idRef.current}`
        );
        wsRef.current = ws;
        setStatus(t("connecting"));

        ws.onopen = () => {
            setConnected(true);
            send({ type: "join", playerId: idRef.current, nickname: nickname.trim() || "玩家" });
            track("online_join", { room: room.trim() });
        };
        ws.onmessage = e => {
            let msg: ServerMsg;
            try {
                msg = JSON.parse(e.data as string) as ServerMsg;
            } catch {
                return;
            }
            if (msg.type === "state") {
                const me = msg.players.find(p => p.id === idRef.current);
                if (me) {
                    setMyColor(me.color);
                    setJoined(true);
                    setStatus(msg.started ? t("onlineStart") : t("waitingOpponent"));
                } else {
                    setStatus(msg.started ? t("onlineStart") : t("waitingOpponent"));
                }
            } else if (msg.type === "record") {
                if (msg.playerId !== idRef.current) {
                    useGame.getState().applyRecordList(msg.record);
                }
            } else if (msg.type === "chat") {
                if (msg.playerId === "server") {
                    append({ self: false, server: true, text: msg.text });
                } else if (msg.playerId !== idRef.current) {
                    append({ self: false, server: false, text: msg.text });
                }
            } else if (msg.type === "undo") {
                if (msg.playerId !== idRef.current) {
                    useGame.getState().undo();
                }
            } else if (msg.type === "error") {
                setStatus(msg.message);
            }
        };
        ws.onclose = () => {
            setConnected(false);
            setStatus(t("disconnected"));
            setTimeout(() => {
                if (wsRef.current === ws) connect();
            }, 1500);
        };
    };

    useEffect(() => () => wsRef.current?.close(), []);

    const append = (m: Omit<ChatMsg, "id">) => setChat(c => [...c, { ...m, id: `${Date.now()}_${Math.random()}` }]);

    const sendChat = (text: string) => {
        if (!text.trim()) return;
        if (text.trim() === "/undo" || text.trim() === "/z") {
            send({ type: "undo", playerId: idRef.current });
            useGame.getState().undo();
            append({ self: true, server: false, text: t("undoDone") });
            return;
        }
        send({ type: "chat", playerId: idRef.current, text: text.trim() });
        append({ self: true, server: false, text: text.trim() });
    };

    const handleCellClick = (pos: Pos) => {
        const g = useGame.getState();
        if (!myColor || g.winner) return;
        if (g.state.turn !== myColor) return;
        const target = g.validMoves.find(m => m.to.x === pos.x && m.to.y === pos.y);
        if (target) {
            g.performMove(target);
            send({ type: "move", playerId: idRef.current, record: useGame.getState().record });
        } else {
            g.selectPos(pos);
        }
    };

    if (mode !== "online") {
        return null;
    }

    if (!joined) {
        return (
            <div className="flex min-h-screen w-full items-center justify-center px-4">
                <Card className="w-full max-w-sm shadow-card">
                    <CardHeader className="items-center text-center">
                        <div className="mb-2 flex size-12 items-center justify-center rounded-full bg-linear-to-br from-emerald-400 to-teal-500 text-white shadow-md">
                            <Globe className="size-6" />
                        </div>
                        <CardTitle>{t("modeOnline")}</CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="room">{t("room")}</Label>
                            <Input
                                id="room"
                                value={room}
                                onChange={e => setRoom(e.target.value)}
                                placeholder="room-123"
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="nickname">{t("nickname")}</Label>
                            <Input
                                id="nickname"
                                value={nickname}
                                onChange={e => setNickname(e.target.value)}
                                placeholder={t("nickname")}
                            />
                        </div>
                        {status && (
                            <Badge variant={connected ? "success" : "outline"} className="justify-center py-1">
                                {status}
                            </Badge>
                        )}
                        <Button variant="brand" onClick={connect} disabled={!room.trim()}>
                            <LogIn className="size-4" />
                            {t("connect")}
                        </Button>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <GameScreen
            onCellClick={handleCellClick}
            roomId={room.trim()}
            footer={
                <Card className="w-full max-w-xl shadow-card">
                    <CardContent className="grid gap-3 p-4">
                        <div className="flex items-center gap-2">
                            <Badge
                                variant="outline"
                                className={
                                    myColor === "black" ? "bg-stone-800 text-stone-50" : "bg-stone-100 text-stone-900"
                                }
                            >
                                {myColor === "black" ? t("black") : t("white")}
                            </Badge>
                            <Badge variant={connected ? "success" : "outline"}>
                                {connected ? t("connected") : t("disconnected")}
                            </Badge>
                            <span className="flex-1 truncate text-xs text-muted-foreground">{status}</span>
                        </div>
                        <ChatBox chat={chat} onSend={sendChat} placeholder={t("chatPlaceholder")} />
                    </CardContent>
                </Card>
            }
        />
    );
}

function ChatBox({
    chat,
    onSend,
    placeholder
}: {
    chat: ChatMsg[];
    onSend: (text: string) => void;
    placeholder: string;
}) {
    const { t } = useI18n();
    const [text, setText] = useState("");
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        ref.current?.scrollTo({ top: ref.current.scrollHeight });
    }, [chat]);

    return (
        <div>
            <div ref={ref} className="flex max-h-36 flex-col gap-1.5 overflow-auto rounded-lg border bg-muted/30 p-2">
                {chat.map(m => (
                    <div
                        key={m.id}
                        className={[
                            "max-w-[85%] rounded-lg px-2.5 py-1 text-sm",
                            m.self ?
                                "self-end bg-primary text-primary-foreground"
                            :   "self-start bg-secondary text-secondary-foreground",
                            m.server && "self-center bg-muted text-muted-foreground"
                        ].join(" ")}
                    >
                        {m.server && <b>{t("server")}: </b>}
                        {!m.server && <b>{m.self ? t("me") : t("opponent")}: </b>}
                        {m.text}
                    </div>
                ))}
            </div>
            <form
                onSubmit={e => {
                    e.preventDefault();
                    onSend(text);
                    setText("");
                }}
                className="mt-2 flex gap-2"
            >
                <Input value={text} onChange={e => setText(e.target.value)} placeholder={placeholder} />
                <Button type="submit" size="icon" aria-label={t("send")}>
                    <SendHorizonal className="size-4" />
                </Button>
            </form>
        </div>
    );
}
