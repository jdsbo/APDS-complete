import { createBrowserRouter, Navigate } from 'react-router-dom';
import { WizardPage } from '../pages/Wizard/index.jsx';
import { DashboardPage } from '../pages/Dashboard/index.jsx';
import { NotFoundPage } from '../pages/NotFound.jsx';

/*
 * Frozen route table. Plans 08-02 (wizard) and 08-03 (dashboard) replace the
 * placeholder page components but the route paths stay stable.
 *
 * P-FE-3: no /api routes here. The catch-all `*` only matches CLIENT-side routing
 * AFTER Express has dispatched /api/* on the server.
 */

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/dashboard" replace /> },
  { path: '/wizard', element: <WizardPage /> },
  { path: '/dashboard', element: <DashboardPage /> },
  { path: '/dashboard/signals/:ticker', element: <DashboardPage /> },
  { path: '*', element: <NotFoundPage /> },
]);
