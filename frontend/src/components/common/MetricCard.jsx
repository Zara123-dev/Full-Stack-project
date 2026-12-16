import React from 'react';

export const MetricCard = ({
  title,
  value,
  change,
  trend = 'up',
  subtext,
  icon: Icon,
  iconColor = 'text-blue-500',
  variant,
}) => {
  return (
    <div className="neu-card p-6 transition-shadow duration-150">
      {/* Header with Title & Icon */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold tracking-wider text-crm-muted uppercase font-sans">
          {title}
        </span>
        {Icon && (
          <div className="neu-inset p-2 text-crm-accent" aria-hidden="true">
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>

      {/* Main Metric Value */}
      <div className="text-3xl font-semibold text-crm-heading tracking-tight mb-3">
        {value}
      </div>

      {/* Trend Indicator & Subtext */}
      <div className="flex items-center space-x-2 text-xs">
        {change && (
          <span
            className={`font-semibold text-xs ${
              trend === 'up' ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {trend === 'up' ? '↑' : '↓'} {change}
          </span>
        )}
        {subtext && <span className="text-crm-muted text-xs font-medium">{subtext}</span>}
      </div>
    </div>
  );
};
