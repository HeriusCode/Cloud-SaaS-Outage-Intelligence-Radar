import React from 'react';
import { Loader2 } from 'lucide-react';

export default function Loading({ message = 'Đang đồng bộ dữ liệu giám sát...' }) {
  return (
    <div className="noc-card bg-noc-surface border border-noc-border rounded-xl p-10 flex flex-col items-center justify-center text-center min-h-[240px]">
      <Loader2 className="w-8 h-8 text-cyan-400 animate-spin mb-3" />
      <p className="text-sm font-medium text-slate-200">{message}</p>
      <p className="text-xs text-slate-400 mt-1">Hệ thống đang truy xuất trạng thái mới nhất</p>
    </div>
  );
}
