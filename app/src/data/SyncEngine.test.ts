import { describe, expect, it, vi } from 'vitest';
import type { AppStorage, StoredState } from './AppStorage';
import { applyCommand } from './applyCommand';
import type { Command } from './commands';
import { ApiError, type LedgerApi } from './LedgerApi';
import type { AppLedger } from './ledgerSchema';
import { SyncEngine } from './SyncEngine';
import { sampleLedger } from './sampleLedger';

const connection = { url: 'u', token: 't' };
const setRate = (value: number): Command => ({ action: 'saveSetting', name: 'cashCountDays', value });
const network = () => new ApiError('network', 'Sin conexión');

/** A sheet in memory that can be offline or reject a command. */
class FakeApi implements LedgerApi {
  ledger = sampleLedger('2026-12-30 10:00');
  failure: Error | null = null;
  sent: Command[] = [];

  read = async () => this.answer();
  sync = vi.fn(async () => this.answer());
  send = async (_: unknown, command: Command) => {
    this.answer();
    this.sent.push(command);
    this.ledger = applyCommand(this.ledger, command);
    return this.ledger;
  };
  private answer(): AppLedger {
    if (this.failure) throw this.failure;
    return this.ledger;
  }
}

class MemoryStorage implements AppStorage {
  constructor(public stored: StoredState = { connection: null, ledger: null, queue: [] }) {}
  load = async () => this.stored;
  save = async (state: StoredState) => {
    this.stored = state;
  };
  clear = async () => {
    this.stored = { connection: null, ledger: null, queue: [] };
  };
}

async function connected() {
  const api = new FakeApi();
  const storage = new MemoryStorage({ connection, ledger: api.ledger, queue: [] });
  const engine = new SyncEngine({ api, storage });
  await engine.start();
  return { api, storage, engine };
}
const rateIn = (engine: SyncEngine) => engine.getState().ledger?.settings.cashCountDays;

describe('SyncEngine', () => {
  it('shows a change at once and sends it', async () => {
    const { api, engine } = await connected();
    engine.run(setRate(4100));
    expect(rateIn(engine)).toBe(4100);
    await vi.waitFor(() => expect(engine.getState().isSyncing).toBe(false));
    expect(api.sent).toHaveLength(1);
    expect(engine.getState().queue).toEqual([]);
  });

  it('keeps changes without signal, also after closing the app, and sends them once and in order', async () => {
    const { api, storage, engine } = await connected();
    api.failure = network();
    engine.run(setRate(1));
    engine.run(setRate(2));
    await vi.waitFor(() => expect(engine.getState().problem?.kind).toBe('network'));
    expect([rateIn(engine), storage.stored.queue.length]).toEqual([2, 2]);

    const reopened = new SyncEngine({ api, storage });
    await reopened.start();
    expect(rateIn(reopened)).toBe(2);
    api.failure = null;
    await reopened.refresh();
    expect(api.sent).toEqual([setRate(1), setRate(2)]);
    expect(reopened.getState()).toMatchObject({ queue: [], problem: null });
  });

  it('a rejected change stops showing and waits to be discarded', async () => {
    const { api, engine } = await connected();
    api.failure = new ApiError('rejected', 'Revisa el monto');
    engine.run(setRate(-1));
    await vi.waitFor(() => expect(engine.getState().queue[0]?.error).toBe('Revisa el monto'));
    expect(rateIn(engine)).toBe(15);
    engine.discard(engine.getState().queue[0]!.id);
    expect(engine.getState().queue).toEqual([]);
  });

  it('does not lose what is saved while it is syncing', async () => {
    const { api, engine } = await connected();
    api.sync.mockImplementationOnce(async () => {
      engine.run(setRate(3));
      return api.ledger;
    });
    await engine.refresh();
    expect(rateIn(engine)).toBe(3);
    expect(api.sent).toEqual([setRate(3)]);
  });

  it('ignores an answer that arrives after disconnecting', async () => {
    const { api, storage, engine } = await connected();
    let answer = (_: AppLedger) => {};
    api.sync.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    const refreshing = engine.refresh();
    await vi.waitFor(() => expect(api.sync).toHaveBeenCalledTimes(2));
    await engine.disconnect();
    answer(api.ledger);
    await refreshing;
    expect(engine.getState()).toMatchObject({ ledger: null, connection: null, isSyncing: false });
    expect(storage.stored.ledger).toBeNull();
  });

  it('does not store a connection that does not work', async () => {
    const api = new FakeApi();
    const engine = new SyncEngine({ api, storage: new MemoryStorage() });
    await engine.start();
    api.failure = new ApiError('access', 'Token incorrecto');
    await expect(engine.connect(connection)).rejects.toThrow('Token incorrecto');
    expect(engine.getState().connection).toBeNull();
  });

  it('the sample never leaves the phone', async () => {
    const api = new FakeApi();
    const engine = new SyncEngine({ api, storage: new MemoryStorage() });
    await engine.start();
    engine.showSample(sampleLedger('2026-12-30 10:00'));
    engine.run(setRate(9));
    expect([rateIn(engine), api.sent.length]).toEqual([9, 0]);
  });
});
