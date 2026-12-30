import { Link } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import { monthOf } from '../../domain/dates';
import { type CategoryShare, largestCategories, summarizeMonth } from '../../domain/spending';
import { paths } from '../../paths';
import { Amount } from '../../ui/Amount';
import { formatMonth } from '../../ui/format';
import { Section } from '../../ui/Section';
import text from '../../ui/text.module.css';
import css from './MonthSummary.module.css';

const VISIBLE_CATEGORIES = 4;
const OTHER_CATEGORIES = 'Otras';
/** By size: from the largest category to the rest. */
const COLORS = ['#c3b2ff', '#79d9a8', '#e3b341', '#ff8f85', '#8b899c'];

function SpendingByCategory({ shares }: { shares: CategoryShare[] }) {
  return (
    <>
      <div className={css.bar} aria-hidden>
        {shares.map(({ category, percentage }, index) => (
          <i key={category} style={{ flex: percentage, background: COLORS[index] }} />
        ))}
      </div>
      <ul className={css.legend}>
        {shares.map(({ category, percentage }, index) => (
          <li key={category}>
            <i style={{ background: COLORS[index] }} aria-hidden />
            <span>{category}</span>
            <span>{percentage} %</span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** What came in, what was spent and on what, since the 1st. */
export function MonthSummary() {
  const { ledger, today } = useLedger();
  const month = monthOf(today);
  const { income, spent, byCategory } = summarizeMonth(ledger, month);
  const isEmpty = income === 0 && spent === 0;
  return (
    <Section
      title={`Así va ${formatMonth(month).toLowerCase()}`}
      aside={
        spent > 0 && (
          <Link className={text.link} to={paths.expenses}>
            Ver gastos
          </Link>
        )
      }
    >
      {isEmpty ? (
        <p className={text.note}>Aquí verás lo que entra, lo que gastas y en qué.</p>
      ) : (
        <>
          <dl className={css.totals}>
            <div>
              <dt>Entró</dt>
              <dd className={css.income}>
                <Amount value={income} />
              </dd>
            </div>
            <div>
              <dt>Gastaste</dt>
              <dd>
                <Amount value={spent} />
              </dd>
            </div>
          </dl>
          {spent > 0 && <SpendingByCategory shares={largestCategories(byCategory, VISIBLE_CATEGORIES, OTHER_CATEGORIES)} />}
        </>
      )}
    </Section>
  );
}
