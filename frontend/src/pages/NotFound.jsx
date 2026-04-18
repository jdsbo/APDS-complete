export function NotFoundPage() {
  return (
    <main
      style={{
        padding: 'var(--space-10) var(--space-6)',
        textAlign: 'center',
      }}
    >
      <h1>Page not found</h1>
      <p style={{ color: 'var(--text-muted)' }}>
        The page you requested does not exist.
      </p>
      <a href="/">Return to dashboard</a>
    </main>
  );
}
