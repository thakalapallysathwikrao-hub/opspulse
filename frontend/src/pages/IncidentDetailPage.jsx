import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  Server,
  UserCheck,
  MessageSquarePlus,
  CheckCircle2,
  Edit3,
  Trash2,
  Loader2,
  History,
  Send,
} from 'lucide-react';
import {
  getIncidentById,
  updateIncident,
  updateIncidentStatus,
  assignIncident,
  addIncidentUpdate,
  deleteIncident,
} from '../api/incidents';
import { getServices } from '../api/services';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/common/StatusBadge';
import LoadingState from '../components/common/LoadingState';
import ErrorBanner from '../components/common/ErrorBanner';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { formatDateTime, formatDuration, formatRelativeTime } from '../utils/formatters';

const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES = ['Open', 'Investigating', 'Resolved'];

const ACTION_DOT_COLOR = {
  incident_created: 'bg-blue-600',
  incident_resolved: 'bg-emerald-600',
  status_changed: 'bg-amber-500',
  incident_assigned: 'bg-indigo-500',
  investigation_update: 'bg-slate-600',
  incident_updated: 'bg-sky-500',
};

const IncidentDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { users, settings, refreshActivity } = useWorkspace();
  const toast = useToast();

  const [incident, setIncident] = useState(null);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [updateText, setUpdateText] = useState('');
  const [postingUpdate, setPostingUpdate] = useState(false);

  const [selectedStatus, setSelectedStatus] = useState('Open');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingAssign, setSavingAssign] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    severity: 'Medium',
    service: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadIncident = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getIncidentById(id);
      setIncident(res.data);
      setSelectedStatus(res.data.status);
      setResolutionNotes(res.data.resolutionNotes || '');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadIncident();
  }, [loadIncident]);

  useEffect(() => {
    getServices()
      .then((res) => setServices(res.data || []))
      .catch(() => {});
  }, []);

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    setSavingStatus(true);
    try {
      await updateIncidentStatus(id, {
        status: selectedStatus,
        resolutionNotes: resolutionNotes.trim(),
        actorName: settings.operatorName,
      });
      toast.success(`Incident status updated to ${selectedStatus}.`);
      await Promise.all([loadIncident(), refreshActivity()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingStatus(false);
    }
  };

  const handleAssign = async (assignedTo) => {
    setSavingAssign(true);
    try {
      const res = await assignIncident(id, {
        assignedTo: assignedTo || null,
        actorName: settings.operatorName,
      });
      toast.success(res.message);
      await Promise.all([loadIncident(), refreshActivity()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingAssign(false);
    }
  };

  const handlePostUpdate = async (e) => {
    e.preventDefault();
    if (updateText.trim().length < 3) {
      toast.error('Please enter at least 3 characters for the investigation update.');
      return;
    }
    setPostingUpdate(true);
    try {
      await addIncidentUpdate(id, {
        message: updateText.trim(),
        actorName: settings.operatorName,
      });
      setUpdateText('');
      toast.success('Investigation update added to timeline.');
      await Promise.all([loadIncident(), refreshActivity()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPostingUpdate(false);
    }
  };

  const openEditModal = () => {
    if (!incident) return;
    setEditForm({
      title: incident.title,
      description: incident.description,
      severity: incident.severity,
      service: incident.service?._id || '',
    });
    setEditOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      await updateIncident(id, {
        ...editForm,
        actorName: settings.operatorName,
      });
      toast.success('Incident details updated.');
      setEditOpen(false);
      await Promise.all([loadIncident(), refreshActivity()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteIncident(id);
      toast.success('Incident deleted.');
      await refreshActivity();
      navigate('/incidents');
    } catch (err) {
      toast.error(err.message);
      setDeleting(false);
    }
  };

  if (loading && !incident) {
    return <LoadingState label="Loading incident details..." minHeight="min-h-[420px]" />;
  }

  if (error && !incident) {
    return (
      <div className="space-y-4">
        <Link to="/incidents" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" />
          Back to Incidents
        </Link>
        <ErrorBanner message={error} onRetry={loadIncident} />
      </div>
    );
  }

  if (!incident) return null;

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <Link
            to="/incidents"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-600 mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Incidents
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-sm font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-lg">
              {incident.incidentKey}
            </span>
            <StatusBadge variant="severity" value={incident.severity} />
            <StatusBadge variant="incidentStatus" value={incident.status} />
          </div>
          <h1 className="mt-2.5 text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {incident.title}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Reported {formatDateTime(incident.reportedAt)} · Last updated{' '}
            {formatRelativeTime(incident.updatedAt)}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={openEditModal} className="ops-btn-secondary">
            <Edit3 className="h-4 w-4" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left Column: Description, Resolution, Investigation Timeline */}
        <div className="xl:col-span-2 space-y-6">
          {/* Description */}
          <div className="ops-card p-5 sm:p-6">
            <h2 className="text-sm font-bold text-slate-900 mb-2.5">Incident Description</h2>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
              {incident.description}
            </p>

            {incident.status === 'Resolved' && incident.resolutionNotes && (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold uppercase tracking-wide mb-1.5">
                  <CheckCircle2 className="h-4 w-4" />
                  Resolution Notes
                </div>
                <p className="text-sm text-emerald-950 leading-relaxed whitespace-pre-wrap">
                  {incident.resolutionNotes}
                </p>
              </div>
            )}
          </div>

          {/* Post Investigation Update */}
          <div className="ops-card p-5 sm:p-6">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
              <MessageSquarePlus className="h-4 w-4 text-blue-600" />
              Add Investigation Update
            </h2>
            <form onSubmit={handlePostUpdate} className="space-y-3">
              <textarea
                rows={3}
                value={updateText}
                onChange={(e) => setUpdateText(e.target.value)}
                placeholder="Document findings, logs examined, mitigation steps taken, or rollback plans..."
                className="ops-input resize-none"
              />
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  Posting as <strong className="text-slate-700">{settings.operatorName}</strong>
                </p>
                <button
                  type="submit"
                  disabled={postingUpdate || !updateText.trim()}
                  className="ops-btn-primary"
                >
                  {postingUpdate ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Post Update
                </button>
              </div>
            </form>
          </div>

          {/* Activity Timeline */}
          <div className="ops-card p-5 sm:p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <History className="h-4 w-4 text-slate-500" />
                Activity &amp; Investigation Timeline
              </h2>
              <span className="text-xs font-medium text-slate-500">
                {incident.activityLogs?.length || 0} entries
              </span>
            </div>

            {!incident.activityLogs?.length ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No activity logs recorded yet for this incident.
              </p>
            ) : (
              <ol className="relative border-l-2 border-slate-200 ml-2.5 space-y-5">
                {incident.activityLogs.map((log) => (
                  <li key={log._id} className="pl-5 relative">
                    <span
                      className={`absolute -left-[7px] top-1.5 h-3 w-3 rounded-full ring-4 ring-white ${
                        ACTION_DOT_COLOR[log.action] || 'bg-slate-400'
                      }`}
                    />
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800">{log.actorName}</span>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTime(log.createdAt)} ({formatRelativeTime(log.createdAt)})
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {log.message}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        {/* Right Column: Metadata & Controls */}
        <div className="space-y-5">
          {/* Status & Resolution Panel */}
          <div className="ops-card p-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Update Status &amp; Resolution
            </h3>
            <form onSubmit={handleStatusUpdate} className="space-y-3.5">
              <div>
                <label htmlFor="detail-status" className="ops-label">
                  Workflow Status
                </label>
                <select
                  id="detail-status"
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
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
                <label htmlFor="detail-res-notes" className="ops-label">
                  Resolution Notes
                </label>
                <textarea
                  id="detail-res-notes"
                  rows={3}
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Root cause and fix summary..."
                  className="ops-input resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingStatus}
                className="ops-btn-primary w-full"
              >
                {savingStatus && <Loader2 className="h-4 w-4 animate-spin" />}
                {selectedStatus === 'Resolved' ? 'Resolve & Save Notes' : 'Update Status'}
              </button>
            </form>
          </div>

          {/* Engineer Assignment */}
          <div className="ops-card p-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5" />
              Assigned Engineer
            </h3>
            {incident.assignedTo && (
              <div className="flex items-center gap-3 mb-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200/70">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: incident.assignedTo.avatarColor || '#2563eb' }}
                >
                  {incident.assignedTo.avatarInitials}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {incident.assignedTo.name}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {incident.assignedTo.role} · {incident.assignedTo.team}
                  </p>
                </div>
              </div>
            )}
            <select
              value={incident.assignedTo?._id || ''}
              onChange={(e) => handleAssign(e.target.value)}
              disabled={savingAssign}
              className="ops-input"
              aria-label="Assign engineer"
            >
              <option value="">Unassigned</option>
              {users.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name} ({u.role})
                </option>
              ))}
            </select>
          </div>

          {/* Related Service & Timing */}
          <div className="ops-card p-5 space-y-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                <Server className="h-3.5 w-3.5" />
                Affected Service
              </h3>
              {incident.service?._id ? (
                <Link
                  to={`/services/${incident.service._id}`}
                  className="block rounded-lg border border-slate-200 p-3 hover:border-blue-300 hover:bg-blue-50/30 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {incident.service.name}
                    </span>
                    <StatusBadge variant="serviceStatus" value={incident.service.status} size="xs" />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {incident.service.environment} · {incident.service.ownerTeam}
                  </p>
                </Link>
              ) : (
                <p className="text-sm text-slate-500">—</p>
              )}
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                Duration &amp; Timestamps
              </h3>
              <dl className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Reported</dt>
                  <dd className="font-medium text-slate-800">
                    {formatDateTime(incident.reportedAt)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Last Updated</dt>
                  <dd className="font-medium text-slate-800">
                    {formatDateTime(incident.updatedAt)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Resolved At</dt>
                  <dd className="font-medium text-slate-800">
                    {incident.resolvedAt ? formatDateTime(incident.resolvedAt) : 'Not resolved'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <dt className="font-semibold text-slate-700">
                    {incident.status === 'Resolved' ? 'Resolution Time' : 'Elapsed Time'}
                  </dt>
                  <dd
                    className={`font-bold text-sm ${
                      incident.status === 'Resolved' ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {formatDuration(
                      incident.status === 'Resolved'
                        ? incident.resolutionTimeMinutes
                        : incident.elapsedMinutes
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      <Modal
        open={editOpen}
        onClose={() => !savingEdit && setEditOpen(false)}
        title={`Edit ${incident.incidentKey}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              disabled={savingEdit}
              className="ops-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-incident-form"
              disabled={savingEdit}
              className="ops-btn-primary"
            >
              {savingEdit && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Changes
            </button>
          </>
        }
      >
        <form id="edit-incident-form" onSubmit={handleEditSubmit} className="space-y-4">
          <div>
            <label htmlFor="edit-title" className="ops-label">
              Title
            </label>
            <input
              id="edit-title"
              type="text"
              required
              minLength={3}
              value={editForm.title}
              onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
              className="ops-input"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="edit-service" className="ops-label">
                Service
              </label>
              <select
                id="edit-service"
                value={editForm.service}
                onChange={(e) => setEditForm({ ...editForm, service: e.target.value })}
                className="ops-input"
              >
                {services.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.environment})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="edit-severity" className="ops-label">
                Severity
              </label>
              <select
                id="edit-severity"
                value={editForm.severity}
                onChange={(e) => setEditForm({ ...editForm, severity: e.target.value })}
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
          <div>
            <label htmlFor="edit-desc" className="ops-label">
              Description
            </label>
            <textarea
              id="edit-desc"
              rows={4}
              required
              minLength={5}
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              className="ops-input resize-none"
            />
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        loading={deleting}
        title={`Delete ${incident.incidentKey}?`}
        message="This will permanently remove the incident and all of its activity history logs from MongoDB. This action cannot be undone."
        confirmLabel="Delete Incident"
      />
    </div>
  );
};

export default IncidentDetailPage;
