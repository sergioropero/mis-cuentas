import { useState } from 'react';
import { useLedger } from '../../data/LedgerProvider';
import type { CardStatus } from '../../domain/cards';
import type { Statement } from '../../domain/types';
import { AmountField } from '../../ui/AmountField';
import { Button } from '../../ui/Button';
import { TextField } from '../../ui/fields';
import { formatDay } from '../../ui/format';
import layout from '../../ui/layout.module.css';
import { Section } from '../../ui/Section';
import text from '../../ui/text.module.css';

/** Some banks send the statement as a protected PDF, so the owner copies its figures. */
function StatementForm({ statement }: { statement: Statement }) {
  const { engine } = useLedger();
  const [total, setTotal] = useState(statement.total === null ? null : Math.round(statement.total));
  const [cutoffDate, setCutoffDate] = useState(statement.cutoffDate);
  const [dueDate, setDueDate] = useState(statement.dueDate);
  const save = () => {
    if (total !== null) engine.run({ action: 'updateStatement', id: statement.id, total, dueDate, cutoffDate });
  };
  return (
    <Section title="Datos del extracto" className={layout.fields ?? ''}>
      <p className={text.note}>Llegó el {formatDay(statement.receivedOn)}. Cópialos del PDF.</p>
      <AmountField label="Pago total" value={total} onChange={setTotal} />
      <TextField label="Fecha de corte" type="date" value={cutoffDate} onChange={setCutoffDate} />
      <TextField label="Fecha límite" type="date" value={dueDate} onChange={setDueDate} />
      <Button disabled={total === null || !dueDate || !cutoffDate} onClick={save}>
        Guardar extracto
      </Button>
    </Section>
  );
}

export function StatementPanel({ statement, status }: { statement: Statement; status: CardStatus['status'] }) {
  const { engine } = useLedger();
  if (status === 'missingData') return <StatementForm statement={statement} />;
  const markPaid = (paid: boolean) => engine.run({ action: 'updateStatement', id: statement.id, paid });
  return (
    <div className={layout.notice}>
      <span>{status === 'paid' ? 'El extracto está pagado' : `Paga antes del ${formatDay(statement.dueDate)}`}</span>
      {statement.paid && (
        <button type="button" className={text.link} onClick={() => markPaid(false)}>
          Deshacer
        </button>
      )}
      {status !== 'paid' && (
        <button type="button" className={text.link} onClick={() => markPaid(true)}>
          Ya lo pagué
        </button>
      )}
    </div>
  );
}
