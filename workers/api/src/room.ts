/**
 * 在线对战房间：Durable Object 每房一实例
 * 协议见 docs/PRD-后端服务.md：上行 join/move/chat/undo，下行 state/record/chat/undo/error（广播）
 */
import { getValidMoves, moveToRecord, recordToEntry, replayRecords, type Team } from "@flip/rules";
import type { Env } from "./types";

interface RoomPlayer {
    id: string;
    nickname: string | null;
    color: Team;
    online: boolean;
}

interface RoomState {
    players: RoomPlayer[];
    record: string[];
    started: boolean;
    lastActive: number;
}

const IDLE_CLEANUP_MS = 15 * 60 * 1000; // 双方离线 15 分钟后清理
const OFFLINE_TIMEOUT_MS = 5 * 60 * 1000; // 单人离线超过 5 分钟视为弃局

export class FlipGameObject implements DurableObject {
    private ctx: DurableObjectState;
    private env: Env;
    private conns = new Map<WebSocket, string>(); // ws -> playerId

    constructor(ctx: DurableObjectState, env: Env) {
        this.ctx = ctx;
        this.env = env;
    }

    async fetch(request: Request): Promise<Response> {
        const pair = new WebSocketPair();
        const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
        // 休眠 API：由 acceptWebSocket 接管，勿再调用 server.accept()
        this.ctx.acceptWebSocket(server);
        return new Response(null, { status: 101, webSocket: client });
    }

    /* ---------------- 状态读写 ---------------- */

    private async getRoom(): Promise<RoomState> {
        const raw = await this.ctx.storage.get<RoomState>("room");
        return raw ?? { players: [], record: [], started: false, lastActive: Date.now() };
    }

    private async saveRoom(room: RoomState): Promise<void> {
        room.lastActive = Date.now();
        await this.ctx.storage.put("room", room);
    }

    private send(ws: WebSocket, msg: unknown): void {
        try {
            ws.send(JSON.stringify(msg));
        } catch {
            /* 连接已关闭 */
        }
    }

    private broadcast(msg: unknown, except?: WebSocket): void {
        for (const ws of this.ctx.getWebSockets()) {
            if (ws === except) continue;
            this.send(ws, msg);
        }
    }

    private playerOf(ws: WebSocket): string | null {
        return this.conns.get(ws) ?? null;
    }

    private buildState(room: RoomState) {
        return {
            type: "state",
            players: room.players.map(p => ({ id: p.id, nickname: p.nickname ?? "", color: p.color })),
            started: room.started,
            turn: room.record.length % 2 === 0 ? "black" : "white"
        };
    }

    /* ---------------- 消息处理 ---------------- */

    async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
        let msg: Record<string, unknown>;
        try {
            msg = JSON.parse(String(message)) as Record<string, unknown>;
        } catch {
            return;
        }

        const room = await this.getRoom();

