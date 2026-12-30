import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import css from './Row.module.css';
import text from './text.module.css';

export type ValueTone = 'normal' | 'positive' | 'neutral' | 'rejected';
interface RowProps {
  icon: string;
  title: string;
  detail: ReactNode;
  value?: ReactNode;
  tone?: ValueTone;
  to?: string;
}

export function Row({ icon, title, detail, value, tone = 'normal', to }: RowProps) {
  const content = (
    <>
      <span className={css.symbol}>
        <Icon name={icon} />
      </span>
      <span className={css.texts}>
        <strong>{title}</strong>
        <span className={text.note}>{detail}</span>
      </span>
      {value !== undefined && <span className={`${css.value} ${tone === 'normal' ? '' : css[tone]}`}>{value}</span>}
    </>
  );
  return to ? (
    <Link className={css.row} to={to}>
      {content}
    </Link>
  ) : (
    <div className={css.row}>{content}</div>
  );
}
