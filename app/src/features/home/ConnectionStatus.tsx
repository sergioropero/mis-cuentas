import { Link } from 'react-router-dom';
import { IS_DEMO } from '../../config';
import { useLedger } from '../../data/LedgerProvider';
import { paths } from '../../paths';
import { formatDay, pluralize } from '../../ui/format';
import text from '../../ui/text.module.css';

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 1440;

function timeSince(updatedAt: string): string {
  const minutes = Math.round((Date.now() - Date.parse(updatedAt)) / 6e4);
  if (Number.isNaN(minutes)) return '';
  if (minutes < 1) return 'ahora';
  if (minutes < MINUTES_PER_HOUR) return `hace ${minutes} min`;
  return minutes < MINUTES_PER_DAY
    ? `hace ${pluralize(Math.floor(minutes / MINUTES_PER_HOUR), 'hora', 'horas')}`
    : `el ${formatDay(updatedAt)}`;
}

export function ConnectionStatus() {
  const { ledger, state, engine } = useLedger();
  const { isSample, isSyncing, problem, queue } = state;
  const waiting = queue.filter((pending) => !pending.error).length;
  if (isSample)
    return (
      <Link to={paths.settings} className={text.note}>
        {IS_DEMO ? 'Datos de ejemplo' : 'Datos de ejemplo. Conecta tu hoja'}
      </Link>
    );
  if (problem?.kind === 'access')
    return (
      <Link to={paths.settings} className={`${text.note} ${text.warning}`}>
        Revisa la conexión
      </Link>
    );

  const status = () => {
    if (isSyncing) return 'Actualizando…';
    if (waiting) return `${pluralize(waiting, 'cambio', 'cambios')} por enviar`;
    return `${problem ? 'Sin conexión. ' : ''}Actualizado ${timeSince(ledger.updatedAt)}`;
  };
  return (
    <button type="button" className={text.note} onClick={() => void engine.refresh()} disabled={isSyncing}>
      {status()}
    </button>
  );
}
