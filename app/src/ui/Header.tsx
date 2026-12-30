import { ChevronLeft, X } from 'lucide-react';
import type { ReactNode } from 'react';
import css from './Header.module.css';
import { RoundButton } from './RoundButton';
import text from './text.module.css';
import { useGoBack } from './useGoBack';

interface HeaderProps {
  title: string;
  note?: ReactNode;
  /** Shows a back arrow; the path is used when there is no previous screen. */
  backTo?: string;
  /** Shows a close button, for screens that finish a task. */
  closeTo?: string;
  children?: ReactNode;
}

export function Header({ title, note, backTo, closeTo, children }: HeaderProps) {
  const goBack = useGoBack(backTo ?? closeTo ?? '/');
  return (
    <header className={css.header}>
      <div className={css.title}>
        {backTo && (
          <RoundButton label="Volver" onClick={goBack}>
            <ChevronLeft size={22} aria-hidden />
          </RoundButton>
        )}
        <div>
          <h1>{title}</h1>
          {note && <p className={text.note}>{note}</p>}
        </div>
      </div>
      <div className={css.actions}>
        {children}
        {closeTo && (
          <RoundButton label="Cerrar" onClick={goBack}>
            <X size={20} aria-hidden />
          </RoundButton>
        )}
      </div>
    </header>
  );
}
