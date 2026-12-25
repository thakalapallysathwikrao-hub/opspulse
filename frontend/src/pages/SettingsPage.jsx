import { useState } from 'react';
import {
  UserPlus,
  Trash2,
  Database,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Save,
  Loader2,
  Users,
} from 'lucide-react';
import { createUser, deleteUser } from '../api/users';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import PageHeader from '../components/common/PageHeader';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';

const ROLES = ['Engineer', 'SRE', 'DevOps Lead', 'Engineering Manager', 'Admin'];
const ENVIRONMENTS = ['Development', 'Staging', 'Production'];

const SettingsPage = () => {
  const { settings, updateSettings, users, refreshUsers, health, refreshHealth } = useWorkspace();
  const toast = useToast();

  const [profile, setProfile] = useState({
    workspaceName: settings.workspaceName,
    operatorName: settings.operatorName,
    operatorRole: settings.operatorRole,
    defaultEnvironment: settings.defaultEnvironment,
  });

  const [addOpen, setAddOpen] = useState(false);
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    role: 'Engineer',
    team: 'Platform Engineering',
  });
  const [savingUser, setSavingUser] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!profile.workspaceName.trim() || !profile.operatorName.trim()) {
      toast.error('Workspace name and operator name are required.');
      return;
    }
    updateSettings({
      workspaceName: profile.workspaceName.trim(),
      operatorName: profile.operatorName.trim(),
      operatorRole: profile.operatorRole.trim() || 'SRE Lead',
      defaultEnvironment: profile.defaultEnvironment,
    });
    toast.success('Workspace preferences saved.');
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!userForm.name.trim() || !userForm.email.trim()) {
      toast.error('Name and email are required.');
      return;
    }
    setSavingUser(true);
    try {
      await createUser({
        name: userForm.name.trim(),
        email: userForm.email.trim(),
        role: userForm.role,
        team: userForm.team.trim() || 'Platform Engineering',
      });
      toast.success(`${userForm.name.trim()} added to team directory.`);
      setUserForm({ name: '', email: '', role: 'Engineer', team: 'Platform Engineering' });
      setAddOpen(false);
      await refreshUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingUser(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await deleteUser(removeTarget._id);
      toast.success(`${removeTarget.name} removed.`);
      setRemoveTarget(null);
      await refreshUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRemoving(false);
    }
  };

  const isHealthy = health?.success === true;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Team Directory"
        description="Configure your operator workspace preferences, manage engineers for incident assignment, and inspect backend health."
      />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Workspace Preferences */}
        <div className="ops-card p-6 xl:col-span-2">
          <h2 className="text-sm font-bold text-slate-900 mb-1">Workspace Profile</h2>
          <p className="text-xs text-slate-500 mb-5">
            Used for attribution when posting investigation updates, resolving incidents, and
            recording deployments.
          </p>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="set-workspace" className="ops-label">
                  Workspace Name
                </label>
                <input
                  id="set-workspace"
                  type="text"
                  value={profile.workspaceName}
                  onChange={(e) => setProfile({ ...profile, workspaceName: e.target.value })}
                  className="ops-input"
                />
              </div>
              <div>
                <label htmlFor="set-env" className="ops-label">
                  Default Environment
                </label>
                <select
                  id="set-env"
                  value={profile.defaultEnvironment}
                  onChange={(e) => setProfile({ ...profile, defaultEnvironment: e.target.value })}
                  className="ops-input"
                >
                  {ENVIRONMENTS.map((env) => (
                    <option key={env} value={env}>
                      {env}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="set-operator" className="ops-label">
                  Operator Name
                </label>
                <input
                  id="set-operator"
                  type="text"
                  value={profile.operatorName}
                  onChange={(e) => setProfile({ ...profile, operatorName: e.target.value })}
                  className="ops-input"
                />
              </div>
              <div>
                <label htmlFor="set-role" className="ops-label">
                  Operator Title / Role
                </label>
                <input
                  id="set-role"
                  type="text"
                  value={profile.operatorRole}
                  onChange={(e) => setProfile({ ...profile, operatorRole: e.target.value })}
                  className="ops-input"
                />
              </div>
            </div>

            <div className="pt-2">
              <button type="submit" className="ops-btn-primary">
                <Save className="h-4 w-4" />
                Save Preferences
              </button>
            </div>
          </form>
        </div>

        {/* Backend & MongoDB Health Card */}
        <div className="ops-card p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Database className="h-4 w-4 text-blue-600" />
              System Health
            </h2>
            <button
              type="button"
              onClick={refreshHealth}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Refresh health status"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>

          <div
            className={`rounded-xl border p-3.5 flex items-center gap-3 mb-4 ${
              isHealthy
                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                : 'border-red-200 bg-red-50/70 text-red-900'
            }`}
          >
            {isHealthy ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
            )}
            <div>
              <p className="text-xs font-bold uppercase tracking-wide">
                {isHealthy ? 'API & MongoDB Connected' : 'Backend Unavailable'}
              </p>
              <p className="text-[11px] opacity-80">
                {health?.database?.state || health?.message || 'Unable to verify connection'}
              </p>
            </div>
          </div>

          <dl className="space-y-2.5 text-xs flex-1">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Environment</dt>
              <dd className="font-mono font-semibold text-slate-800">
                {health?.environment || '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Database</dt>
              <dd className="font-mono font-semibold text-slate-800">
                {health?.database?.name || '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">API Uptime</dt>
              <dd className="font-mono font-semibold text-slate-800">
                {health?.uptimeSeconds !== undefined ? `${health.uptimeSeconds}s` : '—'}
              </dd>
            </div>
            {health?.collections && (
              <>
                <div className="pt-2 mt-2 border-t border-slate-100 flex justify-between gap-2">
                  <dt className="text-slate-500">Services</dt>
                  <dd className="font-bold text-slate-800">{health.collections.services}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Incidents</dt>
                  <dd className="font-bold text-slate-800">{health.collections.incidents}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Deployments</dt>
                  <dd className="font-bold text-slate-800">{health.collections.deployments}</dd>
                </div>
              </>
            )}
          </dl>
        </div>
      </div>

      {/* Team Directory */}
      <div className="ops-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Users className="h-4 w-4 text-slate-500" />
              Engineering Team Directory
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Team members available for incident assignment and deployment attribution (stored in
              MongoDB).
            </p>
          </div>
          <button type="button" onClick={() => setAddOpen(true)} className="ops-btn-primary">
            <UserPlus className="h-4 w-4" />
            Add Engineer
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-5">Engineer</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Team</th>
                <th className="py-3 px-4">Active Incidents</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    No engineers in the directory yet. Add one to enable incident assignments.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: u.avatarColor || '#2563eb' }}
                        >
                          {u.avatarInitials || u.name?.[0]}
                        </span>
                        <div>
                          <p className="font-semibold text-slate-900">{u.name}</p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700">{u.role}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{u.team}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          u.activeIncidentCount > 0
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {u.activeIncidentCount || 0} active
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => setRemoveTarget(u)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                        title="Remove engineer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add User Modal */}
      <Modal
        open={addOpen}
        onClose={() => !savingUser && setAddOpen(false)}
        title="Add Team Member"
        subtitle="Add an engineer or SRE to assign incidents and track deployments."
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              disabled={savingUser}
              className="ops-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-user-form"
              disabled={savingUser}
              className="ops-btn-primary"
            >
              {savingUser && <Loader2 className="h-4 w-4 animate-spin" />}
              Add Engineer
            </button>
          </>
        }
      >
        <form id="add-user-form" onSubmit={handleCreateUser} className="space-y-4">
          <div>
            <label htmlFor="usr-name" className="ops-label">
              Full Name *
            </label>
            <input
              id="usr-name"
              type="text"
              required
              value={userForm.name}
              onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
              placeholder="e.g. Ananya Sharma"
              className="ops-input"
            />
          </div>
          <div>
            <label htmlFor="usr-email" className="ops-label">
              Email Address *
            </label>
            <input
              id="usr-email"
              type="email"
              required
              value={userForm.email}
              onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
              placeholder="ananya@friggacloud.io"
              className="ops-input"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="usr-role" className="ops-label">
                Role
              </label>
              <select
                id="usr-role"
                value={userForm.role}
                onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                className="ops-input"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="usr-team" className="ops-label">
                Team
              </label>
              <input
                id="usr-team"
                type="text"
                value={userForm.team}
                onChange={(e) => setUserForm({ ...userForm, team: e.target.value })}
                className="ops-input"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Delete User Confirm */}
      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleDeleteUser}
        loading={removing}
        title={`Remove ${removeTarget?.name}?`}
        message="Any incidents currently assigned to this engineer will become unassigned."
        confirmLabel="Remove"
      />
    </div>
  );
};

export default SettingsPage;
