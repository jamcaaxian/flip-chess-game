import { useEffect, useMemo, useState } from 'react';
import {
  applyMove,
  getValidMoves,
  randomSafeMove,
  type GameState,
  type Move,
  type Pos,
} from '@flip/rules';
import Board from '../Board';
import { useI18n } from '../../i18n';
import type { Puzzle } from './puzzles';

const clone = (s: GameState): GameState => JSON.parse(JSON.stringify(s)) as GameState;
const key = (p: Pos) => `${p.x},${p.y}`;

/** 通用谜题棋盘：玩家操作 puzzle.team，可选 AI 对手，两级提示 */
export default function PuzzleBoard({
  puzzle,
  onComplete,
  showHints = true,
}: {
  puzzle: Puzzle;
  onComplete?: (steps: number) => void;
  showHints?: boolean;
}) {
  const { t } = useI18n();
  const [state, setState] = useState<GameState>(() => clone(puzzle.setup));
  const [selected, setSelected] = useState<Pos | null>(null);
  const [moveCount, setMoveCount] = useState(0);
  const [hint, setHint] = useState(0);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState('');

  const legal = useMemo(() => getValidMoves(state, puzzle.team), [state, puzzle.team]);
  const validForSelected = useMemo(
    () => (selected ? legal.filter((m) => m.from.x === selected.x && m.from.y === selected.y) : []),
    [legal, selected],
  );

  const applyAndCheck = (s: GameState, steps: number) => {
    setState(s);
    if (puzzle.goal(s, steps)) {
      setDone(true);
      setMessage(t('tutorialComplete'));
      onComplete?.(steps);
    }
  };

  const click = (pos: Pos) => {
    if (done) return;
    const target = validForSelected.find((m) => m.to.x === pos.x && m.to.y === pos.y);
    if (target) {
      const next = applyMove(state, target);
      if (next === state) return;
      const steps = moveCount + 1;
      setMoveCount(steps);
      setSelected(null);
      applyAndCheck(next, steps);
    } else {
      setSelected(pos);
    }
  };

  // AI 对手回合
  useEffect(() => {
    if (done || !puzzle.opponent) return;
    if (state.turn === puzzle.team) return;
    const move: Move | null = puzzle.opponent(state);
    if (!move) return;
    const next = applyMove(state, move);
    if (next === state) return;
    setState(next);
    if (puzzle.goal(next, moveCount)) {
      setDone(true);
      setMessage(t('tutorialComplete'));
      onComplete?.(moveCount);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, done]);

  const reset = () => {
    setState(clone(puzzle.setup));
    setSelected(null);
    setMoveCount(0);
    setHint(0);
    setDone(false);
    setMessage('');
  };

  const extra: Record<string, string> = {};
  if (hint >= 1) {
    for (const m of legal) extra[key(m.to)] = 'var(--flip-highlight-predict)';
  }
  if (hint >= 2 && puzzle.correctFirstMove) {
    const c = puzzle.correctFirstMove;
    extra[key(c.to)] = 'var(--flip-highlight-select)';
    extra[key(c.from)] = 'var(--flip-highlight-move-from)';
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <div className="board-toolbar">
        {showHints && (
          <>
            <button className="secondary" onClick={() => setHint(hint === 1 ? 2 : 1)}>
              {hint >= 1 ? t('hintLevel2') : t('hintLevel1')}
            </button>
            <button className="secondary" onClick={reset}>
              {t('playAgain')}
            </button>
          </>
        )}
        <span className="status-badge">
          {done ? t('tutorialComplete') : `${t('turnBlack')} / ${t('turnWhite')}`} · {moveCount}
        </span>
      </div>
      <Board
        state={state}
        highlights={{ selected, validMoves: validForSelected, extra }}
        onCellClick={click}
        disabled={done}
      />
      {message && <div className="panel">{message}</div>}
    </div>
  );
}

/** 对手：简单随机 AI（L3 回合 / L6 完整对局用） */
export function randomOpponent(state: GameState): Move | null {
  return randomSafeMove(state, state.turn);
}
