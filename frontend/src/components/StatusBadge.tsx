import type { ReactNode } from 'react';

type Status = 'passed' | 'failed' | 'warned' | 'skipped' | 'running' | 'pending' | 'completed';

const STATUS_CLASS: Record<Status, string> = {
  passed: 'bg-green-100 text-green-800 border-green-200',
  failed: 'bg-red-100 text-red-800 border-red-200',
  warned: 'bg-amber-100 text-amber-800 border-amber-200',
  skipped: 'bg-slate-100 text-slate-700 border-slate-200',
  running: 'bg-blue-100 text-blue-800 border-blue-200',
  pending: 'bg-zinc-100 text-zinc-700 border-zinc-200',
  completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};

export function StatusBadge({ status, children }: { status: Status; children?: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${STATUS_CLASS[status]}`}>
      {children || status}
    </span>
  );
}
