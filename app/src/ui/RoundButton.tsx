import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import css from './Button.module.css';

interface RoundButtonProps {
  label: string;
  children: ReactNode;
}

export function RoundButton({ label, children, onClick }: RoundButtonProps & { onClick: () => void }) {
  return (
    <button type="button" className={css.round} onClick={onClick} aria-label={label}>
      {children}
    </button>
  );
}

export function RoundLink({ label, children, to }: RoundButtonProps & { to: string }) {
  return (
    <Link className={css.round} to={to} aria-label={label}>
      {children}
    </Link>
  );
}
