import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { isApiError } from './api/client';
import { Layout } from './components/Layout';
import { ToastProvider } from './components/ui';
import { DashboardPage } from './pages/Dashboard';
import { GoalsPage } from './pages/Goals';
import { GoalDetailPage } from './pages/GoalDetail';
import { TasksPage } from './pages/Tasks';
import { TaskDetailPage } from './pages/TaskDetail';
import { RewardsPage } from './pages/Rewards';
import { SettingsPage } from './pages/Settings';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        refetchOnWindowFocus: false,
        // Don't retry client errors (404 for not-yet-implemented endpoints, validation, ...)
        retry: (count, err) => !(isApiError(err) && err.status >= 400 && err.status < 500) && count < 2,
      },
      mutations: { retry: false },
    },
  });
}

function NotFound() {
  return (
    <section className="card mx-auto mt-10 max-w-md py-10 text-center">
      <p className="text-3xl" aria-hidden>🧭</p>
      <h1 className="mt-2 text-xl font-extrabold tracking-tight">Page not found</h1>
      <p className="mb-4 mt-1 text-sm muted">The link may be old or mistyped.</p>
      <Link to="/" className="btn-primary">Back to Rewards</Link>
    </section>
  );
}
/** Old /rewards links keep working: redirect to the root, keeping any #hash. */
function RewardsRedirect() {
  const { hash, search } = useLocation();
  return <Navigate to={`/${search}${hash}`} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<RewardsPage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="goals" element={<GoalsPage />} />
        <Route path="goals/:id" element={<GoalDetailPage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="tasks/:id" element={<TaskDetailPage />} />
        <Route path="rewards" element={<RewardsRedirect />} />
        <Route path="activity" element={<Navigate to="/dashboard" replace />} />
        <Route path="integrations" element={<Navigate to="/settings#integrations" replace />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

export function App({ client }: { client: QueryClient }) {
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>
        <AppRoutes />
      </ToastProvider>
    </QueryClientProvider>
  );
}
