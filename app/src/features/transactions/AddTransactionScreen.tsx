import { type FormEvent, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import type { AppLedger } from '../../data/ledgerSchema';
import { dayOf } from '../../domain/dates';
import { byNewest } from '../../domain/transactions';
import type { Account } from '../../domain/types';
import { AmountField, BigAmountField } from '../../ui/AmountField';
import { Button } from '../../ui/Button';
import { ChoiceChips, type Option } from '../../ui/ChoiceChips';
import { currencyName } from '../../ui/currencies';
import { SelectField, TextField } from '../../ui/fields';
import { Header } from '../../ui/Header';
import layout from '../../ui/layout.module.css';
import { readPreference, writePreference } from '../../ui/localPreference';
import { Screen } from '../../ui/Screen';
import { useGoBack } from '../../ui/useGoBack';
import { ExchangeNote } from './ExchangeNote';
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
/** Money usually comes from the same account as the last time. */
function draftOfExchange(ledger: AppLedger, destinationId: string): Pick<NewTransaction, 'accountId' | 'otherAccountId'> {
  const last = ledger.transactions
    .filter(({ toAccountId, receivedAmount }) => toAccountId === destinationId && receivedAmount !== null)
    .sort(byNewest)[0];
  const destination = ledger.accounts.find((account) => account.id === destinationId);
  const firstBank = sourceAccounts(ledger, 'ownTransfer').find(
    ({ kind, currency }) => kind === 'bank' && currency !== destination?.currency,
  );
  return { accountId: last?.fromAccountId || (firstBank?.id ?? ''), otherAccountId: destinationId };
}

function initialDraft(ledger: AppLedger, today: string, params: URLSearchParams): NewTransaction {
  const exchangeTo = params.get('exchange');
  return {
    kind: exchangeTo ? 'ownTransfer' : 'purchase',
    amount: null,
    description: '',
    date: dayOf(today),
    category: '',
    receivedAmount: null,
    ...(exchangeTo
      ? draftOfExchange(ledger, exchangeTo)
      : { accountId: preferredAccount(ledger, params.get('account')), otherAccountId: '' }),
  };
}
const toOptions = (accounts: Account[]) => accounts.map((account): Option => [account.id, account.name]);

interface FieldsProps {
  draft: NewTransaction;
  accounts: ReturnType<typeof resolveAccounts>;
  onChange: (changes: Partial<NewTransaction>) => void;
}

function DateField({ draft, onChange }: Pick<FieldsProps, 'draft' | 'onChange'>) {
  const { today } = useLedger();
  return <TextField label="Fecha" type="date" value={draft.date} onChange={(date) => onChange({ date })} max={dayOf(today)} />;
}

function ExpenseOrIncomeFields({ draft, accounts: { source, sources }, onChange }: FieldsProps) {
  const { ledger } = useLedger();
  return (
    <>
      <div className={layout.fields}>
        <TextField
          label="Descripción"
          value={draft.description}
          onChange={(description) => onChange({ description })}
          maxLength={80}
          placeholder={draft.kind === 'purchase' ? 'Café con Laura' : 'Venta'}
          enterKeyHint="done"
        />
        <SelectField
          label="Cuenta"
          value={source?.id ?? ''}
          options={toOptions(sources)}
          onChange={(accountId) => onChange({ accountId })}
        />
        <DateField draft={draft} onChange={onChange} />
      </div>
      <ChoiceChips
        title="Categoría"
        titleVisible
        options={categoryNames(ledger, draft.kind).map((name): Option => [name, name])}
        value={draft.category}
        onChange={(category) => onChange({ category })}
      />
    </>
  );
}

function TransferFields({ draft, accounts, onChange }: FieldsProps) {
  const { source, sources, destination, destinations } = accounts;
  const exchange = accounts.isExchange && source && destination ? { from: source.currency, to: destination.currency } : null;
  return (
    <>
      <div className={layout.fields}>
        <SelectField
          label="Sale de"
          value={source?.id ?? ''}
          options={toOptions(sources)}
          onChange={(accountId) => onChange({ accountId })}
        />
        <SelectField
          label="Entra a"
          value={destination?.id ?? ''}
          options={toOptions(destinations)}
          onChange={(otherAccountId) => onChange({ otherAccountId })}
        />
        {exchange && (
          <AmountField
            label={`Cuántos ${currencyName(exchange.to).many} entraron`}
            value={draft.receivedAmount}
            onChange={(receivedAmount) => onChange({ receivedAmount })}
            currency={exchange.to}
          />
        )}
        <DateField draft={draft} onChange={onChange} />
      </div>
      {exchange && (
        <ExchangeNote
          sent={{ amount: draft.amount ?? 0, currency: exchange.from }}
          received={{ amount: draft.receivedAmount ?? 0, currency: exchange.to }}
          date={draft.date}
        />
      )}
    </>
  );
}

export function AddTransactionScreen() {
  const { ledger, engine, today } = useLedger();
  const [params] = useSearchParams();
  const goBack = useGoBack('/');
  const [draft, setDraft] = useState(() => initialDraft(ledger, today, params));
  const change = (changes: Partial<NewTransaction>) => setDraft((current) => ({ ...current, ...changes }));
  const accounts = resolveAccounts(ledger, draft);
  const { source, isExchange } = accounts;
  const Fields = draft.kind === 'ownTransfer' ? TransferFields : ExpenseOrIncomeFields;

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
          label={isExchange ? 'Cuánto salió' : 'Monto'}
          value={draft.amount}
          onChange={(amount) => change({ amount })}
          {...(source ? { currency: source.currency } : {})}
        />
        <Fields draft={draft} accounts={accounts} onChange={change} />
        <div className={layout.footer}>
          <Button type="submit" disabled={!toCommand(ledger, draft)}>
            {isExchange ? 'Guardar cambio' : SAVE_LABELS[draft.kind]}
          </Button>
        </div>
      </form>
    </Screen>
  );
}
