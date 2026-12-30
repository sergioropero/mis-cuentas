import { Plus } from 'lucide-react';
import { paths } from '../paths';
import { RoundLink } from './RoundButton';

/** Lives in the header, where it never covers a figure. */
export const AddButton = () => (
  <RoundLink label="Agregar" to={paths.add} primary>
    <Plus size={22} aria-hidden />
  </RoundLink>
);
