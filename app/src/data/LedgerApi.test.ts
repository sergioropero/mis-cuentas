import { afterEach, describe, expect, it, vi } from 'vitest';
import { isScriptUrl, scriptApi } from './LedgerApi';

const connection = { url: 'https://script.google.com/macros/s/x/exec', token: 't' };
const answerWith = (body: string, status = 200) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(body, { status })),
  );
afterEach(() => vi.unstubAllGlobals());

it('only accepts the address of a published script', () => {
  expect(isScriptUrl('https://script.google.com/macros/s/AK_f-1/exec')).toBe(true);
  for (const url of [
    'https://script.google.com/macros/s/AK/dev',
    'https://script.google.com.evil.com/macros/s/A/exec',
    'http://script.google.com/macros/s/A/exec',
  ])
    expect(isScriptUrl(url)).toBe(false);
});

describe('says what to do with each failure', () => {
  it.each([
    ['network', JSON.stringify({ ok: false, error: 'Ocupado', code: 'busy' }), 200],
    ['access', JSON.stringify({ ok: false, error: 'Token incorrecto', code: 'access' }), 200],
    ['rejected', JSON.stringify({ ok: false, error: 'Revisa el monto', code: 'rejected' }), 200],
    ['access', '<html>Inicia sesión</html>', 200],
    ['access', JSON.stringify({ ok: true, data: { version: 1 } }), 200],
    ['network', '', 503],
    ['access', '', 404],
  ])('%s: %s', async (kind, body, status) => {
    answerWith(body, status);
    await expect(scriptApi.read(connection)).rejects.toMatchObject({ kind });
  });

  it('network: no signal', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    await expect(scriptApi.read(connection)).rejects.toMatchObject({ kind: 'network' });
  });
});
