import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Kanban,
  UserPlus,
  FolderKanban,
  FolderPlus,
  CheckSquare,
  BarChart3,
  Bell,
  UserCircle,
  Settings,
  LogOut,
  Layers,
  X,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useSettings } from '../../hooks/useSettings';

const navSections = [
  {
    items: [
      { label: 'Dashboard', to: '/', icon: LayoutDashboard, end: true },
    ],
  },
  {
    heading: 'Lead Management',
    items: [
      { label: 'All Leads', to: '/leads', icon: Users, end: true },
      { label: 'Lead Pipeline', to: '/leads/pipeline', icon: Kanban, end: true },
      { label: 'Add Lead', to: '/leads/new', icon: UserPlus, end: true, permission: 'canCreateLeads' },
    ],
  },
  {
    heading: 'Project Management',
    items: [
      { label: 'All Projects', to: '/projects', icon: FolderKanban, end: true },
      { label: 'Add Project', to: '/projects/new', icon: FolderPlus, end: true, permission: 'canCreateProjects' },
      { label: 'Tasks', to: '/tasks', icon: CheckSquare, end: true },
    ],
  },
  {
    heading: 'Analytics & Admin',
    items: [
      { label: 'Reports', to: '/reports', icon: BarChart3, end: true, adminOnly: true },
      { label: 'Employees', to: '/employees', icon: Users, end: true, adminOnly: true },
    ],
  },
  {
    heading: 'Settings',
    items: [
      { label: 'Notifications', to: '/notifications', icon: Bell, end: true },
      { label: 'System Settings', to: '/settings/system', icon: Settings, end: true, adminOnly: true },
      { label: 'My Profile', to: '/settings/profile', icon: UserCircle, end: true },
    ],
  },
];

export default function Sidebar({ isOpen, onClose }) {
  const { logout, isAdmin, hasPermission } = useAuth();
  const { settings, logoUrl } = useSettings();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-300 flex flex-col border-r border-slate-800 transition-transform duration-200 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5 border-b border-slate-800">
          <div className="flex min-w-0 items-center gap-2.5">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={settings?.companyName || 'Company Logo'}
                className="h-8 w-8 shrink-0 rounded-lg bg-white object-contain p-0.5"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500 text-white">
                <Layers className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-semibold text-white tracking-tight">
                {settings?.appTitle || 'LPMS Admin'}
              </span>
              <span className="block truncate text-[11px] text-slate-400">
                {settings?.companyName || 'Leads & Projects'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          {navSections
            .map((section) => ({
              ...section,
              items: section.items.filter(
                (item) => (!item.adminOnly || isAdmin) && (!item.permission || hasPermission(item.permission))
              ),
            }))
            .filter((section) => section.items.length > 0)
            .map((section, idx) => (
            <div key={idx}>
              {section.heading && (
                <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {section.heading}
                </p>
              )}
              <ul className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        onClick={onClose}
                        className={({ isActive }) =>
                          `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                            isActive
                              ? 'bg-slate-800 text-white'
                              : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-800">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-rose-500/10 hover:text-rose-300 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}
