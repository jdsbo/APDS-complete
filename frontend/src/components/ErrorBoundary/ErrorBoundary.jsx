import React from 'react';

/*
 * ErrorBoundary — React 19 still requires class components for error boundaries.
 * Renders a recoverable fallback UI when any descendant throws during render.
 *
 * Mounted at the top of the tree in main.jsx so the entire app is covered.
 */

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div
          role="alert"
          style={{
            padding: 'var(--space-6)',
            textAlign: 'center',
            maxWidth: '640px',
            margin: '0 auto',
          }}
        >
          <h2>Something went wrong</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            {this.state.error?.message || 'Unknown error'}
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              marginTop: 'var(--space-4)',
              padding: 'var(--space-3) var(--space-5)',
              background: 'var(--accent)',
              color: '#fff',
              borderRadius: '8px',
            }}
          >
            Refresh
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
