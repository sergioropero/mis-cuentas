import type { ReactNode } from 'react';
import { accountColorStyle } from './accountColors';
import css from './WalletCard.module.css';

interface WalletCardProps {
  color: string;
  title?: ReactNode;
  value?: ReactNode;
  details?: readonly { label: string; value: ReactNode }[];
  footer?: ReactNode;
  note?: ReactNode;
  short?: boolean;
}

export function WalletCard({ color, title, value, details = [], footer, note, short = false }: WalletCardProps) {
  return (
    <div className={`${css.card} ${short ? css.short : ''}`} style={accountColorStyle(color)}>
      <div className={css.line}>
        <strong>{title}</strong>
        <strong>{value}</strong>
      </div>
      {details.length > 0 && (
        <div className={css.details}>
          {details.map((detail) => (
            <div key={detail.label} className={css.line}>
              <span>{detail.label}</span>
              <span>{detail.value}</span>
            </div>
          ))}
        </div>
      )}
      <div className={css.line}>
        <span>{footer}</span>
        <span>{note}</span>
      </div>
    </div>
  );
}
