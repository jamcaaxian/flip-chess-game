/**
 * 在线房间 WebSocket 冒烟测试：双客户端 join / move / chat / undo / 广播
 * 依赖 Node 内置全局 WebSocket。
 */
import { getValidMoves, moveToRecord, createInitialState } from '@flip/rules';

const BASE = 'ws://127.0.0.1:8787/api/ws?room=smoke&player=';
const ROOM = 'smoke';
const state0 = createInitialState();
const legalBlack = getValidMoves(state0, 'black')[0];
const firstRecord = moveToRecord(state0, legalBlack, 'black');

function connect(playerId, nickname) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${BASE}${encodeURIComponent(playerId)}`);
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'join', playerId, nickname }));
      resolve(ws);
    };
    ws.onerror = (e) => reject(new Error(`ws error: ${e.message ?? ''}`));
  });
}

const waitFor = (ws, type, timeout = 5000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting ${type}`)), timeout);
    ws.onmessage = (e) => {
      const msg = JSON.parse(String(e.data));
      if (msg.type === type) {
        clearTimeout(timer);
        resolve(msg);
      }
    };
  });

let failures = 0;
const assert = (cond, label) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}`);
  if (!cond) failures += 1;
};

const wsA = await connect('pA', 'Alice');
const state1 = await waitFor(wsA, 'state');
assert(state1.started === false, 'A 加入后未开始 (1 人)');
assert(state1.players[0].color === 'black', 'A 为黑方');

const wsB = await connect('pB', 'Bob');
const state2 = await waitFor(wsB, 'state');
assert(state2.started === true, 'B 加入后自动开始 (2 人)');
assert(state2.players.some((p) => p.id === 'pB' && p.color === 'white'), 'B 为白方');

// A 收到 B 加入的 state 广播
const stateA2 = await waitFor(wsA, 'state');
assert(stateA2.started === true, 'A 收到 started 广播');

// A（黑方）走第一步
wsA.send(JSON.stringify({ type: 'move', playerId: 'pA', record: [firstRecord] }));
const recMsg = await waitFor(wsB, 'record');
assert(JSON.stringify(recMsg.record) === JSON.stringify([firstRecord]), 'B 收到 A 的走子 record');

// B 非法回合（白方却再走一步）应被拒绝
const badMsg = new Promise((resolve) => {
  wsB.onmessage = (e) => resolve(JSON.parse(String(e.data)));
});
wsB.send(JSON.stringify({ type: 'move', playerId: 'pB', record: [firstRecord, firstRecord] }));
const err = await badMsg;
assert(err.type === 'error', '非法走子被服务端拒绝');

// 聊天广播
const chatMsg = new Promise((resolve) => {
  wsA.onmessage = (e) => resolve(JSON.parse(String(e.data)));
});
wsB.send(JSON.stringify({ type: 'chat', playerId: 'pB', text: 'hi' }));
const chat = await chatMsg;
assert(chat.type === 'chat' && chat.text === 'hi' && chat.playerId === 'pB', '聊天消息广播');

// 悔棋：B 悔 A 的棋 → 拒绝（不是 B 的步）
const undoErr = new Promise((resolve) => {
  wsB.onmessage = (e) => resolve(JSON.parse(String(e.data)));
});
wsB.send(JSON.stringify({ type: 'undo', playerId: 'pB' }));
const uerr = await undoErr;
assert(uerr.type === 'error', '非本人棋子不可悔棋');

// A 悔自己的棋 → 广播 undo + record 清空
const undoRecv = new Promise((resolve) => {
  wsB.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    if (m.type === 'undo') resolve(m);
  };
});
wsA.send(JSON.stringify({ type: 'undo', playerId: 'pA' }));
const undo = await undoRecv;
assert(undo.type === 'undo' && undo.playerId === 'pA', 'A 悔棋广播给 B');

wsA.close();
wsB.close();
console.log(failures === 0 ? '\nALL WS TESTS PASSED' : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
