/** 5 days and 1 day before the due date, at 9 a. m. */
const REMINDER_MINUTES = [6660, 900];

/** Keeps one calendar event per card statement. A calendar failure never stops a sync. */
class PaymentReminders {
  constructor(events, clock) {
    this.events = events;
    this.clock = clock;
  }

  /** Returns the statement with the id of its current reminder. */
  refresh(statement) {
    const cleared = this.cancel(statement);
    const isPending =
      isCardAccount(statement.accountId) && statement.dueDate && !statement.paid && statement.dueDate >= formatDay(this.clock());
    return isPending ? { ...cleared, reminderId: this.schedule(statement) } : cleared;
  }

  cancel(statement) {
    if (statement.reminderId) PaymentReminders.attempt('remove the reminder', () => this.events.remove('primary', statement.reminderId));
    return { ...statement, reminderId: '' };
  }

  schedule({ accountId, dueDate }) {
    const nextDay = new Date(Date.parse(`${dueDate}T12:00:00Z`) + MS_PER_DAY).toISOString().slice(0, 10);
    const event = {
      summary: `Pagar ${accountId}`,
      start: { date: dueDate },
      end: { date: nextDay },
      transparency: 'transparent',
      reminders: { useDefault: false, overrides: REMINDER_MINUTES.map((minutes) => ({ method: 'popup', minutes })) },
    };
    return PaymentReminders.attempt('create the reminder', () => this.events.insert(event, 'primary').id) ?? '';
  }

  static attempt(description, action) {
    try {
      return action();
    } catch (error) {
      console.warn(`Could not ${description}: ${error}`);
      return null;
    }
  }
}
