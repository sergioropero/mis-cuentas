import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { IndexedDbStorage } from './data/AppStorage';
import { scriptApi } from './data/LedgerApi';
import { SyncEngine } from './data/SyncEngine';
import './styles/base.css';

const engine = new SyncEngine({ api: scriptApi, storage: new IndexedDbStorage() });

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App engine={engine} />
  </StrictMode>,
);
