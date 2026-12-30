import { useDeferredValue, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLedger } from '../../data/LedgerProvider';
import { dayOf } from '../../domain/dates';
import { spentByDay } from '../../domain/spending';
import { AddButton } from '../../ui/AddButton';
import { Amount } from '../../ui/Amount';
import { Button } from '../../ui/Button';
import { ChoiceChips } from '../../ui/ChoiceChips';
import { SearchField } from '../../ui/fields';
import { formatRelativeDay } from '../../ui/format';
import { Header } from '../../ui/Header';
import { Screen } from '../../ui/Screen';
import { Section } from '../../ui/Section';
import text from '../../ui/text.module.css';
import { FILTER_OPTIONS, filterTransactions, initialFilter, type TransactionFilter } from './filterTransactions';
import { TransactionRow } from './TransactionRow';

const PAGE_SIZE = 80;

export function TransactionsScreen() {
  const { ledger, today } = useLedger();
  const [params] = useSearchParams();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<TransactionFilter>(() => initialFilter(params.get('filter')));
  const [limit, setLimit] = useState(PAGE_SIZE);
  const search = useDeferredValue(query);
  const matches = useMemo(() => filterTransactions(ledger, filter, search), [ledger, filter, search]);
  const spent = useMemo(() => spentByDay(ledger), [ledger]);
  const days = Map.groupBy(matches.slice(0, limit), (transaction) => dayOf(transaction.date));
  const showsEverything = filter === 'all' && !search;

  return (
    <Screen>
      <Header title="Movimientos">
        <AddButton />
      </Header>
      <SearchField
        label="Buscar movimientos"
        placeholder="Buscar por nombre o monto"
        value={query}
        onChange={(value) => {
          setQuery(value);
          setLimit(PAGE_SIZE);
        }}
      />
      <ChoiceChips
        title="Ver"
        options={FILTER_OPTIONS}
        value={filter}
        onChange={(value) => {
          setFilter(value);
          setLimit(PAGE_SIZE);
        }}
      />
      {matches.length === 0 && (
        <p className={text.empty}>{ledger.transactions.length ? 'Nada coincide con lo que buscas.' : 'Todavía no hay movimientos.'}</p>
      )}
      {[...days].map(([day, transactions]) => (
        <Section
          key={day}
          title={formatRelativeDay(day, today)}
          aside={
            showsEverything &&
            (spent[day] ?? 0) > 0 && (
              <span className={text.note}>
                Gastaste <Amount value={spent[day]!} />
              </span>
            )
          }
        >
          {transactions.map((transaction) => (
            <TransactionRow key={transaction.id} transaction={transaction} />
          ))}
        </Section>
      ))}
      {matches.length > limit && (
        <Button variant="secondary" onClick={() => setLimit(limit + PAGE_SIZE)}>
          Ver más
        </Button>
      )}
    </Screen>
  );
}
