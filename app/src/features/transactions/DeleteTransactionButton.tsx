import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import { paths } from '../../paths';
import { Button } from '../../ui/Button';

export function DeleteTransactionButton({ id }: { id: string }) {
  const { engine } = useLedger();
  const navigate = useNavigate();
  const [isConfirming, setConfirming] = useState(false);
  const remove = () => {
    engine.run({ action: 'deleteTransaction', id });
    navigate(paths.transactions, { replace: true });
  };
  if (!isConfirming)
    return (
      <Button variant="danger" onClick={() => setConfirming(true)}>
        Eliminar
      </Button>
    );
  return (
    <Button variant="danger" onClick={remove}>
      Sí, eliminar este movimiento
    </Button>
  );
}
