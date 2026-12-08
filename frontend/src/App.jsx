import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SettingsProvider } from './context/SettingsContext';
import ProtectedRoute from './components/common/ProtectedRoute';
import PublicOnlyRoute from './components/common/PublicOnlyRoute';
import DashboardLayout from './layouts/DashboardLayout';
import LoginPage from './pages/auth/LoginPage';
import ProfilePage from './pages/settings/ProfilePage';
import SystemSettingsPage from './pages/settings/SystemSettingsPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import LeadsListPage from './pages/leads/LeadsListPage';
import LeadPipelinePage from './pages/leads/LeadPipelinePage';
import AddLeadPage from './pages/leads/AddLeadPage';
import EditLeadPage from './pages/leads/EditLeadPage';
import LeadDetailPage from './pages/leads/LeadDetailPage';
import ProjectsListPage from './pages/projects/ProjectsListPage';
import AddProjectPage from './pages/projects/AddProjectPage';
import EditProjectPage from './pages/projects/EditProjectPage';
import ProjectDetailPage from './pages/projects/ProjectDetailPage';
import TasksListPage from './pages/tasks/TasksListPage';
import NotificationsPage from './pages/notifications/NotificationsPage';
import ReportsPage from './pages/reports/ReportsPage';
import EmployeesListPage from './pages/employees/EmployeesListPage';

function App() {
  return (
    <AuthProvider>
      <SettingsProvider>
        <Routes>
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <LoginPage />
            </PublicOnlyRoute>
          }
        />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="leads" element={<LeadsListPage />} />
          <Route path="leads/pipeline" element={<LeadPipelinePage />} />
          <Route
            path="leads/new"
            element={
              <ProtectedRoute permission="canCreateLeads">
                <AddLeadPage />
              </ProtectedRoute>
            }
          />
          <Route path="leads/:id" element={<LeadDetailPage />} />
          <Route
            path="leads/:id/edit"
            element={
              <ProtectedRoute permission="canEditLeads">
                <EditLeadPage />
              </ProtectedRoute>
            }
          />
          <Route path="projects" element={<ProjectsListPage />} />
          <Route
            path="projects/new"
            element={
              <ProtectedRoute permission="canCreateProjects">
                <AddProjectPage />
              </ProtectedRoute>
            }
          />
          <Route path="projects/:id" element={<ProjectDetailPage />} />
          <Route
            path="projects/:id/edit"
            element={
              <ProtectedRoute permission="canEditProjects">
                <EditProjectPage />
              </ProtectedRoute>
            }
          />
          <Route path="tasks" element={<TasksListPage />} />
          <Route
            path="reports"
            element={
              <ProtectedRoute adminOnly>
                <ReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="employees"
            element={
              <ProtectedRoute adminOnly>
                <EmployeesListPage />
              </ProtectedRoute>
            }
          />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="settings/profile" element={<ProfilePage />} />
          <Route
            path="settings/system"
            element={
              <ProtectedRoute adminOnly>
                <SystemSettingsPage />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SettingsProvider>
    </AuthProvider>
  );
}

export default App;
