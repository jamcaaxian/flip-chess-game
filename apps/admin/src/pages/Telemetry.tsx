import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { api, AuthError } from '../api';

interface EventRow {
  id: string;
  session_id: string;
  event_type: string;
  data: unknown | null;
  ts: string;
}

export default function Telemetry() {
  const { t } = useI18n();
  const [events, setEvents] = useState<EventRow[]>([]);
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');

  const load = async (eventType?: string) => {
    try {
      const d = await api.telemetry(200, eventType);
      setEvents((d.events as unknown as EventRow[]) ?? []);
    } catch (e) {
      if (e instanceof AuthError) location.reload();
      else setError(String(e));
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const types = Array.from(new Set(events.map((e) => e.event_type)));

  return (
    <>
      <div className="row">
        <h2 style={{ margin: 0 }}>{t('telemetryTitle')} ({events.length})</h2>
        <select value={filter} onChange={(e) => { setFilter(e.target.value); void load(e.target.value || undefined); }}>
          <option value="">{t('none')}</option>
          {types.map((ty) => (
            <option key={ty} value={ty}>{ty}</option>
          ))}
        </select>
        <button className="secondary" onClick={() => void load(filter || undefined)}>{t('refresh')}</button>
        {error && <span className="badge bad">{error}</span>}
      </div>
      <div className="panel">
        {events.length === 0 ? (
          <div style={{ opacity: 0.7 }}>{t('telemetryEmpty')}</div>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>{t('ts')}</th>
                <th>event</th>
                <th>session</th>
                <th>data</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id}>
                  <td>{new Date(e.ts).toLocaleString()}</td>
                  <td><span className="badge">{e.event_type}</span></td>
                  <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{e.session_id}</td>
                  <td style={{ fontFamily: 'monospace', fontSize: 12 }}>
                    {e.data ? JSON.stringify(e.data) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
