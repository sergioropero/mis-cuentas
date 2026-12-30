import { useState } from 'react';
import { useLedger } from '../../data/LedgerProvider';
import { dayOf } from '../../domain/dates';
import type { Account, AccountKind } from '../../domain/types';
import { paths } from '../../paths';
import { Amount } from '../../ui/Amount';
import { Button } from '../../ui/Button';
import { ChoiceChips, type Option } from '../../ui/ChoiceChips';
import { ToggleField } from '../../ui/fields';
import { formatDay } from '../../ui/format';
import { Header } from '../../ui/Header';
import layout from '../../ui/layout.module.css';
import { Screen } from '../../ui/Screen';
import text from '../../ui/text.module.css';
import { useGoBack } from '../../ui/useGoBack';
import { WalletCard } from '../../ui/WalletCard';
import { AccountFields, type AccountFieldsProps } from './AccountFields';
import {
  type AccountDraft,
  createAccountCommands,
  DEFAULT_COLOR,
  draftError,
  INVESTMENT_COLOR,
  initialDraft,
  isDraftComplete,
  returnAccountFor,
  saveAccountCommand,
} from './accountDraft';
import { KIND_LABELS } from './accountKinds';
import { ColorPicker } from './ColorPicker';
import { WithAccount } from './WithAccount';

const KIND_OPTIONS: Option<AccountKind>[] = [
  ['bank', 'Cuenta'],
  ['card', 'Tarjeta de crédito'],
  ['investment', 'Inversión'],
  ['cash', 'Efectivo'],
];

function explanation({ kind, maturityDate }: AccountDraft, isNew: boolean, today: string): string {
  if (kind === 'bank') return 'La llave sirve para reconocer transferencias entre tus cuentas. Si tienes varias, sepáralas con comas.';
  if (kind === 'card')
    return 'Los pagos a esta tarjeta no cuentan como gasto: la compra ya contó. Si tu banco no cobra cuota de manejo cuando haces cierta cantidad de compras, escríbela en la meta.';
  if (kind === 'cash') return 'No hace falta anotar cada gasto. La app te pedirá contarlo cada cierto tiempo.';
  if (isNew && maturityDate <= dayOf(today)) return 'La fecha ya pasó: la app te preguntará cuánto entró.';
  return 'No suma a lo que te queda, porque aún no puedes gastarla. Aparece en el calendario y la app te pregunta cuánto entró cuando venza.';
}

function Preview({ draft, isNew }: { draft: AccountDraft; isNew: boolean }) {
  return (
    <div aria-hidden>
      <WalletCard
        short
        color={draft.color}
        title={draft.name || 'Tu cuenta'}
        value={isNew && <Amount value={draft.openingAmount ?? 0} currency={draft.currency} />}
        footer={KIND_LABELS[draft.kind]}
        note={draft.kind === 'investment' && draft.maturityDate && `Vence el ${formatDay(draft.maturityDate)}`}
      />
    </div>
  );
}

function MoveMoneyToggle({ draft, context, onChange }: AccountFieldsProps) {
  const source = returnAccountFor(draft, context)?.name ?? 'tu cuenta';
  return (
    <ToggleField
      label={`La plata sale hoy de ${source}`}
      value={draft.movesMoneyToday}
      onChange={(movesMoneyToday) => onChange({ movesMoneyToday })}
    />
  );
}

function ArchiveButton({ archived, disabled, onChange }: { archived: boolean; disabled: boolean; onChange: (archived: boolean) => void }) {
  return (
    <Button variant="secondary" disabled={disabled} onClick={() => onChange(!archived)}>
      {archived ? 'Volver a usarla' : 'Archivar'}
    </Button>
  );
}

function AccountForm({ account }: { account?: Account }) {
  const { ledger, today, engine } = useLedger();
  const goBack = useGoBack(account ? paths.account(account.id) : paths.accounts);
  const context = { ledger, account };
  const [draft, setDraft] = useState(() => initialDraft(context, today));
  const change = (changes: Partial<AccountDraft>) => setDraft((current) => ({ ...current, ...changes }));
  const changeKind = (kind: AccountKind) =>
    change({ kind, ...(kind === 'investment' && draft.color === DEFAULT_COLOR ? { color: INVESTMENT_COLOR } : {}) });

  const error = draftError(draft, context);
  const canSave = !error && isDraftComplete(draft, context);
  const save = (archived?: boolean) => {
    const commands = account ? [saveAccountCommand(draft, context, archived)] : createAccountCommands(draft, context);
    commands.forEach((command) => engine.run(command));
    goBack();
  };
  return (
    <Screen withTabs={false}>
      <Header title={account ? 'Editar cuenta' : 'Nueva cuenta'} closeTo={account ? paths.account(account.id) : paths.accounts} />
      <Preview draft={draft} isNew={!account} />
      <ColorPicker value={draft.color} onChange={(color) => change({ color })} />
      {!account && <ChoiceChips title="Tipo" options={KIND_OPTIONS} value={draft.kind} onChange={changeKind} />}
      <AccountFields draft={draft} context={context} onChange={change} />
      {!account && draft.kind === 'investment' && <MoveMoneyToggle draft={draft} context={context} onChange={change} />}
      <p className={text.note}>{explanation(draft, !account, today)}</p>
      {error && (
        <p className={text.error} role="alert">
          {error}
        </p>
      )}
      <div className={layout.footer}>
        <Button disabled={!canSave} onClick={() => save()}>
          {account ? 'Guardar cambios' : 'Crear cuenta'}
        </Button>
        {account && <ArchiveButton archived={account.archived} disabled={!canSave} onChange={save} />}
      </div>
    </Screen>
  );
}

export const NewAccountScreen = () => <AccountForm />;
export const EditAccountScreen = () => <WithAccount>{(account) => <AccountForm key={account.id} account={account} />}</WithAccount>;
