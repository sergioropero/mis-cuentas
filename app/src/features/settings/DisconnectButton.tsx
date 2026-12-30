import { useState } from 'react';
import { IS_DEMO } from '../../config';
import { useLedger } from '../../data/LedgerProvider';
import { Button } from '../../ui/Button';
import text from '../../ui/text.module.css';

export function DisconnectButton() {
  const {
    state: { isSample, queue },
    engine,
  } = useLedger();
  const [isConfirming, setConfirming] = useState(false);
  const sampleLabel = IS_DEMO ? 'Empezar de nuevo' : 'Salir del ejemplo';
  if (!isConfirming)
    return (
      <Button variant="danger" onClick={() => setConfirming(true)}>
        {isSample ? sampleLabel : 'Desconectar este teléfono'}
      </Button>
    );
  const unsentWarning = queue.length > 0 ? ' Los cambios sin enviar se pierden.' : '';
  return (
    <>
      <p className={text.note}>
        {isSample ? 'Se borra lo que cambiaste en el ejemplo.' : `Se borra la copia de este teléfono. Tu hoja no cambia.${unsentWarning}`}
      </p>
      <Button variant="danger" onClick={() => void engine.disconnect()}>
        {isSample ? 'Sí, borrar' : 'Sí, desconectar'}
      </Button>
    </>
  );
}
