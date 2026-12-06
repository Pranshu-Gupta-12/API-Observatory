import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { formatTime } from './utils/time';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-elevated border border-border rounded-lg px-3 py-2 shadow-xl">
      <p className="text-xs text-muted mb-1">{label}</p>
      <p className="text-sm font-semibold text-accent tabular">
        {payload[0].value}ms
      </p>
    </div>
  );
}

export default function ResponseChart({ logs }) {
  const sorted = [...logs].sort(
  (a, b) => new Date(a.created_at) - new Date(b.created_at)
  );

  const data = sorted.map((l) => ({
    time: formatTime(new Date(l.created_at).getTime()),
    responseTime: l.response_time_ms,
    ok: l.status_code >= 200 && l.status_code < 400,
  }));

  const avg =
  data.length > 0
    ? Math.round(data.reduce((s, d) => s + d.responseTime, 0) / data.length)
    : 0;
  const max = Math.max(...data.map((d) => d.responseTime));
  const yDomain = [0, Math.ceil(max * 1.25)];

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-medium text-muted uppercase tracking-widest">
          Response Time Trend
        </p>
        <span className="text-xs text-muted tabular">
          Avg <span className="text-accent font-semibold">{avg}ms</span>
        </span>
      </div>
      <div className="bg-obsidian border border-border rounded-xl p-4">
        <ResponsiveContainer width="100%" height={160}>
          <LineChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -16 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2A3050" vertical={false} />
            <XAxis
              dataKey="time"
              tick={{ fill: '#94A3B8', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              domain={yDomain}
              tick={{ fill: '#94A3B8', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `${v}ms`}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#3B82F6', strokeWidth: 1, strokeDasharray: '4 4' }} />
            <ReferenceLine y={avg} stroke="#3B82F6" strokeDasharray="4 4" strokeOpacity={0.5} />
            <Line
              type="monotone"
              dataKey="responseTime"
              stroke="#3B82F6"
              strokeWidth={2}
              dot={(props) => {
                const { cx, cy, payload } = props;
                const color = payload.ok ? '#10B981' : '#EF4444';
                return <circle key={`dot-${cx}-${cy}`} cx={cx} cy={cy} r={3.5} fill={color} stroke="#141720" strokeWidth={1.5} />;
              }}
              activeDot={{ r: 5, fill: '#3B82F6', stroke: '#141720', strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-muted mt-2">
        Colored dots: <span className="text-up">green</span> = 2xx · <span className="text-down">red</span> = error
      </p>
    </div>
  );
}
