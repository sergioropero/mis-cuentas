import type { ReactNode } from 'react';
import css from './QuestionCard.module.css';
import text from './text.module.css';

interface QuestionCardProps {
  title: string;
  note: ReactNode;
  actions: readonly { label: string; onClick: () => void }[];
}

/** A question that is answered right there. The last action is the main one. */
export function QuestionCard({ title, note, actions }: QuestionCardProps) {
  return (
    <section className={css.card}>
      <h2>{title}</h2>
      <p className={text.note}>{note}</p>
      <div className={css.actions}>
        {actions.map(({ label, onClick }) => (
          <button key={label} type="button" onClick={onClick}>
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
