import { type FormEvent, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import type { AppLedger } from '../../data/ledgerSchema';
import { dayOf } from '../../domain/dates';
import type { Account } from '../../domain/types';
import { BigAmountField } from '../../ui/AmountField';
import { Button } from '../../ui/Button';
import { ChoiceChips, type Option } from '../../ui/ChoiceChips';
import { SelectField, TextField } from '../../ui/fields';
import { Header } from '../../ui/Header';
import layout from '../../ui/layout.module.css';
import { readPreference, writePreference } from '../../ui/localPreference';
import { Screen } from '../../ui/Screen';
import { useGoBack } from '../../ui/useGoBack';
import { categoryNames, type NewTransaction, type NewTransactionKind, resolveAccounts, sourceAccounts, toCommand } from './newTransaction';

const KINDS: Option<NewTransactionKind>[] = [
  ['purchase', 'Gasto'],
  ['income', 'Ingreso'],
  ['ownTransfer', 'Entre cuentas'],
];
const SAVE_LABELS: Record<NewTransactionKind, string> = {
  purchase: 'Guardar gasto',
  income: 'Guardar ingreso',
  ownTransfer: 'Guardar transferencia',
};
const LAST_ACCOUNT = 'lastAccount';
const CASH_ACCOUNT_ID = 'Efectivo';

function preferredAccount(ledger: AppLedger, requested: string | null): string {
  const available = sourceAccounts(ledger, 'purchase').map((account) => account.id);
  return [requested, readPreference(LAST_ACCOUNT), CASH_ACCOUNT_ID].find((id) => id && available.includes(id)) ?? '';
}
const toOptions = (accounts: Account[]) => accounts.map((account): Option => [account.id, account.name]);

export function AddTransactionScreen() {
  const { ledger, engine, today } = useLedger();
  const [params] = useSearchParams();
  const goBack = useGoBack('/');
  const [draft, setDraft] = useState<NewTransaction>(() => ({
    kind: 'purchase',
    amount: null,
    description: '',
    date: dayOf(today),
    category: '',
    accountId: preferredAccount(ledger, params.get('account')),
    otherAccountId: '',
  }));
  const change = (changes: Partial<NewTransaction>) => setDraft((current) => ({ ...current, ...changes }));
  const { sources, source, destinations, destination } = resolveAccounts(ledger, draft);
  const isTransfer = draft.kind === 'ownTransfer';

  const save = (event: FormEvent) => {
    event.preventDefault();
    const command = toCommand(ledger, draft);
    if (!command) return;
    writePreference(LAST_ACCOUNT, command.accountId);
    engine.run(command);
    goBack();
  };

  return (
    <Screen withTabs={false}>
      <form className={layout.form} onSubmit={save}>
        <Header title="Agregar" closeTo="/" />
        <ChoiceChips title="Tipo" options={KINDS} value={draft.kind} onChange={(kind) => change({ kind })} />
        <BigAmountField
          label="Monto"
          value={draft.amount}
          onChange={(amount) => change({ amount })}
          {...(source ? { currency: source.currency } : {})}
        />
        <div className={layout.fields}>
          {!isTransfer && (
            <TextField
              label="Descripción"
              value={draft.description}
              onChange={(description) => change({ description })}
              maxLength={80}
              placeholder={draft.kind === 'purchase' ? 'Café con Laura' : 'Venta'}
              enterKeyHint="done"
            />
          )}
          <SelectField
            label={isTransfer ? 'Sale de' : 'Cuenta'}
            value={source?.id ?? ''}
            options={toOptions(sources)}
            onChange={(accountId) => change({ accountId })}
          />
          {isTransfer && (
            <SelectField
              label="Entra a"
              value={destination?.id ?? ''}
              options={toOptions(destinations)}
              onChange={(otherAccountId) => change({ otherAccountId })}
            />
          )}
          <TextField label="Fecha" type="date" value={draft.date} onChange={(date) => change({ date })} max={dayOf(today)} />
        </div>
        {!isTransfer && (
          <ChoiceChips
            title="Categoría"
            titleVisible
            options={categoryNames(ledger, draft.kind).map((name): Option => [name, name])}
            value={draft.category}
            onChange={(category) => change({ category })}
          />
        )}
        <div className={layout.footer}>
          <Button type="submit" disabled={!toCommand(ledger, draft)}>
            {SAVE_LABELS[draft.kind]}
          </Button>
        </div>
      </form>
    </Screen>
  );
}
