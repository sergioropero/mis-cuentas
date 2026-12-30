import { useId } from 'react';
import css from './ChoiceChips.module.css';

export type Option<Value extends string = string> = readonly [value: Value, label: string];

interface ChoiceChipsProps<Value extends string> {
  title: string;
  titleVisible?: boolean;
  options: readonly Option<Value>[];
  value: Value | '';
  onChange: (value: Value) => void;
  wraps?: boolean;
}

export function ChoiceChips<Value extends string>({
  title,
  titleVisible = false,
  options,
  value,
  onChange,
  wraps = false,
}: ChoiceChipsProps<Value>) {
  const name = useId();
  return (
    <fieldset className={`${css.chips} ${wraps ? css.wraps : css.scrolls}`}>
      <legend className={titleVisible ? '' : 'visually-hidden'}>{title}</legend>
      {options.map(([option, label]) => (
        <label key={option} className={css.chip}>
          <input type="radio" name={name} value={option} checked={option === value} onChange={() => onChange(option)} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
