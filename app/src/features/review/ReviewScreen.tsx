import { useNavigate } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import type { AppLedger } from '../../data/ledgerSchema';
import { paths } from '../../paths';
import { formatWeekday } from '../../ui/format';
import { Header } from '../../ui/Header';
import { QuestionCard } from '../../ui/QuestionCard';
import { Screen } from '../../ui/Screen';
import text from '../../ui/text.module.css';

type ReviewItem = AppLedger['reviewItems'][number];

/** What to do in each case. The keys are the reasons that the script writes in the sheet. */
const ADVICE: Record<string, string> = {
  'Formato desconocido': 'Es un correo de tu banco que la app no entendió. Si movió plata, agrégalo a mano.',
  'Notificación sin reconocer': 'Es una notificación que la app no entendió. Si movió plata, agrégala a mano.',
  'Remitente sin verificar': 'Gmail no pudo comprobar que lo envió el banco. No abras sus enlaces.',
  'Transferencia dudosa': 'Puede ser la otra mitad de más de una transferencia. Mira en Movimientos si quedó repetida.',
};

function ReviewCard({ item }: { item: ReviewItem }) {
  const { engine } = useLedger();
  const navigate = useNavigate();
  const { subject, sender, date, reason, id } = item;
  const isDoubtful = reason === 'Transferencia dudosa';
  return (
    <QuestionCard
      title={subject || reason}
      note={
        <>
          {sender}, {formatWeekday(date).toLowerCase()}. {ADVICE[reason] ?? reason}
        </>
      }
      actions={[
        isDoubtful
          ? { label: 'Ver movimientos', onClick: () => navigate(paths.transactions) }
          : { label: 'Agregar a mano', onClick: () => navigate(paths.add) },
        { label: 'Listo', onClick: () => engine.run({ action: 'resolveReviewItem', id }) },
      ]}
    />
  );
}

export function ReviewScreen() {
  const { ledger } = useLedger();
  const items = [...ledger.reviewItems].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Screen>
      <Header title="Por revisar" backTo={paths.more} />
      <p className={text.note}>
        {items.length > 0
          ? 'Esto llegó de tus bancos y la app no supo registrarlo. Al tocar Listo desaparece de aquí.'
          : 'No hay nada pendiente. Si un banco manda algo que la app no entiende, aparecerá aquí.'}
      </p>
      {items.map((item) => (
        <ReviewCard key={item.id} item={item} />
      ))}
    </Screen>
  );
}
