const DATA_VERSION = '2';
const TIME_ZONE = 'America/Bogota';
const MS_PER_DAY = 864e5;
const LOCAL_CURRENCY = 'COP';
const FOREIGN_CURRENCIES = ['USD', 'EUR'];

/** Account ids are the names already used in the sheet history. */
const ACCOUNT = {
  BANCOLOMBIA: 'Bancolombia',
  NEQUI: 'Nequi',
  LULO: 'Lulo',
  GLOBAL66: 'Global66',
  NU: 'Nu',
  CASH: 'Efectivo',
  BANCOLOMBIA_CARD: 'TC Bancolombia',
  DAVIBANK_CARD: 'TC Davibank',
};

/** Category names are user-facing content. */
const CATEGORY = {
  UNCATEGORIZED: 'Sin categoría',
  TRANSFERS: 'Transferencias',
  OTHER_INCOME: 'Otros ingresos',
  PAYROLL: 'Nómina',
  RETURNS: 'Rendimientos',
  UTILITIES: 'Servicios',
};

const formatDateTime = (date) => Utilities.formatDate(date, TIME_ZONE, 'yyyy-MM-dd HH:mm');
const formatDay = (date) => Utilities.formatDate(date, TIME_ZONE, 'yyyy-MM-dd');
