import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { api, AuthError } from '../api';

interface Stats {
  games?: { total?: number; byMode?: Array<{ mode: string; n: number }>; byWinner?: Array<{ winner: string | null; n: number }> };
  llm?: { total?: number; successRate?: string | null; avgLatencyMs?: number | null; byStatus?: Array<{ status: string; n: number }> };
  telemetry?: Array<{ event_type: string; n: number }>;
}

function Bar({ label, value, max, color }: { label: string; value: number; max: number; color?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ width: 110, fontSize: 13 }}>{label}</span>
      <div style={{ flex: 1, background: 'rgba(0,0,0,0.06)', borderRadius: 4, height: 16 }}>
        <div
          className="bar"
          style={{ width: `${max > 0 ? Math.max(2, (value / max) * 100) : 0}%`, height: 16, background: color ?? undefined }}
        />
      </div>
      <span style={{ width: 40, textAlign: 'right', fontSize: 13 }}>{value}</span>
    </div>
  );
}

export default function Dashboard() {
  const { t } = useI18n();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      setStats((await api.stats()) as Stats);
    } catch (e) {
      if (e instanceof AuthError) {
        location.reload();
      } else {
        setError(String(e));
      }
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const g = stats?.games;
  const llm = stats?.llm;
  const byMode = g?.byMode ?? [];
  const byWinner = g?.byWinner ?? [];
  const telemetry = stats?.telemetry ?? [];
  const maxMode = Math.max(1, ...byMode.map((x) => x.n));
  const maxWinner = Math.max(1, ...byWinner.map((x) => x.n));
  const maxTele = Math.max(1, ...telemetry.map((x) => x.n));

  const modeLabel = (m: string) =>
    m === 'local' ? t('modeLocal') : m === 'online' ? t('modeOnline') : m === 'challenge_ai' ? t('modeAi') : m;
  const winnerLabel = (w: string | null | undefined) =>
    w === 'black' ? t('black') : w === 'white' ? t('white') : w === 'draw' ? t('draw') : t('none');

  return (
    <>
      <div className="row">
        <h2 style={{ margin: 0 }}>{t('statsTitle')}</h2>
        <button className="secondary" onClick={() => void load()}>{t('refresh')}</button>
        {error && <span className="badge bad">{error}</span>}
      </div>

      <div className="row">
        <div className="panel" style={{ flex: 1, minWidth: 160 }}>
          <div style={{ fontSize: 30, fontWeight: 700 }}>{g?.total ?? '—'}</div>
          <div style={{ opacity: 0.7 }}>{t('statGames')}</div>
        </div>
        <div className="panel" style={{ flex: 1, minWidth: 160 }}>
          <div style={{ fontSize: 30, fontWeight: 700 }}>{llm?.total ?? '—'}</div>
          <div style={{ opacity: 0.7 }}>{t('statLlmCalls')}</div>
        </div>
        <div className="panel" style={{ flex: 1, minWidth: 160 }}>
          <div style={{ fontSize: 30, fontWeight: 700 }}>{llm?.successRate ? `${llm.successRate}%` : '—'}</div>
          <div style={{ opacity: 0.7 }}>{t('statLlmSuccess')}</div>
        </div>
        <div className="panel" style={{ flex: 1, minWidth: 160 }}>
          <div style={{ fontSize: 30, fontWeight: 700 }}>{llm?.avgLatencyMs != null ? `${llm.avgLatencyMs}ms` : '—'}</div>
          <div style={{ opacity: 0.7 }}>{t('statLlmLatency')}</div>
        </div>
      </div>

      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="panel" style={{ flex: 1 }}>
          <h3 style={{ marginTop: 0 }}>{t('byMode')}</h3>
          {byMode.length === 0 ? <span style={{ opacity: 0.6 }}>{t('none')}</span> : byMode.map((x) => (
            <Bar key={x.mode} label={modeLabel(x.mode)} value={x.n} max={maxMode} />
          ))}
        </div>
        <div className="panel" style={{ flex: 1 }}>
          <h3 style={{ marginTop: 0 }}>{t('byWinner')}</h3>
          {byWinner.length === 0 ? <span style={{ opacity: 0.6 }}>{t('none')}</span> : byWinner.map((x) => (
            <Bar key={String(x.winner)} label={winnerLabel(x.winner)} value={x.n} max={maxWinner} />
          ))}
        </div>
        <div className="panel" style={{ flex: 1 }}>
          <h3 style={{ marginTop: 0 }}>{t('telemetryTypes')}</h3>
          {telemetry.length === 0 ? <span style={{ opacity: 0.6 }}>{t('none')}</span> : telemetry.map((x) => (
            <Bar key={x.event_type} label={x.event_type} value={x.n} max={maxTele} color="var(--flip-bg-dark)" />
          ))}
        </div>
      </div>
    </>
  );
}
