import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { api, AuthError } from '../api';

interface Config {
  id: string;
  baseURL: string;
  model: string;
  apiKeyRef: string;
  enabled: boolean;
  prompts: { easy: string; normal: string; hard: string };
  maxRetries: number;
  timeoutMs: number;
  isDefault: boolean;
  updatedAt: string;
}

const EMPTY: Config = {
  id: '',
  baseURL: '',
  model: '',
  apiKeyRef: '',
  enabled: true,
  prompts: { easy: '', normal: '', hard: '' },
  maxRetries: 1,
  timeoutMs: 15000,
  isDefault: false,
  updatedAt: '',
};

export default function AiConfig() {
  const { t } = useI18n();
  const [configs, setConfigs] = useState<Config[]>([]);
  const [editing, setEditing] = useState<Config | null>(null);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      setConfigs((await api.configs()) as Config[]);
    } catch (e) {
      if (e instanceof AuthError) location.reload();
      else setError(String(e));
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const save = async () => {
    if (!editing) return;
    setError('');
    try {
      if (editing.id && configs.some((c) => c.id === editing.id)) {
        await api.updateConfig(editing.id, editing as unknown as Record<string, unknown>);
      } else {
        await api.createConfig(editing as unknown as Record<string, unknown>);
      }
      setEditing(null);
      await load();
    } catch (e) {
      setError(String(e));
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm(t('confirmDelete'))) return;
    try {
      await api.deleteConfig(id);
      await load();
    } catch (e) {
      setError(String(e));
    }
  };

  const setPrompt = (d: 'easy' | 'normal' | 'hard', v: string) =>
    setEditing((e) => (e ? { ...e, prompts: { ...e.prompts, [d]: v } } : e));

  return (
    <>
      <div className="row">
        <h2 style={{ margin: 0 }}>{t('aiConfigTitle')}</h2>
        <button onClick={() => setEditing({ ...EMPTY, id: `cfg_${Date.now()}` })}>{t('newProvider')}</button>
        <button className="secondary" onClick={() => void load()}>{t('refresh')}</button>
        {error && <span className="badge bad">{error}</span>}
      </div>

      {configs.length === 0 && <div className="panel" style={{ opacity: 0.7 }}>{t('none')}</div>}

      {configs.map((c) => (
        <div className="panel" key={c.id} style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <div style={{ flex: 1 }}>
            <div className="row">
              <b>{c.id}</b>
              {c.enabled && <span className="badge ok">{t('enabled')}</span>}
              {c.isDefault && <span className="badge">★ {t('isDefault')}</span>}
            </div>
            <div style={{ fontSize: 13, opacity: 0.7, marginTop: 4 }}>
              {c.baseURL} · {c.model}
            </div>
            <div style={{ fontSize: 12, opacity: 0.6 }}>
              keyRef: {c.apiKeyRef || '—'} · retry: {c.maxRetries} · timeout: {c.timeoutMs}ms · v{c.updatedAt}
            </div>
          </div>
          <button className="secondary" onClick={() => setEditing({ ...c, prompts: { ...c.prompts } })}>
            {t('edit')}
          </button>
          <button className="danger" onClick={() => void remove(c.id)}>
            {t('delete')}
          </button>
        </div>
      ))}

      {editing && (
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3>{editing.id ? t('edit') : t('newProvider')}</h3>
          <div className="row">
            <label style={{ flex: 1 }}>
              {t('providerId')}
              <input value={editing.id} disabled style={{ width: '100%', marginTop: 4 }} />
            </label>
            <label style={{ flex: 2 }}>
              {t('baseUrl')}
              <input value={editing.baseURL} onChange={(e) => setEditing({ ...editing, baseURL: e.target.value })} style={{ width: '100%', marginTop: 4 }} />
            </label>
            <label style={{ flex: 1 }}>
              {t('model')}
              <input value={editing.model} onChange={(e) => setEditing({ ...editing, model: e.target.value })} style={{ width: '100%', marginTop: 4 }} />
            </label>
          </div>
          <div className="row">
            <label style={{ flex: 2 }}>
              {t('apiKeyRef')}
              <input value={editing.apiKeyRef} onChange={(e) => setEditing({ ...editing, apiKeyRef: e.target.value })} style={{ width: '100%', marginTop: 4 }} />
            </label>
            <label>
              {t('maxRetries')}
              <input type="number" min={0} max={5} value={editing.maxRetries} onChange={(e) => setEditing({ ...editing, maxRetries: Number(e.target.value) })} style={{ width: 80, marginTop: 4 }} />
            </label>
            <label>
              {t('timeoutMs')}
              <input type="number" min={1000} step={1000} value={editing.timeoutMs} onChange={(e) => setEditing({ ...editing, timeoutMs: Number(e.target.value) })} style={{ width: 110, marginTop: 4 }} />
            </label>
          </div>
          <div className="row">
            <label className="row">
              <input type="checkbox" checked={editing.enabled} onChange={(e) => setEditing({ ...editing, enabled: e.target.checked })} />
              {t('enabled')}
            </label>
            <label className="row">
              <input type="checkbox" checked={editing.isDefault} onChange={(e) => setEditing({ ...editing, isDefault: e.target.checked })} />
              {t('isDefault')}
            </label>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            {(['easy', 'normal', 'hard'] as const).map((d) => (
              <label key={d} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {t('prompts')} · {d}
                <textarea rows={5} value={editing.prompts[d]} onChange={(e) => setPrompt(d, e.target.value)} />
              </label>
            ))}
          </div>
          <div className="row">
            <button onClick={() => void save()}>{t('save')}</button>
            <button className="secondary" onClick={() => setEditing(null)}>{t('cancel')}</button>
          </div>
        </div>
      )}
    </>
  );
}
