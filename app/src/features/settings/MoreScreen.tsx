import { useLedger } from '../../data/LedgerProvider';
import { paths } from '../../paths';
import { Header } from '../../ui/Header';
import { Row } from '../../ui/Row';
import { Screen } from '../../ui/Screen';
import text from '../../ui/text.module.css';

export function MoreScreen() {
  const { ledger } = useLedger();
  const cash = ledger.accounts.find((account) => account.kind === 'cash' && !account.archived);
  return (
    <Screen>
      <Header title="Más" />
      <div>
        {cash && (
          <Row icon="cash" title="Contar efectivo" detail="Compara tus billetes con lo calculado" to={paths.writeBalance(cash.id)} />
        )}
        <Row icon="settings" title="Ajustes" detail="Tema, conexión y dólar" to={paths.settings} />
      </div>
      <p className={text.note}>Presupuestos, suscripciones, préstamos y avisos por revisar llegan en la próxima parte.</p>
    </Screen>
  );
}
