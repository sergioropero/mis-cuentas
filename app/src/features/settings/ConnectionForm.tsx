import { type FormEvent, useState } from 'react';
import { isScriptUrl } from '../../data/LedgerApi';
import { useSync } from '../../data/LedgerProvider';
import { Button } from '../../ui/Button';
import { TextField } from '../../ui/fields';
import layout from '../../ui/layout.module.css';
import text from '../../ui/text.module.css';

const PLAIN_TEXT = { autoComplete: 'off', autoCapitalize: 'none', spellCheck: false } as const;

export function ConnectionForm() {
  const { engine } = useSync();
  const [url, setUrl] = useState('');
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [isConnecting, setConnecting] = useState(false);

  const connect = async (event: FormEvent) => {
    event.preventDefault();
    if (!isScriptUrl(url)) {
      setError('La dirección empieza por https://script.google.com/macros/s/ y termina en /exec');
      return;
    }
    setError('');
    setConnecting(true);
    try {
      await engine.connect({ url, token });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No se pudo conectar');
      setConnecting(false);
    }
  };
  return (
    <form className={layout.fields} onSubmit={connect}>
      <TextField {...PLAIN_TEXT} label="Dirección" type="url" value={url} onChange={setUrl} placeholder="…/exec" />
      <TextField {...PLAIN_TEXT} label="Token" type="password" value={token} onChange={setToken} />
      <p className={text.note}>Los dos salen de tu script. Se guardan solo en este teléfono.</p>
      {error && (
        <p className={text.error} role="alert">
          {error}
        </p>
      )}
      <Button type="submit" disabled={isConnecting || !url.trim() || !token.trim()}>
        {isConnecting ? 'Conectando…' : 'Conectar'}
      </Button>
    </form>
  );
}
