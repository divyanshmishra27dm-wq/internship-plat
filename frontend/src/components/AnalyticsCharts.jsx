import React from 'react';

const PALETTE = ['#18448C', '#10B981', '#F59E0B', '#E31E24', '#6366F1', '#0EA5E9', '#64748B'];

// 1. Reusable Donut / Pie Chart (SVG)
export function PieChartCard({ title, subtitle, data = [] }) {
  const total = data.reduce((sum, d) => sum + (d.value || 0), 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs flex flex-col justify-between">
      <div>
        <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
        {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
      </div>

      {total === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400">No data available</div>
      ) : (
        <div className="mt-4 flex flex-col sm:flex-row items-center gap-5">
          <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
              {data.map((slice, idx) => {
                if (!slice.value) return null;
                const percent = slice.value / total;
                const dashArray = `${percent * circumference} ${circumference}`;
                const dashOffset = -cumulativePercent * circumference;
                cumulativePercent += percent;
                const color = slice.color || PALETTE[idx % PALETTE.length];

                return (
                  <circle
                    key={slice.label}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="transparent"
                    stroke={color}
                    strokeWidth="22"
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-lg font-extrabold text-slate-900">{total}</span>
              <span className="text-[9px] font-bold text-slate-400 uppercase">Total</span>
            </div>
          </div>

          <div className="flex-1 w-full space-y-1.5">
            {data.map((slice, idx) => {
              const color = slice.color || PALETTE[idx % PALETTE.length];
              const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
              return (
                <div key={slice.label} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                    <span className="text-slate-700 font-semibold truncate">{slice.label}</span>
                  </div>
                  <span className="font-extrabold text-slate-900 shrink-0 ml-2">
                    {slice.value} <span className="text-[10px] font-normal text-slate-400">({pct}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// 2. Stacked Bar Chart (SVG / Flex)
export function StackedBarChartCard({ title, subtitle, rows = [], series = [] }) {
  const maxTotal = Math.max(
    1,
    ...rows.map((r) => series.reduce((sum, s) => sum + (r[s.key] || 0), 0))
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
          {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {series.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5 text-[10px] font-bold text-slate-600">
              <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400">No data available</div>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => {
            const rowTotal = series.reduce((sum, s) => sum + (row[s.key] || 0), 0);
            return (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 truncate pr-2">{row.label}</span>
                  <span className="text-[11px] font-extrabold text-slate-600 shrink-0">{rowTotal}</span>
                </div>
                <div className="w-full h-5 bg-slate-100 rounded-lg overflow-hidden flex">
                  {series.map((s) => {
                    const val = row[s.key] || 0;
                    if (!val) return null;
                    const widthPct = (val / maxTotal) * 100;
                    return (
                      <div
                        key={s.key}
                        style={{ width: `${widthPct}%`, backgroundColor: s.color }}
                        title={`${s.label}: ${val}`}
                        className="h-full flex items-center justify-center text-[9px] font-extrabold text-white transition-all"
                      >
                        {widthPct >= 8 ? val : ''}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// 3. Vertical Bar Chart
export function BarChartCard({ title, subtitle, bars = [], color = '#18448C' }) {
  const maxVal = Math.max(1, ...bars.map((b) => b.value || 0));

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
      <div>
        <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
        {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
      </div>

      {bars.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400">No data available</div>
      ) : (
        <div className="pt-4">
          <div className="h-44 flex items-end gap-2 sm:gap-3 border-b border-slate-200 pb-1">
            {bars.map((b) => {
              const heightPct = Math.max(4, Math.round(((b.value || 0) / maxVal) * 100));
              return (
                <div key={b.label} className="flex-1 flex flex-col items-center justify-end h-full min-w-0 group">
                  <span className="text-[10px] font-extrabold text-slate-700 mb-1">{b.value}</span>
                  <div
                    style={{ height: `${heightPct}%`, backgroundColor: b.color || color }}
                    title={`${b.label}: ${b.value}`}
                    className="w-full max-w-[42px] rounded-t-lg transition-all group-hover:opacity-85"
                  />
                </div>
              );
            })}
          </div>
          <div className="flex items-start gap-2 sm:gap-3 pt-2">
            {bars.map((b) => (
              <div key={b.label} className="flex-1 text-center text-[10px] font-semibold text-slate-600 truncate" title={b.label}>
                {b.label}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
