import { Plus } from 'lucide-react';
import { newId } from '../../data/commands';
import { useLedger } from '../../data/LedgerProvider';
import {
  type SubscriptionCandidate,
  type SubscriptionStatus,
  subscriptionCandidates,
  subscriptionStatuses,
  subscriptionTotals,
} from '../../domain/subscriptions';
import { paths } from '../../paths';
import { Amount } from '../../ui/Amount';
import { formatDay, pluralize } from '../../ui/format';
import { Header } from '../../ui/Header';
import { QuestionCard } from '../../ui/QuestionCard';
import { RoundLink } from '../../ui/RoundButton';
import { Row } from '../../ui/Row';
import { Screen } from '../../ui/Screen';
import { Section } from '../../ui/Section';
import text from '../../ui/text.module.css';
import { answerCandidate } from './subscriptionDraft';

function StatusText({ status: { status, charge, nextCharge, increase, subscription } }: { status: SubscriptionStatus }) {
  if (status === 'rejected') return <span className={text.debt}>El último cobro fue rechazado</span>;
  if (increase > 0 && charge)
    return (
      <span className={text.warning}>
        Subió <Amount value={increase} currency={subscription.currency} /> este mes
      </span>
    );
  if (charge) return `Cobrada el ${formatDay(charge.date)}`;
  return status === 'late' ? `Se esperaba el ${formatDay(nextCharge)}` : `Llega el ${formatDay(nextCharge)}`;
}

function SubscriptionRow({ status }: { status: SubscriptionStatus }) {
  const { subscription, charge } = status;
  const { amount, currency } = charge ?? subscription;
  return (
    <Row
      icon="subscription"
      title={subscription.name}
      detail={<StatusText status={status} />}
      value={<Amount value={amount} currency={currency} />}
      to={paths.subscription(subscription.id)}
    />
  );
}

function Candidate({ candidate }: { candidate: SubscriptionCandidate }) {
  const { engine } = useLedger();
  const answer = (status: 'active' | 'dismissed') => engine.run(answerCandidate(candidate, newId('subscription'), status));
  return (
    <QuestionCard
      title={`¿${candidate.name} es una suscripción?`}
      note={
        <>
          <Amount value={candidate.amount} currency={candidate.currency} /> cada mes, cerca del {candidate.day}
        </>
      }
      actions={[
        { label: 'No', onClick: () => answer('dismissed') },
        { label: 'Sí, agregar', onClick: () => answer('active') },
      ]}
    />
  );
}

function Totals() {
  const { ledger, today } = useLedger();
  const { monthly, remainingThisMonth, unconverted } = subscriptionTotals(ledger, today);
  return (
    <div>
      <p>Pagas cada mes</p>
      <p className={text.bigAmount}>
        <Amount value={monthly} />
      </p>
      <p className={text.note}>
        {remainingThisMonth > 0 ? (
          <>
            Faltan <Amount value={remainingThisMonth} /> por cobrar este mes
          </>
        ) : (
          'Este mes ya se cobraron todas'
        )}
      </p>
      {unconverted > 0 && (
        <p className={`${text.note} ${text.warning}`}>
          {pluralize(unconverted, 'suscripción', 'suscripciones')} en otra moneda sin sumar. Escribe la tasa en Ajustes.
        </p>
      )}
    </div>
  );
}

export function SubscriptionsScreen() {
  const { ledger, today } = useLedger();
  const statuses = subscriptionStatuses(ledger, today);
  const candidates = subscriptionCandidates(ledger, today);
  const cancelled = ledger.subscriptions.filter((subscription) => subscription.status === 'cancelled');
  return (
    <Screen>
      <Header title="Suscripciones" backTo={paths.more}>
        <RoundLink label="Agregar suscripción" to={paths.newSubscription} primary>
          <Plus size={22} aria-hidden />
        </RoundLink>
      </Header>
      {statuses.length > 0 && <Totals />}
      {candidates.map((candidate) => (
        <Candidate key={candidate.key} candidate={candidate} />
      ))}
      {statuses.length > 0 && (
        <Section title="Activas">
          {statuses.map((status) => (
            <SubscriptionRow key={status.subscription.id} status={status} />
          ))}
        </Section>
      )}
      {statuses.length === 0 && (
        <p className={text.note}>
          Cuando veas un cobro de una suscripción en Movimientos, ábrelo y toca “Es una suscripción”. Los que se repitan dos meses te los
          preguntará la app.
        </p>
      )}
      {cancelled.length > 0 && (
        <Section title="Canceladas">
          {cancelled.map(({ id, name, amount, currency }) => (
            <Row
              key={id}
              icon="subscription"
              title={name}
              detail="Cancelada"
              value={<Amount value={amount} currency={currency} />}
              tone="neutral"
              to={paths.subscription(id)}
            />
          ))}
        </Section>
      )}
    </Screen>
  );
}
