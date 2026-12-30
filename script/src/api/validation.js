/** Errors raised here are shown in the app, so their messages are in Spanish. */
function ensure(condition, message) {
  if (!condition) throw new Error(message);
}

const CURRENCIES = [LOCAL_CURRENCY, ...FOREIGN_CURRENCIES];
const isBlank = (value) => value === '' || value === null || value === undefined;

const Validate = {
  text: (value, maxLength = 80) =>
    String(value ?? '')
      .trim()
      .slice(0, maxLength),

  requiredText(value, message, maxLength) {
    const result = Validate.text(value, maxLength);
    ensure(result, message);
    return result;
  },

  number(value, message = 'Revisa el monto') {
    ensure(!isBlank(value) && Number.isFinite(Number(value)), message);
    return Number(value);
  },

  positiveAmount(value) {
    const amount = Validate.number(value);
    ensure(amount > 0, 'Revisa el monto');
    return amount;
  },

  nonNegativeAmount(value) {
    const amount = Validate.number(value);
    ensure(amount >= 0, 'Revisa el monto');
    return amount;
  },

  /** The phone creates the ids, so sending something twice does not duplicate it. */
  id(value, prefix) {
    ensure(new RegExp(`^${prefix}-[\\w-]{8,60}$`).test(value), 'Identificador no válido');
    return value;
  },

  dateTime(value) {
    ensure(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value.replace(' ', 'T')}Z`)), 'Revisa la fecha');
    return value;
  },

  day(value, message = 'Fecha no válida') {
    ensure(/^\d{4}-\d{2}-\d{2}$/.test(value ?? '') && !Number.isNaN(Date.parse(value)), message);
    return value;
  },

  month(value) {
    ensure(/^\d{4}-(0[1-9]|1[0-2])$/.test(value), 'Revisa el mes');
    return value;
  },

  dayOfMonth(value) {
    const day = Number(value);
    ensure(!isBlank(value) && Number.isInteger(day) && day >= 1 && day <= 31, 'El día va de 1 a 31');
    return day;
  },

  oneOf(value, options, message) {
    ensure(options.includes(value), message);
    return value;
  },

  currency: (value) => Validate.oneOf(value || LOCAL_CURRENCY, CURRENCIES, 'Moneda no válida'),
  token: (value, fallback) => (/^[\w-]{1,30}$/.test(value ?? '') ? value : fallback),
};
