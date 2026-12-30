import { createContext, type ReactNode, useContext, useEffect, useMemo, useReducer, useSyncExternalStore } from 'react';
import { bogotaNow } from './clock';
import type { AppLedger } from './ledgerSchema';
import type { SyncEngine, SyncState } from './SyncEngine';

const TICK_MS = 60000;

interface LedgerContextValue {
  engine: SyncEngine;
  state: SyncState;
  /** Bogotá time, refreshed every minute and when the app comes back to the screen. */
  today: string;
}
const LedgerContext = createContext<LedgerContextValue | null>(null);

function useSyncTriggers(engine: SyncEngine, tick: () => void): void {
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      tick();
      void engine.refresh();
    };
    const interval = setInterval(() => {
      tick();
      void engine.retry();
    }, TICK_MS);
    void engine.start();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
    };
  }, [engine, tick]);
}

export function LedgerProvider({ engine, children }: { engine: SyncEngine; children: ReactNode }) {
  const state = useSyncExternalStore(engine.subscribe, engine.getState);
  const [today, tick] = useReducer(
    () => bogotaNow(),
    undefined,
    () => bogotaNow(),
  );
  useSyncTriggers(engine, tick);
  const value = useMemo(() => ({ engine, state, today }), [engine, state, today]);
  return <LedgerContext value={value}>{children}</LedgerContext>;
}

export function useSync(): LedgerContextValue {
  const context = useContext(LedgerContext);
  if (!context) throw new Error('LedgerProvider is missing');
  return context;
}

/** For the screens that only exist when there is data. */
export function useLedger(): LedgerContextValue & { ledger: AppLedger } {
  const context = useSync();
  if (!context.state.ledger) throw new Error('There is no ledger yet');
  return { ...context, ledger: context.state.ledger };
}
