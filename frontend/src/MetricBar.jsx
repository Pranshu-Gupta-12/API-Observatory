import { Activity, CheckCircle2, XCircle, Zap } from 'lucide-react';

export default function MetricBar({ total, up, down, avgResponseTime }) {
  const metrics = [
    {
      label: 'Total APIs',
      value: total,
      icon: Activity,
      color: 'text-accent',
      bg: 'bg-accent/10',
      border: 'border-accent/20',
    },
    {
      label: 'Operational',
      value: up,
      icon: CheckCircle2,
      color: 'text-up',
      bg: 'bg-up/10',
      border: 'border-up/20',
    },
    {
      label: 'Degraded',
      value: down,
      icon: XCircle,
      color: 'text-down',
      bg: 'bg-down/10',
      border: 'border-down/20',
    },
    {
      label: 'Avg Latency',
      value: `${avgResponseTime}ms`,
      icon: Zap,
      color: avgResponseTime > 500 ? 'text-warn' : 'text-up',
      bg: avgResponseTime > 500 ? 'bg-warn/10' : 'bg-up/10',
      border: avgResponseTime > 500 ? 'border-warn/20' : 'border-up/20',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
      {metrics.map(({ label, value, icon: Icon, color, bg, border }) => (
        <div
          key={label}
          className={`bg-surface border ${border} rounded-xl p-4 flex items-center gap-4`}
        >
          <div className={`${bg} rounded-lg p-2.5 shrink-0`}>
            <Icon className={`w-5 h-5 ${color}`} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted uppercase tracking-widest truncate">
              {label}
            </p>
            <p className={`text-2xl font-bold tabular ${color} leading-tight mt-0.5`}>
              {value}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
