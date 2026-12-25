import { useCallback, useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import { Clock, AlertOctagon, TrendingUp, Rocket, BarChart3, RefreshCw } from 'lucide-react';
import { getIncidentAnalytics, getDeploymentAnalytics } from '../api/analytics';
import PageHeader from '../components/common/PageHeader';
import StatCard from '../components/common/StatCard';
import LoadingState from '../components/common/LoadingState';
import ErrorBanner from '../components/common/ErrorBanner';
import EmptyState from '../components/common/EmptyState';
import { formatDuration } from '../utils/formatters';

const SEVERITY_COLORS = {
  Critical: '#ef4444',
  High: '#f97316',
  Medium: '#f59e0b',
  Low: '#64748b',
};

const INC_STATUS_COLORS = {
  Open: '#ef4444',
  Investigating: '#f59e0b',
  Resolved: '#10b981',
};

const DEP_STATUS_COLORS = {
  Success: '#10b981',
  Failed: '#ef4444',
  'In Progress': '#2563eb',
};

const TOOLTIP_STYLE = {
  backgroundColor: '#0b1224',
  border: '1px solid #1b2a4b',
  borderRadius: '10px',
  color: '#f8fafc',
  fontSize: '12px',
  padding: '8px 12px',
};

const ChartCard = ({ title, subtitle, children, isEmpty, emptyTitle }) => (
  <div className="ops-card p-5 flex flex-col">
    <div className="mb-4">
      <h3 className="text-sm font-bold text-slate-900">{title}</h3>
      {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
    </div>
    {isEmpty ? (
      <div className="flex-1 flex items-center justify-center min-h-[240px]">
        <EmptyState
          icon={BarChart3}
          title={emptyTitle || 'No data yet'}
          description="Charts will populate automatically once records are added to MongoDB."
        />
      </div>
    ) : (
      <div className="h-[260px] w-full">{children}</div>
    )}
  </div>
);

const AnalyticsPage = () => {
  const [days, setDays] = useState(14);
  const [incData, setIncData] = useState(null);
  const [depData, setDepData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [incRes, depRes] = await Promise.all([
        getIncidentAnalytics(days),
        getDeploymentAnalytics(days),
      ]);
      setIncData(incRes.data);
      setDepData(depRes.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading && !incData && !depData) {
    return <LoadingState label="Calculating analytics from MongoDB..." minHeight="min-h-[420px]" />;
  }

  const totalIncidents = incData?.totalIncidents || 0;
  const totalDeployments = depData?.totalDeployments || 0;
  const resMetrics = incData?.resolutionMetrics || {
    resolvedCount: 0,
    averageMinutes: 0,
    minMinutes: 0,
    maxMinutes: 0,
  };
  const depSummary = depData?.summary || {
    success: 0,
    failed: 0,
    inProgress: 0,
    successRate: 0,
  };

  const hasTrendIncidents = (incData?.trends || []).some((d) => d.total > 0);
  const hasResolutionData = (incData?.resolutionBySeverity || []).some((d) => d.count > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operational Analytics"
        description="Real-time reliability, incident resolution, and deployment health metrics powered by MongoDB aggregations."
        actions={
          <>
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="ops-input w-auto py-2 pr-8"
              aria-label="Select trend range"
            >
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
            </select>
            <button
              type="button"
              onClick={loadAnalytics}
              disabled={loading}
              className="ops-btn-secondary"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </>
        }
      />

      {error && <ErrorBanner message={error} onRetry={loadAnalytics} />}

      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Avg Resolution Time"
          value={
            resMetrics.resolvedCount > 0 ? formatDuration(resMetrics.averageMinutes) : 'N/A'
          }
          subtitle={
            resMetrics.resolvedCount > 0
              ? `Min ${formatDuration(resMetrics.minMinutes)} · Max ${formatDuration(
                  resMetrics.maxMinutes
                )}`
              : 'No resolved incidents yet'
          }
          icon={Clock}
          tone="blue"
        />
        <StatCard
          title="Total Incidents"
          value={totalIncidents}
          subtitle={`${resMetrics.resolvedCount} resolved incidents`}
          icon={AlertOctagon}
          tone="red"
        />
        <StatCard
          title="Total Deployments"
          value={totalDeployments}
          subtitle={`${depSummary.success} passed · ${depSummary.failed} failed`}
          icon={Rocket}
          tone="indigo"
        />
        <StatCard
          title="Deployment Success Rate"
          value={`${depSummary.successRate}%`}
          subtitle={
            depSummary.inProgress > 0
              ? `${depSummary.inProgress} in progress`
              : 'Across completed releases'
          }
          icon={TrendingUp}
          tone="emerald"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* 1. Incidents by Severity */}
        <ChartCard
          title="Incidents by Severity"
          subtitle="Distribution across Critical, High, Medium, and Low levels"
          isEmpty={totalIncidents === 0}
          emptyTitle="No incident severity data"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={incData?.bySeverity || []} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="severity" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: '#f1f5f9' }} />
              <Bar dataKey="count" name="Incidents" radius={[8, 8, 0, 0]} maxBarSize={56}>
                {(incData?.bySeverity || []).map((entry) => (
                  <Cell key={entry.severity} fill={SEVERITY_COLORS[entry.severity] || '#2563eb'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 2. Incidents by Status */}
        <ChartCard
          title="Incidents by Status"
          subtitle="Current breakdown of Open, Investigating, and Resolved incidents"
          isEmpty={totalIncidents === 0}
          emptyTitle="No incident status data"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={(incData?.byStatus || []).filter((s) => s.count > 0)}
                dataKey="count"
                nameKey="status"
                cx="50%"
                cy="50%"
                innerRadius={62}
                outerRadius={95}
                paddingAngle={4}
              >
                {(incData?.byStatus || [])
                  .filter((s) => s.count > 0)
                  .map((entry) => (
                    <Cell key={entry.status} fill={INC_STATUS_COLORS[entry.status] || '#2563eb'} />
                  ))}
              </Pie>
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend verticalAlign="bottom" height={32} iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 3. Incident Trends Over Time */}
        <ChartCard
          title={`Incident Trends (Last ${days} Days)`}
          subtitle="Daily reported incidents compared against resolved count"
          isEmpty={!hasTrendIncidents}
          emptyTitle="No incidents in selected window"
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={incData?.trends || []} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
              <Line
                type="monotone"
                dataKey="total"
                name="Reported"
                stroke="#2563eb"
                strokeWidth={2.5}
                dot={{ r: 3 }}
                activeDot={{ r: 5 }}
              />
              <Line
                type="monotone"
                dataKey="resolved"
                name="Resolved"
                stroke="#10b981"
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="criticalOrHigh"
                name="Critical / High"
                stroke="#ef4444"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={{ r: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 4. Successful vs Failed Deployments */}
        <ChartCard
          title="Successful vs Failed Deployments"
          subtitle="Overall deployment outcome breakdown"
          isEmpty={totalDeployments === 0}
          emptyTitle="No deployment outcomes recorded"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={(depData?.byStatus || []).filter((d) => d.count > 0)}
                dataKey="count"
                nameKey="status"
                cx="50%"
                cy="50%"
                innerRadius={62}
                outerRadius={95}
                paddingAngle={4}
              >
                {(depData?.byStatus || [])
                  .filter((d) => d.count > 0)
                  .map((entry) => (
                    <Cell key={entry.status} fill={DEP_STATUS_COLORS[entry.status] || '#2563eb'} />
                  ))}
              </Pie>
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend verticalAlign="bottom" height={32} iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 5. Deployment Activity by Environment */}
        <ChartCard
          title="Deployment Activity by Environment"
          subtitle="Successful, failed, and in-progress releases per environment"
          isEmpty={totalDeployments === 0}
          emptyTitle="No environment deployment data"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={depData?.byEnvironment || []} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="environment" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: '#f1f5f9' }} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="success" name="Success" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={42} />
              <Bar dataKey="failed" name="Failed" fill="#ef4444" radius={[6, 6, 0, 0]} maxBarSize={42} />
              <Bar dataKey="inProgress" name="In Progress" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={42} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 6. Average Incident Resolution Time by Severity */}
        <ChartCard
          title="Average Resolution Time by Severity"
          subtitle="Mean minutes to resolve closed incidents"
          isEmpty={!hasResolutionData}
          emptyTitle="No resolved incidents to measure"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={incData?.resolutionBySeverity || []}
              margin={{ top: 8, right: 16, left: -4, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="severity" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fontSize: 12, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                unit="m"
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                cursor={{ fill: '#f1f5f9' }}
                formatter={(value) => [formatDuration(value), 'Avg resolution']}
              />
              <Bar dataKey="avgMinutes" name="Avg Resolution" radius={[8, 8, 0, 0]} maxBarSize={56}>
                {(incData?.resolutionBySeverity || []).map((entry) => (
                  <Cell key={entry.severity} fill={SEVERITY_COLORS[entry.severity] || '#2563eb'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Top Affected Services Table */}
      <div className="ops-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900">Most Affected Services</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Services ranked by total incident volume
          </p>
        </div>
        {!incData?.topAffectedServices?.length ? (
          <EmptyState
            icon={AlertOctagon}
            title="No affected services yet"
            description="Once incidents are reported, high-frequency services will appear here."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {incData.topAffectedServices.map((svc) => {
              const pct =
                totalIncidents > 0 ? Math.round((svc.count / totalIncidents) * 100) : 0;
              return (
                <div key={svc.serviceId} className="px-5 py-3.5 flex items-center gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-sm mb-1.5">
                      <span className="font-semibold text-slate-900 truncate">
                        {svc.serviceName}
                      </span>
                      <span className="text-xs font-bold text-slate-700 whitespace-nowrap ml-2">
                        {svc.count} incident{svc.count > 1 ? 's' : ''} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default AnalyticsPage;
