import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { GoalDto } from '@pph/shared';
import { daysLeftLabel, fmtN, goalName, WARNING_EN } from '../lib/goalText';
import { KebabMenu, type MenuItem } from './KebabMenu';

function Ring({ percent, warn }: { percent: number; warn: boolean }) {
  const p = Math.max(0, Math.min(100, percent));
  const size = 56, stroke = 6, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const color = p >= 100 ? 'stroke-grn' : warn ? 'stroke-org' : 'stroke-pri';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-surface" />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          className={`${color} ring-fill`} style={{ '--ring-c': c } as CSSProperties} strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xs font-extrabold tabular-nums">{Math.round(p)}%</span>
    </div>
  );
}

/** Goal tile: progress ring, name, category, deadline. Edit/Delete live in the "⋯" menu. */
export function GoalCard({ g, menu }: { g: GoalDto; menu?: MenuItem[] }) {
  const p = g.progress;
  const warn = p.warnings.length > 0;
  if (g.isSystem) {
    return (
      <div className="card card-lift flex min-w-0 items-start gap-2" data-testid="system-goal-card">
        <div className="min-w-0 flex-1">
          <Link to={`/goals/${g.id}`} className="block truncate font-bold hover:underline" title={goalName(g)}>{goalName(g)}</Link>
          <p className="mt-1 text-xs text-mut">Tasks without a Goal · {fmtN(p.completedContribution)} contributed</p>
        </div>
        {menu && <KebabMenu items={menu} label="Goal actions" />}
      </div>
    );
  }
  return (
    <div className="card card-lift flex min-w-0 items-start gap-3">
      <Ring percent={p.displayPercent} warn={warn} />
      <div className="min-w-0 flex-1">
        <Link to={`/goals/${g.id}`} className="block truncate font-bold hover:underline" title={g.title}>
          {g.icon ? `${g.icon} ` : ''}{g.title}
        </Link>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span className="pill-pri">{g.categoryName}</span>
          {p.overflowContribution > 0 && <span className="pill-grn">+{p.overflowContribution} over target</span>}
          {p.warnings.map((w) => <span key={w} className="pill-org">{WARNING_EN[w] ?? w}</span>)}
        </div>
        <p className={`mt-1.5 text-xs ${warn ? 'font-semibold text-org-text' : 'text-mut'}`}>{daysLeftLabel(p.daysRemaining)}</p>
      </div>
      {menu && <KebabMenu items={menu} label="Goal actions" />}
    </div>
  );
}
