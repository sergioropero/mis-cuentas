import { useState } from 'react';
import { bogotaNow } from '../../data/clock';
import { useSync } from '../../data/LedgerProvider';
import { sampleLedger } from '../../data/sampleLedger';
import { Button } from '../../ui/Button';
import layout from '../../ui/layout.module.css';
import { WalletCard } from '../../ui/WalletCard';
import wallet from '../../ui/WalletCard.module.css';
import { ConnectionForm } from './ConnectionForm';
import css from './WelcomeScreen.module.css';

const DECORATIVE_COLORS = ['mustard', 'purple', 'lime', 'blue'];

export function WelcomeScreen() {
  const { engine } = useSync();
  const [isConnecting, setConnecting] = useState(false);
  return (
    <main className={`${layout.screen} ${layout.withoutTabs} ${css.screen}`}>
      <ul className={`${wallet.stack} ${wallet.shortStack}`} aria-hidden>
        {DECORATIVE_COLORS.map((color) => (
          <li key={color}>
            <WalletCard short color={color} />
          </li>
        ))}
      </ul>
      <div className={css.intro}>
        <h1>Tus cuentas en un solo lugar</h1>
        <p>La app lee los avisos de tus bancos y calcula cuánto te queda. Nunca pide tus claves bancarias.</p>
      </div>
      {isConnecting ? (
        <ConnectionForm />
      ) : (
        <div className={layout.fields}>
          <Button onClick={() => setConnecting(true)}>Conectar mi hoja</Button>
          <Button variant="secondary" onClick={() => engine.showSample(sampleLedger(bogotaNow()))}>
            Ver con datos de ejemplo
          </Button>
        </div>
      )}
    </main>
  );
}
