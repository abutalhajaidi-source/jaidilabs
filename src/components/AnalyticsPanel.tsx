import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import type { AppEntry, DownloadEvent } from '../types';
import { formatNumber } from '../types';

interface AnalyticsPanelProps {
  apps: AppEntry[];
  events: DownloadEvent[];
}

export function AnalyticsPanel({ apps, events }: AnalyticsPanelProps) {
  const dailySeries = useMemo(() => {
    const days: { dayKey: string; label: string; downloads: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setUTCDate(now.getUTCDate() - i);
      const dayKey = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      });
      days.push({ dayKey, label, downloads: 0 });
    }
    const indexByDay = new Map(days.map((item, idx) => [item.dayKey, idx]));
    for (const ev of events) {
      const idx = indexByDay.get(ev.dayKey);
      if (idx !== undefined) {
        days[idx].downloads += 1;
      }
    }
    return days;
  }, [events]);

  const appBreakdown = useMemo(() => {
    return [...apps]
      .sort((a, b) => b.downloadCount - a.downloadCount)
      .slice(0, 6)
      .map((app) => ({
        name: app.name.replace(/^JAIDI\s+/i, ''),
        downloads: app.downloadCount,
      }));
  }, [apps]);

  const totalRecentEvents = events.length;
  const hasAnyDownloads = totalRecentEvents > 0 || apps.some((a) => a.downloadCount > 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-7 bg-[#0A1220] border border-slate-800/80 rounded-xl p-6 flex flex-col">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
          <div>
            <h3 className="font-display text-lg font-semibold text-white">
              Download velocity
            </h3>
            <p className="text-sm text-slate-400 mt-1">
              Last 7 days · live synced from Firestore
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-slate-400">
            {formatNumber(totalRecentEvents)} recent events
          </span>
        </div>

        <div className="flex-1 min-h-[240px]">
          {hasAnyDownloads ? (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={dailySeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="jaidiCyanFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#22D3EE" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="#64748B"
                  tick={{ fill: '#94A3B8', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  stroke="#64748B"
                  tick={{ fill: '#94A3B8', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F1A2D',
                    border: '1px solid rgba(148,163,184,0.2)',
                    borderRadius: '8px',
                    color: '#F1F5F9',
                    fontSize: '12px',
                  }}
                  labelStyle={{ color: '#94A3B8', marginBottom: '4px' }}
                />
                <Area
                  type="monotone"
                  dataKey="downloads"
                  name="Downloads"
                  stroke="#22D3EE"
                  strokeWidth={2}
                  fill="url(#jaidiCyanFill)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[240px] flex flex-col items-center justify-center text-center border border-dashed border-slate-800 rounded-lg px-6">
              <BarChart3 className="w-7 h-7 text-slate-600 mb-3" />
              <p className="text-sm font-medium text-slate-300">No download activity yet</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Real-time download events will appear here automatically as users download your APKs.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-5 bg-[#0A1220] border border-slate-800/80 rounded-xl p-6 flex flex-col">
        <div className="mb-6">
          <h3 className="font-display text-lg font-semibold text-white">Downloads by app</h3>
          <p className="text-sm text-slate-400 mt-1">All-time cumulative installs</p>
        </div>

        <div className="flex-1 min-h-[240px]">
          {appBreakdown.length > 0 && appBreakdown.some((item) => item.downloads > 0) ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart
                data={appBreakdown}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  stroke="#64748B"
                  tick={{ fill: '#94A3B8', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={84}
                  stroke="#64748B"
                  tick={{ fill: '#CBD5E1', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(34,211,238,0.06)' }}
                  contentStyle={{
                    backgroundColor: '#0F1A2D',
                    border: '1px solid rgba(148,163,184,0.2)',
                    borderRadius: '8px',
                    color: '#F1F5F9',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="downloads"
                  name="Downloads"
                  fill="#0EA5E9"
                  radius={[0, 4, 4, 0]}
                  barSize={18}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[240px] flex flex-col justify-center space-y-3 border border-dashed border-slate-800 rounded-lg px-5">
              {apps.length === 0 ? (
                <p className="text-sm text-slate-400 text-center">Add an app to track downloads.</p>
              ) : (
                apps.slice(0, 4).map((app) => (
                  <div key={app.id} className="flex items-center justify-between text-sm">
                    <span className="text-slate-300 truncate">{app.name}</span>
                    <span className="font-mono-tabular text-slate-500">
                      {formatNumber(app.downloadCount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
