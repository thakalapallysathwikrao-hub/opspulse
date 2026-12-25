import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, Menu, Search, RefreshCw, AlertOctagon, Rocket, Server } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { formatRelativeTime } from '../../utils/formatters';

const PAGE_TITLES = [
  { match: (p) => p === '/', title: 'Dashboard', subtitle: 'Real-time operational summary' },
  { match: (p) => p === '/incidents', title: 'Incidents', subtitle: 'Track and resolve service incidents' },
  { match: (p) => p.startsWith('/incidents/'), title: 'Incident Details', subtitle: 'Investigation timeline & resolution' },
  { match: (p) => p === '/deployments', title: 'Deployments', subtitle: 'Manual release & rollout log' },
  { match: (p) => p === '/services', title: 'Services', subtitle: 'Service catalog & health monitoring' },
  { match: (p) => p.startsWith('/services/'), title: 'Service Details', subtitle: 'Linked incidents & deployment history' },
  { match: (p) => p === '/analytics', title: 'Analytics', subtitle: 'Operational trends & reliability metrics' },
  { match: (p) => p === '/settings', title: 'Settings', subtitle: 'Workspace preferences & team directory' },
];

const getActivityIcon = (action = '') => {
  if (action.startsWith('incident')) return { Icon: AlertOctagon, color: 'text-red-500 bg-red-50' };
  if (action.startsWith('deployment')) return { Icon: Rocket, color: 'text-blue-600 bg-blue-50' };
  if (action.startsWith('service')) return { Icon: Server, color: 'text-emerald-600 bg-emerald-50' };
  return { Icon: Bell, color: 'text-amber-600 bg-amber-50' };
};

const Topbar = ({ onOpenMobile }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { settings, activity, refreshActivity } = useWorkspace();

  const [searchValue, setSearchValue] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const dropdownRef = useRef(null);

  const pageMeta = PAGE_TITLES.find((item) => item.match(pathname)) || PAGE_TITLES[0];

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchValue.trim();
    if (!trimmed) return;
    if (pathname.startsWith('/deployments')) {
      navigate(`/deployments?search=${encodeURIComponent(trimmed)}`);
    } else if (pathname.startsWith('/services')) {
      navigate(`/services?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate(`/incidents?search=${encodeURIComponent(trimmed)}`);
    }
  };

  const initials = settings.operatorName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'OP';

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 backdrop-blur px-4 sm:px-6 lg:px-8">
      {/* Left: Mobile toggle + Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          className="lg:hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate leading-tight">
            {pageMeta.title}
          </h2>
          <p className="hidden sm:block text-xs text-slate-500 truncate">{pageMeta.subtitle}</p>
        </div>
      </div>

      {/* Right: Search, Activity, Profile */}
      <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
        <form onSubmit={handleSearchSubmit} className="hidden md:block relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder={
              pathname.startsWith('/deployments')
                ? 'Search deployments...'
                : pathname.startsWith('/services')
                ? 'Search services...'
                : 'Search incidents...'
            }
            className="w-56 lg:w-64 rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </form>

        {/* Notification / Activity Bell */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => {
              const next = !notifOpen;
              setNotifOpen(next);
              if (next) refreshActivity();
            }}
            className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            aria-label="Recent operational activity"
          >
            <Bell className="h-5 w-5" />
            {activity.length > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-blue-600 ring-2 ring-white" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-elevated overflow-hidden z-40">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 bg-slate-50/80">
                <div>
                  <p className="text-sm font-bold text-slate-900">Recent Activity</p>
                  <p className="text-[11px] text-slate-500">Live feed from MongoDB activity logs</p>
                </div>
                <button
                  type="button"
                  onClick={refreshActivity}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                  aria-label="Refresh activity"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {activity.length === 0 ? (
                  <p className="px-4 py-8 text-center text-xs text-slate-500">
                    No activity recorded yet.
                  </p>
                ) : (
                  activity.slice(0, 8).map((item) => {
                    const { Icon, color } = getActivityIcon(item.action);
                    const target = item.incident?._id
                      ? `/incidents/${item.incident._id}`
                      : item.service?._id
                      ? `/services/${item.service._id}`
                      : null;

                    return (
                      <button
                        key={item._id}
                        type="button"
                        onClick={() => {
                          if (target) {
                            navigate(target);
                            setNotifOpen(false);
                          }
                        }}
                        className={`w-full text-left flex items-start gap-3 px-4 py-3 transition-colors ${
                          target ? 'hover:bg-slate-50 cursor-pointer' : 'cursor-default'
                        }`}
                      >
                        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${color}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-800 leading-snug line-clamp-2">
                            {item.message}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {item.actorName} · {formatRelativeTime(item.createdAt)}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* User / Workspace Info */}
        <div className="flex items-center gap-2.5 pl-2.5 border-l border-slate-200">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-white">
            {initials}
          </div>
          <div className="hidden sm:block leading-tight">
            <p className="text-xs font-semibold text-slate-900">{settings.operatorName}</p>
            <p className="text-[11px] text-slate-500">{settings.workspaceName}</p>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Topbar;
