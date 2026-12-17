import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'react-hot-toast';
import {
  Bell,
  ChartNoAxesCombined,
  CheckCheck,
  ChevronRight,
  CloudCog,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Rocket,
  ScrollText,
  Search,
  ServerCog,
  Settings,
  TriangleAlert,
  Users,
  X,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket, useSocketEvent } from '../context/SocketContext';

const NAV_ITEMS = [
  ['Overview', '/', LayoutDashboard],
  ['Services', '/services', ServerCog],
  ['Incidents', '/incidents', TriangleAlert],
  ['Deployments', '/deployments', Rocket],
  ['Infrastructure Map', '/infrastructure', Network],
  ['Analytics', '/analytics', ChartNoAxesCombined],
  ['Activity Logs', '/activity', ScrollText],
  ['Team Management', '/team', Users],
  ['Settings', '/settings', Settings],
];

export default function Shell({ children }) {
  const { user, logout } = useAuth();
  const { connected } = useSocket();
  const loc = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');

  const fetchNotifications = useCallback(() => {
    api
      .get('/notifications')
      .then((r) => setNotifications(r.data.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const onIncidentCreated = useCallback(() => {
    toast('New incident created', { icon: '⚠️' });
    fetchNotifications();
  }, [fetchNotifications]);

  const onIncidentUpdated = useCallback(() => {
    toast.success('Incident updated');
    fetchNotifications();
  }, [fetchNotifications]);

  const onIncidentResolved = useCallback(() => {
    toast.success('Incident resolved');
    fetchNotifications();
  }, [fetchNotifications]);

  const onDeploymentChanged = useCallback(() => {
    toast.success('Deployment status changed');
    fetchNotifications();
  }, [fetchNotifications]);

  const onServiceChanged = useCallback(() => {
    toast('Service status changed', { icon: '🛰️' });
  }, []);

  const onNotificationCreated = useCallback(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useSocketEvent('incident.created', onIncidentCreated);
  useSocketEvent('incident.updated', onIncidentUpdated);
  useSocketEvent('incident.resolved', onIncidentResolved);
  useSocketEvent('deployment.status.changed', onDeploymentChanged);
  useSocketEvent('service.status.changed', onServiceChanged);
  useSocketEvent('notification.created', onNotificationCreated);

  const markRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, read: true } : n)));
    } catch {
      toast.error('Could not update notification');
    }
  };

  const markAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      toast.error('Could not mark notifications read');
    }
  };

  const title = useMemo(() => {
    return (
      NAV_ITEMS.find(
        ([, path]) => loc.pathname === path || (path !== '/' && loc.pathname.startsWith(`${path}/`))
      )?.[0] || 'Overview'
    );
  }, [loc.pathname]);

  const handleGlobalSearch = (e) => {
    e.preventDefault();
    const q = globalQuery.trim();
    if (!q) return;
    const matchedNav = NAV_ITEMS.find(([label]) =>
      label.toLowerCase().includes(q.toLowerCase())
    );
    if (matchedNav) {
      navigate(matchedNav[1]);
      setGlobalQuery('');
      return;
    }
    navigate(`/incidents?search=${encodeURIComponent(q)}`);
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className={`app-shell ${collapsed ? 'collapsed' : ''}`}>
      <aside className={`sidebar ${mobile ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <CloudCog />
          </div>
          {!collapsed && (
            <div>
              <b>NEXUS</b>
              <small>COMMAND</small>
            </div>
          )}
        </div>
        <button
          type="button"
          className="mobile-close"
          onClick={() => setMobile(false)}
          aria-label="Close navigation"
        >
          <X />
        </button>
        <nav>
          {NAV_ITEMS.map(([label, path, Icon]) => {
            const active = loc.pathname === path;
            return (
              <Link
                key={path}
                to={path}
                title={collapsed ? label : ''}
                onClick={() => setMobile(false)}
                className={active ? 'active' : ''}
              >
                <Icon size={19} />
                <span>{label}</span>
                {active && <motion.i layoutId="navdot" />}
              </Link>
            );
          })}
        </nav>
        <button
          type="button"
          className="logout"
          onClick={() => {
            logout();
            navigate('/login');
          }}
        >
          <LogOut size={19} />
          <span>Logout</span>
        </button>
      </aside>

      {mobile && <div className="scrim" onClick={() => setMobile(false)} />}

      <main>
        <header>
          <div className="top-left">
            <button
              type="button"
              className="icon-btn mobile-menu"
              onClick={() => setMobile(true)}
              aria-label="Open menu"
            >
              <Menu />
            </button>
            <button
              type="button"
              className="icon-btn collapse-btn"
              onClick={() => setCollapsed((c) => !c)}
              aria-label="Toggle sidebar"
            >
              <Menu />
            </button>
            <div>
              <div className="breadcrumbs">
                NEXUS <ChevronRight size={12} /> {title}
              </div>
              <h1>{title}</h1>
            </div>
          </div>

          <nav className="header-nav-dock" aria-label="Quick module navigation">
            {NAV_ITEMS.slice(0, 6).map(([label, path, Icon]) => {
              const active = loc.pathname === path;
              const isOverview = path === '/';
              return (
                <Link
                  key={path}
                  to={path}
                  title={label}
                  className={`dock-item ${isOverview ? 'dock-overview' : 'dock-circle'} ${active ? 'active' : ''}`}
                >
                  <Icon size={16} />
                  {isOverview && <span>{label}</span>}
                </Link>
              );
            })}
          </nav>

          <div className="top-actions">
            <form className="global-search" onSubmit={handleGlobalSearch}>
              <Search size={16} />
              <input
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Jump or search incidents..."
                aria-label="Global search"
              />
            </form>

            <span
              className={`socket-pill ${connected ? 'online' : 'offline'}`}
              title={connected ? 'Real-time Socket.IO connected' : 'Socket reconnecting'}
            >
              <i /> {connected ? 'Live' : 'Syncing'}
            </span>

            <button
              type="button"
              className="icon-btn"
              onClick={() => setNotifyOpen((o) => !o)}
              aria-label="Toggle notifications"
            >
              <Bell size={18} />
              {unreadCount > 0 && <span className="notify-dot" />}
            </button>

            <div className="profile">
              <div className="avatar">{user?.name?.charAt(0) || 'A'}</div>
              <div>
                <b>{user?.name}</b>
                <small>
                  <span className="online-dot" /> {user?.role}
                </small>
              </div>
            </div>
          </div>
        </header>

        <AnimatePresence>
          {notifyOpen && (
            <motion.div
              className="notification-panel"
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.16 }}
            >
              <div className="panel-head">
                <b>Notifications ({unreadCount} unread)</b>
                <div className="panel-head-actions">
                  {unreadCount > 0 && (
                    <button type="button" onClick={markAllRead} title="Mark all as read">
                      <CheckCheck size={15} />
                    </button>
                  )}
                  <button type="button" onClick={() => setNotifyOpen(false)} aria-label="Close notifications">
                    <X size={16} />
                  </button>
                </div>
              </div>
              {notifications.length === 0 && (
                <p className="muted" style={{ padding: '12px 4px' }}>
                  No notifications yet.
                </p>
              )}
              {notifications.slice(0, 8).map((n) => (
                <button
                  type="button"
                  className={`notification-row ${n.read ? 'read' : 'unread'}`}
                  key={n._id}
                  onClick={() => {
                    if (!n.read) markRead(n._id);
                  }}
                >
                  <div className="notification-icon">
                    <Bell size={15} />
                  </div>
                  <div className="notification-body">
                    <b>{n.title}</b>
                    <p>{n.message}</p>
                  </div>
                  {!n.read && <span className="unread-pill" />}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div
          key={loc.pathname}
          className="content"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
