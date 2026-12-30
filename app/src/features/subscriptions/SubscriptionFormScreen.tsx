import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { newId } from '../../data/commands';
import { useLedger } from '../../data/LedgerProvider';
import type { Subscription } from '../../domain/types';
import { paths } from '../../paths';
import { BigAmountField } from '../../ui/AmountField';
import { Button } from '../../ui/Button';
import type { Option } from '../../ui/ChoiceChips';
import { SelectField, TextField } from '../../ui/fields';
import { Header } from '../../ui/Header';
import layout from '../../ui/layout.module.css';
import { Screen } from '../../ui/Screen';
import text from '../../ui/text.module.css';
import { useGoBack } from '../../ui/useGoBack';
import { draftFromCharge, draftFromSubscription, type SubscriptionDraft, toCommand } from './subscriptionDraft';

const ANY_ACCOUNT: Option = ['', 'Cualquiera'];

function SubscriptionForm({ subscription, initial }: { subscription?: Subscription; initial: SubscriptionDraft }) {
  const { ledger, engine } = useLedger();
  const goBack = useGoBack(paths.subscriptions);
  const [draft, setDraft] = useState(initial);
  const change = (changes: Partial<SubscriptionDraft>) => setDraft((current) => ({ ...current, ...changes }));
  const command = toCommand(draft, subscription?.id ?? newId('subscription'));
  const save = (status: Subscription['status']) => {
    if (!command) return;
    engine.run({ ...command, status });
    goBack();
  };
  const accounts = ledger.accounts
    .filter(({ kind, archived }) => kind !== 'investment' && !archived)
    .map(({ id, name }): Option => [id, name]);
  const isCancelled = subscription?.status === 'cancelled';
  return (
    <Screen withTabs={false}>
      <Header title={subscription ? 'Editar suscripción' : 'Nueva suscripción'} closeTo={paths.subscriptions} />
      <BigAmountField label="Valor de cada mes" value={draft.amount} onChange={(amount) => change({ amount })} currency={draft.currency} />
      <div className={layout.fields}>
        <TextField
          label="Nombre"
          value={draft.name}
          onChange={(name) => change({ name })}
          maxLength={60}
          placeholder="Música"
          autoComplete="off"
        />
        <TextField
          label="Día del cobro"
          inputMode="numeric"
          value={draft.day}
          onChange={(day) => change({ day: day.replace(/\D/g, '').slice(0, 2) })}
          placeholder="1 a 31"
        />
        <SelectField
          label="Se paga con"
          value={draft.accountId}
          options={[ANY_ACCOUNT, ...accounts]}
          onChange={(accountId) => change({ accountId })}
        />
      </div>
      <p className={text.note}>
        {draft.key ? `Reconoce los cobros de ${draft.key}.` : 'Reconoce los cobros cuando el comercio tenga exactamente este nombre.'}
      </p>
      <div className={layout.footer}>
        {subscription && !isCancelled && (
          <Button variant="danger" onClick={() => save('cancelled')}>
            Ya la cancelé
          </Button>
        )}
        <Button disabled={!command} onClick={() => save('active')}>
          {isCancelled ? 'Volver a activar' : 'Guardar'}
        </Button>
      </div>
    </Screen>
  );
}

export function NewSubscriptionScreen() {
  const { ledger } = useLedger();
  const [params] = useSearchParams();
  const charge = ledger.transactions.find((transaction) => transaction.id === params.get('from'));
  return <SubscriptionForm initial={draftFromCharge(charge)} />;
}

export function EditSubscriptionScreen() {
  const { id } = useParams();
  const { ledger } = useLedger();
  const subscription = ledger.subscriptions.find((candidate) => candidate.id === id);
  if (subscription) return <SubscriptionForm key={id} subscription={subscription} initial={draftFromSubscription(subscription)} />;
  return (
    <Screen>
      <Header title="Suscripción" backTo={paths.subscriptions} />
      <p className={text.empty}>Esta suscripción ya no está.</p>
    </Screen>
  );
}
