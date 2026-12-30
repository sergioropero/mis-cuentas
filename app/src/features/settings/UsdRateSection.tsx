import { useState } from 'react';
import { useLedger } from '../../data/LedgerProvider';
import { AmountField } from '../../ui/AmountField';
import { Button } from '../../ui/Button';
import layout from '../../ui/layout.module.css';
import { Section } from '../../ui/Section';
import text from '../../ui/text.module.css';

export function UsdRateSection() {
  const { ledger, engine } = useLedger();
  const savedRate = ledger.settings.usdRate;
  const [rate, setRate] = useState(savedRate || null);
  const value = rate ?? 0;
  return (
    <Section title="Dólar" className={layout.fields ?? ''}>
      <AmountField label="Un dólar vale" value={rate} onChange={setRate} />
      <p className={text.note}>Con esta tasa se estiman las compras en dólares.</p>
      {value !== savedRate && <Button onClick={() => engine.run({ action: 'saveSetting', name: 'usdRate', value })}>Guardar tasa</Button>}
    </Section>
  );
}
