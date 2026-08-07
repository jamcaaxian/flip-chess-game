import { useEffect, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { useGame } from '../store/game';
import { track, reportGame } from '../api/client';
import { buildGameReport } from '../lib/report';
import { useCursorController } from '../lib/gamepad';
import Board from './Board';
import StatusBar from './StatusBar';
import RecordBar from './RecordBar';
import { go } from '../App';
import type { Pos } from '@flip/rules';

export default function GameScreen({
  footer,
  onCellClick,
  roomId,
}: {
  footer?: ReactNode;
  onCellClick?: (pos: Pos) => void;
  roomId?: string;
}) {
  const { t } = useI18n();
  const mode = useGame((s) => s.mode);
  const state = useGame((s) => s.state);
  const selected = useGame((s) => s.selected);
  const validMoves = useGame((s) => s.validMoves);
  const moveFrom = useGame((s) => s.moveFrom);
  const moveTo = useGame((s) => s.moveTo);
  const thinking = useGame((s) => s.thinking);
  const winner = useGame((s) => s.winner);
  const record = useGame((s) => s.record);
  const gameId = useGame((s) => s.gameId);
  const difficulty = useGame((s) => s.difficulty);
  const newGame = useGame((s) => s.newGame);

  // 对局结束：上报数据 + 埋点（Phase 9）
  useEffect(() => {
    if (!winner || !mode) return;
    track('game_end', { mode, winner, moveCount: record.length });
    if (record.length > 0) {
      const { game, moves } = buildGameReport({
        gameId,
        mode,
        record,
        winner,
        difficulty,
        roomId,
      });
      void reportGame(game, moves as unknown as Record<string, unknown>[]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [winner]);

  const sharedClick = (pos: Pos) => {
    const g = useGame.getState();
    if (g.winner || g.thinking) return;
    const target = g.validMoves.find((m) => m.to.x === pos.x && m.to.y === pos.y);
    if (target) {
      g.performMove(target);
    } else {
      g.selectPos(pos);
    }
  };

  const effectiveClick = onCellClick ?? sharedClick;
  const cursor = useCursorController(effectiveClick);

  const replay = () => {
    if (!mode) return;
    track('game_start', { mode, replay: true });
    newGame(mode, mode === 'challenge_ai' ? { difficulty, humanTeam: useGame.getState().humanTeam } : {});
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 16, width: '100%' }}>
      <div className="board-toolbar">
        <button className="secondary" onClick={() => go('home')}>{t('back')}</button>
        <StatusBar turn={state.turn} thinking={thinking} winner={winner} mode={mode ?? ''} />
        {winner && <button onClick={replay}>{t('playAgain')}</button>}
      </div>
      <Board
        state={state}
        highlights={{ selected, validMoves, moveFrom, moveTo, cursor }}
        onCellClick={effectiveClick}
        disabled={!!winner || thinking}
      />
      <RecordBar />
      {footer}
    </div>
  );
}
