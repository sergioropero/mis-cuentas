import type { CSSProperties } from 'react';

interface AccountColor {
  id: string;
  label: string;
  background: string;
  ink: string;
}
const DARK_INK = '#141416';
const LIGHT_INK = '#fff';
const GRAPHITE: AccountColor = { id: 'graphite', label: 'Grafito', background: '#47455a', ink: LIGHT_INK };

/** Each ink was chosen to be readable on its background. */
export const ACCOUNT_COLORS: AccountColor[] = [
  { id: 'mustard', label: 'Mostaza', background: '#e3b341', ink: DARK_INK },
  { id: 'purple', label: 'Morado', background: '#8e3aa8', ink: LIGHT_INK },
  { id: 'lime', label: 'Lima', background: '#c9de6a', ink: DARK_INK },
  { id: 'blue', label: 'Azul', background: '#2f62e0', ink: LIGHT_INK },
  { id: 'green', label: 'Verde', background: '#1f7f57', ink: LIGHT_INK },
  { id: 'turquoise', label: 'Turquesa', background: '#0f7c86', ink: LIGHT_INK },
  { id: 'gray', label: 'Gris', background: '#5d5e6e', ink: LIGHT_INK },
  { id: 'red', label: 'Rojo', background: '#b8352c', ink: LIGHT_INK },
  GRAPHITE,
];

export function accountColorStyle(colorId: string): CSSProperties {
  const { background, ink } = ACCOUNT_COLORS.find((color) => color.id === colorId) ?? GRAPHITE;
  return { '--card-background': background, '--card-ink': ink } as CSSProperties;
}
