import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { api, AuthError } from '../api';

interface GameRow {
  id: string;
  mode: string;
  status: string;
  winner: string | null;
  move_count: number;
  difficulty: string | null;
  started_at: string;
  ended_at: string | null;
}

interface MoveRow {
  seq: number;
  player: string;
  from_x: number | null;
  from_y: number | null;
  to_x: number;
  to_y: number;
  flip_x: number | null;
  flip_y: number | null;
  landed: number;
  board_before: number[][] | string;
  board_after: number[][] | string;
  ts: string;
}

const PAGE = 20;

function parseBoard(b: number[][] | string): number[][] {
  if (Array.isArray(b)) return b;
  try {
    return JSON.parse(b) as number[][];
  } catch {
    return [];
  }
}

function cellColor(v: number): string {
  if (v === -1) return 'rgba(0,0,0,0.05)';
  if (v === 0) return 'rgba(0,0,0,0.12)';
  if (v === 1 || v === 2) return v === 1 ? '#222' : '#444';
  if (v === 3 || v === 4) return v === 3 ? '#f8f8f8' : '#d8d8d8';
  return 'rgba(0,0,0,0.12)';
}

function cellMark(v: number): string {
  return v === 1 || v === 3 ? '正' : v === 2 || v === 4 ? '反' : '';
}

/** 7×7 棋盘快照（矩形简化视图） */
function MiniBoard({ board, highlight }: { board: number[][]; highlight?: Array<[number, number]> }) {
  const cells: Array<{ x: number; y: number; v: number }> = [];
  for (let x = 0; x < 7; x++) {
    for (let y = 0; y < 7; y++) {
      cells.push({ x, y, v: board[x]?.[y] ?? -1 });
    }
  }
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 34px)', gap: 2 }}>
      {cells.map((c) => {
        const hl = highlight?.some(([hx, hy]) => hx === c.x + 1 && hy === c.y + 1);
        return (
          <div
            key={`${c.x}-${c.y}`}
            style={{
              width: 34,
              height: 34,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 12,
              borderRadius: 4,
              background: hl ? 'rgba(255,215,0,0.55)' : cellColor(c.v),
              border: c.v === -1 ? 'none' : '1px solid rgba(0,0,0,0.25)',
              color: c.v === 1 || c.v === 2 ? '#fff' : '#222',
            }}
            title={`(${c.x + 1},${c.y + 1})`}
          >
            {cellMark(c.v)}
          </div>
        );
      })}
    </div>
  );
}

function GameDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const { t } = useI18n();
  const [game, setGame] = useState<Record<string, unknown> | null>(null);
  const [moves, setMoves] = useState<MoveRow[]>([]);
  const [step, setStep] = useState(0);

  useEffect(() => {
    void api
      .game(id)
      .then((d) => {
        setGame(d.game);
        setMoves((d.moves as unknown as MoveRow[]) ?? []);
        setStep(0);
      })
      .catch((e) => console.error(e));
  }, [id]);

  const at = step === 0 ? parseBoard((game?.board_before as never) ?? []) : parseBoard(moves[step - 1]?.board_after ?? []);
  const highlight =
    step > 0
      ? [
          [moves[step - 1]?.from_x, moves[step - 1]?.from_y].every((v) => v != null)
            ? [moves[step - 1]!.from_x!, moves[step - 1]!.from_y!]
            : null,
          [moves[step - 1]?.to_x, moves[step - 1]?.to_y] as [number, number],
          moves[step - 1]?.flip_x != null ? [moves[step - 1]!.flip_x!, moves[step - 1]!.flip_y!] : null,
        ].filter(Boolean) as Array<[number, number]>
      : [];

  const winner = (game?.winner as string | null) ?? '';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="row">
        <button className="secondary" onClick={onBack}>{t('back')}</button>
        <h3 style={{ margin: 0 }}>{t('gameDetail')} · {id}</h3>
        <span className="badge">{t('winner')}: {winner || '—'}</span>
        <span className="badge">{t('moveCount')}: {moves.length}</span>
      </div>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="panel">
          <div className="row">
            <button className="secondary" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>
              {t('prevStep')}
            </button>
            <b>{t('stepReplay')}: {step} / {moves.length}</b>
            <button className="secondary" disabled={step >= moves.length} onClick={() => setStep((s) => Math.min(moves.length, s + 1))}>
              {t('nextStep')}
            </button>
          </div>
          <div style={{ marginTop: 10 }}>
            <MiniBoard board={at} highlight={highlight} />
          </div>
        </div>
        <div className="panel" style={{ flex: 1, overflow: 'auto', maxHeight: 420 }}>
          <table className="data">
            <thead>
              <tr>
                <th>{t('seq')}</th>
                <th>{t('player')}</th>
                <th>{t('from')}</th>
                <th>{t('to')}</th>
                <th>{t('flip')}</th>
                <th>{t('landed')}</th>
              </tr>
            </thead>
            <tbody>
              {moves.map((m) => (
                <tr key={m.seq} style={{ background: m.seq === step ? 'rgba(255,215,0,0.25)' : undefined }}>
                  <td>{m.seq}</td>
                  <td>{m.player === 'black' ? t('black') : t('white')}</td>
                  <td>{m.from_x != null ? `(${m.from_x},${m.from_y})` : '—'}</td>
                  <td>({m.to_x},{m.to_y})</td>
                  <td>{m.flip_x != null ? `(${m.flip_x},${m.flip_y})` : '—'}</td>
                  <td>{m.landed ? '✓' : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function Games() {
  const { t } = useI18n();
  const [games, setGames] = useState<GameRow[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async (off: number) => {
    try {
      const d = await api.games(PAGE, off);
      setGames((d.games as unknown as GameRow[]) ?? []);
      setTotal(d.total);
      setOffset(off);
    } catch (e) {
      if (e instanceof AuthError) location.reload();
      else setError(String(e));
    }
  }, []);

  useEffect(() => {
    void load(0);
  }, [load]);

  if (detailId) return <GameDetail id={detailId} onBack={() => setDetailId(null)} />;

  const modeLabel = (m: string) =>
    m === 'local' ? t('modeLocal') : m === 'online' ? t('modeOnline') : m === 'challenge_ai' ? t('modeAi') : m;
  const winnerLabel = (w: string | null) =>
    w === 'black' ? t('black') : w === 'white' ? t('white') : w === 'draw' ? t('draw') : '—';

  return (
    <>
      <div className="row">
        <h2 style={{ margin: 0 }}>{t('gamesTitle')} ({total})</h2>
        <button className="secondary" onClick={() => void load(offset)}>{t('refresh')}</button>
        {error && <span className="badge bad">{error}</span>}
      </div>
      <div className="panel">
        {games.length === 0 ? (
          <div style={{ opacity: 0.7 }}>{t('gamesEmpty')}</div>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>ID</th>
                <th>{t('game')}</th>
                <th>{t('status')}</th>
                <th>{t('winner')}</th>
                <th>{t('moveCount')}</th>
                <th>{t('ts')}</th>
              </tr>
            </thead>
            <tbody>
              {games.map((g) => (
                <tr key={g.id} style={{ cursor: 'pointer' }} onClick={() => setDetailId(g.id)}>
                  <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{g.id}</td>
                  <td>{modeLabel(g.mode)}</td>
                  <td>{g.status}</td>
                  <td>{winnerLabel(g.winner)}</td>
                  <td>{g.move_count}</td>
                  <td>{new Date(g.started_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="row">
        <button className="secondary" disabled={offset === 0} onClick={() => void load(Math.max(0, offset - PAGE))}>
          ←
        </button>
        <span>
          {offset / PAGE + 1} / {Math.max(1, Math.ceil(total / PAGE))}
        </span>
        <button className="secondary" disabled={offset + PAGE >= total} onClick={() => void load(offset + PAGE)}>
          →
        </button>
      </div>
    </>
  );
}
