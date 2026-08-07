import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { useGame } from '../store/game';
import { track } from '../api/client';
import GameScreen from './GameScreen';
import type { Pos, Team } from '@flip/rules';

interface ChatMsg {
  id: string;
  self: boolean;
  server: boolean;
  text: string;
}

type ServerMsg =
  | { type: 'state'; players: Array<{ id: string; nickname: string; color: Team }>; started: boolean }
  | { type: 'record'; playerId: string; record: string[] }
  | { type: 'chat'; playerId: string; text: string }
  | { type: 'undo'; playerId: string }
  | { type: 'error'; message: string };

const playerId = () => {
  let id = localStorage.getItem('flip.playerId');
  if (!id) {
    id = `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem('flip.playerId', id);
  }
  return id;
};

export default function OnlineGame() {
  const { t } = useI18n();
  const mode = useGame((s) => s.mode);
  const state = useGame((s) => s.state);
  const record = useGame((s) => s.record);
  const inited = useRef(false);

  // 直达 #/online 时初始化模式
  useEffect(() => {
    if (mode !== 'online' && !inited.current) {
      inited.current = true;
      useGame.getState().newGame('online');
    }
  }, [mode]);

  const [room, setRoom] = useState('');
  const [nickname, setNickname] = useState('');
  const [joined, setJoined] = useState(false);
  const [myColor, setMyColor] = useState<Team | null>(null);
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [status, setStatus] = useState('');
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const idRef = useRef(playerId());

  const send = (msg: Record<string, unknown>) => {
    wsRef.current?.send(JSON.stringify(msg));
  };

  const connect = () => {
    if (!room.trim()) return;
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}/api/ws?room=${encodeURIComponent(room.trim())}&player=${idRef.current}`);
    wsRef.current = ws;
    setStatus(t('connecting'));

    ws.onopen = () => {
      setConnected(true);
      send({ type: 'join', playerId: idRef.current, nickname: nickname.trim() || '玩家' });
      track('online_join', { room: room.trim() });
    };
    ws.onmessage = (e) => {
      let msg: ServerMsg;
      try {
        msg = JSON.parse(e.data as string) as ServerMsg;
      } catch {
        return;
      }
      if (msg.type === 'state') {
        const me = msg.players.find((p) => p.id === idRef.current);
        if (me) {
          setMyColor(me.color);
          setJoined(true);
          setStatus(msg.started ? t('onlineStart') : t('waitingOpponent'));
        } else {
          setStatus(msg.started ? t('onlineStart') : t('waitingOpponent'));
        }
      } else if (msg.type === 'record') {
        if (msg.playerId !== idRef.current) {
          useGame.getState().applyRecordList(msg.record);
        }
      } else if (msg.type === 'chat') {
        if (msg.playerId === 'server') {
          append({ self: false, server: true, text: msg.text });
        } else if (msg.playerId !== idRef.current) {
          append({ self: false, server: false, text: msg.text });
        }
      } else if (msg.type === 'undo') {
        if (msg.playerId !== idRef.current) {
          useGame.getState().undo();
        }
      } else if (msg.type === 'error') {
        setStatus(msg.message);
      }
    };
    ws.onclose = () => {
      setConnected(false);
      setStatus(t('disconnected'));
      setTimeout(() => {
        if (wsRef.current === ws) connect();
      }, 1500);
    };
  };

  useEffect(() => () => wsRef.current?.close(), []);

  const append = (m: Omit<ChatMsg, 'id'>) =>
    setChat((c) => [...c, { ...m, id: `${Date.now()}_${Math.random()}` }]);

  const sendChat = (text: string) => {
    if (!text.trim()) return;
    if (text.trim() === '/undo' || text.trim() === '/z') {
      send({ type: 'undo', playerId: idRef.current });
      useGame.getState().undo();
      append({ self: true, server: false, text: t('undoDone') });
      return;
    }
    send({ type: 'chat', playerId: idRef.current, text: text.trim() });
    append({ self: true, server: false, text: text.trim() });
  };

  const handleCellClick = (pos: Pos) => {
    const g = useGame.getState();
    if (!myColor || g.winner) return;
    if (g.state.turn !== myColor) return;
    const target = g.validMoves.find((m) => m.to.x === pos.x && m.to.y === pos.y);
    if (target) {
      g.performMove(target);
      send({ type: 'move', playerId: idRef.current, record: useGame.getState().record });
    } else {
      g.selectPos(pos);
    }
  };

  if (mode !== 'online') {
    // 未初始化则回到首页（正常流程从 Home 进入）
    return null;
  }

  if (!joined) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 32 }}>
        <button className="secondary" onClick={() => (location.hash = '/home')}>{t('back')}</button>
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 300 }}>
          <h3>{t('modeOnline')}</h3>
          <label>
            {t('room')}
            <input value={room} onChange={(e) => setRoom(e.target.value)} style={{ width: '100%', padding: 6, marginTop: 4 }} />
          </label>
          <label>
            {t('nickname')}
            <input value={nickname} onChange={(e) => setNickname(e.target.value)} style={{ width: '100%', padding: 6, marginTop: 4 }} />
          </label>
          <button onClick={connect} disabled={!room.trim()}>{t('connect')}</button>
          {status && <div className="status-badge">{status}</div>}
        </div>
      </div>
    );
  }

  return (
    <GameScreen
      onCellClick={handleCellClick}
      roomId={room.trim()}
      footer={
        <div className="panel" style={{ width: 'min(520px, 92vw)' }}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <span className="status-badge" style={{ background: myColor === 'black' ? '#1a1a1a' : '#fff', color: myColor === 'black' ? '#fff' : '#000' }}>
              {myColor === 'black' ? t('black') : t('white')}
            </span>
            <span className="status-badge">{connected ? t('connected') : t('disconnected')}</span>
            <span className="status-badge" style={{ flex: 1, textAlign: 'left' }}>{status}</span>
          </div>
          <ChatBox chat={chat} onSend={sendChat} placeholder={t('chatPlaceholder')} />
        </div>
      }
    />
  );
}

function ChatBox({
  chat,
  onSend,
  placeholder,
}: {
  chat: ChatMsg[];
  onSend: (text: string) => void;
  placeholder: string;
}) {
  const { t } = useI18n();
  const [text, setText] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [chat]);

  return (
    <div>
      <div ref={ref} style={{ maxHeight: 140, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 8 }}>
        {chat.map((m) => (
          <div key={m.id} style={{ alignSelf: m.self ? 'flex-end' : 'flex-start', background: m.server ? 'rgba(0,0,0,0.08)' : m.self ? 'var(--flip-highlight-select)' : 'rgba(51,136,255,0.25)', padding: '4px 10px', borderRadius: 12, maxWidth: '85%', fontSize: 14 }}>
            {m.server && <b>{t('server')}: </b>}
            {!m.server && <b>{m.self ? t('me') : t('opponent')}: </b>}
            {m.text}
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSend(text);
          setText('');
        }}
        style={{ display: 'flex', gap: 6 }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          style={{ flex: 1, padding: 6, borderRadius: 8, border: '1px solid var(--flip-panel-border)' }}
        />
        <button type="submit">{t('send')}</button>
      </form>
    </div>
  );
}
