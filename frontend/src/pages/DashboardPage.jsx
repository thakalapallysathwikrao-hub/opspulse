import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  SearchCode,
  CheckCircle2,
  Rocket,
  Server,
  Clock,
  ArrowRight,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { getOverviewAnalytics } from '../api/analytics';
import PageHeader from '../components/common/PageHeader';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import LoadingState from '../components/common/LoadingState';
import ErrorBanner from '../components/common/ErrorBanner';
import EmptyState from '../components/common/EmptyState';
import { formatDuration, formatRelativeTime } from '../utils/formatters';

const DashboardPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getOverviewAnalytics();
      setData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (loading && !data) {
    return <LoadingState label="Loading live operational metrics..." minHeight="min-h-[420px]" />;
  }

  const incidents = data?.incidents || {
    total: 0,
    open: 0,
    investigating: 0,
    resolved: 0,
    criticalActive: 0,
    averageResolutionTimeMinutes: 0,
  };
  const deployments = data?.deployments || {
    total: 0,
    successful: 0,
    failed: 0,
    inProgress: 0,
    successPercentage: 0,
  };
  const services = data?.services || {
    total: 0,
    operational: 0,
    degraded: 0,
    down: 0,
    healthOverview: [],
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Overview"
        description="Live reliability metrics, service health, and deployment status calculated from MongoDB."
        actions={
          <>
            <button
              type="button"
              onClick={loadOverview}
              disabled={loading}
              className="ops-btn-secondary"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <Link to="/incidents" className="ops-btn-primary">
              <AlertOctagon className="h-4 w-4" />
              Manage Incidents
            </Link>
          </>
        }
      />

      {error && <ErrorBanner message={error} onRetry={loadOverview} />}

      {/* Critical alert banner when active critical incidents exist */}
      {incidents.criticalActive > 0 && (
        <div className="rounded-xl border border-red-200 bg-gradient-to-r from-red-50 to-orange-50/60 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-600">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-red-900">
                {incidents.criticalActive} active critical incident
                {incidents.criticalActive > 1 ? 's' : ''} requiring immediate attention
              </p>
              <p className="text-xs text-red-700">
                Review investigation timelines and coordinate remediation with on-call engineers.
              </p>
            </div>
          </div>
          <Link
            to="/incidents?severity=Critical"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 hover:text-red-900 whitespace-nowrap"
          >
            View critical incidents
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Incident KPIs */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Incident Metrics
          </h2>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5" />
            Avg resolution:{' '}
            <strong className="text-slate-800">
              {incidents.resolved > 0
                ? formatDuration(incidents.averageResolutionTimeMinutes)
                : 'N/A'}
            </strong>
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="Total Incidents"
            value={incidents.total}
            subtitle="All recorded incidents"
            icon={AlertOctagon}
            tone="blue"
          />
          <StatCard
            title="Open Incidents"
            value={incidents.open}
            subtitle={
              incidents.criticalActive > 0
                ? `${incidents.criticalActive} critical active`
                : 'No critical active alerts'
            }
            icon={ShieldAlert}
            tone="red"
          />
          <StatCard
            title="Investigating"
            value={incidents.investigating}
            subtitle="Active root-cause analysis"
            icon={SearchCode}
            tone="amber"
          />
          <StatCard
            title="Resolved Incidents"
            value={incidents.resolved}
            subtitle={
              incidents.total > 0
                ? `${Math.round((incidents.resolved / incidents.total) * 100)}% resolution rate`
                : 'No incidents yet'
            }
            icon={CheckCircle2}
            tone="emerald"
          />
        </div>
      </section>

      {/* Deployment KPIs */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Deployment Metrics
          </h2>
          <span className="text-xs text-slate-500">
            {deployments.inProgress > 0
              ? `${deployments.inProgress} rollout${deployments.inProgress > 1 ? 's' : ''} in progress`
              : 'No rollouts currently in progress'}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="Total Deployments"
            value={deployments.total}
            subtitle="Manually recorded releases"
            icon={Rocket}
            tone="indigo"
          />
          <StatCard
            title="Successful Deployments"
            value={deployments.successful}
            subtitle="Completed without errors"
            icon={CheckCircle2}
            tone="emerald"
          />
          <StatCard
            title="Failed Deployments"
            value={deployments.failed}
            subtitle="Requires rollback or fix"
            icon={AlertOctagon}
            tone="red"
          />
          <StatCard
            title="Success Rate"
            value={`${deployments.successPercentage}%`}
            subtitle={
              deployments.successful + deployments.failed > 0
                ? `Across ${deployments.successful + deployments.failed} completed releases`
                : 'Awaiting completed releases'
            }
            icon={TrendingUp}
            tone={
              deployments.total === 0
                ? 'slate'
                : deployments.successPercentage >= 85
                ? 'emerald'
                : deployments.successPercentage >= 65
                ? 'amber'
                : 'red'
            }
          />
        </div>
      </section>

      {/* Service Health Overview + Recent Incidents */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Service Health */}
        <div className="ops-card flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Service Health</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {services.operational} operational · {services.degraded} degraded · {services.down}{' '}
                down
              </p>
            </div>
            <Link
              to="/services"
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {services.healthOverview.length === 0 ? (
              <EmptyState
                icon={Server}
                title="No services registered"
                description="Register your services to monitor status and link incidents."
              />
            ) : (
              services.healthOverview.map((svc) => (
                <Link
                  key={svc._id}
                  to={`/services/${svc._id}`}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{svc.name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {svc.environment} · {svc.ownerTeam}
                      {svc.activeIncidents > 0 && (
                        <span className="ml-1.5 font-semibold text-red-600">
                          ({svc.activeIncidents} active)
                        </span>
                      )}
                    </p>
                  </div>
                  <StatusBadge variant="serviceStatus" value={svc.status} size="xs" />
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Recent Incidents */}
        <div className="ops-card xl:col-span-2 flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Recent Incidents</h3>
              <p className="text-xs text-slate-500 mt-0.5">Latest reported operational events</p>
            </div>
            <Link
              to="/incidents"
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
            >
              All incidents
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {!data?.recentIncidents?.length ? (
            <EmptyState
              icon={CheckCircle2}
              title="No incidents reported"
              description="All systems are quiet. Newly reported incidents will appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-5">Incident</th>
                    <th className="py-2.5 px-4">Service</th>
                    <th className="py-2.5 px-4">Severity</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-5 text-right">Reported</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {data.recentIncidents.map((inc) => (
                    <tr key={inc._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-5">
                        <Link
                          to={`/incidents/${inc._id}`}
                          className="group block min-w-[200px]"
                        >
                          <span className="font-mono text-xs font-semibold text-blue-600 group-hover:underline">
                            {inc.incidentKey}
                          </span>
                          <p className="font-medium text-slate-900 group-hover:text-blue-700 truncate max-w-[280px]">
                            {inc.title}
                          </p>
                        </Link>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                        {inc.service?.name || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge variant="severity" value={inc.severity} size="xs" />
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge variant="incidentStatus" value={inc.status} size="xs" />
                      </td>
                      <td className="py-3 px-5 text-right text-xs text-slate-500 whitespace-nowrap">
                        {formatRelativeTime(inc.reportedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Recent Deployment Activity */}
      <div className="ops-card">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Recent Deployment Activity</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Manually recorded software releases across environments
            </p>
          </div>
          <Link
            to="/deployments"
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
          >
            View deployments
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {!data?.recentDeployments?.length ? (
          <EmptyState
            icon={Rocket}
            title="No deployments logged"
            description="Record a deployment in the Deployments module to track release history."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-5">Deployment</th>
                  <th className="py-2.5 px-4">Service</th>
                  <th className="py-2.5 px-4">Version</th>
                  <th className="py-2.5 px-4">Environment</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Deployed By</th>
                  <th className="py-2.5 px-5 text-right">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {data.recentDeployments.map((dep) => (
                  <tr key={dep._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-5 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {dep.deploymentKey}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {dep.service?._id ? (
                        <Link
                          to={`/services/${dep.service._id}`}
                          className="hover:text-blue-600 hover:underline"
                        >
                          {dep.service.name}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {dep.version}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge variant="environment" value={dep.environment} size="xs" showDot={false} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge variant="deploymentStatus" value={dep.status} size="xs" />
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {dep.deployedByName}
                    </td>
                    <td className="py-3 px-5 text-right text-xs text-slate-500 whitespace-nowrap">
                      {formatRelativeTime(dep.deployedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardPage;
