import type { ReactNode } from 'react';
import layout from './layout.module.css';
import { TabBar } from './TabBar';

export function Screen({ children, withTabs = true }: { children: ReactNode; withTabs?: boolean }) {
  return (
    <>
      <main className={`${layout.screen} ${withTabs ? '' : layout.withoutTabs}`}>{children}</main>
      {withTabs && <TabBar />}
    </>
  );
}
