/** Keys of the Config tab, as the owner sees them. */
const SETTING = {
  VERSION: 'version',
  OWN_NAMES: 'misNombres',
  LEGACY_OWN_ACCOUNTS: 'misCuentas',
  FORWARDING_EMAIL: 'correoReenvio',
  VERIFY_SENDER: 'verificarRemitente',
  USD_RATE: 'tasaUSD',
  CASH_COUNT_DAYS: 'diasConteo',
};
const DEFAULT_CASH_COUNT_DAYS = 15;

const splitList = (value) =>
  String(value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

class SettingsStore {
  constructor(repository) {
    this.repository = repository;
  }

  load() {
    const values = Object.fromEntries(this.repository.all('settings').map(({ key, value }) => [key, value]));
    return {
      version: values[SETTING.VERSION] ?? '',
      ownNames: splitList(values[SETTING.OWN_NAMES]),
      legacyOwnAccounts: splitList(values[SETTING.LEGACY_OWN_ACCOUNTS]),
      forwardingEmail: String(values[SETTING.FORWARDING_EMAIL] ?? '')
        .trim()
        .toLowerCase(),
      verifySender: String(values[SETTING.VERIFY_SENDER] ?? YES).toUpperCase() !== 'NO',
      usdRate: Number(values[SETTING.USD_RATE]) || 0,
      cashCountDays: Number(values[SETTING.CASH_COUNT_DAYS]) || DEFAULT_CASH_COUNT_DAYS,
    };
  }

  save(key, value) {
    const existing = this.repository.find('settings', (setting) => setting.key === key);
    this.repository.upsert('settings', existing, { key, value: String(value) });
  }

  isCurrentVersion() {
    return this.load().version === DATA_VERSION;
  }
}
