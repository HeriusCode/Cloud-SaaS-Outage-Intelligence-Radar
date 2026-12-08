import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function ErrorState({
  title = 'Không thể tải dữ liệu giám sát',
  message = 'Đã xảy ra lỗi khi kết nối tới Backend API.',
  onRetry,
}) {
  return (
    <div className="noc-card border border-rose-500/35 rounded-2xl p-8 flex flex-col items-center justify-center text-center min-h-[240px]">
      <div className="w-12 h-12 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-600 dark:text-rose-400 mb-3">
        <AlertTriangle className="w-6 h-6" />
      </div>
      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mt-1.5">{message}</p>
      <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-bold text-xs transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Thử kết nối lại
          </button>
        )}
        <Link
          to="/settings"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-noc-elevated dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-noc-border text-xs font-semibold transition-colors"
        >
          Kiểm tra cấu hình kết nối API
        </Link>
      </div>
    </div>
  );
}
