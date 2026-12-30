import { useLedger } from '../../data/LedgerProvider';
import { hasNamedCounterparty, isLoanRelated, isOutgoing } from '../../domain/transactions';
import type { Transaction, TransactionType } from '../../domain/types';
import { Amount } from '../../ui/Amount';
import { AmountField } from '../../ui/AmountField';
import { ChoiceChips, type Option } from '../../ui/ChoiceChips';
import { SelectField, TextField, ToggleField } from '../../ui/fields';
import { formatDay, formatMoney } from '../../ui/format';
import layout from '../../ui/layout.module.css';
import text from '../../ui/text.module.css';
import { accountOptions, type Classification, needsAccount, repayableLoans, typeOptions } from './classification';

interface FieldsProps {
  transaction: Transaction;
  value: Classification;
  onChange: (changes: Partial<Classification>) => void;
}

/** Adds an empty option while nothing is chosen. */
const withPlaceholder = (options: Option[], isChosen: boolean, placeholder: string): Option[] =>
  isChosen ? options : [['', placeholder], ...options];

function accountLabel(type: TransactionType, outgoing: boolean): string {
  if (type === 'cardPayment') return 'Tarjeta';
  return outgoing ? 'Pasó a' : 'Vino de';
}

function OtherAccountField({ transaction, value, onChange }: FieldsProps) {
  const { ledger } = useLedger();
  const options = accountOptions(transaction, value.type, ledger.accounts).map((account): Option => [account.id, account.name]);
  const isChosen = options.some(([id]) => id === value.otherAccountId);
  return (
    <SelectField
      label={accountLabel(value.type, isOutgoing(transaction))}
      value={isChosen ? value.otherAccountId : ''}
      options={withPlaceholder(options, isChosen, 'Elige una cuenta')}
      onChange={(otherAccountId) => onChange({ otherAccountId })}
    />
  );
}

function CategoryField({ value, onChange }: FieldsProps) {
  const { ledger } = useLedger();
  const names = [...ledger.categories].sort((a, b) => a.order - b.order).map((category) => category.name);
  const allNames = value.category && !names.includes(value.category) ? [value.category, ...names] : names;
  const options = allNames.map((name): Option => [name, name]);
  return (
    <SelectField
      label="Categoría"
      value={value.category}
      options={withPlaceholder(options, value.category !== '', 'Elige una')}
      onChange={(category) => onChange({ category })}
    />
  );
}

function RememberFields({ transaction, value, onChange }: FieldsProps) {
  const { ledger } = useLedger();
  const similar = ledger.transactions.filter(
    (candidate) => candidate.key === transaction.key && isOutgoing(candidate) === isOutgoing(transaction),
  ).length;
  return (
    <section className={layout.panel}>
      <ToggleField
        label={`Usar siempre para ${transaction.counterparty}`}
        value={value.remember}
        onChange={(remember) => onChange({ remember })}
      />
      {value.remember && (
        <>
          <TextField
            label="Nombre propio"
            value={value.alias}
            onChange={(alias) => onChange({ alias })}
            maxLength={60}
            placeholder="Opcional"
          />
          <p className={text.note}>
            Cambia {similar === 1 ? 'este movimiento' : `estos ${similar} movimientos`} y los que lleguen después.
          </p>
        </>
      )}
    </section>
  );
}

function PersonField({ value, onChange, label }: Pick<FieldsProps, 'value' | 'onChange'> & { label: string }) {
  return <TextField label={label} value={value.person} onChange={(person) => onChange({ person })} maxLength={60} autoComplete="off" />;
}

function CashExchangeFields({ transaction, value, onChange }: FieldsProps) {
  const missing = transaction.amount - (value.received ?? 0);
  return (
    <>
      <div className={layout.fields}>
        <AmountField label="Te dio en billetes" value={value.received} onChange={(received) => onChange({ received })} />
        {missing > 0 && <PersonField label="Quién te debe el resto" value={value} onChange={onChange} />}
      </div>
      {missing < 0 && <p className={text.error}>No puede ser más de lo que transferiste.</p>}
      {missing > 0 && (
        <p className={text.note}>
          Quedan <Amount value={missing} /> por cobrar, en Préstamos.
        </p>
      )}
      {missing === 0 && <p className={text.note}>La plata pasa a Efectivo. No es un gasto.</p>}
    </>
  );
}

function RepaymentField({ transaction, value, onChange }: FieldsProps) {
  const { ledger } = useLedger();
  const loans = repayableLoans(transaction, ledger).map(
    ({ loan }): Option => [loan.id, `${loan.person}, ${formatMoney(loan.amount)} del ${formatDay(loan.date)}`],
  );
  return (
    <>
      <div className={layout.fields}>
        <SelectField label="Préstamo" value={value.loanId} options={loans} onChange={(loanId) => onChange({ loanId })} />
      </div>
      <p className={text.note}>Baja lo que te deben y no cuenta como ingreso.</p>
    </>
  );
}

/** What each kind of loan movement needs to know. */
function LoanFields(props: FieldsProps) {
  if (props.value.type === 'cashExchange') return <CashExchangeFields {...props} />;
  if (props.value.type === 'loanRepayment') return <RepaymentField {...props} />;
  return (
    <>
      <div className={layout.fields}>
        <PersonField label="A quién" value={props.value} onChange={props.onChange} />
      </div>
      <p className={text.note}>No cuenta como gasto. Queda por cobrar en Préstamos.</p>
    </>
  );
}

function UsualFields(props: FieldsProps) {
  const { transaction, value, onChange } = props;
  const asksAccount = needsAccount(value.type);
  return (
    <>
      <div className={layout.fields}>
        {asksAccount ? <OtherAccountField {...props} /> : <CategoryField {...props} />}
        <TextField label="Nota" value={value.note} onChange={(note) => onChange({ note })} maxLength={200} placeholder="Opcional" />
      </div>
      {value.type === 'ownTransfer' && isOutgoing(transaction) && (
        <p className={text.note}>Si te devolvieron la plata en billetes, elige “Cambio por efectivo”.</p>
      )}
      {!asksAccount && hasNamedCounterparty(transaction) && <RememberFields {...props} />}
    </>
  );
}

export function ClassificationFields(props: FieldsProps) {
  const { transaction, value, onChange } = props;
  const { ledger } = useLedger();
  return (
    <>
      <ChoiceChips
        title="¿Qué fue?"
        titleVisible
        wraps
        options={typeOptions(transaction, ledger)}
        value={value.type}
        onChange={(type) => onChange({ type })}
      />
      {isLoanRelated(value.type) ? <LoanFields {...props} /> : <UsualFields {...props} />}
    </>
  );
}
