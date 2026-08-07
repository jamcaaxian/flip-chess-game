import { useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import { useSettings } from '../store/settings';
import { track } from '../api/client';
import Board from './Board';
import PuzzleBoard from './tutorial/PuzzleBoard';
import { CHALLENGE_CARDS, L6, TUTORIAL_UNITS, type Puzzle } from './tutorial/puzzles';
import { go } from '../App';
import type { GameState, Pos } from '@flip/rules';

const EMPTY_STATE: GameState = { pieces: [], landCount: 0, turn: 'black' };
const CENTER_NEIGHBORS: Pos[] = [
  { x: 4, y: 3 },
  { x: 5, y: 4 },
  { x: 5, y: 5 },
  { x: 4, y: 5 },
  { x: 3, y: 4 },
  { x: 3, y: 3 },
];

/* ---------------- L0 认识棋盘：点击中央相邻 6 格 ---------------- */
function ExploreLesson({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const [found, setFound] = useState<Pos[]>([]);
  const extra = useMemo(() => {
    const map: Record<string, string> = { '4,4': 'var(--flip-highlight-predict)' };
    for (const p of found) map[`${p.x},${p.y}`] = 'var(--flip-highlight-select)';
    return map;
  }, [found]);

  const click = (pos: Pos) => {
    const isNeighbor = CENTER_NEIGHBORS.some((p) => p.x === pos.x && p.y === pos.y);
    if (isNeighbor && !found.some((p) => p.x === pos.x && p.y === pos.y)) {
      const next = [...found, pos];
      setFound(next);
      if (next.length === 6) {
        track('tutorial_unit', { unit: 'L0' });
        onDone();
      }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <Board state={EMPTY_STATE} highlights={{ extra }} onCellClick={click} />
      <div className="panel" style={{ maxWidth: 420, textAlign: 'center' }}>
        {t('tL0Obj')}
        <br />
        <b>
          {found.length} / 6
        </b>
      </div>
    </div>
  );
}

/* ---------------- 主界面 ---------------- */
export default function Tutorial() {
  const { t } = useI18n();
  const tutorial = useSettings((s) => s.tutorial);
  const completeUnit = useSettings((s) => s.completeUnit);
  const recordChallenge = useSettings((s) => s.recordChallenge);
  const [view, setView] = useState<'menu' | 'lesson' | 'challenge'>('menu');
  const [lessonIndex, setLessonIndex] = useState(0);
  const [challengeIndex, setChallengeIndex] = useState(0);

  const lessons: Array<{ id: string; titleKey: string; puzzle?: Puzzle }> = [
    { id: 'L0', titleKey: 'tL0Title' },
    ...TUTORIAL_UNITS.map((p) => ({ id: p.id, titleKey: p.titleKey, puzzle: p })),
    { id: 'L6', titleKey: 'tL6Title', puzzle: L6 },
  ];

  const onLessonComplete = (id: string) => {
    completeUnit(id);
    track('tutorial_unit', { unit: id });
  };

  /* ---- 菜单 ---- */
  if (view === 'menu') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 24 }}>
        <button className="secondary" onClick={() => go('home')}>{t('back')}</button>
        <h2>{t('tutorialMenu')}</h2>

        <div className="panel" style={{ minWidth: 300 }}>
          <h3>{t('tutorialIntro')}</h3>
          {lessons.map((l, i) => {
            const done = tutorial.units.includes(l.id);
            return (
              <div key={l.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 6 }}>
                <span style={{ width: 24 }}>{done ? '✅' : '○'}</span>
                <button className="secondary" style={{ flex: 1, textAlign: 'left' }} onClick={() => { setLessonIndex(i); setView('lesson'); }}>
                  {t(l.titleKey as never)}
                </button>
              </div>
            );
          })}
        </div>

        <div className="panel" style={{ minWidth: 300 }}>
          <h3>{t('tC1Title')}…</h3>
          {CHALLENGE_CARDS.map((c, i) => {
            const best = tutorial.challengeBest[c.id];
            return (
              <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 6 }}>
                <span style={{ width: 28 }}>🏆</span>
                <button className="secondary" style={{ flex: 1, textAlign: 'left' }} onClick={() => { setChallengeIndex(i); setView('challenge'); }}>
                  {t(c.titleKey)}
                </button>
                {best !== undefined && <span className="status-badge">{t('bestSteps')}: {best}</span>}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  /* ---- 教程单元 ---- */
  if (view === 'lesson') {
    const lesson = lessons[lessonIndex]!;
    const isL0 = lesson.id === 'L0';
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: 16 }}>
        <div className="board-toolbar">
          <button className="secondary" onClick={() => setView('menu')}>{t('tutorialBack')}</button>
          <h3 style={{ margin: 0 }}>{t(lesson.titleKey as never)}</h3>
          {!isL0 && lesson.puzzle && (
            <button className="secondary" onClick={() => setLessonIndex((i) => (i + 1) % lessons.length)}>
              {t('nextLesson')}
            </button>
          )}
        </div>
        {isL0 ? (
          <ExploreLesson onDone={() => onLessonComplete('L0')} />
        ) : lesson.puzzle ? (
          <>
            <div className="panel" style={{ maxWidth: 460, textAlign: 'center' }}>{t(lesson.puzzle.objectiveKey)}</div>
            <PuzzleBoard
              key={lesson.puzzle.id}
              puzzle={lesson.puzzle}
              onComplete={(steps) => {
                onLessonComplete(lesson.id);
                track('tutorial_done', { unit: lesson.id, steps });
              }}
              showHints={lesson.id !== 'L6'}
            />
          </>
        ) : null}
      </div>
    );
  }

  /* ---- 挑战卡 ---- */
  const card = CHALLENGE_CARDS[challengeIndex]!;
  const best = tutorial.challengeBest[card.id];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: 16 }}>
      <div className="board-toolbar">
        <button className="secondary" onClick={() => setView('menu')}>{t('tutorialBack')}</button>
        <h3 style={{ margin: 0 }}>{t(card.titleKey)}</h3>
        {best !== undefined && (
          <span className="status-badge">{t('bestSteps')}: {best}</span>
        )}
      </div>
      <div className="panel" style={{ maxWidth: 460, textAlign: 'center' }}>{t(card.objectiveKey)}</div>
      <PuzzleBoard
        key={`${card.id}-${challengeIndex}`}
        puzzle={card}
        onComplete={(steps) => {
          recordChallenge(card.id, steps);
          track('challenge_done', { card: card.id, steps });
        }}
      />
    </div>
  );
}
