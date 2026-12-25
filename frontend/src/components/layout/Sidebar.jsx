import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  AlertOctagon,
  Rocket,
  Server,
  BarChart3,
  Settings,
  Activity,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard, end: true },
  { label: 'Incidents', to: '/incidents', icon: AlertOctagon },
  { label: 'Deployments', to: '/deployments', icon: Rocket },
  { label: 'Services', to: '/services', icon: Server },
  { label: 'Analytics', to: '/analytics', icon: BarChart3 },
  { label: 'Settings', to: '/settings', icon: Settings },
];

const SidebarContent = ({ onNavigate }) => {
  const { settings, health } = useWorkspace();
  const isHealthy = health?.success === true;

  return (
    <div className="flex h-full flex-col bg-navy-900 text-slate-300 border-r border-navy-800">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-navy-800/90 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-lg shadow-blue-900/40">
            <Activity className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[15px] font-bold tracking-tight text-white leading-tight">
              OpsPulse
            </p>
            <p className="text-[11px] font-medium text-slate-400 truncate">
              Cloud Operations
            </p>
          </div>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-navy-800 hover:text-white"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Primary navigation">
        <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
          Platform
        </p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-950/50'
                    : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                      isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'
                    }`}
                  />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom Workspace Status */}
      <div className="p-3 border-t border-navy-800/90 shrink-0">
        <div className="rounded-xl bg-navy-800/70 border border-navy-700/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              API Status
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
              <span
                className={`h-2 w-2 rounded-full ${
                  health === null
                    ? 'bg-slate-400'
                    : isHealthy
                    ? 'bg-emerald-400 animate-pulse'
                    : 'bg-red-400'
                }`}
              />
              <span className={isHealthy ? 'text-emerald-300' : health === null ? 'text-slate-400' : 'text-red-300'}>
                {health === null ? 'Checking' : isHealthy ? 'Connected' : 'Offline'}
              </span>
            </span>
          </div>
          <p className="mt-1.5 text-xs font-medium text-slate-200 truncate">
            {settings.workspaceName}
          </p>
          <p className="text-[11px] text-slate-400 truncate">
            Env default: {settings.defaultEnvironment}
          </p>
        </div>
      </div>
    </div>
  );
};

const Sidebar = ({ mobileOpen, onCloseMobile }) => (
  <>
    {/* Desktop Fixed Sidebar */}
    <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col">
      <SidebarContent />
    </aside>

    {/* Mobile Drawer */}
    {mobileOpen && (
      <div className="fixed inset-0 z-50 lg:hidden flex">
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
        <aside className="relative flex w-64 max-w-[82vw] flex-1 flex-col shadow-2xl">
          <SidebarContent onNavigate={onCloseMobile} />
        </aside>
      </div>
    )}
  </>
);

export default Sidebar;
