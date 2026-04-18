import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from './routes/router.jsx';
import { VersionBanner } from './components/VersionBanner/VersionBanner.jsx';
import { useAppStore } from './store/appStore.js';

/*
 * App root: applies theme attribute to <html> on every theme change so
 * tokens.css :root[data-theme="..."] selectors take effect immediately.
 *
 * VersionBanner sits OUTSIDE RouterProvider so it persists across route changes.
 */

export function App() {
  const theme = useAppStore((s) => s.ui.theme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  return (
    <>
      <RouterProvider router={router} />
      <VersionBanner />
    </>
  );
}
