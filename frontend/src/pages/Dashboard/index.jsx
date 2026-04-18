import { DashboardLayout } from './DashboardLayout.jsx';

/*
 * DashboardPage — thin wrapper around DashboardLayout. Mounted by router for
 * both /dashboard and /dashboard/signals/:ticker; the layout decides which
 * tab/view to render based on the current pathname.
 */

export function DashboardPage() {
  return <DashboardLayout />;
}
