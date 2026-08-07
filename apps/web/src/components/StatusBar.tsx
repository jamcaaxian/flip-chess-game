import { useI18n } from '../i18n';
import type { Winner } from '@flip/rules';

export default function StatusBar({
  turn,
  thinking,
  winner,
  mode,
}: {
  turn: 'black' | 'white';
  thinking: boolean;
  winner: Winner;
  mode: string;
}) {
  const { t } = useI18n();
  let label: string;
  let cls = '';
  if (winner) {
    label =
      winner === 'black' ? t('blackWins') : winner === 'white' ? t('whiteWins') : t('draw');
    cls = winner === 'draw' ? '' : `turn-${winner}`;
  } else if (thinking) {
    label = mode === 'challenge_ai' ? t('aiTurn') : `${t('aiTurn')}…`;
    cls = 'thinking';
  } else {
    label = turn === 'black' ? t('turnBlack') : t('turnWhite');
    cls = `turn-${turn}`;
  }
  return <div className={`status-badge ${cls}`}>{label}</div>;
}
