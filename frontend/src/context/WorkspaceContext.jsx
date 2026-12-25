import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getRecentActivity, getHealthStatus } from '../api/analytics';
import { getUsers } from '../api/users';

const WorkspaceContext = createContext(null);

const STORAGE_KEY = 'opspulse_workspace_settings';
const DEFAULT_SETTINGS = {
  workspaceName: 'Frigga Cloud Ops',
  operatorName: 'Aarav Nair',
  operatorRole: 'SRE Lead',
  defaultEnvironment: 'Production',
};

export const WorkspaceProvider = ({ children }) => {
  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [activity, setActivity] = useState([]);
  const [users, setUsers] = useState([]);
  const [health, setHealth] = useState(null);

  const updateSettings = useCallback((partial) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const refreshActivity = useCallback(async () => {
    try {
      const res = await getRecentActivity(12);
      setActivity(res.data || []);
    } catch {
      // Quietly handle when backend is unreachable
    }
  }, []);

  const refreshUsers = useCallback(async () => {
    try {
      const res = await getUsers();
      setUsers(res.data || []);
    } catch {
      // Quietly handle
    }
  }, []);

  const refreshHealth = useCallback(async () => {
    try {
      const res = await getHealthStatus();
      setHealth(res);
    } catch (err) {
      setHealth({
        success: false,
        status: 'offline',
        message: err.message,
      });
    }
  }, []);

  useEffect(() => {
    refreshActivity();
    refreshUsers();
    refreshHealth();
  }, [refreshActivity, refreshUsers, refreshHealth]);

  return (
    <WorkspaceContext.Provider
      value={{
        settings,
        updateSettings,
        activity,
        refreshActivity,
        users,
        refreshUsers,
        health,
        refreshHealth,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export const useWorkspace = () => {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
};
