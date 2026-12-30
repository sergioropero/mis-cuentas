import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { bogotaNow } from '../../data/clock';
import { newId } from '../../data/commands';
import { useLedger } from '../../data/LedgerProvider';
import { accountBalance } from '../../domain/balances';
import type { Account } from '../../domain/types';
import { paths } from '../../paths';
import { Amount } from '../../ui/Amount';
import { BigAmountField } from '../../ui/AmountField';
import { Button, ButtonLink } from '../../ui/Button';
import { Header } from '../../ui/Header';
import layout from '../../ui/layout.module.css';
import { Screen } from '../../ui/Screen';
import text from '../../ui/text.module.css';
import { WithAccount } from './WithAccount';

function Earnings({ amount, currency }: { amount: number; currency: string }) {
  const isLoss = amount < 0;
  return (
    <section className={layout.panel}>
      <div className={layout.line}>
        <strong>{isLoss ? 'Recibiste menos' : 'Rendimientos'}</strong>
        <strong>
          <Amount value={Math.abs(amount)} currency={currency} />
        </strong>
      </div>
      <p className={text.note}>
        {isLoss
          ? 'Revisa el valor: es menor que lo que invertiste.'
          : 'Solo esto cuenta como ingreso. El capital vuelve a tu cuenta y la inversión se archiva.'}
      </p>
    </section>
  );
}

function CloseInvestmentForm({ account }: { account: Account }) {
  const { ledger, engine } = useLedger();
  const navigate = useNavigate();
  const [received, setReceived] = useState<number | null>(null);
  const capital = accountBalance(account, ledger)?.amount ?? 0;
  const destination = ledger.accounts.find((candidate) => candidate.id === account.returnAccountId)?.name ?? account.returnAccountId;
  const save = () => {
    if (!received) return;
    engine.run({ action: 'closeInvestment', id: newId('manual'), accountId: account.id, date: bogotaNow(), capital, received });
    navigate(paths.accounts, { replace: true });
  };
  return (
    <Screen withTabs={false}>
      <Header title={`Terminó ${account.name}`} closeTo={paths.account(account.id)} />
      <div>
        <p>Entró a {destination}</p>
        <BigAmountField label={`Dinero que entró a ${destination}`} value={received} onChange={setReceived} currency={account.currency} />
        <p className={text.note}>
          Suma el capital y los intereses. Habías invertido <Amount value={capital} currency={account.currency} />
        </p>
      </div>
      {received ? <Earnings amount={received - capital} currency={account.currency} /> : null}
      {capital <= 0 && <p className={text.error}>Escribe primero cuánto invertiste, en Ajustar saldo.</p>}
      <div className={layout.footer}>
        {capital <= 0 ? (
          <ButtonLink to={paths.writeBalance(account.id)}>Escribir lo invertido</ButtonLink>
        ) : (
          <Button disabled={!received} onClick={save}>
            Guardar y archivar
          </Button>
        )}
      </div>
    </Screen>
  );
}

export const CloseInvestmentScreen = () => (
  <WithAccount>{(account) => <CloseInvestmentForm key={account.id} account={account} />}</WithAccount>
);