        switch (msg.type) {
            case "join":
                await this.handleJoin(ws, room, msg);
                break;
            case "move":
                await this.handleMove(ws, room, msg);
                break;
            case "chat":
                await this.handleChat(ws, room, msg);
                break;
            case "undo":
                await this.handleUndo(ws, room, msg);
                break;
            default:
                this.send(ws, { type: "error", message: "unknown message type" });
        }
    }

    private async handleJoin(ws: WebSocket, room: RoomState, msg: Record<string, unknown>): Promise<void> {
        const playerId = String(msg.playerId ?? "");
        if (!playerId) {
            this.send(ws, { type: "error", message: "missing playerId" });
            return;
        }
        this.conns.set(ws, playerId);

        const existing = room.players.find(p => p.id === playerId);
        if (existing) {
            // 重连：恢复身份与颜色
            if (msg.nickname) existing.nickname = String(msg.nickname);
            existing.online = true;
        } else {
            if (room.players.length >= 2) {
                this.send(ws, { type: "error", message: "room full" });
                return;
            }
            room.players.push({
                id: playerId,
                nickname: msg.nickname ? String(msg.nickname) : null,
                color: room.players.length === 0 ? "black" : "white",
                online: true
            });
        }

        if (room.players.length >= 2) room.started = true;
        await this.saveRoom(room);

        // 广播状态
        this.broadcast(this.buildState(room));
        // 重连玩家恢复完整棋谱（playerId 用 'server' 使客户端全量应用）
        if (room.record.length > 0) {
            this.send(ws, { type: "record", playerId: "server", record: room.record });
        }
    }

    private async handleMove(ws: WebSocket, room: RoomState, msg: Record<string, unknown>): Promise<void> {
        // 以消息内 playerId 定位（内存 conns 映射在 DO 重载/驱逐后可能丢失，客户端每条操作都带 playerId）
        const playerId = String(msg.playerId ?? "");
        const player = room.players.find(p => p.id === playerId);
        if (!player || !room.started) {
            this.send(ws, { type: "error", message: "not in a started room" });
            return;
        }

        const incoming = msg.record;
        if (!Array.isArray(incoming) || !incoming.every(r => typeof r === "string")) {
            this.send(ws, { type: "error", message: "invalid record" });
            return;
        }
        const record = incoming as string[];
        if (record.length !== room.record.length + 1) {
            this.send(ws, { type: "error", message: "record length mismatch" });
            return;
        }

        // 回合校验
        const expectedTurn: Team = room.record.length % 2 === 0 ? "black" : "white";
        if (player.color !== expectedTurn) {
            this.send(ws, { type: "error", message: "not your turn" });
            return;
        }

        // 服务端合法性校验（复用规则引擎）
        const states = replayRecords(room.record);
        const state = states[states.length - 1]!;
        const newRecord = record[record.length - 1]!;
        const legal = getValidMoves(state, player.color).some(m => moveToRecord(state, m, player.color) === newRecord);
        if (!legal) {
            this.send(ws, { type: "error", message: "illegal move" });
            return;
        }

        room.record = record;
        await this.saveRoom(room);
        this.broadcast({ type: "record", playerId, record });
        this.broadcast(this.buildState(room));
    }

    private async handleChat(ws: WebSocket, room: RoomState, msg: Record<string, unknown>): Promise<void> {
        const playerId = String(msg.playerId ?? "");
        const player = room.players.find(p => p.id === playerId);
        if (!player) {
            this.send(ws, { type: "error", message: "join first" });
            return;
        }
        const text = String(msg.text ?? "").slice(0, 500);
        if (!text.trim()) return;
        this.broadcast({ type: "chat", playerId, text: text.trim() });
    }

    private async handleUndo(ws: WebSocket, room: RoomState, msg: Record<string, unknown>): Promise<void> {
        const playerId = String(msg.playerId ?? "");
        const player = room.players.find(p => p.id === playerId);
        if (!player || room.record.length === 0) {
            this.send(ws, { type: "error", message: "nothing to undo" });
            return;
        }
        const last = room.record[room.record.length - 1]!;
        const entry = recordToEntry(last);
        if (entry.team !== player.color) {
            this.send(ws, { type: "error", message: "not your move" });
            return;
        }
        room.record = room.record.slice(0, -1);
        await this.saveRoom(room);
        // 全量重放同步，确保两端一致
        this.broadcast({ type: "record", playerId: "server", record: room.record });
        this.broadcast({ type: "undo", playerId });
        this.broadcast(this.buildState(room));
    }

    /* ---------------- 连接关闭与清理 ---------------- */

    async webSocketClose(ws: WebSocket, _code: number, _reason: string): Promise<void> {
        const playerId = this.playerOf(ws);
        this.conns.delete(ws);
        if (!playerId) return;

        const room = await this.getRoom();
        const player = room.players.find(p => p.id === playerId);
        if (player) player.online = false;
        await this.saveRoom(room);

        // 无人在线则安排清理
        if (!room.players.some(p => p.online)) {
            this.ctx.storage.setAlarm(Date.now() + IDLE_CLEANUP_MS);
        }
    }

    async alarm(): Promise<void> {
        const room = await this.getRoom();
        const online = room.players.some(p => p.online);
        const idleFor = Date.now() - room.lastActive;
        if (!online && idleFor >= IDLE_CLEANUP_MS) {
            await this.ctx.storage.deleteAll();
            return;
        }
        // 单人离线超时：视为弃局并清理
        if (room.started && room.record.length > 0 && idleFor >= OFFLINE_TIMEOUT_MS) {
            await this.ctx.storage.deleteAll();
            return;
        }
        if (online) {
            // 仍有在线玩家，但无活动——仅当双方都离线才清理
            this.ctx.storage.setAlarm(Date.now() + IDLE_CLEANUP_MS);
        }
    }
}
