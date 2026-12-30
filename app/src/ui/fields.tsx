import { Search } from 'lucide-react';
import type { InputHTMLAttributes } from 'react';
import type { Option } from './ChoiceChips';
import css from './fields.module.css';

interface FieldProps<Value> {
  label: string;
  value: Value;
  onChange: (value: Value) => void;
}

export function TextField({
  label,
  onChange,
  ...input
}: FieldProps<string> & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return (
    <label className={css.field}>
      <span>{label}</span>
      <input {...input} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

export function SelectField({ label, value, onChange, options }: FieldProps<string> & { options: readonly Option[] }) {
  return (
    <label className={css.field}>
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map(([option, optionLabel]) => (
          <option key={option} value={option}>
            {optionLabel}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SearchField({ label, value, onChange, placeholder }: FieldProps<string> & { placeholder: string }) {
  return (
    <label className={css.field}>
      <Search size={20} aria-hidden />
      <input type="search" aria-label={label} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

export function ToggleField({ label, value, onChange }: FieldProps<boolean>) {
  return (
    <label className={css.toggle}>
      <span>{label}</span>
      <input type="checkbox" checked={value} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}
