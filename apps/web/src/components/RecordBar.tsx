import { useI18n } from '../i18n';
import { useGame } from '../store/game';
import { track } from '../api/client';

export default function RecordBar({ onLoad }: { onLoad?: () => void }) {
  const { t } = useI18n();
  const record = useGame((s) => s.record);
  const undo = useGame((s) => s.undo);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(record));
      alert(t('recordCopied'));
      track('copy_record');
    } catch {
      alert(t('recordFormatError'));
    }
  };

  const load = () => {
    const input = prompt(t('loadRecord'));
    if (!input) return;
    try {
      const parsed = JSON.parse(input) as string[];
      if (!Array.isArray(parsed)) throw new Error();
      const maxRaw = prompt(t('loadToStep'));
      const max = maxRaw && Number.isInteger(Number(maxRaw)) ? Math.min(Number(maxRaw), parsed.length) : parsed.length;
      const stepRaw = prompt(t('intervalSec'));
      const interval = stepRaw && !Number.isNaN(Number(stepRaw)) && Number(stepRaw) >= 0 ? Number(stepRaw) * 1000 : 0;
      void replayStepwise(parsed.slice(0, max), interval);
      track('load_record');
      onLoad?.();
    } catch {
      alert(t('recordFormatError'));
    }
  };

  return (
    <div className="board-toolbar">
      <button className="secondary" onClick={copy} disabled={record.length === 0}>
        {t('copyRecord')}
      </button>
      <button className="secondary" onClick={load}>
        {t('loadRecord')}
      </button>
      <button
        className="secondary"
        onClick={() => {
          undo();
          track('undo');
        }}
        disabled={record.length === 0}
      >
        {t('undo')}
      </button>
      <div className="records-area">{record.join(' → ') || '—'}</div>
    </div>
  );
}

async function replayStepwise(records: string[], interval: number) {
  const apply = useGame.getState().applyRecordList;
  if (interval === 0) {
    apply(records);
    return;
  }
  for (let i = 1; i <= records.length; i++) {
    await new Promise((r) => setTimeout(r, interval));
    apply(records.slice(0, i));
  }
}
