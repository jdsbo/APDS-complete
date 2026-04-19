import { useRef, useState, useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAppStore } from '../../../store/appStore.js';
import { usePersonas, useVersion } from '../../../lib/hooks/useApi.js';
import { apiFetch } from '../../../lib/apiClient.js';
import { Button } from '../../../components/Button/Button.jsx';
import { Modal } from '../../../components/Modal/Modal.jsx';
import { HoldingsEditor } from '../../../components/HoldingsEditor/HoldingsEditor.jsx';
import { isWeightSumValid } from '../../../components/HoldingsEditor/weightSum.js';
import { IconCheck } from '../../../icons/index.jsx';
import tabStyles from './Tabs.module.css';
import styles from './SettingsTab.module.css';

/*
 * SettingsTab — theme toggle + Persona Portability (Export/Import) + personas list
 * with per-persona holdings display + Edit holdings modal + /api/version footer.
 *
 * PHLD-05 — Edit holdings modal uses the shared HoldingsEditor from plan 10-02.
 *   Save behavior:
 *     empty rows  -> explicit clear via nullable schema
 *     valid rows  -> PUT with the current rows array
 *   On 200: close modal + queryClient.invalidateQueries({queryKey:['personas']}).
 *   On 4xx/5xx: red banner inside modal body; modal stays open for retry.
 *
 * PIO-05 — Export uses RAW fetch() (apiFetch discards Response.headers, so we
 *   cannot extract the Content-Disposition filename through it). Import uses
 *   apiFetch for the POST; FileReader is promisified so the event-handler awaits
 *   readAsText BEFORE POSTing (avoids the async-return race condition).
 *
 * Firefox Bugzilla 939510: revokeObjectURL is deferred 50ms so the browser
 *   finishes initiating the download before the blob URL is invalidated.
 */

const REVOKE_DELAY_MS = 50;
const CUSTOM_ID_PREFIX = 'cp_';

function isCustomPersona(p) {
  return String(p?.id || '').startsWith(CUSTOM_ID_PREFIX);
}

function formatWeight(w) {
  const n = Number(w);
  if (!Number.isFinite(n)) return '0.00';
  return n.toFixed(2);
}

function buildHoldingsString(holdings) {
  if (!Array.isArray(holdings) || holdings.length === 0) {
    return { text: 'Holdings: auto — derived from risk profile.', empty: true };
  }
  const MAX = 4;
  if (holdings.length <= MAX) {
    const parts = holdings.map(
      (h) => `${String(h.ticker).toUpperCase()} ${formatWeight(h.weight)}`
    );
    return { text: `Holdings: ${parts.join(', ')}`, empty: false };
  }
  const first = holdings.slice(0, 3);
  const remaining = holdings.length - 3;
  const parts = first.map(
    (h) => `${String(h.ticker).toUpperCase()} ${formatWeight(h.weight)}`
  );
  return { text: `Holdings: ${parts.join(', ')} +${remaining} more`, empty: false };
}

function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('File read failed'));
    reader.readAsText(file);
  });
}

function parseContentDispositionFilename(header) {
  if (!header) return null;
  const match = header.match(/filename="([^"]+)"/);
  return match?.[1] || null;
}

