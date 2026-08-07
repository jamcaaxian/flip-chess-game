import { useState } from 'react';
import { useI18n } from './i18n';
import { getToken } from './api';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import AiConfig from './pages/AiConfig';
import Games from './pages/Games';
import LlmLogs from './pages/LlmLogs';
import Telemetry from './pages/Telemetry';
import ExportPage from './pages/Export';

type Page = 'dashboard' | 'ai' | 'games' | 'llm' | 'telemetry' | 'export';

export default function App() {
  const { t, lang, setLang } = useI18n();
  const [authed, setAuthed] = useState(() => getToken() !== '');
  const [page, setPage] = useState<Page>('dashboard');

  if (!authed) return <Login onSuccess={() => setAuthed(true)} />;

  const nav: Array<{ id: Page; label: string }> = [
    { id: 'dashboard', label: t('navDashboard') },
    { id: 'ai', label: t('navAiConfig') },
    { id: 'games', label: t('navGames') },
    { id: 'llm', label: t('navLlmLogs') },
    { id: 'telemetry', label: t('navTelemetry') },
    { id: 'export', label: t('navExport') },
  ];

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">{t('brand')}</div>
        <nav>
          {nav.map((n) => (
            <a key={n.id} className={page === n.id ? 'active' : ''} onClick={() => setPage(n.id)}>
              {n.label}
            </a>
          ))}
        </nav>
        <div style={{ padding: '20px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button className="secondary" onClick={() => setLang(lang === 'zh-CN' ? 'en-US' : 'zh-CN')} style={{ color: '#fff' }}>
            {lang === 'zh-CN' ? 'EN' : '中文'}
          </button>
          <button className="secondary" onClick={() => { localStorage.removeItem('flip.adminToken'); location.reload(); }} style={{ color: '#fff' }}>
            {t('logout')}
          </button>
        </div>
      </aside>
      <main className="content">
        {page === 'dashboard' && <Dashboard />}
        {page === 'ai' && <AiConfig />}
        {page === 'games' && <Games />}
        {page === 'llm' && <LlmLogs />}
        {page === 'telemetry' && <Telemetry />}
        {page === 'export' && <ExportPage />}
      </main>
    </div>
  );
}
