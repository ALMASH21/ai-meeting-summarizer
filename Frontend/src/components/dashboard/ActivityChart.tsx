import { useMemo } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { ActivityPoint } from '../../types'
import { Card, CardHeader } from '../ui/Card'
import { formatDuration } from '../../utils/format'

export function ActivityChart({ data }: { data: ActivityPoint[] }) {
  const totalSeconds = useMemo(
    () => data.reduce((total, point) => total + point.hours * 3600, 0),
    [data],
  )
  const totalMeetings = data.reduce((total, point) => total + point.meetings, 0)

  return (
    <Card>
      <CardHeader
        title="Meeting activity"
        description="Recorded conversations across the last eight weeks"
        action={
          <div className="text-right">
            <p className="font-serif text-[26px] leading-none tracking-[-0.02em] text-ink tabular">
              {totalMeetings}
            </p>
            <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
              {formatDuration(totalSeconds)} recorded
            </p>
          </div>
        }
      />
      <div className="px-2 pb-5 pt-5">
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 6, right: 18, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#AD4A27" stopOpacity={0.18} />
                  <stop offset="100%" stopColor="#AD4A27" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="2 6" vertical={false} stroke="#E4DCCF" />
              <XAxis
                dataKey="week"
                tickLine={false}
                axisLine={false}
                dy={10}
                tick={{ fontSize: 10, fill: '#9C9284', fontFamily: 'JetBrains Mono' }}
              />
              <YAxis
                allowDecimals={false}
                width={34}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fill: '#9C9284', fontFamily: 'JetBrains Mono' }}
              />
              <Tooltip
                cursor={{ stroke: '#D4C9B8', strokeWidth: 1 }}
                contentStyle={{
                  borderRadius: 14,
                  border: '1px solid #E4DCCF',
                  background: '#FFFFFF',
                  boxShadow: '0 18px 40px -20px rgba(27,23,19,0.3)',
                  fontSize: 12,
                  padding: '10px 12px',
                  fontFamily: 'Instrument Sans',
                }}
                labelStyle={{
                  color: '#9C9284',
                  fontFamily: 'JetBrains Mono',
                  fontSize: 9,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  marginBottom: 4,
                }}
                itemStyle={{ color: '#1B1713', fontWeight: 500 }}
              />
              <Area
                type="monotone"
                dataKey="meetings"
                name="Meetings"
                stroke="#1B1713"
                strokeWidth={1.8}
                fill="url(#activityFill)"
                dot={false}
                isAnimationActive={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: '#FFFFFF', fill: '#AD4A27' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </Card>
  )
}