export function SettingsTab() {
  const theme = useAppStore((s) => s.ui.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const { data: personas } = usePersonas();
  const { data: version } = useVersion();
  const queryClient = useQueryClient();

  const customPersonas = useMemo(
    () => (Array.isArray(personas) ? personas.filter(isCustomPersona) : []),
    [personas]
  );

  // ─── Edit holdings modal state ──────────────────────────────────────────
  const [editTarget, setEditTarget] = useState(null); // persona object or null
  const [editValue, setEditValue] = useState([]);
  const [editKeys, setEditKeys] = useState([]);
  const [editError, setEditError] = useState(null);

  function openEdit(persona) {
    const initial = Array.isArray(persona.holdings) ? persona.holdings : [];
    setEditTarget(persona);
    setEditValue(initial);
    setEditKeys(initial.map(() => crypto.randomUUID()));
    setEditError(null);
  }
  function closeEdit() {
    setEditTarget(null);
    setEditValue([]);
    setEditKeys([]);
    setEditError(null);
  }

  const saveMutation = useMutation({
    mutationFn: async ({ personaId, body }) =>
      apiFetch(`/api/personas/${encodeURIComponent(personaId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personas'] });
      closeEdit();
    },
    onError: (err) => {
      setEditError(err?.message || 'Could not save — please try again.');
    },
  });

  function handleSaveHoldings() {
    if (!editTarget) return;
    setEditError(null);
    // PHLD-05: empty rows → explicit clear (null, NOT empty array).
    // The backend's personaUpdateSchema has .nullable() on holdings; null triggers clear.
    const body =
      editValue.length === 0
        ? { holdings: null }
        : { holdings: editValue };
    saveMutation.mutate({ personaId: editTarget.id, body });
  }

  const editSaveDisabled =
    saveMutation.isPending ||
    (editValue.length > 0 && !isWeightSumValid(editValue));

  // ─── Import/Export state ────────────────────────────────────────────────
  const fileInputRef = useRef(null);
  const [resultModal, setResultModal] = useState(null); // {imported, skipped, errors} | null
  const [resultBanner, setResultBanner] = useState(null); // string | null (413/422 banner)
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  async function handleExport() {
    setIsExporting(true);
    try {
      const response = await fetch('/api/personas/export', {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error(`Export failed: ${response.status}`);
      const dispositionHeader = response.headers?.get?.('content-disposition') || '';
      const parsedName = parseContentDispositionFilename(dispositionHeader);
      const filename =
        parsedName || `apds-personas-${new Date().toISOString().slice(0, 10)}.json`;

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      // Firefox Bugzilla 939510: defer revoke so the download actually initiates.
      setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setIsExporting(false);
    }
  }

  function openImportPicker() {
    fileInputRef.current?.click();
  }

  async function handleImportChange(event) {
    const file = event.target?.files?.[0];
    if (!file) return;
    setIsImporting(true);
    setResultBanner(null);
    try {
      const text = await readFileAsText(file);
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        setResultModal({
          imported: 0,
          skipped: 0,
          errors: [{ index: 0, name: null, reason: 'File is not valid JSON.' }],
        });
        return;
      }
      try {
        const summary = await apiFetch('/api/personas/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(parsed),
        });
        setResultModal({
          imported: summary?.imported ?? 0,
          skipped: summary?.skipped ?? 0,
          errors: Array.isArray(summary?.errors) ? summary.errors : [],
        });
        queryClient.invalidateQueries({ queryKey: ['personas'] });
      } catch (apiErr) {
        // Surface 413/422 as a banner above the result modal; still open modal.
        if (apiErr?.status === 413) {
          setResultBanner('File too large — maximum 200 personas per import.');
        } else if (apiErr?.status === 422) {
          setResultBanner('File shape invalid — expected {personas: [...]} or an array.');
        }
        setResultModal({
          imported: 0,
          skipped: 0,
          errors: [
            {
              index: 0,
              name: null,
              reason: apiErr?.message || 'Import failed.',
            },
          ],
        });
      }
    } catch (err) {
      setResultModal({
        imported: 0,
        skipped: 0,
        errors: [
          {
            index: 0,
            name: null,
            reason: `Network error: ${err?.message || 'unknown'}`,
          },
        ],
      });
    } finally {
      // Always clear input so same-file re-upload triggers a fresh change event.
      if (event.target) event.target.value = '';
      setIsImporting(false);
    }
  }

  function closeResultModal() {
    setResultModal(null);
    setResultBanner(null);
  }

  // ─── Render ─────────────────────────────────────────────────────────────
  const customCount = customPersonas.length;

  return (
    <div
      id="tabpanel-settings"
      role="tabpanel"
      aria-labelledby="tab-settings"
      className={`${tabStyles.tabContent} ${styles.tabContent}`}
    >
      <section className={styles.section}>
        <h3 className={styles.sectionHeading}>Theme</h3>
        <div>
          <Button
            variant="secondary"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
          </Button>
        </div>
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionHeading}>Persona Portability</h3>
        <p className={styles.sectionSubheading}>
          Export your custom personas as a JSON file, or import a previously exported file.
        </p>
        <div className={styles.portabilityButtons}>
          <Button
            variant="secondary"
            onClick={handleExport}
            disabled={customCount === 0 || isExporting}
            title={customCount === 0 ? 'No custom personas to export' : undefined}
          >
            {isExporting ? 'Exporting…' : 'Export personas'}
          </Button>
          <Button
            variant="secondary"
            onClick={openImportPicker}
            disabled={isImporting}
          >
            {isImporting ? 'Importing…' : 'Import personas'}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportChange}
            data-testid="persona-import-input"
            className={styles.hiddenInput}
          />
        </div>
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionHeading}>Personas ({personas?.length || 0})</h3>
        <ul className={styles.personaList}>
          {Array.isArray(personas) &&
            personas.map((p) => {
              const custom = isCustomPersona(p);
              const { text, empty } = custom
                ? buildHoldingsString(p.holdings)
                : { text: null, empty: true };
              return (
                <li key={p.id} className={styles.personaRow}>
                  <div className={styles.personaHeader}>
                    <strong>{p.name}</strong>
                    <span className={styles.personaLabel}>
                      — {custom ? 'Custom' : 'Preset'}
                    </span>
                  </div>
                  {custom && (
                    <>
                      <p className={empty ? styles.holdingsStringEmpty : styles.holdingsString}>
                        {text}
                      </p>
                      <div className={styles.personaButtonRow}>
                        <Button variant="secondary" onClick={() => openEdit(p)}>
                          Edit holdings
                        </Button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
        </ul>
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionHeading}>About</h3>
        <p className={styles.aboutText}>
          Build hash: <span className="mono">{version?.buildHash || '…'}</span>
        </p>
        {version?.startedAt && (
          <p className={styles.aboutMeta}>Server started: {version.startedAt}</p>
        )}
      </section>

      {/* Edit holdings modal */}
      <Modal
        isOpen={Boolean(editTarget)}
        onClose={closeEdit}
        title={editTarget ? `Edit holdings: ${editTarget.name}` : ''}
        ariaLabelledBy="edit-holdings-title"
        size="wide"
      >
        <div className={styles.editModalBody}>
          {editError && (
            <p className={styles.editError} role="alert">
              Could not save — {editError}
            </p>
          )}
          <HoldingsEditor
            value={editValue}
            onChange={setEditValue}
            keys={editKeys}
            onKeysChange={setEditKeys}
            showValidation={true}
          />
          <p className={styles.editHelperText}>
            Weights must sum to 1.00 to save changes, or clear all rows to use the auto-derived allocation.
          </p>
          <div className={styles.editModalFooter}>
            <Button
              variant="secondary"
              onClick={closeEdit}
              disabled={saveMutation.isPending}
            >
              Discard changes
            </Button>
            <Button
              variant="primary"
              onClick={handleSaveHoldings}
              disabled={editSaveDisabled}
            >
              {saveMutation.isPending ? 'Saving…' : 'Save holdings'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Import result modal */}
      <Modal
        isOpen={Boolean(resultModal)}
        onClose={closeResultModal}
        title="Import result"
        ariaLabelledBy="import-result-title"
      >
        <div className={styles.resultModalBody}>
          {resultBanner && (
            <p className={styles.editError} role="alert">
              {resultBanner}
            </p>
          )}
          {resultModal && (
            <>
              {resultModal.errors.length === 0 && resultModal.imported > 0 ? (
                <div className={styles.resultSuccess}>
                  <IconCheck size={24} color="currentColor" />
                  <p className={styles.resultSummary}>
                    All {resultModal.imported} personas imported successfully.
                  </p>
                </div>
              ) : (
                <p className={styles.resultSummary}>
                  Imported: {resultModal.imported} · Skipped: {resultModal.skipped}
                </p>
              )}
              {resultModal.errors.length > 0 && (
                <details open>
                  <summary>Errors ({resultModal.errors.length})</summary>
                  <ul className={styles.errorList}>
                    {resultModal.errors.map((e, idx) => (
                      <li key={idx} className={styles.errorItem}>
                        Row {Number.isFinite(e.index) ? e.index + 1 : idx + 1}:{' '}
                        {e.name || '(unnamed)'} — {e.reason}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          )}
          <div className={styles.resultModalFooter}>
            <Button variant="primary" onClick={closeResultModal}>
              Done
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
