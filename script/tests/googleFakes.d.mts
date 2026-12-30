export interface InstalledScript {
  /** Add an email here and sync to receive it. */
  emails: Record<string, unknown>;
  /** Pesos for one unit of a currency, as Google Finance would answer. */
  quotes: Record<string, number>;
  properties: Record<string, string>;
  post(payload: object): { ok: boolean; error?: string; code?: string; data?: unknown };
  run(payload: object): unknown;
  notify(app: string, body: string): string;
}
export function installScript(options?: {
  emails?: Record<string, unknown>;
  ownNames?: string;
  accountKeys?: { value: string; kind: string; accountId: string }[];
}): InstalledScript;
export function aBancolombiaEmail(content: string, minutesFromNow?: number): unknown;
export function moment(minutesFromNow?: number): string;
