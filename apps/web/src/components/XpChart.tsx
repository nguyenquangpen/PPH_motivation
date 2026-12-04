import { useState, type CSSProperties } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import { api } from '../api/endpoints';
import { qk } from '../api/queries';
import { ErrorCard } from './ui';

type Range = 'week' | 'month';

/** Week = Monday–Sunday containing today; Month = every day of today's month. Dates are 'YYYY-MM-DD' in the Owner timezone. */
export function chartRange(range: Range, today: string): { from: string; to: string } {
  const d = DateTime.fromISO(today);
  const a = range === 'week' ? d.startOf('week') : d.startOf('month');
  const b = range === 'week' ? d.endOf('week') : d.endOf('month');
  return { from: a.toISODate()!, to: b.toISODate()! };
}

const signed = (n: number) => (n > 0 ? `+${n.toLocaleString('en-US')}` : n < 0 ? `−${Math.abs(n).toLocaleString('en-US')}` : '0');

export function XpChartCard({ today }: { today: string }) {
  const [range, setRange] = useState<Range>('week');
  const { from, to } = chartRange(range, today);
  const q = useQuery({ queryKey: [...qk.xp, 'daily', from, to], queryFn: () => api.xpDaily(from, to) });
  const days = q.data?.days ?? [];
  const earned = days.reduce((s, x) => s + x.earned, 0);
  const lost = days.reduce((s, x) => s + x.lost, 0);
  const max = Math.max(1, ...days.map((x) => Math.max(x.earned, x.lost)));
  const h = (v: number) => (v <= 0 ? 0 : Math.max(4, Math.round((v / max) * 100)));
  const month = range === 'month';
  return (
    <section className="card" aria-labelledby="xpchart-h">
      <div className="mb-4 flex items-center justify-between text-[15.5px] font-bold">
        <h2><span id="xpchart-h">{month ? 'XP this month' : 'XP this week'}</span></h2>
        <div className="seg" role="group" aria-label="Chart range">
          <button type="button" className="seg-item" aria-pressed={!month} onClick={() => setRange('week')}>Week</button>
          <button type="button" className="seg-item" aria-pressed={month} onClick={() => setRange('month')}>Month</button>
        </div>
      </div>
      {q.isError ? <ErrorCard error={q.error} onRetry={() => void q.refetch()} title="Could not load the XP chart" /> : (
        <div className="flex gap-[26px]">
          <div className="min-w-0 flex-1">
            <div
              className={`flex h-[190px] items-end justify-between border-b border-[#eef0f6] px-1.5 ${month ? 'gap-[3px]' : ''}`}
              role="group" aria-label={`Daily XP, ${from} to ${to}`} data-testid="xp-bars"
            >
              {days.map((x, i) => (
                <div key={x.date} className="flex h-full min-w-0 flex-1 items-end justify-center gap-1"
                  title={`${x.date}: earned ${x.earned}, lost ${x.lost}`} data-date={x.date}>
                  <i className={`bar-rise block rounded-t-[9px] rounded-b-[3px] bg-gradient-to-b from-[#7b61f5] to-[#4c33c4] ${month ? 'w-[7px]' : 'w-[14px]'}`}
                    style={{ height: `${h(x.earned)}%`, '--i': i } as CSSProperties} data-kind="earned" role="img" title={`Earned ${x.earned} XP on ${x.date}`} aria-label={`Earned ${x.earned} XP on ${x.date}`} />
                  <i className={`bar-rise block rounded-t-[9px] rounded-b-[3px] bg-[#e5484d] ${month ? 'w-[7px]' : 'w-[14px]'}`}
                    style={{ height: `${h(x.lost)}%`, '--i': i } as CSSProperties} data-kind="lost" role="img" title={`Lost ${x.lost} XP on ${x.date}`} aria-label={`Lost ${x.lost} XP on ${x.date}`} />
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between px-1.5 text-xs text-mut">
              {days.map((x, i) => {
                const dt = DateTime.fromISO(x.date);
                const label = month ? (i % 5 === 0 || dt.day === dt.daysInMonth ? String(dt.day) : '') : dt.setLocale('en-GB').toFormat('ccc');
                return <span key={x.date} className="min-w-0 flex-1 text-center">{label}</span>;
              })}
            </div>
            <div className="mt-3 flex gap-4 text-xs text-mut">
              <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-[#5b3fd1]" />Earned</span>
              <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-[#e5484d]" />Lost</span>
            </div>
          </div>
          <table className="sr-only">
            <caption>{`Daily XP, ${from} to ${to}`}</caption>
            <thead><tr><th scope="col">Date</th><th scope="col">Earned XP</th><th scope="col">Lost XP</th></tr></thead>
            <tbody>
              {days.map((x) => (
                <tr key={x.date}><th scope="row">{x.date}</th><td>{signed(x.earned)}</td><td>{x.lost > 0 ? `−${x.lost.toLocaleString('en-US')}` : '0'}</td></tr>
              ))}
            </tbody>
          </table>
          <dl className="flex w-[110px] shrink-0 flex-col justify-center gap-4" aria-label="Totals">
            <div><dt className="text-xs text-mut">Earned</dt><dd className="text-[20px] font-extrabold">{earned.toLocaleString('en-US')}</dd></div>
            <div><dt className="text-xs text-mut">Lost</dt><dd className="text-[20px] font-extrabold text-red-text">{lost > 0 ? `−${lost.toLocaleString('en-US')}` : '0'}</dd></div>
            <div><dt className="text-xs text-mut">Net</dt><dd className="text-[20px] font-extrabold">{signed(earned - lost)}</dd></div>
          </dl>
        </div>
      )}
    </section>
  );
}
