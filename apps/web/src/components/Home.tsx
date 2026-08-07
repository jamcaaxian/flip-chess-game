import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { useGame } from '../store/game';
import { go } from '../App';
import type { Difficulty, Team } from '@flip/rules';
import { track } from '../api/client';

export default function Home() {
  const { t, lang, setLang } = useI18n();
  const newGame = useGame((s) => s.newGame);
  const [aiSetup, setAiSetup] = useState(false);
  const [team, setTeam] = useState<Team>('black');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');

  // 页面浏览埋点
  useEffect(() => {
    track('page_view', { page: 'home' });
  }, []);

  const startLocal = () => {
    newGame('local');
    track('mode_select', { mode: 'local' });
    go('local');
  };
  const startAi = () => {
    newGame('challenge_ai', { difficulty, humanTeam: team });
    track('mode_select', { mode: 'challenge_ai', difficulty, team });
    go('ai');
  };
  const startOnline = () => {
    newGame('online');
    track('mode_select', { mode: 'online' });
    go('online');
  };
  const startTutorial = () => {
    track('mode_select', { mode: 'tutorial' });
    go('tutorial');
  };

  return (
    <div style={{ textAlign: 'center', padding: 48, display: 'flex', flexDirection: 'column', gap: 20, alignItems: 'center' }}>
      <button
        className="secondary"
        style={{ alignSelf: 'flex-end' }}
        onClick={() => setLang(lang === 'zh-CN' ? 'en-US' : 'zh-CN')}
      >
        {lang === 'zh-CN' ? 'English' : '中文'}
      </button>

      <div>
        <h1 style={{ fontSize: 56, letterSpacing: 12, margin: 0 }}>{t('appTitle')}</h1>
        <h2 style={{ fontSize: 28, letterSpacing: 18, margin: 0, opacity: 0.7 }}>{t('appTitleSub')}</h2>
      </div>

      <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 280 }}>
        <button onClick={startLocal} style={{ padding: '14px 24px' }}>{t('modeLocal')}</button>
        <button onClick={() => setAiSetup((v) => !v)} style={{ padding: '14px 24px' }}>{t('modeAi')}</button>
        {aiSetup && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 8 }}>
            <label>
              {t('chooseTeam')}:
              <select value={team} onChange={(e) => setTeam(e.target.value as Team)} style={{ marginLeft: 8 }}>
                <option value="black">{t('black')}</option>
                <option value="white">{t('white')}</option>
              </select>
            </label>
            <label>
              {t('difficulty')}:
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)} style={{ marginLeft: 8 }}>
                <option value="easy">{t('difficultyEasy')}</option>
                <option value="normal">{t('difficultyNormal')}</option>
                <option value="hard">{t('difficultyHard')}</option>
              </select>
            </label>
            <button onClick={startAi}>{t('start')}</button>
          </div>
        )}
        <button onClick={startOnline} style={{ padding: '14px 24px' }}>{t('modeOnline')}</button>
        <button className="secondary" onClick={startTutorial} style={{ padding: '14px 24px' }}>{t('modeTutorial')}</button>
      </div>
    </div>
  );
}
