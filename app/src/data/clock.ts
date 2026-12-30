const BOGOTA_OFFSET_MS = 5 * 36e5;

/** Bogotá wall-clock time, in the format used to store dates: "2026-12-30 10:45". */
export const bogotaNow = (date = new Date()) => new Date(date.getTime() - BOGOTA_OFFSET_MS).toISOString().slice(0, 16).replace('T', ' ');
