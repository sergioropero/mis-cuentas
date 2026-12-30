import type { ReactNode } from 'react';
import { useLedger } from '../data/LedgerProvider';
import layout from './layout.module.css';
import { TabBar } from './TabBar';

export function Screen({ children, withTabs = true }: { children: ReactNode; withTabs?: boolean }) {
  const { ledger } = useLedger();
  return (
    <>
      <main className={`${layout.screen} ${withTabs ? '' : layout.withoutTabs}`}>{children}</main>
      {withTabs && <TabBar hasNews={ledger.reviewItems.length > 0} />}
    </>
  );
}
