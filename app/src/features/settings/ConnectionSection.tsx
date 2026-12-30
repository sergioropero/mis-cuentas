import { IS_DEMO } from '../../config';
import type { PendingCommand } from '../../data/AppStorage';
import { useLedger } from '../../data/LedgerProvider';
import type { SyncProblem } from '../../data/SyncEngine';
import { Button } from '../../ui/Button';
import layout from '../../ui/layout.module.css';
import { Section } from '../../ui/Section';
import text from '../../ui/text.module.css';
import { ConnectionForm } from './ConnectionForm';
import { describeCommand } from './describeCommand';

function ProblemText({ problem }: { problem: SyncProblem | null }) {
  if (!problem) return 'Conectada a tu hoja.';
  return problem.kind === 'access' ? (
    <span className={text.warning}>{problem.message}</span>
  ) : (
    'Sin conexión por ahora. Tus cambios se enviarán después.'
  );
}

function ConnectedStatus() {
  const { state, engine } = useLedger();
  const { problem, queue, isSyncing } = state;
  const waiting = queue.filter((pending) => !pending.error).length;
  return (
    <>
      <p>
        <ProblemText problem={problem} />
        {waiting > 0 && ` ${waiting === 1 ? 'Hay 1 cambio' : `Hay ${waiting} cambios`} por enviar.`}
      </p>
      <Button variant="secondary" onClick={() => void engine.refresh()} disabled={isSyncing}>
        {isSyncing ? 'Actualizando…' : 'Actualizar ahora'}
      </Button>
    </>
  );
}

function RejectedCommand({ pending }: { pending: PendingCommand }) {
  const { engine } = useLedger();
  return (
    <div className={layout.panel} role="alert">
      <strong>{describeCommand(pending.command)}</strong>
      <p className={text.note}>No se guardó: {pending.error}</p>
      <button type="button" className={text.link} onClick={() => engine.discard(pending.id)}>
        Descartar
      </button>
    </div>
  );
}

function SampleStatus() {
  if (IS_DEMO) return <p>Esta es una muestra con datos inventados. La conexión estará en la app instalada.</p>;
  return (
    <>
      <p>Estás viendo datos inventados. Conecta tu hoja para ver los tuyos.</p>
      <ConnectionForm />
    </>
  );
}

export function ConnectionSection() {
  const { state } = useLedger();
  return (
    <Section title="Conexión" className={layout.fields ?? ''}>
      {state.connection ? <ConnectedStatus /> : <SampleStatus />}
      {state.queue
        .filter((pending) => pending.error)
        .map((pending) => (
          <RejectedCommand key={pending.id} pending={pending} />
        ))}
    </Section>
  );
}
