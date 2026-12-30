import type { ButtonHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import css from './Button.module.css';

type Variant = 'primary' | 'secondary' | 'danger';
const classFor = (variant: Variant) => `${css.button} ${variant === 'primary' ? '' : css[variant]}`;

export function Button({ variant = 'primary', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" {...props} className={classFor(variant)} />;
}

export function ButtonLink(props: LinkProps) {
  return <Link {...props} className={classFor('primary')} />;
}
