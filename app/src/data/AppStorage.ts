import { createStore, delMany, getMany, setMany, type UseStore } from 'idb-keyval';
import type { Command } from './commands';
import type { Connection } from './LedgerApi';
import type { AppLedger } from './ledgerSchema';

/** A command waiting to be sent. With `error`, the script rejected it and the owner has to see why. */
export interface PendingCommand {
  id: string;
  command: Command;
  error?: string;
}
export interface StoredState {
  connection: Connection | null;
  ledger: AppLedger | null;
  queue: PendingCommand[];
}

export interface AppStorage {
  load(): Promise<StoredState>;
  save(state: StoredState): Promise<void>;
  clear(): Promise<void>;
}

const KEYS: (keyof StoredState)[] = ['connection', 'ledger', 'queue'];
const EMPTY: StoredState = { connection: null, ledger: null, queue: [] };

export class IndexedDbStorage implements AppStorage {
  private store: UseStore | null = null;

  async load(): Promise<StoredState> {
    try {
      const [connection, ledger, queue] = await getMany(KEYS, this.open());
      return { connection: connection ?? null, ledger: ledger ?? null, queue: queue ?? [] };
    } catch {
      return EMPTY;
    }
  }

  save(state: StoredState): Promise<void> {
    return setMany(
      KEYS.map((key) => [key, state[key]]),
      this.open(),
    );
  }

  clear(): Promise<void> {
    return delMany(KEYS, this.open());
  }

  private open(): UseStore {
    this.store ??= createStore('mis-cuentas', 'state');
    return this.store;
  }
}
