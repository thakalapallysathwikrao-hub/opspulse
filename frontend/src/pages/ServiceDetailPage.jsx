import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  AlertOctagon,
  Rocket,
  ExternalLink,
  CheckCircle2,
  Activity,
} from 'lucide-react';
import { getServiceById, updateServiceStatus } from '../api/services';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/common/StatusBadge';
import StatCard from '../components/common/StatCard';
import LoadingState from '../components/common/LoadingState';
import ErrorBanner from '../components/common/ErrorBanner';
import EmptyState from '../components/common/EmptyState';
import { formatDateTime, formatDuration, formatRelativeTime } from '../utils/formatters';

const SERVICE_STATUSES = ['Operational', 'Degraded', 'Down'];

const ServiceDetailPage = () => {
  const { id } = useParams();
  const { settings, refreshActivity } = useWorkspace();
  const toast = useToast();

  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadService = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getServiceById(id);
      setService(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadService();
  }, [loadService]);

  const handleStatusChange = async (nextStatus) => {
    if (!service || service.status === nextStatus) return;
    setUpdatingStatus(true);
    try {
      await updateServiceStatus(id, {
        status: nextStatus,
        actorName: settings.operatorName,
      });
      toast.success(`Service status updated to ${nextStatus}.`);
      await Promise.all([loadService(), refreshActivity()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading && !service) {
    return <LoadingState label="Loading service details..." minHeight="min-h-[420px]" />;
  }

  if (error && !service) {
    return (
      <div className="space-y-4">
        <Link to="/services" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" />
          Back to Services
        </Link>
        <ErrorBanner message={error} onRetry={loadService} />
      </div>
    );
  }

  if (!service) return null;

  const { metrics } = service;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <Link
            to="/services"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-600 mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Services
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {service.name}
            </h1>
            <StatusBadge variant="serviceStatus" value={service.status} />
            <StatusBadge variant="environment" value={service.environment} showDot={false} />
          </div>
          <p className="mt-2 text-sm text-slate-600 max-w-2xl">{service.description}</p>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
            <span>
              Owner: <strong className="text-slate-700">{service.ownerTeam}</strong>
            </span>
            <span>Created {formatDateTime(service.createdAt)}</span>
            {service.repositoryUrl && (
              <a
                href={service.repositoryUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
              >
                Repository
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-semibold text-slate-500">Set status:</span>
          {SERVICE_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              disabled={updatingStatus || service.status === s}
              onClick={() => handleStatusChange(s)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                service.status === s
                  ? 'bg-navy-900 text-white border-navy-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Active Incidents"
          value={metrics.activeIncidents}
          subtitle={`${metrics.totalIncidents} total reported`}
          icon={AlertOctagon}
          tone={metrics.activeIncidents > 0 ? 'red' : 'emerald'}
        />
        <StatCard
          title="Resolved Incidents"
          value={metrics.resolvedIncidents}
          subtitle="Closed on this service"
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          title="Total Deployments"
          value={metrics.totalDeployments}
          subtitle={`${metrics.successfulDeployments} success · ${metrics.failedDeployments} failed`}
          icon={Rocket}
          tone="indigo"
        />
        <StatCard
          title="Deployment Success"
          value={`${metrics.deploymentSuccessRate}%`}
          subtitle="Completed release ratio"
          icon={Activity}
          tone="blue"
        />
      </div>

      {/* Linked Incidents */}
      <div className="ops-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Associated Incidents</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              All incidents reported against {service.name}
            </p>
          </div>
          <Link to="/incidents" className="text-xs font-semibold text-blue-600 hover:underline">
            Manage incidents
          </Link>
        </div>

        {!service.incidents?.length ? (
          <EmptyState
            icon={CheckCircle2}
            title="No incidents linked to this service"
            description="Great news — no incidents have been reported for this service."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-5">Incident</th>
                  <th className="py-2.5 px-4">Severity</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Assignee</th>
                  <th className="py-2.5 px-4">Resolution</th>
                  <th className="py-2.5 px-5 text-right">Reported</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {service.incidents.map((inc) => (
                  <tr key={inc._id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-5">
                      <Link to={`/incidents/${inc._id}`} className="group block">
                        <span className="font-mono text-xs font-semibold text-blue-600 group-hover:underline">
                          {inc.incidentKey}
                        </span>
                        <p className="font-medium text-slate-900 group-hover:text-blue-700">
                          {inc.title}
                        </p>
                      </Link>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge variant="severity" value={inc.severity} size="xs" />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge variant="incidentStatus" value={inc.status} size="xs" />
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {inc.assignedTo?.name || (
                        <span className="italic text-slate-400">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {inc.status === 'Resolved'
                        ? formatDuration(inc.resolutionTimeMinutes)
                        : 'Open'}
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

      {/* Linked Deployments */}
      <div className="ops-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Associated Deployments</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Release history recorded for {service.name}
            </p>
          </div>
          <Link to="/deployments" className="text-xs font-semibold text-blue-600 hover:underline">
            View all deployments
          </Link>
        </div>

        {!service.deployments?.length ? (
          <EmptyState
            icon={Rocket}
            title="No deployments recorded yet"
            description="Log a deployment for this service to track version history here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-5">Key</th>
                  <th className="py-2.5 px-4">Version</th>
                  <th className="py-2.5 px-4">Environment</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Deployed By</th>
                  <th className="py-2.5 px-5 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {service.deployments.map((dep) => (
                  <tr key={dep._id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-5 font-mono text-xs font-semibold text-blue-600">
                      {dep.deploymentKey}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-medium text-slate-800">
                      {dep.version}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge variant="environment" value={dep.environment} size="xs" showDot={false} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge variant="deploymentStatus" value={dep.status} size="xs" />
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{dep.deployedByName}</td>
                    <td className="py-3 px-5 text-right text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(dep.deployedAt)}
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

export default ServiceDetailPage;
