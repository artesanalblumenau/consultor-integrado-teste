export interface ABDiagnosticEntry {
  id: string;
  timestamp: string;
  stage: string;
  details: Record<string, string | number | boolean | null | string[]>;
}

const ENABLED_KEY = 'ab-integrated-test-diagnostics-enabled';
const LOG_KEY = 'ab-integrated-test-diagnostics-log';
const MAX_ENTRIES = 300;

export function loadABDiagnosticsEnabled(): boolean {
  try { return window.localStorage.getItem(ENABLED_KEY) === 'true'; } catch { return false; }
}

export function saveABDiagnosticsEnabled(enabled: boolean): void {
  try { window.localStorage.setItem(ENABLED_KEY, String(enabled)); } catch { /* session-only fallback */ }
}

export function loadABDiagnosticEntries(): ABDiagnosticEntry[] {
  try {
    const raw = window.localStorage.getItem(LOG_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-MAX_ENTRIES) as ABDiagnosticEntry[] : [];
  } catch { return []; }
}

export function appendABDiagnosticEntry(stage: string, details: ABDiagnosticEntry['details']): ABDiagnosticEntry | null {
  try {
    const entries = loadABDiagnosticEntries();
    const entry: ABDiagnosticEntry = {
      id: `diag-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: new Date().toISOString(),
      stage,
      details,
    };
    window.localStorage.setItem(LOG_KEY, JSON.stringify([...entries, entry].slice(-MAX_ENTRIES)));
    return entry;
  } catch { return null; }
}

export function clearABDiagnosticEntries(): void {
  try { window.localStorage.removeItem(LOG_KEY); } catch { /* ignore */ }
}

export function downloadABDiagnosticReport(entries: ABDiagnosticEntry[]): void {
  const report = { product: 'Consultor Olfativo AB - ambiente integrado de teste', exportedAt: new Date().toISOString(), entries };
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `diagnostico-consultor-ab-integrado-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
