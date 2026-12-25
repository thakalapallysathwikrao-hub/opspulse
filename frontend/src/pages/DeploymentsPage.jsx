import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Rocket,
  CheckCircle2,
  XCircle,
  Loader2,
  Info,
  Eye,
  X,
  TrendingUp,
} from 'lucide-react';
import {
  getDeployments,
  createDeployment,
  updateDeploymentStatus,
} from '../api/deployments';
import { getServices } from '../api/services';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import PageHeader from '../components/common/PageHeader';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import LoadingState from '../components/common/LoadingState';
import ErrorBanner from '../components/common/ErrorBanner';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';
import { formatDateTime, formatRelativeTime, toDateTimeLocalValue } from '../utils/formatters';

const ENVIRONMENTS = ['Development', 'Staging', 'Production'];
const STATUSES = ['In Progress', 'Success', 'Failed'];

const DeploymentsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { users, settings, refreshActivity } = useWorkspace();
  const toast = useToast();

  const [deployments, setDeployments] = useState([]);
  const [services, setServices] = useState([]);
  const [stats, setStats] = useState({ total: 0, success: 0, failed: 0, inProgress: 0, successRate: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [envFilter, setEnvFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    service: '',
    version: '',
    environment: settings.defaultEnvironment || 'Production',
    status: 'Success',
    deployedAt: toDateTimeLocalValue(),
    deployedBy: '',
    deployedByName: settings.operatorName || '',
    releaseNotes: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [selectedDep, setSelectedDep] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadDeployments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (envFilter) params.environment = envFilter;
      if (statusFilter) params.status = statusFilter;

      const res = await getDeployments(params);
      setDeployments(res.data || []);
      if (res.stats) setStats(res.stats);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, envFilter, statusFilter]);

  useEffect(() => {
    getServices()
      .then((res) => setServices(res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadDeployments();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadDeployments]);

  useEffect(() => {
    const qSearch = searchParams.get('search');
    if (qSearch !== null && qSearch !== search) setSearch(qSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleOpenCreate = () => {
    setForm({
      service: services[0]?._id || '',
      version: '',
      environment: settings.defaultEnvironment || 'Production',
      status: 'Success',
      deployedAt: toDateTimeLocalValue(),
      deployedBy: '',
      deployedByName: settings.operatorName || '',
      releaseNotes: '',
    });
    setFormErrors({});
    setCreateOpen(true);
  };

  const handleUserPick = (userId) => {
    const found = users.find((u) => u._id === userId);
    setForm((prev) => ({
      ...prev,
      deployedBy: userId,
      deployedByName: found ? found.name : prev.deployedByName,
    }));
  };

  const validate = () => {
    const errs = {};
    if (!form.service) errs.service = 'Please select a service.';
    if (!form.version.trim()) errs.version = 'Version number is required (e.g. v2.4.0).';
    if (!form.deployedBy && !form.deployedByName.trim()) {
      errs.deployedByName = 'Specify who performed the deployment.';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload = {
        service: form.service,
        version: form.version.trim(),
        environment: form.environment,
        status: form.status,
        deployedAt: form.deployedAt ? new Date(form.deployedAt).toISOString() : undefined,
        deployedBy: form.deployedBy || undefined,
        deployedByName: form.deployedByName.trim(),
        releaseNotes: form.releaseNotes.trim(),
      };
      const res = await createDeployment(payload);
      toast.success(`Deployment ${res.data.deploymentKey} recorded.`);
      setCreateOpen(false);
      await Promise.all([loadDeployments(), refreshActivity()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (depId, nextStatus) => {
    setUpdatingStatus(true);
    try {
      const res = await updateDeploymentStatus(depId, {
        status: nextStatus,
        actorName: settings.operatorName,
      });
      toast.success(`Deployment updated to ${nextStatus}.`);
      setSelectedDep(res.data);
      await Promise.all([loadDeployments(), refreshActivity()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setEnvFilter('');
    setStatusFilter('');
    setSearchParams({});
  };

  const hasFilters = Boolean(search.trim() || envFilter || statusFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Deployment Management"
        description="Log and audit software releases across Development, Staging, and Production."
        actions={
          <button type="button" onClick={handleOpenCreate} className="ops-btn-primary">
            <Plus className="h-4 w-4" />
            Record Deployment
          </button>
        }
      />

      {/* Explicit MVP note */}
      <div className="flex items-start gap-2.5 rounded-xl border border-blue-200/80 bg-blue-50/70 px-4 py-3 text-xs text-blue-900">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-blue-600" />
        <p>
          <strong>Manual Release Tracking:</strong> Deployments logged here are stored as audit
          records in MongoDB for operational visibility and analytics. This platform does not execute
          live CI/CD pipelines.
        </p>
      </div>

      {/* Deployment KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Deployments"
          value={stats.total}
          subtitle={`${stats.inProgress} currently in progress`}
          icon={Rocket}
          tone="indigo"
        />
        <StatCard
          title="Successful"
          value={stats.success}
          subtitle="Healthy rollouts completed"
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          title="Failed"
          value={stats.failed}
          subtitle="Failed releases recorded"
          icon={XCircle}
          tone="red"
        />
        <StatCard
          title="Success Rate"
          value={`${stats.successRate}%`}
          subtitle="Success / (Success + Failed)"
          icon={TrendingUp}
          tone={stats.successRate >= 80 ? 'emerald' : stats.total === 0 ? 'slate' : 'amber'}
        />
      </div>

      {/* Filters */}
      <div className="ops-card p-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by service, version, key (DEP-2001), or deployer..."
              className="ops-input pl-9"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={envFilter}
              onChange={(e) => setEnvFilter(e.target.value)}
              className="ops-input w-auto py-2 pr-8"
              aria-label="Filter by environment"
            >
              <option value="">All environments</option>
              {ENVIRONMENTS.map((env) => (
                <option key={env} value={env}>
                  {env}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="ops-input w-auto py-2 pr-8"
              aria-label="Filter by status"
            >
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadDeployments} />}

      {/* Deployment History Table */}
      <div className="ops-card overflow-hidden">
        {loading ? (
          <LoadingState label="Loading deployment history..." />
        ) : deployments.length === 0 ? (
          <EmptyState
            icon={Rocket}
            title={hasFilters ? 'No matching deployments' : 'No deployments recorded'}
            description={
              hasFilters
                ? 'Try clearing your environment, status, or search filters.'
                : 'Log your first software deployment to begin tracking release health.'
            }
            action={
              hasFilters ? (
                <button type="button" onClick={clearFilters} className="ops-btn-secondary">
                  Clear filters
                </button>
              ) : (
                <button type="button" onClick={handleOpenCreate} className="ops-btn-primary">
                  <Plus className="h-4 w-4" />
                  Record Deployment
                </button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">Key</th>
                  <th className="py-3 px-4">Service</th>
                  <th className="py-3 px-4">Version</th>
                  <th className="py-3 px-4">Environment</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Deployed By</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {deployments.map((dep) => (
                  <tr key={dep._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-5 font-mono text-xs font-semibold text-blue-600 whitespace-nowrap">
                      {dep.deploymentKey}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {dep.service?._id ? (
                        <Link
                          to={`/services/${dep.service._id}`}
                          className="font-semibold text-slate-900 hover:text-blue-600 hover:underline"
                        >
                          {dep.service.name}
                        </Link>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs font-medium text-slate-800 whitespace-nowrap">
                      {dep.version}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge variant="environment" value={dep.environment} size="xs" showDot={false} />
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge variant="deploymentStatus" value={dep.status} size="xs" />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {dep.deployedByName}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                      <span title={formatDateTime(dep.deployedAt)}>
                        {formatRelativeTime(dep.deployedAt)}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedDep(dep)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Deployment Modal */}
      <Modal
        open={createOpen}
        onClose={() => !submitting && setCreateOpen(false)}
        title="Record Software Deployment"
        subtitle="Manually document a release rollout for tracking and analytics."
        footer={
          <>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              disabled={submitting}
              className="ops-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="create-deployment-form"
              disabled={submitting || services.length === 0}
              className="ops-btn-primary"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Deployment
            </button>
          </>
        }
      >
        <form id="create-deployment-form" onSubmit={handleCreate} className="space-y-4">
          {services.length === 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              No services found. Please{' '}
              <Link to="/services" className="font-semibold underline">
                register a service
              </Link>{' '}
              first.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="dep-service" className="ops-label">
                Application / Service *
              </label>
              <select
                id="dep-service"
                value={form.service}
                onChange={(e) => setForm({ ...form, service: e.target.value })}
                className="ops-input"
              >
                <option value="">Select service...</option>
                {services.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.environment})
                  </option>
                ))}
              </select>
              {formErrors.service && (
                <p className="mt-1 text-xs font-medium text-red-600">{formErrors.service}</p>
              )}
            </div>

            <div>
              <label htmlFor="dep-version" className="ops-label">
                Version Number *
              </label>
              <input
                id="dep-version"
                type="text"
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
                placeholder="e.g. v2.12.0"
                className="ops-input font-mono"
              />
              {formErrors.version && (
                <p className="mt-1 text-xs font-medium text-red-600">{formErrors.version}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="dep-env" className="ops-label">
                Environment *
              </label>
              <select
                id="dep-env"
                value={form.environment}
                onChange={(e) => setForm({ ...form, environment: e.target.value })}
                className="ops-input"
              >
                {ENVIRONMENTS.map((env) => (
                  <option key={env} value={env}>
                    {env}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="dep-status" className="ops-label">
                Status *
              </label>
              <select
                id="dep-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="ops-input"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="dep-date" className="ops-label">
                Deployment Date
              </label>
              <input
                id="dep-date"
                type="datetime-local"
                value={form.deployedAt}
                onChange={(e) => setForm({ ...form, deployedAt: e.target.value })}
                className="ops-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="dep-user" className="ops-label">
                Select Team Member (Optional)
              </label>
              <select
                id="dep-user"
                value={form.deployedBy}
                onChange={(e) => handleUserPick(e.target.value)}
                className="ops-input"
              >
                <option value="">Custom name...</option>
                {users.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="dep-by-name" className="ops-label">
                Deployed By *
              </label>
              <input
                id="dep-by-name"
                type="text"
                value={form.deployedByName}
                onChange={(e) => setForm({ ...form, deployedByName: e.target.value })}
                placeholder="Engineer name"
                className="ops-input"
              />
              {formErrors.deployedByName && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {formErrors.deployedByName}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="dep-notes" className="ops-label">
              Release Notes / Description
            </label>
            <textarea
              id="dep-notes"
              rows={3}
              value={form.releaseNotes}
              onChange={(e) => setForm({ ...form, releaseNotes: e.target.value })}
              placeholder="Summary of changes, migrations, or rollback notes..."
              className="ops-input resize-none"
            />
          </div>
        </form>
      </Modal>

      {/* Deployment Detail Modal */}
      <Modal
        open={Boolean(selectedDep)}
        onClose={() => setSelectedDep(null)}
        title={selectedDep ? `Deployment ${selectedDep.deploymentKey}` : ''}
        subtitle={
          selectedDep
            ? `${selectedDep.service?.name || 'Service'} · ${selectedDep.version}`
            : ''
        }
        size="md"
        footer={
          <button
            type="button"
            onClick={() => setSelectedDep(null)}
            className="ops-btn-secondary"
          >
            Close
          </button>
        }
      >
        {selectedDep && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge variant="environment" value={selectedDep.environment} showDot={false} />
              <StatusBadge variant="deploymentStatus" value={selectedDep.status} />
            </div>

            <dl className="grid grid-cols-2 gap-4 text-sm bg-slate-50 rounded-xl border border-slate-200/80 p-4">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Service
                </dt>
                <dd className="mt-1 font-semibold text-slate-900">
                  {selectedDep.service?.name || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Version
                </dt>
                <dd className="mt-1 font-mono font-semibold text-slate-900">
                  {selectedDep.version}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Deployed By
                </dt>
                <dd className="mt-1 text-slate-800">{selectedDep.deployedByName}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Deployed At
                </dt>
                <dd className="mt-1 text-slate-800">{formatDateTime(selectedDep.deployedAt)}</dd>
              </div>
            </dl>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                Release Notes
              </h4>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap rounded-xl border border-slate-200/70 p-3.5 bg-white">
                {selectedDep.releaseNotes || 'No release notes were provided for this deployment.'}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                Update Deployment Status
              </h4>
              <div className="flex flex-wrap gap-2">
                {STATUSES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={updatingStatus || selectedDep.status === s}
                    onClick={() => handleStatusChange(selectedDep._id, s)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                      selectedDep.status === s
                        ? 'bg-navy-900 text-white border-navy-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default DeploymentsPage;
