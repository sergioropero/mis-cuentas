import { ACCOUNT_COLORS, accountColorStyle } from '../../ui/accountColors';
import css from './accounts.module.css';

export function ColorPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  return (
    <fieldset className={css.colors}>
      <legend className="visually-hidden">Color</legend>
      {ACCOUNT_COLORS.map(({ id, label }) => (
        <label key={id} className={css.color} style={accountColorStyle(id)}>
          <input type="radio" name="color" checked={value === id} onChange={() => onChange(id)} aria-label={label} />
          {value === id && <span aria-hidden>✓</span>}
        </label>
      ))}
    </fieldset>
  );
}
