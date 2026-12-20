import React from 'react';

export function ChartTooltip({ active, payload, label, labelFormatter, valueFormatter }) {
  if (!active || !payload || payload.length === 0) return null;

  const heading = labelFormatter ? labelFormatter(label, payload) : label;

  return (
    <div className="rounded-xl bg-navy-950/95 border border-champagne-400/30 shadow-nav px-3.5 py-2.5 backdrop-blur-md text-warm-ivory min-w-[140px]">
      {heading && (
        <p className="text-[11px] font-bold text-champagne-300 tracking-wide mb-1.5 pb-1 border-b border-white/10">
          {heading}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.name}-${idx}`} className="flex items-center justify-between gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || entry.payload?.fill || '#7657E8' }}
              />
              {entry.name}
            </span>
            <span className="font-bold text-white tabular-nums">
              {valueFormatter ? valueFormatter(entry.value, entry.name) : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
