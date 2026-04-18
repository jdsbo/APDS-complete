import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from './components/ErrorBoundary/ErrorBoundary.jsx';
import { queryClient } from './lib/queryClient.js';
import { App } from './App.jsx';
import './styles/globals.css';

/*
 * React 19 entry point. Composition order matters:
 *   StrictMode -> ErrorBoundary -> QueryClientProvider -> App
 *
 * ErrorBoundary OUTSIDE QueryClientProvider so query errors do not crash the
 * boundary handler itself.
 */

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>
);
