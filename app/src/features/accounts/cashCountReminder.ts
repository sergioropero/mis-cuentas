import { addDays, dayOf } from '../../domain/dates';
import { readPreference, writePreference } from '../../ui/localPreference';

const KEY = 'cashCountPostponedUntil';

export const postponeCashCount = (today: string) => writePreference(KEY, addDays(today, 1));
export const isCashCountPostponed = (today: string) => dayOf(today) < readPreference(KEY);
