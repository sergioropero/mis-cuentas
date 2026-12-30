/** Pure helpers to read amounts, dates and text from bank notices. */
const MONTH_NUMBERS = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12 };
const padTwo = (value) => String(Number(value)).padStart(2, '0');

/** "44.900,00", "12,450.00", "23,000", "78.000", "3000000" and "20,00" become numbers. */
function parseAmount(value) {
  const digits = String(value)
    .replace(/[^\d.,]/g, '')
    .replace(/[.,]+$/, '');
  if (!digits) return null;
  const decimals = digits.match(/[.,](\d{1,2})$/); // one or two final digits are decimals
  const whole = decimals ? digits.slice(0, -decimals[0].length) : digits;
  const amount = Number(whole.replace(/[.,]/g, '') + (decimals ? `.${decimals[1]}` : ''));
  return Number.isNaN(amount) ? null : amount;
}

function dateParts(value) {
  let match = value.match(/(\d{4})\/(\d{1,2})\/(\d{1,2})/);
  if (match) return { year: match[1], month: match[2], day: match[3] };
  match = value.match(/(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})/);
  if (match) return { day: match[1], month: match[2], year: match[3] };
  match = value.match(/(\d{1,2})\s+(?:de\s+)?([a-z]{3})[a-z]*\.?\s+(?:de\s+)?(\d{4})/i);
  return match ? { day: match[1], month: MONTH_NUMBERS[match[2].toLowerCase()], year: match[3] } : null;
}

/** Reads dd/mm/yy, dd/mm/yyyy, yyyy/mm/dd, "4 de diciembre de 2026" and "18 dic. 2026". */
function parseDate(value) {
  const parts = dateParts(value);
  if (!parts?.month || parts.month > 12 || parts.day > 31) return null;
  const year = parts.year.length === 2 ? `20${parts.year}` : parts.year;
  return `${year}-${padTwo(parts.month)}-${padTwo(parts.day)}`;
}

function parseTime(value) {
  const match = String(value ?? '').match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])?/i);
  if (!match) return '00:00';
  const [, hourText, minutes, period] = match;
  const isAfternoon = period?.toLowerCase() === 'p';
  const hour = period ? (Number(hourText) % 12) + (isAfternoon ? 12 : 0) : Number(hourText);
  return `${padTwo(hour)}:${minutes}`;
}

const HTML_ENTITIES = [
  [/&nbsp;|&#160;/gi, ' '],
  [/&#0?36;/g, '$'],
  [/&bull;|&#8226;/gi, '•'],
  [/&aacute;/gi, 'á'],
  [/&eacute;/gi, 'é'],
  [/&iacute;/gi, 'í'],
  [/&oacute;/gi, 'ó'],
  [/&uacute;/gi, 'ú'],
  [/&ntilde;/gi, 'ñ'],
  [/&quot;/gi, '"'],
  [/&#0?39;/g, "'"],
  [/&amp;/gi, '&'],
];

function toPlainText(html) {
  const withoutTags = String(html ?? '')
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  const decoded = HTML_ENTITIES.reduce((result, [entity, character]) => result.replace(entity, character), withoutTags);
  return decoded
    .replace(/[|\u00a0\u200b\u200c\ufeff]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const minutesBetween = (a, b) => Math.abs(Date.parse(`${a.replace(' ', 'T')}Z`) - Date.parse(`${b.replace(' ', 'T')}Z`)) / 60000;
