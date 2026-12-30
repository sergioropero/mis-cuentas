import { HashRouter, MemoryRouter } from 'react-router-dom';
import { AppRoutes } from './AppRoutes';
import { IS_DEMO } from './config';
import { LedgerProvider } from './data/LedgerProvider';
import type { SyncEngine } from './data/SyncEngine';
import { UpdateNotice } from './UpdateNotice';
import { PreferencesProvider } from './ui/PreferencesProvider';

const Router = IS_DEMO ? MemoryRouter : HashRouter;

export function App({ engine }: { engine: SyncEngine }) {
  return (
    <PreferencesProvider>
      <LedgerProvider engine={engine}>
        <Router>
          <AppRoutes />
        </Router>
        {!IS_DEMO && <UpdateNotice />}
      </LedgerProvider>
    </PreferencesProvider>
  );
}
