import React from 'react';
import { Inbox } from 'lucide-react';

export default function EmptyState({
  title = 'Không có dữ liệu phù hợp',
  description = 'Chưa có bản ghi nào khớp với bộ lọc hiện tại hoặc Backend chưa ghi nhận dữ liệu.',
  actionLabel,
  onAction,
}) {
  return (
    <div className="noc-card border border-slate-200 dark:border-noc-border rounded-2xl p-8 flex flex-col items-center justify-center text-center min-h-[220px]">
      <div className="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-noc-border flex items-center justify-center text-slate-500 dark:text-slate-400 mb-3">
        <Inbox className="w-5 h-5" />
      </div>
      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">{title}</h3>
      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mt-1">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-3.5 py-1.5 rounded-xl bg-sky-500/12 hover:bg-sky-500/20 dark:bg-noc-elevated dark:hover:bg-cyan-500/20 border border-sky-400/40 dark:border-noc-border text-sky-700 dark:text-cyan-300 text-xs font-semibold transition-colors cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
