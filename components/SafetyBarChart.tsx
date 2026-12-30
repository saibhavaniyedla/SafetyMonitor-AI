import React from 'react';

interface SafetyBarChartProps {
  safe: number;
  unsafe: number;
}

const SafetyBarChart: React.FC<SafetyBarChartProps> = ({ safe, unsafe }) => {
  const total = safe + unsafe;
  const safePercent = total > 0 ? (safe / total) * 100 : 0;
  const unsafePercent = total > 0 ? (unsafe / total) * 100 : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="space-y-3">
        {/* Safe Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wide">Safe Audits</span>
            <span className="text-sm font-bold text-green-400">{safe}</span>
          </div>
          <div className="w-full bg-slate-700/40 rounded-full h-3 overflow-hidden border border-slate-600/50">
            <div
              className="h-full bg-gradient-to-r from-green-500 to-green-400 rounded-full transition-all duration-500 shadow-lg shadow-green-500/50"
              style={{ width: `${safePercent}%` }}
            />
          </div>
          <p className="text-xs text-slate-400">{safePercent.toFixed(1)}%</p>
        </div>

        {/* Unsafe Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wide">Unsafe Audits</span>
            <span className="text-sm font-bold text-red-400">{unsafe}</span>
          </div>
          <div className="w-full bg-slate-700/40 rounded-full h-3 overflow-hidden border border-slate-600/50">
            <div
              className="h-full bg-gradient-to-r from-red-500 to-red-400 rounded-full transition-all duration-500 shadow-lg shadow-red-500/50"
              style={{ width: `${unsafePercent}%` }}
            />
          </div>
          <p className="text-xs text-slate-400">{unsafePercent.toFixed(1)}%</p>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-700/50">
        <div className="text-center p-2 bg-green-500/10 rounded-lg border border-green-500/20">
          <p className="text-xs text-slate-400">Safe</p>
          <p className="text-lg font-black text-green-400">{safe}</p>
        </div>
        <div className="text-center p-2 bg-red-500/10 rounded-lg border border-red-500/20">
          <p className="text-xs text-slate-400">Unsafe</p>
          <p className="text-lg font-black text-red-400">{unsafe}</p>
        </div>
      </div>
    </div>
  );
};

export default SafetyBarChart;
