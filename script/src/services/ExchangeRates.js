const QUOTES_SHEET = 'Cotizaciones';

/** Asks Google Sheets for the rates with a formula, so the script needs no permission to reach other services. */
class SheetQuotes {
  constructor(spreadsheet) {
    this.spreadsheet = spreadsheet;
  }

  cells() {
    const sheet = this.spreadsheet.getSheetByName(QUOTES_SHEET) ?? this.spreadsheet.insertSheet(QUOTES_SHEET);
    return FOREIGN_CURRENCIES.map((currency, index) => ({ currency, cell: sheet.getRange(index + 1, 1, 1, 1) }));
  }

  /** Pesos for one unit of each currency. Google answers a while after being asked, or not at all. */
  read() {
    return this.cells()
      .map(({ currency, cell }) => ({ currency, pesos: cell.getValues()[0][0] }))
      .filter(({ pesos }) => typeof pesos === 'number' && pesos > 0);
  }

  ask() {
    this.cells().forEach(({ currency, cell }) => cell.setFormula(`=GOOGLEFINANCE("CURRENCY:${currency}${LOCAL_CURRENCY}")`));
  }
}

/** Keeps one rate per currency and day: the last one seen that day. */
class ExchangeRates {
  constructor({ repository, quotes, clock }) {
    Object.assign(this, { repository, quotes, clock });
  }

  /** Saves what Google answered to the previous request and asks again. Without rates, everything else still works. */
  refresh() {
    try {
      this.save(this.quotes.read());
      this.quotes.ask();
    } catch (error) {
      console.warn(`Exchange rates: ${error.message}`);
    }
  }

  save(quotes) {
    const date = formatDay(this.clock());
    const savedToday = this.repository.all('rates').filter((rate) => rate.date === date);
    quotes.forEach(({ currency, pesos }) => {
      const existing = savedToday.find((rate) => rate.currency === currency);
      if (existing?.pesos !== pesos) this.repository.upsert('rates', existing, { date, currency, pesos });
    });
  }
}
