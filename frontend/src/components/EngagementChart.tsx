import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { EngagementValues } from '../types'

const metricLines = [
  { key: 'attendance_pct', name: 'Attendance', color: '#3468e8' },
  { key: 'assignment_completion_pct', name: 'Assignments', color: '#31a98b' },
  { key: 'learning_engagement_pct', name: 'Learning engagement', color: '#e3a439' },
] as const

export function EngagementChart({ previous, current }: { previous: EngagementValues; current: EngagementValues }) {
  const rows = [
    { period: 'Previous', ...previous },
    { period: 'Current', ...current },
  ]

  return (
    <div className="chart-wrap" role="img" aria-label="Line chart comparing previous and current engagement percentages">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 12, right: 12, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="#edf0f5" vertical={false} />
          <XAxis dataKey="period" axisLine={false} tickLine={false} tick={{ fill: '#778197', fontSize: 12 }} dy={8} />
          <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: '#778197', fontSize: 11 }} />
          <Tooltip
            contentStyle={{ borderRadius: 12, border: '1px solid #e8ebf2', boxShadow: '0 8px 28px #26345112' }}
            formatter={(value) => [`${Number(value).toFixed(0)}%`, '']}
          />
          <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11, paddingTop: 12 }} />
          {metricLines.map((line) => (
            <Line
              key={line.key}
              type="monotone"
              dataKey={line.key}
              name={line.name}
              stroke={line.color}
              strokeWidth={2.5}
              dot={{ r: 4, strokeWidth: 2, fill: '#fff' }}
              activeDot={{ r: 6, strokeWidth: 0 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
