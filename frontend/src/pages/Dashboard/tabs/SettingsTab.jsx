import { useAppStore } from '../../../store/appStore.js';
import { usePersonas, useVersion } from '../../../lib/hooks/useApi.js';
import { Button } from '../../../components/Button/Button.jsx';
import styles from './Tabs.module.css';

/*
 * SettingsTab — theme toggle + persona list + /api/version display.
 */

export function SettingsTab() {
  const theme = useAppStore((s) => s.ui.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const { data: personas } = usePersonas();
  const { data: version } = useVersion();

  function toggleTheme() {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }

  return (
    <div
      id="tabpanel-settings"
      role="tabpanel"
      aria-labelledby="tab-settings"
      className={styles.tabContent}
    >
      <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
        <h3 style={{ margin: 0 }}>Theme</h3>
        <div>
          <Button variant="secondary" onClick={toggleTheme}>
            {theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
          </Button>
        </div>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
        <h3 style={{ margin: 0 }}>Personas ({personas?.length || 0})</h3>
        <ul
          style={{
            listStyle: 'none',
            padding: 0,
            margin: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-2)',
          }}
        >
          {Array.isArray(personas) && personas.map((p) => (
            <li
              key={p.id}
              style={{
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                padding: 'var(--space-3)',
              }}
            >
              <strong>{p.name}</strong>
              <span style={{ color: 'var(--text-muted)', marginLeft: 'var(--space-2)' }}>
                — {String(p.id).startsWith('cp_') ? 'Custom' : 'Preset'}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
        <h3 style={{ margin: 0 }}>About</h3>
        <p style={{ margin: 0 }}>
          Build hash: <span className="mono">{version?.buildHash || '…'}</span>
        </p>
        {version?.startedAt && (
          <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
            Server started: {version.startedAt}
          </p>
        )}
      </section>
    </div>
  );
}
