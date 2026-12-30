import { useLedger } from '../../data/LedgerProvider';
import { type GoalProgress, goalProgress } from '../../domain/purchaseGoal';
import type { Account } from '../../domain/types';
import { formatDay, pluralize } from '../../ui/format';
import layout from '../../ui/layout.module.css';
import text from '../../ui/text.module.css';
import css from './PurchaseGoalPanel.module.css';

function noteFor({ missing, endsOn }: GoalProgress): string {
  if (missing === 0) return 'Meta cumplida para no pagar cuota de manejo.';
  return `Te ${missing === 1 ? 'falta' : 'faltan'} ${pluralize(missing, 'compra', 'compras')} hasta el ${formatDay(endsOn)} para no pagar cuota de manejo.`;
}

/** One stitch per purchase. */
function Stitches({ goal, purchases }: GoalProgress) {
  return (
    <div className={css.stitches} aria-hidden>
      {Array.from({ length: goal }, (_, index) => index + 1).map((number) => (
        <i key={number} className={number <= purchases ? css.done : ''} />
      ))}
    </div>
  );
}

export function PurchaseGoalPanel({ card }: { card: Account }) {
  const { ledger, today } = useLedger();
  const progress = goalProgress(card, ledger, today);
  if (!progress) return null;
  return (
    <section className={layout.panel} aria-label="Meta de compras">
      <div className={layout.line}>
        <strong>{card.goalPeriod === 'billingCycle' ? 'Compras de este corte' : 'Compras del mes'}</strong>
        <strong>
          {progress.purchases} de {progress.goal}
        </strong>
      </div>
      <Stitches {...progress} />
      <p className={text.note}>{noteFor(progress)}</p>
    </section>
  );
}
