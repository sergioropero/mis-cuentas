import type { ReactNode } from 'react';
import layout from './layout.module.css';

export function Section({
  title,
  aside,
  children,
  ...region
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  'aria-live'?: 'polite';
  className?: string;
}) {
  return (
    <section {...region}>
      <div className={layout.sectionTitle}>
        <h2>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
