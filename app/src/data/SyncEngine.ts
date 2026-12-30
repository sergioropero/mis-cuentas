import type { AppStorage, PendingCommand } from './AppStorage';
import { applyCommand } from './applyCommand';
import type { Command } from './commands';
import { ApiError, type Connection, type LedgerApi } from './LedgerApi';
import type { AppLedger } from './ledgerSchema';

export interface SyncProblem {
  kind: 'network' | 'access';
  message: string;
}
export interface SyncState {
  isReady: boolean;
  isSample: boolean;
  connection: Connection | null;
  /** What the script answered last. */
  savedLedger: AppLedger | null;
  /** The saved ledger plus the commands that are still waiting. This is what the screens show. */
  ledger: AppLedger | null;
  queue: PendingCommand[];
  isSyncing: boolean;
  problem: SyncProblem | null;
}
interface Dependencies {
  api: LedgerApi;
  storage: AppStorage;
}

const EMPTY_STATE: SyncState = {
  isReady: false,
  isSample: false,
  connection: null,
  savedLedger: null,
  ledger: null,
  queue: [],
  isSyncing: false,
  problem: null,
};
const isWaiting = (pending: PendingCommand) => !pending.error;

function applyWaiting(ledger: AppLedger | null, queue: PendingCommand[]): AppLedger | null {
  return ledger && queue.filter(isWaiting).reduce((current, { command }) => applyCommand(current, command), ledger);
}

function toProblem(error: unknown): SyncProblem {
  const message = error instanceof Error ? error.message : 'Error desconocido';
  return { kind: error instanceof ApiError && error.kind === 'access' ? 'access' : 'network', message };
}

/** Keeps the phone and the sheet equal. Commands are shown at once, stored, and sent in order when there is a connection. */
export class SyncEngine {
  private state = EMPTY_STATE;
  private readonly listeners = new Set<() => void>();
  private refreshRequested = false;
  private started: Promise<void> | null = null;

  constructor(private readonly dependencies: Dependencies) {}

  readonly getState = (): SyncState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Safe to call more than once. */
  start(): Promise<void> {
    this.started ??= this.restore();
    return this.started;
  }

  private async restore(): Promise<void> {
    const { connection, ledger, queue } = await this.dependencies.storage.load();
    this.update({ isReady: true, connection, savedLedger: ledger, queue });
    await this.refresh();
  }

  async connect(connection: Connection): Promise<void> {
    const trimmed = { url: connection.url.trim(), token: connection.token.trim() };
    const savedLedger = await this.dependencies.api.read(trimmed);
    this.update({ ...EMPTY_STATE, isReady: true, connection: trimmed, savedLedger });
    void this.refresh();
  }

  async disconnect(): Promise<void> {
    this.update({ ...EMPTY_STATE, isReady: true });
    await this.dependencies.storage.clear();
  }

  showSample(sample: AppLedger): void {
    this.update({ ...EMPTY_STATE, isReady: true, isSample: true, savedLedger: sample });
  }

  run(command: Command): void {
    const { isSample, savedLedger } = this.state;
    if (isSample && savedLedger) {
      this.update({ savedLedger: applyCommand(savedLedger, command) });
      return;
    }
    this.update({ queue: [...this.state.queue, { id: crypto.randomUUID(), command }] });
    void this.synchronize();
  }

  discard(pendingId: string): void {
    this.update({ queue: this.state.queue.filter((pending) => pending.id !== pendingId) });
  }

  /** Sends what is waiting and asks for news. */
  refresh(): Promise<void> {
    this.refreshRequested = true;
    return this.synchronize();
  }

  /** Sends what is waiting, if there is something. */
  async retry(): Promise<void> {
    if (this.state.queue.some(isWaiting)) await this.synchronize();
  }

  /** Only one run at a time: whatever is requested meanwhile is picked up by the loop. */
  private async synchronize(): Promise<void> {
    const { connection, isSyncing } = this.state;
    if (!connection || isSyncing) return;
    this.update({ isSyncing: true });
    try {
      do {
        await this.sendQueue(connection);
        await this.receiveNews(connection);
      } while (this.isCurrent(connection) && this.hasWork());
    } catch (error) {
      if (this.isCurrent(connection)) this.update({ problem: toProblem(error) });
    } finally {
      if (this.isCurrent(connection)) this.update({ isSyncing: false });
    }
  }

  private hasWork(): boolean {
    return this.refreshRequested || this.state.queue.some(isWaiting);
  }

  private async sendQueue(connection: Connection): Promise<void> {
    for (let next = this.nextWaiting(connection); next; next = this.nextWaiting(connection)) await this.send(connection, next);
  }

  private nextWaiting(connection: Connection): PendingCommand | undefined {
    return this.isCurrent(connection) ? this.state.queue.find(isWaiting) : undefined;
  }

  private async send(connection: Connection, { id, command }: PendingCommand): Promise<void> {
    try {
      const savedLedger = await this.dependencies.api.send(connection, command);
      if (this.isCurrent(connection))
        this.update({ savedLedger, problem: null, queue: this.state.queue.filter((pending) => pending.id !== id) });
    } catch (error) {
      if (!(error instanceof ApiError) || error.kind !== 'rejected') throw error;
      if (this.isCurrent(connection))
        this.update({ queue: this.state.queue.map((pending) => (pending.id === id ? { ...pending, error: error.message } : pending)) });
    }
  }

  private async receiveNews(connection: Connection): Promise<void> {
    if (!this.refreshRequested || !this.isCurrent(connection)) return;
    this.refreshRequested = false;
    const savedLedger = await this.dependencies.api.sync(connection);
    if (this.isCurrent(connection)) this.update({ savedLedger, problem: null });
  }

  /** The owner may disconnect while an answer is on its way. */
  private isCurrent(connection: Connection): boolean {
    return this.state.connection === connection;
  }

  private update(changes: Partial<SyncState>): void {
    const next = { ...this.state, ...changes };
    const changesLedger = 'savedLedger' in changes || 'queue' in changes;
    this.state = changesLedger ? { ...next, ledger: applyWaiting(next.savedLedger, next.queue) } : next;
    if (changesLedger) this.persist();
    this.listeners.forEach((notify) => notify());
  }

  private persist(): void {
    const { connection, savedLedger, queue } = this.state;
    if (!connection) return;
    this.dependencies.storage
      .save({ connection, ledger: savedLedger, queue })
      .catch((error) => console.warn('Could not save on this phone', error));
  }
}
