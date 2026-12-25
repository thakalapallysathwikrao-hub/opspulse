import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Server,
  Edit3,
  Trash2,
  ArrowRight,
  AlertOctagon,
  Rocket,
  Loader2,
  X,
} from 'lucide-react';
import {
  getServices,
  createService,
  updateService,
  updateServiceStatus,
  deleteService,
} from '../api/services';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import LoadingState from '../components/common/LoadingState';
import ErrorBanner from '../components/common/ErrorBanner';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { formatRelativeTime } from '../utils/formatters';

const ENVIRONMENTS = ['Development', 'Staging', 'Production'];
const SERVICE_STATUSES = ['Operational', 'Degraded', 'Down'];

const INITIAL_FORM = {
  name: '',
  description: '',
  environment: 'Production',
  status: 'Operational',
  ownerTeam: '',
  repositoryUrl: '',
};

const ServicesPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { settings, refreshActivity } = useWorkspace();
  const toast = useToast();

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [envFilter, setEnvFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteForce, setDeleteForce] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (envFilter) params.environment = envFilter;
      if (statusFilter) params.status = statusFilter;
      const res = await getServices(params);
      setServices(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, envFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadServices();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadServices]);

  useEffect(() => {
    const qSearch = searchParams.get('search');
    if (qSearch !== null && qSearch !== search) setSearch(qSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const openCreate = () => {
    setEditingService(null);
    setForm({ ...INITIAL_FORM, environment: settings.defaultEnvironment || 'Production' });
    setFormErrors({});
    setModalOpen(true);
  };

  const openEdit = (service) => {
    setEditingService(service);
    setForm({
      name: service.name,
      description: service.description,
      environment: service.environment,
      status: service.status,
      ownerTeam: service.ownerTeam,
      repositoryUrl: service.repositoryUrl || '',
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      errs.name = 'Service name must be at least 2 characters.';
    }
    if (!form.description.trim() || form.description.trim().length < 5) {
      errs.description = 'Description must be at least 5 characters.';
    }
    if (!form.ownerTeam.trim()) {
      errs.ownerTeam = 'Owner or team name is required.';
    }
    if (form.repositoryUrl.trim() && !/^https?:\/\/.+/.test(form.repositoryUrl.trim())) {
      errs.repositoryUrl = 'Must be a valid http:// or https:// URL.';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        description: form.description.trim(),
        ownerTeam: form.ownerTeam.trim(),
        repositoryUrl: form.repositoryUrl.trim(),
        actorName: settings.operatorName,
      };
      if (editingService) {
        await updateService(editingService._id, payload);
        toast.success(`Service "${payload.name}" updated.`);
      } else {
        await createService(payload);
        toast.success(`Service "${payload.name}" registered.`);
      }
      setModalOpen(false);
      await Promise.all([loadServices(), refreshActivity()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickStatus = async (service, nextStatus) => {
    if (service.status === nextStatus) return;
    try {
      await updateServiceStatus(service._id, {
        status: nextStatus,
        actorName: settings.operatorName,
      });
      toast.success(`${service.name} is now ${nextStatus}.`);
      await Promise.all([loadServices(), refreshActivity()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteService(deleteTarget._id, deleteForce);
      toast.success(`Service "${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
      setDeleteForce(false);
      await Promise.all([loadServices(), refreshActivity()]);
    } catch (err) {
      if (err.status === 409) {
        setDeleteForce(true);
        toast.info('Linked records detected. Confirm again to force delete everything.');
      } else {
        toast.error(err.message);
      }
    } finally {
      setDeleting(false);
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
        title="Service Catalog"
        description="Register software services, monitor health status, and inspect linked incidents and deployments."
        actions={
          <button type="button" onClick={openCreate} className="ops-btn-primary">
            <Plus className="h-4 w-4" />
            Add Service
          </button>
        }
      />

      {/* Filter Bar */}
      <div className="ops-card p-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search services by name, description, or owner team..."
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
              {SERVICE_STATUSES.map((s) => (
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

      {error && <ErrorBanner message={error} onRetry={loadServices} />}

      {/* Services Grid */}
      {loading ? (
        <div className="ops-card">
          <LoadingState label="Loading services..." />
        </div>
      ) : services.length === 0 ? (
        <div className="ops-card">
          <EmptyState
            icon={Server}
            title={hasFilters ? 'No matching services' : 'No services registered yet'}
            description={
              hasFilters
                ? 'Try clearing your search or status/environment filters.'
                : 'Add your first microservice or application to start tracking health, incidents, and deployments.'
            }
            action={
              hasFilters ? (
                <button type="button" onClick={clearFilters} className="ops-btn-secondary">
                  Clear filters
                </button>
              ) : (
                <button type="button" onClick={openCreate} className="ops-btn-primary">
                  <Plus className="h-4 w-4" />
                  Add Service
                </button>
              )
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {services.map((svc) => (
            <div key={svc._id} className="ops-card flex flex-col p-5 hover:border-slate-300 transition-all">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    to={`/services/${svc._id}`}
                    className="text-base font-bold text-slate-900 hover:text-blue-600 transition-colors truncate block"
                  >
                    {svc.name}
                  </Link>
                  <p className="text-xs font-medium text-slate-500 mt-0.5 truncate">
                    Owned by {svc.ownerTeam}
                  </p>
                </div>
                <StatusBadge variant="serviceStatus" value={svc.status} size="xs" />
              </div>

              <p className="mt-3 text-sm text-slate-600 leading-relaxed line-clamp-2 flex-1">
                {svc.description}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <StatusBadge variant="environment" value={svc.environment} size="xs" showDot={false} />
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  <AlertOctagon className="h-3 w-3 text-slate-500" />
                  {svc.metrics?.activeIncidents || 0} active / {svc.metrics?.totalIncidents || 0}{' '}
                  incidents
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  <Rocket className="h-3 w-3 text-slate-500" />
                  {svc.metrics?.totalDeployments || 0} deployments
                </span>
              </div>

              {/* Quick status selector */}
              <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                <select
                  value={svc.status}
                  onChange={(e) => handleQuickStatus(svc, e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  aria-label={`Change status for ${svc.name}`}
                >
                  {SERVICE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(svc)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                    title="Edit service"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteForce(false);
                      setDeleteTarget(svc);
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                    title="Delete service"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <Link
                    to={`/services/${svc._id}`}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50 transition-colors"
                  >
                    Inspect
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              {svc.metrics?.lastDeploymentAt && (
                <p className="mt-2 text-[11px] text-slate-400">
                  Last deployed {formatRelativeTime(svc.metrics.lastDeploymentAt)}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Service Modal */}
      <Modal
        open={modalOpen}
        onClose={() => !submitting && setModalOpen(false)}
        title={editingService ? `Edit ${editingService.name}` : 'Register New Service'}
        subtitle="Services link incidents and deployments together for root-cause visibility."
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
              className="ops-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="service-form"
              disabled={submitting}
              className="ops-btn-primary"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingService ? 'Save Changes' : 'Create Service'}
            </button>
          </>
        }
      >
        <form id="service-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="svc-name" className="ops-label">
                Service Name *
              </label>
              <input
                id="svc-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Payment Gateway API"
                className="ops-input"
              />
              {formErrors.name && (
                <p className="mt-1 text-xs font-medium text-red-600">{formErrors.name}</p>
              )}
            </div>

            <div>
              <label htmlFor="svc-owner" className="ops-label">
                Owner / Team *
              </label>
              <input
                id="svc-owner"
                type="text"
                value={form.ownerTeam}
                onChange={(e) => setForm({ ...form, ownerTeam: e.target.value })}
                placeholder="e.g. Platform Infrastructure"
                className="ops-input"
              />
              {formErrors.ownerTeam && (
                <p className="mt-1 text-xs font-medium text-red-600">{formErrors.ownerTeam}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="svc-env" className="ops-label">
                Environment *
              </label>
              <select
                id="svc-env"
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
              <label htmlFor="svc-status" className="ops-label">
                Service Status
              </label>
              <select
                id="svc-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="ops-input"
              >
                {SERVICE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="svc-desc" className="ops-label">
              Description *
            </label>
            <textarea
              id="svc-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Briefly describe the service responsibilities and critical dependencies..."
              className="ops-input resize-none"
            />
            {formErrors.description && (
              <p className="mt-1 text-xs font-medium text-red-600">{formErrors.description}</p>
            )}
          </div>

          <div>
            <label htmlFor="svc-repo" className="ops-label">
              Repository URL (Optional)
            </label>
            <input
              id="svc-repo"
              type="url"
              value={form.repositoryUrl}
              onChange={(e) => setForm({ ...form, repositoryUrl: e.target.value })}
              placeholder="https://github.com/org/service-repo"
              className="ops-input"
            />
            {formErrors.repositoryUrl && (
              <p className="mt-1 text-xs font-medium text-red-600">{formErrors.repositoryUrl}</p>
            )}
          </div>
        </form>
      </Modal>

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteForce(false);
        }}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
        title={
          deleteForce
            ? `Force delete "${deleteTarget?.name}"?`
            : `Delete "${deleteTarget?.name}"?`
        }
        message={
          deleteForce
            ? `"${deleteTarget?.name}" has linked incidents or deployments. Proceeding will permanently delete this service along with all associated incidents, deployments, and activity logs.`
            : `Are you sure you want to remove "${deleteTarget?.name}" from the service catalog?`
        }
        confirmLabel={deleteForce ? 'Force Delete All' : 'Delete Service'}
      />
    </div>
  );
};

export default ServicesPage;
