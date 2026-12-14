import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { formatInr } from '../lib/validation';
import type { BudgetBreakdown, BudgetSummary } from '../lib/types';

interface BudgetPanelProps {
  budget: BudgetSummary;
  editable?: boolean;
  onChangeCategory?: (key: keyof BudgetBreakdown, value: number) => void;
}

const CATEGORY_META: Array<{
  key: keyof BudgetBreakdown;
  label: string;
  color: string;
}> = [
  { key: 'transportation', label: 'Transportation', color: '#07111F' },
  { key: 'accommodation', label: 'Accommodation', color: '#10263A' },
  { key: 'food', label: 'Food & Dining', color: '#D6B779' },
  { key: 'sightseeing', label: 'Sightseeing & Entry', color: '#2E5A88' },
  { key: 'activities', label: 'Activities & Experiences', color: '#64748B' },
  { key: 'local_transport', label: 'Local Transport', color: '#8D9BA9' },
  { key: 'miscellaneous', label: 'Miscellaneous Buffer', color: '#CBD5E1' },
];

export function BudgetPanel({ budget, editable = false, onChangeCategory }: BudgetPanelProps) {
  const total = Math.max(1, budget.totalEstimatedCost);

  const statusBadge =
    budget.status === 'over_budget'
      ? {
          icon: AlertTriangle,
          label: `Over target budget by ${formatInr(Math.abs(budget.remainingBudget))}`,
          classes: 'bg-rose-50 border-rose-200 text-rose-800',
        }
      : budget.status === 'tight_margin'
        ? {
            icon: Info,
            label: `Tight margin (${formatInr(budget.remainingBudget)} buffer remaining)`,
            classes: 'bg-amber-50 border-amber-200 text-amber-800',
          }
        : {
            icon: CheckCircle2,
            label: `Within budget (${formatInr(budget.remainingBudget)} remaining)`,
            classes: 'bg-[#F8F5EF] border-[#D6B779]/60 text-[#07111F]',
          };

  const StatusIcon = statusBadge.icon;

  return (
    <div className="bg-white border border-[#E5DFD3] rounded-xl p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-2xl font-bold text-[#07111F]">
            Smart Budget Calculator
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Estimated figures in INR for planning; actual bookings may vary by vendor and season.
          </p>
        </div>
        <div className={`px-3 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 ${statusBadge.classes}`}>
          <StatusIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{statusBadge.label}</span>
        </div>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-[#EFECE4]">
        <div>
          <p className="text-xs text-slate-500">Total Estimated Cost</p>
          <p className="font-mono text-xl font-semibold text-[#07111F] mt-1 tabular-nums">
            {formatInr(budget.totalEstimatedCost)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Per-Person Estimate</p>
          <p className="font-mono text-xl font-semibold text-[#07111F] mt-1 tabular-nums">
            {formatInr(budget.perPersonCost)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Daily Group Expense</p>
          <p className="font-mono text-xl font-semibold text-[#07111F] mt-1 tabular-nums">
            {formatInr(budget.dailyExpense)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Target Budget</p>
          <p className="font-mono text-xl font-semibold text-[#10263A] mt-1 tabular-nums">
            {formatInr(budget.userBudget)}
          </p>
        </div>
      </div>

      {/* Stacked Expense Distribution Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>Expense Distribution</span>
          <span className="font-mono tabular-nums">100% of {formatInr(budget.totalEstimatedCost)}</span>
        </div>
        <div className="h-3.5 w-full rounded-full overflow-hidden flex bg-[#F8F5EF]" role="img" aria-label="Expense distribution bar chart">
          {CATEGORY_META.map((cat) => {
            const val = budget.breakdown[cat.key];
            const pct = (val / total) * 100;
            if (pct <= 0) return null;
            return (
              <div
                key={cat.key}
                style={{ width: `${pct}%`, backgroundColor: cat.color }}
                title={`${cat.label}: ${formatInr(val)} (${pct.toFixed(1)}%)`}
              />
            );
          })}
        </div>
      </div>

      {/* Category Breakdown Table & Optional Editor */}
      <div className="space-y-3">
        {CATEGORY_META.map((cat) => {
          const val = budget.breakdown[cat.key];
          const pct = Math.round((val / total) * 100);
          return (
            <div
              key={cat.key}
              className="grid grid-cols-12 items-center gap-3 py-1.5 border-b border-[#EFECE4] last:border-b-0"
            >
              <div className="col-span-6 sm:col-span-5 flex items-center gap-2.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: cat.color }}
                  aria-hidden="true"
                />
                <label
                  htmlFor={`budget-${cat.key}`}
                  className="text-sm text-slate-700 font-medium truncate"
                >
                  {cat.label}
                </label>
              </div>

              <div className="col-span-2 text-right font-mono text-xs text-slate-500 tabular-nums">
                {pct}%
              </div>

              <div className="col-span-4 sm:col-span-5 text-right">
                {editable && onChangeCategory ? (
                  <input
                    id={`budget-${cat.key}`}
                    type="number"
                    min={0}
                    step={100}
                    value={val}
                    onChange={(e) => onChangeCategory(cat.key, Math.max(0, Number(e.target.value) || 0))}
                    className="w-full max-w-[140px] ml-auto text-right font-mono text-sm px-2.5 py-1.5 rounded-md border border-[#E5DFD3] focus:outline-none focus:border-[#07111F] tabular-nums"
                  />
                ) : (
                  <span className="font-mono text-sm font-semibold text-[#07111F] tabular-nums">
                    {formatInr(val)}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
