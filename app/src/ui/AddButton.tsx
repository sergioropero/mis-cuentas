import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { paths } from '../paths';
import css from './Button.module.css';

export function AddButton() {
  return (
    <Link to={paths.add} className={css.floating}>
      <Plus size={20} aria-hidden />
      Agregar
    </Link>
  );
}
