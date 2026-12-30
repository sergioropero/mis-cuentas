const stripAccents = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Groups spellings of the same counterparty. Mirrors `counterpartyKey` in the Apps Script. */
export const counterpartyKey = (name: string) =>
  stripAccents(name.toUpperCase())
    .replace(/[^A-Z0-9@ ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const wordsOf = (name: string) =>
  stripAccents(name.toUpperCase())
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);

/** "Laura" matches "LAURA PÉREZ GÓMEZ" but not "LAURATEX". */
export function isSamePerson(shortName: string, fullName: string): boolean {
  const fullWords = wordsOf(fullName);
  const shortWords = wordsOf(shortName);
  return shortWords.length > 0 && shortWords.every((word) => fullWords.includes(word));
}
