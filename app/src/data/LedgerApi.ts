import type { Command } from './commands';
import { type AppLedger, ledgerSchema } from './ledgerSchema';

export interface Connection {
  url: string;
  token: string;
}

/** `network` can be retried, `access` needs the connection to be checked and `rejected` means the change was not accepted. */
export type ApiErrorKind = 'network' | 'access' | 'rejected';
/** Messages are shown in the app. */
export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface LedgerApi {
  read(connection: Connection): Promise<AppLedger>;
  /** Asks the script to look for new emails first. */
  sync(connection: Connection): Promise<AppLedger>;
  send(connection: Connection, command: Command): Promise<AppLedger>;
}

const TIMEOUT_MS = 60000;
const TOO_MANY_REQUESTS = 429;
const ERROR_KINDS: Record<string, ApiErrorKind> = { access: 'access', busy: 'network', rejected: 'rejected' };

export const isScriptUrl = (url: string) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url.trim());

async function fetchFromScript({ url, token }: Connection, payload: object): Promise<Response> {
  try {
    return await fetch(url, {
      method: 'POST',
      // text/plain avoids the browser's preflight request, which Apps Script does not answer.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...payload, token }),
      redirect: 'follow',
      credentials: 'omit',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ApiError('network', 'Sin conexión con tu hoja');
  }
}

interface ScriptAnswer {
  ok?: boolean;
  error?: string;
  code?: string;
  data?: unknown;
}

async function parseAnswer(response: Response): Promise<ScriptAnswer> {
  if (!response.ok) {
    const canRetry = response.status >= 500 || response.status === TOO_MANY_REQUESTS;
    throw new ApiError(canRetry ? 'network' : 'access', `Google respondió con el error ${response.status}`);
  }
  try {
    return (await response.json()) as ScriptAnswer;
  } catch {
    throw new ApiError(
      'access',
      'La dirección no responde como tu script. Revisa que termine en /exec y que el acceso sea para cualquier usuario.',
    );
  }
}

async function request(connection: Connection, payload: object): Promise<AppLedger> {
  const answer = await parseAnswer(await fetchFromScript(connection, payload));
  if (!answer.ok) throw new ApiError(ERROR_KINDS[answer.code ?? ''] ?? 'rejected', answer.error ?? 'Error desconocido');
  const ledger = ledgerSchema.safeParse(answer.data);
  if (!ledger.success) throw new ApiError('access', 'El script responde con otra versión. Actualízalo a la versión 2.');
  return ledger.data;
}

export const scriptApi: LedgerApi = {
  read: (connection) => request(connection, { action: 'read' }),
  sync: (connection) => request(connection, { action: 'sync' }),
  send: request,
};
