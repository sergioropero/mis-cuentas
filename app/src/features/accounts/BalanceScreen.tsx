import { useState } from 'react';
import { Link } from 'react-router-dom';
import { bogotaNow } from '../../data/clock';
import { newId } from '../../data/commands';
import { useLedger } from '../../data/LedgerProvider';
import { accountBalance } from '../../domain/balances';
import { cardStatus } from '../../domain/cards';
import { roundToCents } from '../../domain/money';
import type { Account } from '../../domain/types';
import { paths } from '../../paths';
import { Amount } from '../../ui/Amount';
import { BigAmountField } from '../../ui/AmountField';
import { Button } from '../../ui/Button';
import { Header } from '../../ui/Header';
import layout from '../../ui/layout.module.css';
import { Screen } from '../../ui/Screen';
import text from '../../ui/text.module.css';
import { useGoBack } from '../../ui/useGoBack';
import { postponeCashCount } from './cashCountReminder';
import { WithAccount } from './WithAccount';

interface BalanceWording {
  title: string;
  question: string;
  field: string;
  expected: string;
  save: string;
  /** What happens with money that no transaction explains. */
  missing: string;
  extra: string;
}

function wordingFor({ kind, name }: Account): BalanceWording {
  if (kind === 'cash') {
    return {
      title: 'Cuenta tu efectivo',
      question: 'Tienes en billetes',
      field: 'Efectivo que tienes',
      expected: 'deberías tener',
      save: 'Guardar conteo',
      missing: 'Se suman a tus gastos como “Efectivo sin detalle”.',
      extra: 'Quedan como un ajuste, no como un ingreso. ¿Te faltó marcar una transferencia que te devolvieron en billetes?',
    };
  }
  if (kind === 'card')
    return {
      title: `¿Cuánto debes en ${name}?`,
      question: 'Debes hoy',
      field: 'Deuda de hoy',
      expected: 'deberías',
      save: 'Guardar deuda',
      missing: '',
      extra: '',
    };
  return {
    title: `¿Cuánto hay en ${name}?`,
    question: 'Saldo en la app del banco',
    field: 'Saldo de hoy',
    expected: 'deberías tener',
    save: 'Guardar saldo',
    missing: 'Algún pago no se avisó. Queda como ajuste, no como gasto.',
    extra: 'Alguna entrada no se avisó. Queda como ajuste, no como ingreso.',
  };
}

function Difference({ account, amount, wording }: { account: Account; amount: number; wording: BalanceWording }) {
  const isMissing = amount < 0;
  return (
    <section className={layout.panel}>
      <div className={layout.line}>
        <strong>{isMissing ? 'Faltan' : 'Sobran'}</strong>
        <strong className={isMissing ? text.warning : ''}>
          <Amount value={Math.abs(amount)} currency={account.currency} />
        </strong>
      </div>
      <p className={text.note}>{isMissing ? wording.missing : wording.extra}</p>
      {isMissing && (
        <Link className={text.link} to={paths.addTo(account.id)}>
          Anotar en qué los gasté
        </Link>
      )}
    </section>
  );
}

/** Adjusts a balance, counts the cash or writes what is owed in a card. */
function BalanceForm({ account }: { account: Account }) {
  const { ledger, today, engine } = useLedger();
  const goBack = useGoBack(paths.accounts);
  const [amount, setAmount] = useState<number | null>(null);
  const wording = wordingFor(account);
  const isCard = account.kind === 'card';
  const expected = isCard ? cardStatus(account, ledger, today).debt : (accountBalance(account, ledger)?.amount ?? null);
  const difference = amount === null || expected === null ? 0 : roundToCents(amount - expected);

  const save = () => {
    if (amount === null) return;
    engine.run({ action: 'saveBalance', id: newId('balance'), accountId: account.id, date: bogotaNow(), amount });
    goBack();
  };
  const postpone = () => {
    postponeCashCount(today);
    goBack();
  };
  return (
    <Screen withTabs={false}>
      <Header title={wording.title} closeTo={paths.account(account.id)} />
      <div>
        <p>{wording.question}</p>
        <BigAmountField label={wording.field} value={amount} onChange={setAmount} currency={account.currency} />
        <p className={text.note}>
          {expected === null ? (
            'Desde aquí, la app sumará y restará cada movimiento.'
          ) : (
            <>
              Según tus movimientos {wording.expected} <Amount value={expected} currency={account.currency} />
            </>
          )}
        </p>
      </div>
      {difference !== 0 && !isCard && <Difference account={account} amount={difference} wording={wording} />}
      <div className={layout.footer}>
        {account.kind === 'cash' && expected !== null && (
          <Button variant="secondary" onClick={postpone}>
            Recordarme mañana
          </Button>
        )}
        <Button disabled={amount === null} onClick={save}>
          {wording.save}
        </Button>
      </div>
    </Screen>
  );
}

export const BalanceScreen = () => <WithAccount>{(account) => <BalanceForm key={account.id} account={account} />}</WithAccount>;
