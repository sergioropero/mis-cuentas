import { useState } from 'react';
import type { RateTrend } from '../../domain/rates';
import { currencyName } from '../../ui/currencies';
import { formatDay, formatMoney, formatWeekday } from '../../ui/format';
import layout from '../../ui/layout.module.css';
import text from '../../ui/text.module.css';
import css from './CurrencyRate.module.css';
import { chartPoints, LINE_HEIGHT, LINE_WIDTH } from './chartPoints';

function changeText({ change, lowest, highest }: RateTrend): string {
  if (Math.abs(change) < 1) return lowest === highest ? 'Sin cambios en la semana' : 'Igual que hace una semana';
  return `${change > 0 ? 'Subió' : 'Bajó'} ${formatMoney(Math.abs(change))} en la semana`;
}

interface WeekChartProps {
  trend: RateTrend;
  selected: string;
  onSelect: (date: string) => void;
}

/** The line and, below it, one button per day to read its value. */
function WeekChart({ trend, selected, onSelect }: WeekChartProps) {
  const points = chartPoints(trend);
  const current = points.find((point) => point.date === selected);
  return (
    <div>
      <svg className={css.chart} viewBox={`0 0 ${LINE_WIDTH} ${LINE_HEIGHT}`} aria-hidden>
        {current && <line className={css.guide} x1={current.x} x2={current.x} y1={0} y2={LINE_HEIGHT} />}
        <polyline className={css.line} points={points.map(({ x, y }) => `${x},${y}`).join(' ')} />
        {current && <circle className={css.marker} cx={current.x} cy={current.y} r={5} />}
      </svg>
      <div className={css.days}>
        {trend.days.map(({ date, pesos }) => (
          <button
            key={date}
            type="button"
            disabled={pesos === null}
            aria-pressed={date === selected}
            aria-label={`${formatWeekday(date)}${pesos === null ? ', sin tasa' : `, ${formatMoney(pesos)}`}`}
            onClick={() => onSelect(date)}
          >
            {Number(date.slice(8))}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CurrencyRate({ currency, trend }: { currency: string; trend: RateTrend }) {
  const { current, days, lowest, highest } = trend;
  const [chosen, setChosen] = useState<string | null>(null);
  const selected = days.find((day) => day.date === chosen && day.pesos !== null) ?? current;
  const hasChart = days.filter((day) => day.pesos !== null).length > 1;
  return (
    <section className={layout.panel} aria-label={currencyName(currency).title}>
      <div className={layout.line}>
        <h2>{currencyName(currency).title}</h2>
        <span className={text.note}>{formatDay(selected.date)}</span>
      </div>
      <p className={css.value} aria-live="polite">
        {formatMoney(selected.pesos ?? current.pesos)}
      </p>
      {hasChart ? (
        <>
          <p className={text.note}>
            {changeText(trend)}. Entre {formatMoney(lowest)} y {formatMoney(highest)}.
          </p>
          <WeekChart trend={trend} selected={selected.date} onSelect={setChosen} />
        </>
      ) : (
        <p className={text.note}>La gráfica aparece cuando haya tasas de dos días.</p>
      )}
    </section>
  );
}
