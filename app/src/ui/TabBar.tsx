import { CalendarDays, Ellipsis, House, List, type LucideIcon, Wallet } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { paths } from '../paths';
import css from './TabBar.module.css';

const TABS: { path: string; label: string; icon: LucideIcon }[] = [
  { path: paths.home, label: 'Inicio', icon: House },
  { path: paths.transactions, label: 'Movimientos', icon: List },
  { path: paths.calendar, label: 'Calendario', icon: CalendarDays },
  { path: paths.accounts, label: 'Cuentas', icon: Wallet },
  { path: paths.more, label: 'Más', icon: Ellipsis },
];

export function TabBar() {
  return (
    <nav className={css.bar} aria-label="Principal">
      <ul>
        {TABS.map(({ path, label, icon: TabIcon }) => (
          <li key={path}>
            <NavLink to={path} end={path === paths.home}>
              <TabIcon size={24} strokeWidth={1.75} aria-hidden />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
