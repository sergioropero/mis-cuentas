import type { AccountKind, GoalPeriod, InterestPayout } from '../../domain/types';
import { AmountField } from '../../ui/AmountField';
import type { Option } from '../../ui/ChoiceChips';
import { SelectField, TextField } from '../../ui/fields';
import layout from '../../ui/layout.module.css';
import { type AccountDraft, type DraftContext, returnAccountFor, returnAccounts } from './accountDraft';

export interface AccountFieldsProps {
  draft: AccountDraft;
  context: DraftContext;
  onChange: (changes: Partial<AccountDraft>) => void;
}

const CURRENCIES: Option[] = [
  ['COP', 'Pesos'],
  ['USD', 'Dólares'],
  ['EUR', 'Euros'],
];
const PAYOUTS: Option<InterestPayout>[] = [
  ['atMaturity', 'Todos al final'],
  ['monthly', 'Cada mes'],
];
const GOAL_PERIODS: Option<GoalPeriod>[] = [
  ['calendarMonth', 'Por mes'],
  ['billingCycle', 'Por corte'],
];
const OPENING_LABELS: Record<AccountKind, string> = {
  bank: 'Saldo de hoy',
  cash: 'Saldo de hoy',
  card: 'Deuda de hoy',
  investment: 'Cuánto invertiste',
};

function InvestmentFields({ draft, context, onChange }: AccountFieldsProps) {
  const isMonthly = draft.interestPayout === 'monthly';
  const accounts = returnAccounts(context, draft.currency).map((account): Option => [account.id, account.name]);
  return (
    <>
      <TextField label="Vence" type="date" value={draft.maturityDate} onChange={(maturityDate) => onChange({ maturityDate })} />
      <SelectField
        label="Intereses"
        value={draft.interestPayout}
        options={PAYOUTS}
        onChange={(payout) => onChange({ interestPayout: payout as InterestPayout })}
      />
      <AmountField
        label={isMonthly ? 'Intereses de cada mes' : 'Intereses esperados'}
        value={draft.expectedInterest}
        onChange={(expectedInterest) => onChange({ expectedInterest })}
      />
      <SelectField
        label="Vuelve a"
        value={returnAccountFor(draft, context)?.id ?? ''}
        options={accounts}
        onChange={(returnAccountId) => onChange({ returnAccountId })}
      />
    </>
  );
}

function CutoffField({ draft, onChange }: AccountFieldsProps) {
  return (
    <TextField
      label="Día de corte"
      inputMode="numeric"
      value={draft.cutoffDay}
      onChange={(day) => onChange({ cutoffDay: day.replace(/\D/g, '').slice(0, 2) })}
      placeholder="Opcional"
    />
  );
}

/** Some banks do not charge the card fee when enough purchases are made. */
function PurchaseGoalFields({ draft, onChange }: AccountFieldsProps) {
  return (
    <>
      <TextField
        label="Meta de compras"
        inputMode="numeric"
        value={draft.purchaseGoal}
        onChange={(goal) => onChange({ purchaseGoal: goal.replace(/\D/g, '').slice(0, 2) })}
        placeholder="Opcional"
      />
      {draft.purchaseGoal && (
        <SelectField
          label="Se cuentan"
          value={draft.goalPeriod}
          options={GOAL_PERIODS}
          onChange={(period) => onChange({ goalPeriod: period as GoalPeriod })}
        />
      )}
    </>
  );
}

function KeysField({ draft, onChange }: AccountFieldsProps) {
  return (
    <TextField
      label="Tu llave"
      value={draft.keys}
      onChange={(keys) => onChange({ keys })}
      placeholder="Opcional"
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
    />
  );
}

export function AccountFields(props: AccountFieldsProps) {
  const { draft, context, onChange } = props;
  const { kind } = draft;
  const isNew = !context.account;
  return (
    <div className={layout.fields}>
      <TextField
        label="Nombre"
        value={draft.name}
        onChange={(name) => onChange({ name })}
        maxLength={40}
        placeholder={kind === 'investment' ? 'Inversión Virtual' : 'Ahorro viaje'}
        autoComplete="off"
      />
      {isNew && (
        <AmountField
          label={OPENING_LABELS[kind]}
          value={draft.openingAmount}
          currency={draft.currency}
          onChange={(openingAmount) => onChange({ openingAmount })}
        />
      )}
      {isNew && (kind === 'bank' || kind === 'card') && (
        <SelectField label="Moneda" value={draft.currency} options={CURRENCIES} onChange={(currency) => onChange({ currency })} />
      )}
      {kind === 'investment' && <InvestmentFields {...props} />}
      {kind === 'card' && <CutoffField {...props} />}
      {kind === 'card' && <PurchaseGoalFields {...props} />}
      {kind === 'bank' && <KeysField {...props} />}
    </div>
  );
}
