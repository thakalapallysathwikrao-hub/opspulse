import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Filter,
  AlertOctagon,
  Eye,
  Loader2,
  X,
} from 'lucide-react';
import { getIncidents, createIncident } from '../api/incidents';
import { getServices } from '../api/services';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import LoadingState from '../components/common/LoadingState';
import ErrorBanner from '../components/common/ErrorBanner';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';
import { formatDuration, formatRelativeTime } from '../utils/formatters';

const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES = ['Open', 'Investigating', 'Resolved'];

const INITIAL_FORM = {
  title: '',
  description: '',
  service: '',
  severity: 'High',
  status: 'Open',
  assignedTo: '',
};

const IncidentsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { users, settings, refreshActivity } = useWorkspace();
  const toast = useToast();

  const [incidents, setIncidents] = useState([]);
  const [services, setServices] = useState([]);
  const [summary, setSummary] = useState({ total: 0, open: 0, investigating: 0, resolved: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [severityFilter, setSeverityFilter] = useState(searchParams.get('severity') || '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [sortBy, setSortBy] = useState('newest');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const loadServices = useCallback(async () => {
    try {
      const res = await getServices();
      setServices(res.data || []);
    } catch {
      // Handled gracefully when modal opens
    }
  }, []);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { sort: sortBy };
      if (search.trim()) params.search = search.trim();
      if (severityFilter) params.severity = severityFilter;
      if (statusFilter) params.status = statusFilter;

      const res = await getIncidents(params);
      setIncidents(res.data || []);
      if (res.summary) setSummary(res.summary);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, severityFilter, statusFilter, sortBy]);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadIncidents();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadIncidents]);

  // Keep URL query params synced with topbar search
  useEffect(() => {
    const qSearch = searchParams.get('search');
    const qSev = searchParams.get('severity');
    if (qSearch !== null && qSearch !== search) setSearch(qSearch);
    if (qSev !== null && qSev !== severityFilter) setSeverityFilter(qSev);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const clearFilters = () => {
    setSearch('');
    setSeverityFilter('');
    setStatusFilter('');
    setSortBy('newest');
    setSearchParams({});
  };

  const hasFilters = Boolean(search.trim() || severityFilter || statusFilter || sortBy !== 'newest');

  const validateForm = () => {
    const errs = {};
    if (!form.title.trim() || form.title.trim().length < 3) {
      errs.title = 'Title must be at least 3 characters.';
    }
    if (!form.description.trim() || form.description.trim().length < 5) {
      errs.description = 'Description must be at least 5 characters.';
    }
    if (!form.service) {
      errs.service = 'Please select an affected service.';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleOpenCreate = () => {
    setForm({
      ...INITIAL_FORM,
      service: services[0]?._id || '',
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        service: form.service,
        severity: form.severity,
        status: form.status,
        actorName: settings.operatorName,
      };
      if (form.assignedTo) payload.assignedTo = form.assignedTo;

      const res = await createIncident(payload);
      toast.success(`Incident ${res.data.incidentKey} created.`);
      setModalOpen(false);
      await Promise.all([loadIncidents(), refreshActivity()]);
    } catch (err) {
      toast.error(err.message);
      if (err.validationErrors) {
        const mapped = {};
        err.validationErrors.forEach((v) => {
          mapped[v.field] = v.message;
        });
        setFormErrors(mapped);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Incident Management"
        description="Report, triage, assign, and resolve operational incidents with full audit history."
        actions={
          <button type="button" onClick={handleOpenCreate} className="ops-btn-primary">
            <Plus className="h-4 w-4" />
            New Incident
          </button>
        }
      />

      {/* Quick Summary Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total', count: summary.total, value: '', color: 'text-slate-900' },
          { label: 'Open', count: summary.open, value: 'Open', color: 'text-red-600' },
          {
            label: 'Investigating',
            count: summary.investigating,
            value: 'Investigating',
            color: 'text-amber-600',
          },
          { label: 'Resolved', count: summary.resolved, value: 'Resolved', color: 'text-emerald-600' },
        ].map((item) => {
          const active = statusFilter === item.value;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => setStatusFilter(item.value)}
              className={`ops-card px-4 py-3 text-left transition-all ${
                active ? 'ring-2 ring-blue-500 border-blue-500' : 'hover:border-slate-300'
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {item.label}
              </p>
              <p className={`mt-1 text-2xl font-bold ${item.color}`}>{item.count}</p>
            </button>
          );
        })}
      </div>

      {/* Filters Bar */}
      <div className="ops-card p-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by incident title, key (INC-1001), or description..."
              className="ops-input pl-9"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Filter className="h-3.5 w-3.5" />
            </div>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="ops-input w-auto py-2 pr-8"
              aria-label="Filter by severity"
            >
              <option value="">All severities</option>
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {s}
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
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="ops-input w-auto py-2 pr-8"
              aria-label="Sort incidents"
            >
              <option value="newest">Newest first</option>
              <option value="severity">Highest severity</option>
              <option value="updated">Recently updated</option>
              <option value="oldest">Oldest first</option>
            </select>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadIncidents} />}

      {/* Incidents Table */}
      <div className="ops-card overflow-hidden">
        {loading ? (
          <LoadingState label="Loading incidents..." />
        ) : incidents.length === 0 ? (
          <EmptyState
            icon={AlertOctagon}
            title={hasFilters ? 'No matching incidents' : 'No incidents recorded yet'}
            description={
              hasFilters
                ? 'Try adjusting your search query or severity/status filters.'
                : 'Report your first operational incident to start tracking triage and resolution times.'
            }
            action={
              hasFilters ? (
                <button type="button" onClick={clearFilters} className="ops-btn-secondary">
                  Clear filters
                </button>
              ) : (
                <button type="button" onClick={handleOpenCreate} className="ops-btn-primary">
                  <Plus className="h-4 w-4" />
                  Create Incident
                </button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">Incident</th>
                  <th className="py-3 px-4">Service</th>
                  <th className="py-3 px-4">Severity</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Assignee</th>
                  <th className="py-3 px-4">Resolution</th>
                  <th className="py-3 px-4">Reported</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {incidents.map((inc) => (
                  <tr key={inc._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-5">
                      <Link to={`/incidents/${inc._id}`} className="group block min-w-[220px]">
                        <span className="font-mono text-xs font-semibold text-blue-600 group-hover:underline">
                          {inc.incidentKey}
                        </span>
                        <p className="font-semibold text-slate-900 group-hover:text-blue-700 truncate max-w-[280px]">
                          {inc.title}
                        </p>
                      </Link>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {inc.service?._id ? (
                        <Link
                          to={`/services/${inc.service._id}`}
                          className="text-xs font-medium text-slate-700 hover:text-blue-600 hover:underline"
                        >
                          {inc.service.name}
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge variant="severity" value={inc.severity} size="xs" />
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge variant="incidentStatus" value={inc.status} size="xs" />
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {inc.assignedTo ? (
                        <div className="flex items-center gap-2">
                          <span
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                            style={{ backgroundColor: inc.assignedTo.avatarColor || '#2563eb' }}
                          >
                            {inc.assignedTo.avatarInitials || inc.assignedTo.name?.[0]}
                          </span>
                          <span className="text-xs font-medium text-slate-700">
                            {inc.assignedTo.name}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs italic text-slate-400">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      {inc.status === 'Resolved' ? (
                        <span className="font-semibold text-emerald-700">
                          {formatDuration(inc.resolutionTimeMinutes)}
                        </span>
                      ) : (
                        <span className="text-slate-400">In progress</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {formatRelativeTime(inc.reportedAt)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <Link
                        to={`/incidents/${inc._id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Incident Modal */}
      <Modal
        open={modalOpen}
        onClose={() => !submitting && setModalOpen(false)}
        title="Report New Incident"
        subtitle="Log an operational incident and assign it to an engineering team member."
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
              form="create-incident-form"
              disabled={submitting || services.length === 0}
              className="ops-btn-primary"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Incident
            </button>
          </>
        }
      >
        <form id="create-incident-form" onSubmit={handleSubmit} className="space-y-4">
          {services.length === 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              No services are registered yet. Please{' '}
              <Link to="/services" className="font-semibold underline">
                create a service
              </Link>{' '}
              first before reporting an incident.
            </div>
          )}

          <div>
            <label htmlFor="inc-title" className="ops-label">
              Incident Title *
            </label>
            <input
              id="inc-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Elevated 502 error rate on Edge API Gateway"
              className="ops-input"
            />
            {formErrors.title && (
              <p className="mt-1 text-xs font-medium text-red-600">{formErrors.title}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="inc-service" className="ops-label">
                Affected Service *
              </label>
              <select
                id="inc-service"
                value={form.service}
                onChange={(e) => setForm({ ...form, service: e.target.value })}
                className="ops-input"
              >
                <option value="">Select a service...</option>
                {services.map((svc) => (
                  <option key={svc._id} value={svc._id}>
                    {svc.name} ({svc.environment})
                  </option>
                ))}
              </select>
              {formErrors.service && (
                <p className="mt-1 text-xs font-medium text-red-600">{formErrors.service}</p>
              )}
            </div>

            <div>
              <label htmlFor="inc-severity" className="ops-label">
                Severity *
              </label>
              <select
                id="inc-severity"
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
                className="ops-input"
              >
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="inc-status" className="ops-label">
                Initial Status
              </label>
              <select
                id="inc-status"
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
              <label htmlFor="inc-assignee" className="ops-label">
                Assign Engineer (Optional)
              </label>
              <select
                id="inc-assignee"
                value={form.assignedTo}
                onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
                className="ops-input"
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="inc-desc" className="ops-label">
              Description *
            </label>
            <textarea
              id="inc-desc"
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe symptoms, impact scope, and initial observations..."
              className="ops-input resize-none"
            />
            {formErrors.description && (
              <p className="mt-1 text-xs font-medium text-red-600">{formErrors.description}</p>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default IncidentsPage;
