import { useState } from 'react';
import { bogotaNow } from '../../data/clock';
import { newId } from '../../data/commands';
import { useLedger } from '../../data/LedgerProvider';
import type { LoanStatus } from '../../domain/loans';
import { LOCAL_CURRENCY } from '../../domain/money';
import { isSamePerson } from '../../domain/names';
import { byNewest, isIncome } from '../../domain/transactions';
import type { Ledger, Loan, Transaction } from '../../domain/types';
import { paths } from '../../paths';
import { Amount } from '../../ui/Amount';
import { BigAmountField } from '../../ui/AmountField';
import { Button } from '../../ui/Button';
import type { Option } from '../../ui/ChoiceChips';
import { SelectField } from '../../ui/fields';
import { formatDay } from '../../ui/format';
import { Header } from '../../ui/Header';
import layout from '../../ui/layout.module.css';
import { QuestionCard } from '../../ui/QuestionCard';
import { Screen } from '../../ui/Screen';
import { Section } from '../../ui/Section';
import text from '../../ui/text.module.css';
import { useGoBack } from '../../ui/useGoBack';
import { WithLoan } from './WithLoan';

const CASH_ACCOUNT_ID = 'Efectivo';
const MAX_MATCHES = 3;
const UNREVIEWED_INCOME = 'Otros ingresos';

/** Money that already arrived and may be the repayment; from the same person first. A salary never is. */
function possibleRepayments({ person, date }: Loan, ledger: Ledger): Transaction[] {
  const isFromThem = (transaction: Transaction) => isSamePerson(person, transaction.counterparty);
  return ledger.transactions
    .filter((transaction) => isIncome(transaction) && transaction.currency === LOCAL_CURRENCY && transaction.date >= date)
    .filter((transaction) => transaction.category === UNREVIEWED_INCOME || isFromThem(transaction))
    .sort((a, b) => Number(isFromThem(b)) - Number(isFromThem(a)) || byNewest(a, b))
    .slice(0, MAX_MATCHES);
}

function RepaymentForm({ status: { loan, pending } }: { status: LoanStatus }) {
  const { ledger, engine } = useLedger();
  const goBack = useGoBack(paths.loan(loan.id));
  const [amount, setAmount] = useState<number | null>(null);
  const [accountId, setAccountId] = useState(CASH_ACCOUNT_ID);
  const accounts = ledger.accounts
    .filter(({ kind, archived, currency }) => (kind === 'bank' || kind === 'cash') && !archived && currency === LOCAL_CURRENCY)
    .map(({ id, name }): Option => [id, name]);
  const matches = possibleRepayments(loan, ledger);

  const mark = (transaction: Transaction) => {
    engine.run({ action: 'markAsRepayment', id: transaction.id, loanId: loan.id });
    goBack();
  };
  const save = () => {
    if (!amount) return;
    engine.run({
      action: 'addTransaction',
      id: newId('manual'),
      type: 'loanRepayment',
      loanId: loan.id,
      accountId,
      amount,
      date: bogotaNow(),
      counterparty: loan.person,
      category: '',
      note: '',
    });
    goBack();
  };
  return (
    <Screen withTabs={false}>
      <Header title={`Pago de ${loan.person}`} closeTo={paths.loan(loan.id)} />
      <div>
        <p>Te pagó</p>
        <BigAmountField label="Cuánto te pagó" value={amount} onChange={setAmount} />
        <p className={text.note}>
          Te debe <Amount value={pending} />
        </p>
      </div>
      <div className={layout.fields}>
        <SelectField label="Entró a" value={accountId} options={accounts} onChange={setAccountId} />
      </div>
      {accountId !== CASH_ACCOUNT_ID && (
        <p className={text.note}>Si tu banco avisa lo que entra, no lo escribas: espera el aviso y elígelo aquí abajo.</p>
      )}
      {matches.length > 0 && (
        <Section title="¿Fue uno de estos?" className={layout.fields ?? ''}>
          {matches.map((transaction) => (
            <QuestionCard
              key={transaction.id}
              title={transaction.counterparty}
              note={
                <>
                  <Amount value={transaction.amount} />, el {formatDay(transaction.date)}
                </>
              }
              actions={[{ label: 'Sí, es este', onClick: () => mark(transaction) }]}
            />
          ))}
        </Section>
      )}
      <div className={layout.footer}>
        <Button disabled={!amount} onClick={save}>
          Guardar pago
        </Button>
      </div>
    </Screen>
  );
}

export const RepayLoanScreen = () => <WithLoan>{(status) => <RepaymentForm status={status} />}</WithLoan>;
