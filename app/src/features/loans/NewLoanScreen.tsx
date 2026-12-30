import { useState } from 'react';
import type { Command } from '../../data/commands';
import { newId } from '../../data/commands';
import { useLedger } from '../../data/LedgerProvider';
import { dayOf } from '../../domain/dates';
import { LOCAL_CURRENCY } from '../../domain/money';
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
import { momentOf } from '../transactions/newTransaction';

const NO_ACCOUNT: Option = ['', 'Ninguna, solo anotarlo'];
const CASH_ACCOUNT_ID = 'Efectivo';

interface LoanDraft {
  person: string;
  amount: number;
  date: string;
  accountId: string;
}

/** Money that leaves an account is a transaction first, and then it becomes the loan. */
function loanCommands({ person, amount, date, accountId }: LoanDraft): Command[] {
  const loan = { action: 'saveLoan', id: newId('loan'), person, amount, date } as const;
  if (!accountId) return [{ ...loan, transactionId: '' }];
  const transactionId = newId('manual');
  return [
    { action: 'addTransaction', id: transactionId, type: 'sent', accountId, amount, date, counterparty: person, category: '', note: '' },
    { ...loan, transactionId },
  ];
}

export function NewLoanScreen() {
  const { ledger, engine, today } = useLedger();
  const goBack = useGoBack(paths.loans);
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState<number | null>(null);
  const [day, setDay] = useState(dayOf(today));
  const [accountId, setAccountId] = useState(CASH_ACCOUNT_ID);
  const accounts = ledger.accounts
    .filter(({ kind, archived, currency }) => (kind === 'bank' || kind === 'cash') && !archived && currency === LOCAL_CURRENCY)
    .map(({ id, name }): Option => [id, name]);
  const isComplete = person.trim() !== '' && !!amount && day !== '';
  const save = () => {
    if (!amount) return;
    for (const command of loanCommands({ person: person.trim(), amount, date: momentOf(day), accountId })) engine.run(command);
    goBack();
  };
  return (
    <Screen withTabs={false}>
      <Header title="Nuevo préstamo" closeTo={paths.loans} />
      <BigAmountField label="Cuánto prestaste" value={amount} onChange={setAmount} />
      <div className={layout.fields}>
        <TextField label="A quién" value={person} onChange={setPerson} maxLength={60} placeholder="Laura" autoComplete="off" />
        <SelectField label="Salió de" value={accountId} options={[...accounts, NO_ACCOUNT]} onChange={setAccountId} />
        <TextField label="Fecha" type="date" value={day} onChange={setDay} max={dayOf(today)} />
      </div>
      <p className={text.note}>
        {accountId
          ? 'Baja el saldo de esa cuenta y no cuenta como gasto. Si fue una transferencia que el banco ya avisó, márcala mejor desde Movimientos.'
          : 'Queda como recordatorio, sin tocar ningún saldo.'}
      </p>
      <div className={layout.footer}>
        <Button disabled={!isComplete} onClick={save}>
          Guardar préstamo
        </Button>
      </div>
    </Screen>
  );
}
