import type { RateTrend } from '../../domain/rates';

export const LINE_WIDTH = 320;
export const LINE_HEIGHT = 96;
const MARGIN = 10;
/** A smaller change than this part of the rate looks almost flat, as it is. */
const MIN_RANGE = 0.01;

export interface ChartPoint {
  date: string;
  x: number;
  y: number;
}

/** Each day is in the middle of its column, so it stays above its button. */
export function chartPoints({ days, lowest, highest }: RateTrend): ChartPoint[] {
  const range = Math.max(highest - lowest, highest * MIN_RANGE);
  const bottom = (highest + lowest - range) / 2;
  const column = LINE_WIDTH / days.length;
  return days.flatMap(({ date, pesos }, index) => {
    if (pesos === null) return [];
    const y = LINE_HEIGHT - MARGIN - ((pesos - bottom) / range) * (LINE_HEIGHT - 2 * MARGIN);
    return [{ date, x: Math.round((index + 0.5) * column), y: Math.round(y * 10) / 10 }];
  });
}
