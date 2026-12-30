import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { IS_DEMO } from './config';
import { bogotaNow } from './data/clock';
import { useSync } from './data/LedgerProvider';
import { sampleLedger } from './data/sampleLedger';
import { EditAccountScreen, NewAccountScreen } from './features/accounts/AccountFormScreen';
import { AccountScreen } from './features/accounts/AccountScreen';
import { AccountsScreen } from './features/accounts/AccountsScreen';
import { BalanceScreen } from './features/accounts/BalanceScreen';
import { CloseInvestmentScreen } from './features/accounts/CloseInvestmentScreen';
import { CalendarScreen } from './features/calendar/CalendarScreen';
import { CurrenciesScreen } from './features/currencies/CurrenciesScreen';
import { HomeScreen } from './features/home/HomeScreen';
import { LoanScreen } from './features/loans/LoanScreen';
import { LoansScreen } from './features/loans/LoansScreen';
import { NewLoanScreen } from './features/loans/NewLoanScreen';
import { RepayLoanScreen } from './features/loans/RepayLoanScreen';
import { ReviewScreen } from './features/review/ReviewScreen';
import { MoreScreen } from './features/settings/MoreScreen';
import { SettingsScreen } from './features/settings/SettingsScreen';
import { WelcomeScreen } from './features/settings/WelcomeScreen';
import { EditSubscriptionScreen, NewSubscriptionScreen } from './features/subscriptions/SubscriptionFormScreen';
import { SubscriptionsScreen } from './features/subscriptions/SubscriptionsScreen';
import { AddTransactionScreen } from './features/transactions/AddTransactionScreen';
import { TransactionScreen } from './features/transactions/TransactionScreen';
import { TransactionsScreen } from './features/transactions/TransactionsScreen';
import { paths } from './paths';

function useScrollToTop(): void {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0); // Some browsers return a promise, which must not become the cleanup of the effect.
  }, [pathname]);
}

/** The demo opens with made-up data and cannot be connected. */
function useDemoData(): void {
  const {
    engine,
    state: { isReady, ledger },
  } = useSync();
  useEffect(() => {
    if (IS_DEMO && isReady && !ledger) engine.showSample(sampleLedger(bogotaNow()));
  }, [engine, isReady, ledger]);
}

export function AppRoutes() {
  const {
    state: { isReady, ledger },
  } = useSync();
  useScrollToTop();
  useDemoData();
  if (!isReady) return null;
  if (!ledger) return IS_DEMO ? null : <WelcomeScreen />;
  return (
    <Routes>
      <Route path={paths.home} element={<HomeScreen />} />
      <Route path={paths.transactions} element={<TransactionsScreen />} />
      <Route path="/transactions/:id" element={<TransactionScreen />} />
      <Route path={paths.add} element={<AddTransactionScreen />} />
      <Route path={paths.calendar} element={<CalendarScreen />} />
      <Route path={paths.accounts} element={<AccountsScreen />} />
      <Route path={paths.newAccount} element={<NewAccountScreen />} />
      <Route path="/accounts/:id" element={<AccountScreen />} />
      <Route path="/accounts/:id/edit" element={<EditAccountScreen />} />
      <Route path="/accounts/:id/balance" element={<BalanceScreen />} />
      <Route path="/accounts/:id/close" element={<CloseInvestmentScreen />} />
      <Route path={paths.subscriptions} element={<SubscriptionsScreen />} />
      <Route path={paths.newSubscription} element={<NewSubscriptionScreen />} />
      <Route path="/subscriptions/:id" element={<EditSubscriptionScreen />} />
      <Route path={paths.loans} element={<LoansScreen />} />
      <Route path={paths.newLoan} element={<NewLoanScreen />} />
      <Route path="/loans/:id" element={<LoanScreen />} />
      <Route path="/loans/:id/repay" element={<RepayLoanScreen />} />
      <Route path={paths.currencies} element={<CurrenciesScreen />} />
      <Route path={paths.review} element={<ReviewScreen />} />
      <Route path={paths.more} element={<MoreScreen />} />
      <Route path={paths.settings} element={<SettingsScreen />} />
      <Route path="*" element={<Navigate to={paths.home} replace />} />
    </Routes>
  );
}
