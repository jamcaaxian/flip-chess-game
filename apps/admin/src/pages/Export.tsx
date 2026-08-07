import { useState } from 'react';
import { useI18n } from '../i18n';
import { downloadExport, AuthError } from '../api';

export default function ExportPage() {
  const { t } = useI18n();
  const [type, setType] = useState<'games' | 'llm-logs'>('games');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const doExport = async () => {
    setBusy(true);
    setError('');
    try {
      await downloadExport(type);
    } catch (e) {
      if (e instanceof AuthError) location.reload();
      else setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel" style={{ maxWidth: 640, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 style={{ margin: 0 }}>{t('exportTitle')}</h2>
      <p style={{ opacity: 0.75, margin: 0 }}>{t('exportHint')}</p>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {t('exportType')}
        <select value={type} onChange={(e) => setType(e.target.value as 'games' | 'llm-logs')}>
          <option value="games">{t('exportGames')}</option>
          <option value="llm-logs">{t('exportLlm')}</option>
        </select>
      </label>
      {error && <span className="badge bad">{error}</span>}
      <button onClick={() => void doExport()} disabled={busy}>
        {busy ? t('exporting') : t('download')}
      </button>
    </div>
  );
}
