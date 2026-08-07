/**
 * 在线房间 WebSocket 集成测试（对本地 wrangler dev 运行）
 * 依赖 Node 内置全局 WebSocket；未启动后端时跳过。
 */
import { describe, expect, it } from "vitest";
import { createInitialState, getValidMoves, moveToRecord } from "@flip/rules";

const BASE = (room: string) => `ws://127.0.0.1:8787/api/ws?room=${encodeURIComponent(room)}&player=`;

function connect(room: string, playerId: string, nickname: string): Promise<WebSocket> {
    return new Promise((resolve, reject) => {
        const ws = new WebSocket(`${BASE(room)}${encodeURIComponent(playerId)}`);
        ws.onopen = () => {
            ws.send(JSON.stringify({ type: "join", playerId, nickname }));
            resolve(ws);
        };
        ws.onerror = () => reject(new Error("ws connect error"));
    });
}

function waitFor<T extends Record<string, unknown>>(ws: WebSocket, type: string, timeout = 5000): Promise<T> {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`timeout waiting ${type}`)), timeout);
        ws.onmessage = e => {
            const msg = JSON.parse(String(e.data)) as T;
            if (msg.type === type) {
                clearTimeout(timer);
                resolve(msg);
            }
        };
    });
}

function nextMsg(ws: WebSocket): Promise<Record<string, unknown>> {
    return new Promise(resolve => {
        ws.onmessage = e => resolve(JSON.parse(String(e.data)) as Record<string, unknown>);
    });
}

describe("在线对战房间（本地后端）", () => {
    it("join / move / chat / undo 全链路", async () => {
        const room = `smoke-${Date.now()}`;
        const state0 = createInitialState();
        const legalBlack = getValidMoves(state0, "black")[0]!;
        const firstRecord = moveToRecord(state0, legalBlack, "black");

        let wsA: WebSocket;
        let wsB: WebSocket;
        try {
            wsA = await connect(room, "pA", "Alice");
        } catch {
            console.warn("SKIP: 后端未启动（先运行 wrangler dev）");
            return;
        }

        const state1 = await waitFor<{ started: boolean; players: Array<{ id: string; color: string }> }>(wsA, "state");
        expect(state1.started).toBe(false);
        expect(state1.players[0]?.color).toBe("black");

        try {
            wsB = await connect(room, "pB", "Bob");
        } catch {
            wsA.close();
            throw new Error("第二个连接失败");
        }
        const state2 = await waitFor<{ started: boolean; players: Array<{ id: string; color: string }> }>(wsB, "state");
        expect(state2.started).toBe(true);
        expect(state2.players.find(p => p.id === "pB")?.color).toBe("white");

        // A（黑方）走第一步，B 收到 record
        wsA.send(JSON.stringify({ type: "move", playerId: "pA", record: [firstRecord] }));
        const rec = await waitFor<{ record: string[] }>(wsB, "record");
        expect(rec.record).toEqual([firstRecord]);

        // B 走非法步（重复黑方棋谱）被服务端拒绝
        const bad = waitFor<{ message: string }>(wsB, "error");
        wsB.send(JSON.stringify({ type: "move", playerId: "pB", record: [firstRecord, firstRecord] }));
        expect((await bad).message).toBe("illegal move");

        // 聊天广播
        const chat = waitFor<{ text: string; playerId: string }>(wsA, "chat");
        wsB.send(JSON.stringify({ type: "chat", playerId: "pB", text: "hi" }));
        expect(await chat).toMatchObject({ type: "chat", text: "hi", playerId: "pB" });

        // B 悔 A 的棋 → 拒绝
        const undoErr = waitFor<{ message: string }>(wsB, "error");
        wsB.send(JSON.stringify({ type: "undo", playerId: "pB" }));
        expect((await undoErr).message).toBe("not your move");

        // A 悔自己的棋 → B 收到 undo
        const undoRecv = waitFor<{ playerId: string }>(wsB, "undo");
        wsA.send(JSON.stringify({ type: "undo", playerId: "pA" }));
        expect((await undoRecv).playerId).toBe("pA");

        wsA.close();
        wsB.close();
    }, 15000);
});
