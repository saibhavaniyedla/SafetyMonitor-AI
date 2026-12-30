import React from 'react';

interface PPEBarChartProps {
  helmet: number;
  vest: number;
  gloves: number;
}

const PPEBarChart: React.FC<PPEBarChartProps> = ({ helmet, vest, gloves }) => {
  const total = helmet + vest + gloves;
  const helmetPercent = total > 0 ? (helmet / total) * 100 : 0;
  const vestPercent = total > 0 ? (vest / total) * 100 : 0;
  const glovesPercent = total > 0 ? (gloves / total) * 100 : 0;

  const ppeData = [
    {
      label: 'Helmet',
      value: helmet,
      percent: helmetPercent,
      color: 'from-blue-500 to-blue-400',
      shadowColor: 'shadow-blue-500/50',
      textColor: 'text-blue-400',
      bgColor: 'bg-blue-500/10',
      borderColor: 'border-blue-500/20'
    },
    {
      label: 'Vest',
      value: vest,
      percent: vestPercent,
      color: 'from-yellow-500 to-yellow-400',
      shadowColor: 'shadow-yellow-500/50',
      textColor: 'text-yellow-400',
      bgColor: 'bg-yellow-500/10',
      borderColor: 'border-yellow-500/20'
    },
    {
      label: 'Gloves',
      value: gloves,
      percent: glovesPercent,
      color: 'from-red-500 to-red-400',
      shadowColor: 'shadow-red-500/50',
      textColor: 'text-red-400',
      bgColor: 'bg-red-500/10',
      borderColor: 'border-red-500/20'
    }
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="space-y-3">
        {ppeData.map((item) => (
          <div key={item.label} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wide">
                {item.label} Violations
              </span>
              <span className={`text-sm font-bold ${item.textColor}`}>{item.value}</span>
            </div>
            <div className="w-full bg-slate-700/40 rounded-full h-3 overflow-hidden border border-slate-600/50">
              <div
                className={`h-full bg-gradient-to-r ${item.color} rounded-full transition-all duration-500 shadow-lg ${item.shadowColor}`}
                style={{ width: `${item.percent}%` }}
              />
            </div>
            <p className="text-xs text-slate-400">{item.percent.toFixed(1)}%</p>
          </div>
        ))}
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-700/50">
        {ppeData.map((item) => (
          <div
            key={item.label}
            className={`text-center p-2 ${item.bgColor} rounded-lg border ${item.borderColor}`}
          >
            <p className="text-xs text-slate-400">{item.label}</p>
            <p className={`text-lg font-black ${item.textColor}`}>{item.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default PPEBarChart;
