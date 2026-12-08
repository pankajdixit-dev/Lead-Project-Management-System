import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';

const getPageTitle = (pathname) => {
  if (pathname === '/') return 'Dashboard';
  if (pathname === '/leads') return 'All Leads';
  if (pathname === '/leads/pipeline') return 'Lead Pipeline';
  if (pathname === '/leads/new') return 'Add Lead';
  if (/^\/leads\/\d+\/edit$/.test(pathname)) return 'Edit Lead';
  if (/^\/leads\/\d+$/.test(pathname)) return 'Lead Details';
  if (pathname === '/projects') return 'All Projects';
  if (pathname === '/projects/new') return 'Add Project';
  if (/^\/projects\/\d+\/edit$/.test(pathname)) return 'Edit Project';
  if (/^\/projects\/\d+$/.test(pathname)) return 'Project Details';
  if (pathname === '/tasks') return 'Tasks';
  if (pathname === '/reports') return 'Reports';
  if (pathname === '/employees') return 'Employees';
  if (pathname === '/notifications') return 'Notifications';
  if (pathname === '/settings/profile') return 'My Profile';
  if (pathname === '/settings/system') return 'System Settings';
  return 'Lead & Project Management';
};

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();

  const pageTitle = getPageTitle(pathname);

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <Header title={pageTitle} onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
