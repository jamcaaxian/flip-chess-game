import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { api, AuthError } from '../api';

interface LogRow {
  id: string;
  game_id: string | null;
  provider: string;
  model: string;
  difficulty: string | null;
  prompt_version: string;
  prompt: string;
  response: string | null;
  status: string;
  latency_ms: number;
  prompt_tokens: number;
  completion_tokens: number;
  ts: string;
}

const PAGE = 20;
const STATUS_LABEL: Record<string, string> = { success: 'success', invalid_move: 'invalid_move', timeout: 'timeout', error: 'error' };

export default function LlmLogs() {
  const { t } = useI18n();
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [detail, setDetail] = useState<LogRow | null>(null);

  const load = useCallback(async (off: number) => {
    try {
      const d = await api.llmLogs(PAGE, off);
      setLogs((d.logs as unknown as LogRow[]) ?? []);
      setOffset(off);
    } catch (e) {
      if (e instanceof AuthError) location.reload();
    }
  }, []);

  useEffect(() => {
    void load(0);
  }, [load]);

  const statusBadge = (s: string) => (
    <span className={`badge ${s === 'success' ? 'ok' : s === 'invalid_move' ? '' : 'bad'}`}>
      {t((STATUS_LABEL[s] as never) ?? s)}
    </span>
  );

  return (
    <>
      <div className="row">
        <h2 style={{ margin: 0 }}>{t('llmLogsTitle')} ({total})</h2>
        <button className="secondary" onClick={() => void load(offset)}>{t('refresh')}</button>
      </div>
      <div className="panel">
        {logs.length === 0 ? (
          <div style={{ opacity: 0.7 }}>{t('llmLogsEmpty')}</div>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>{t('provider')}</th>
                <th>{t('model')}</th>
                <th>{t('difficulty')}</th>
                <th>{t('status')}</th>
                <th>{t('latency')}</th>
                <th>{t('tokens')}</th>
                <th>{t('ts')}</th>
                <th>{t('viewPrompt')}</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td>{l.provider}</td>
                  <td>{l.model}</td>
                  <td>{l.difficulty ?? '—'}</td>
                  <td>{statusBadge(l.status)}</td>
                  <td>{l.latency_ms}ms</td>
                  <td>{l.prompt_tokens}/{l.completion_tokens}</td>
                  <td>{new Date(l.ts).toLocaleString()}</td>
                  <td>
                    <button className="secondary" onClick={() => setDetail(l)}>
                      {t('viewPrompt')}
                    </button>
                  </td>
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
        <button className="secondary" disabled={logs.length < PAGE} onClick={() => void load(offset + PAGE)}>
          →
        </button>
      </div>

      {detail && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10 }}>
          <div className="panel" style={{ width: 'min(760px, 94vw)', maxHeight: '88vh', overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="row">
              <h3 style={{ margin: 0 }}>{detail.id}</h3>
              {statusBadge(detail.status)}
              <span className="badge">{detail.latency_ms}ms</span>
            </div>
            <div style={{ fontSize: 13, opacity: 0.7 }}>
              {detail.provider} · {detail.model} · {detail.difficulty ?? '—'} · {detail.prompt_version} · game {detail.game_id ?? '—'}
            </div>
            <div>
              <b>Prompt</b>
              <pre style={{ whiteSpace: 'pre-wrap', background: 'rgba(0,0,0,0.05)', padding: 10, borderRadius: 8, fontSize: 12, maxHeight: 260, overflow: 'auto' }}>
                {detail.prompt}
              </pre>
            </div>
            <div>
              <b>Response</b>
              <pre style={{ whiteSpace: 'pre-wrap', background: 'rgba(0,0,0,0.05)', padding: 10, borderRadius: 8, fontSize: 12, maxHeight: 260, overflow: 'auto' }}>
                {detail.response ?? '—'}
              </pre>
            </div>
            <div className="row">
              <button onClick={() => setDetail(null)}>{t('close' as never)}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
