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

/** Tells that something waits for an answer in that tab. */
const Badge = () => (
  <span className={css.badge}>
    <span className="visually-hidden">, con avisos por revisar</span>
  </span>
);

export function TabBar({ hasNews = false }: { hasNews?: boolean }) {
  return (
    <nav className={css.bar} aria-label="Principal">
      <ul>
        {TABS.map(({ path, label, icon: TabIcon }) => (
          <li key={path}>
            <NavLink to={path} end={path === paths.home}>
              <TabIcon size={24} strokeWidth={1.75} aria-hidden />
              {label}
              {hasNews && path === paths.more && <Badge />}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
