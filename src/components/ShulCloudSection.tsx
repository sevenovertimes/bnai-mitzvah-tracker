import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Calendar,
  CheckCircle2,
  CloudDownload,
  Download,
  FileSpreadsheet,
  KeyRound,
  RefreshCw,
  Upload,
} from 'lucide-react';
import {
  exportCohortToShulCloudCsv,
  exportEventsToIcs,
  mapShulCloudRows,
  parseCsvText,
  SHULCLOUD_TEMPLATE_CSV,
  triggerFileDownload,
  type ShulCloudCandidateRow,
} from '../lib/shulcloud';
import type {
  ActiveRole,
  CalendarEvent,
  ShulCloudConfig,
  Student,
} from '../types/models';

interface ShulCloudSectionProps {
  role: ActiveRole;
  congregationName: string;
  students: Student[];
  allEvents: CalendarEvent[];
  shulCloudConfig: ShulCloudConfig | null;
  onSaveConfig: (
    cfg: Omit<ShulCloudConfig, 'updatedByUid' | 'updatedAt'>
  ) => Promise<void>;
  onImportCandidates: (
    candidates: ShulCloudCandidateRow[],
    options: {
      source: 'shulcloud_csv' | 'shulcloud_api';
      autoSeedChecklist: boolean;
      autoCreateInvites: boolean;
    }
  ) => Promise<number>;
}

export function ShulCloudSection({
  role,
  congregationName,
  students,
  allEvents,
  shulCloudConfig,
  onSaveConfig,
  onImportCandidates,
}: ShulCloudSectionProps) {
  const isAdmin = role === 'temple_admin';
  const [subTab, setSubTab] = useState<'csv' | 'api' | 'export'>('csv');

  // CSV / API candidate staging
  const [candidates, setCandidates] = useState<ShulCloudCandidateRow[]>([]);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [startDate, setStartDate] = useState('2027-01-01');
  const [endDate, setEndDate] = useState('2028-12-31');
  const [autoSeed, setAutoSeed] = useState(
    shulCloudConfig?.autoSeedChecklist ?? true
  );
  const [autoInvite, setAutoInvite] = useState(
    shulCloudConfig?.autoCreateInvites ?? true
  );
  const [importSource, setImportSource] = useState<'shulcloud_csv' | 'shulcloud_api'>(
    'shulcloud_csv'
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // ShulCloud API connector config state
  const [domain, setDomain] = useState(
    shulCloudConfig?.shulcloudDomain || 'yourshul.shulcloud.com'
  );
  const [proxyUrl, setProxyUrl] = useState(shulCloudConfig?.syncProxyUrl || '');

  const existingPersonIds = useMemo(
    () =>
      new Set(
        students
          .map((s) => s.shulcloudPersonId?.trim())
          .filter((id): id is string => Boolean(id))
      ),
    [students]
  );

  const visibleCandidates = useMemo(() => {
    return candidates.filter((c) => {
      if (startDate && c.ceremonyDate < startDate) return false;
      if (endDate && c.ceremonyDate > endDate) return false;
      return true;
    });
  }, [candidates, startDate, endDate]);

  function loadCsvContent(text: string, label: string) {
    setErrorMsg(null);
    setStatusMsg(null);
    const { rows } = parseCsvText(text);
    const mapped = mapShulCloudRows(rows);
    if (mapped.length === 0) {
      setErrorMsg(
        'No valid B’nai Mitzvah rows found. Ensure columns include Student Name (or First/Last Name) and Bar/Bat Mitzvah Date.'
      );
      return;
    }
    setCandidates(mapped);
    setImportSource('shulcloud_csv');
    setSelectedKeys(
      mapped
        .filter((m) => !existingPersonIds.has(m.shulcloudPersonId))
        .map((m) => m.rowKey)
    );
    setStatusMsg(
      `Loaded ${mapped.length} student record(s) from ${label}. Review and select who to import below.`
    );
  }

  function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      loadCsvContent(String(reader.result || ''), file.name);
    };
    reader.readAsText(file);
  }

  function toggleKey(key: string) {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  async function handleConfirmImport() {
    const toImport = visibleCandidates.filter(
      (c) =>
        selectedKeys.includes(c.rowKey) &&
        !existingPersonIds.has(c.shulcloudPersonId)
    );
    if (toImport.length === 0) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const count = await onImportCandidates(toImport, {
        source: importSource,
        autoSeedChecklist: autoSeed,
        autoCreateInvites: autoInvite,
      });
      setStatusMsg(
        `Successfully imported ${count} student(s) from ShulCloud into the active B’nai Mitzvah cohort.`
      );
      setSelectedKeys([]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveApiConfig(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await onSaveConfig({
        shulcloudDomain: domain.trim(),
        syncProxyUrl: proxyUrl.trim(),
        autoCreateInvites: autoInvite,
        autoSeedChecklist: autoSeed,
        lastSyncedAt: shulCloudConfig?.lastSyncedAt || '',
        lastSyncSummary: shulCloudConfig?.lastSyncSummary || '',
      });
      setStatusMsg('Saved ShulCloud integration settings.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setBusy(false);
    }
  }

  async function handleFetchFromProxy() {
    if (!proxyUrl.trim()) {
      setErrorMsg(
        'Enter a secure HTTPS Sync Proxy URL first, or use the ShulCloud CSV Import tab for instant browser-only import.'
      );
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const target = new URL(proxyUrl.trim());
      if (startDate) target.searchParams.set('startDate', startDate);
      if (endDate) target.searchParams.set('endDate', endDate);
      const res = await fetch(target.toString());
      if (!res.ok) {
        throw new Error(`Sync proxy returned HTTP ${res.status}.`);
      }
      const payload = (await res.json()) as Record<string, string>[] | { students?: Record<string, string>[] };
      const rawRows = Array.isArray(payload) ? payload : payload.students || [];
      const mapped = mapShulCloudRows(rawRows);
      setCandidates(mapped);
      setImportSource('shulcloud_api');
      setSelectedKeys(
        mapped
          .filter((m) => !existingPersonIds.has(m.shulcloudPersonId))
          .map((m) => m.rowKey)
      );
      setSubTab('csv');
      setStatusMsg(`Fetched ${mapped.length} student(s) from your ShulCloud API sync proxy.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not reach the ShulCloud sync proxy endpoint.'
      );
    } finally {
      setBusy(false);
    }
  }

  if (!isAdmin) {
    return (
      <div className="empty-state">
        <h3>Temple Admin Access Required</h3>
        <p>
          ShulCloud roster imports, API settings, and exports are restricted to Temple Administrators.
        </p>
      </div>
    );
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">ShulCloud Integration</h1>
          <p className="page-subtitle">
            Import upcoming B’nai Mitzvah students from ShulCloud Lifecycle exports or your ShulCloud `accountList` API, and export schedules back to ShulCloud.
          </p>
        </div>
        {shulCloudConfig?.lastSyncedAt && (
          <span className="badge tier-family">
            Last sync: {shulCloudConfig.lastSyncedAt.slice(0, 10)}
          </span>
        )}
      </header>

      <div className="filter-bar">
        <button
          type="button"
          className={`filter-chip ${subTab === 'csv' ? 'active' : ''}`}
          onClick={() => setSubTab('csv')}
        >
          1. Import from ShulCloud CSV
        </button>
        <button
          type="button"
          className={`filter-chip ${subTab === 'api' ? 'active' : ''}`}
          onClick={() => setSubTab('api')}
        >
          2. ShulCloud API Connector
        </button>
        <button
          type="button"
          className={`filter-chip ${subTab === 'export' ? 'active' : ''}`}
          onClick={() => setSubTab('export')}
        >
          3. Export CSV & iCal (.ics)
        </button>
      </div>

      {statusMsg && (
        <div className="alert-banner alert-info" role="status">
          <span>
            <CheckCircle2 size={15} style={{ verticalAlign: -2, marginRight: 6 }} />
            {statusMsg}
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="alert-banner alert-error" role="alert">
          <span>{errorMsg}</span>
        </div>
      )}

      {subTab === 'csv' && (
        <div className="stack-list">
          <section className="surface-card">
            <div className="card-header">
              <h2 className="card-title">
                <FileSpreadsheet size={18} style={{ verticalAlign: -3, marginRight: 6 }} />
                Upload ShulCloud People / Lifecycles Export (CSV)
              </h2>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    triggerFileDownload(
                      'shulcloud-bnai-mitzvah-template.csv',
                      SHULCLOUD_TEMPLATE_CSV,
                      'text/csv;charset=utf-8'
                    )
                  }
                >
                  <Download size={14} /> Download Template CSV
                </button>
                <button
                  type="button"
                  id="btn-load-sample-shulcloud"
                  className="btn btn-gold btn-sm"
                  onClick={() =>
                    loadCsvContent(
                      SHULCLOUD_TEMPLATE_CSV,
                      'Sample ShulCloud Export (3 Students)'
                    )
                  }
                >
                  <CloudDownload size={14} /> Try Sample ShulCloud Export
                </button>
              </div>
            </div>

            <p style={{ marginTop: 0, color: 'var(--ink-secondary)', fontSize: 14 }}>
              In ShulCloud, go to <strong>Accounts → People</strong> (or <strong>My Lists → Lifecycles</strong>), filter for members with a <strong>Bar/Bat Mitzvah Date</strong>, export to CSV, and drop the file here. Columns are automatically matched (`Account ID`, `Person ID`, `First/Last Name`, `Hebrew Name`, `Bar/Bat Mitzvah Date`, `Parasha`, `Parent Email`).
            </p>

            <div className="form-row-3" style={{ alignItems: 'end', marginTop: 14 }}>
              <div className="field">
                <label htmlFor="sc-csv-file">Choose ShulCloud CSV File</label>
                <input
                  id="sc-csv-file"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileUpload}
                />
              </div>
              <div className="field">
                <label htmlFor="sc-start">Ceremony Start Date Filter</label>
                <input
                  id="sc-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="sc-end">Ceremony End Date Filter</label>
                <input
                  id="sc-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 20,
                marginTop: 14,
                paddingTop: 12,
                borderTop: '1px solid var(--bg-subtle)',
              }}
            >
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={autoSeed}
                  onChange={(e) => setAutoSeed(e.target.checked)}
                />
                <span>Auto-populate starter prayers, Torah milestones & ceremony event</span>
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={autoInvite}
                  onChange={(e) => setAutoInvite(e.target.checked)}
                />
                <span>Auto-create Parent & Student Portal email invitations</span>
              </label>
            </div>
          </section>

          {visibleCandidates.length > 0 && (
            <section className="surface-card" style={{ padding: 0, overflow: 'hidden' }}>
              <div
                style={{
                  padding: '16px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 12,
                  borderBottom: '1px solid var(--border-hairline)',
                }}
              >
                <div>
                  <strong>{visibleCandidates.length} eligible student(s) in date range</strong>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                    Already-imported ShulCloud Person IDs are automatically skipped.
                  </div>
                </div>
                <button
                  type="button"
                  id="btn-confirm-shulcloud-import"
                  className="btn btn-primary"
                  disabled={busy || selectedKeys.length === 0}
                  onClick={handleConfirmImport}
                >
                  <Upload size={15} />
                  {busy
                    ? 'Importing…'
                    : `Import Selected (${
                        visibleCandidates.filter(
                          (c) =>
                            selectedKeys.includes(c.rowKey) &&
                            !existingPersonIds.has(c.shulcloudPersonId)
                        ).length
                      })`}
                </button>
              </div>

              <div className="matrix-table-wrap">
                <table className="matrix-table">
                  <thead>
                    <tr>
                      <th style={{ width: 40 }}>Pick</th>
                      <th>Student</th>
                      <th>Ceremony Date</th>
                      <th>Parasha</th>
                      <th>Parent / Student Emails</th>
                      <th>ShulCloud ID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleCandidates.map((c) => {
                      const alreadyImported =
                        Boolean(c.shulcloudPersonId) &&
                        existingPersonIds.has(c.shulcloudPersonId);
                      return (
                        <tr key={c.rowKey}>
                          <td>
                            <input
                              type="checkbox"
                              disabled={alreadyImported}
                              checked={!alreadyImported && selectedKeys.includes(c.rowKey)}
                              onChange={() => toggleKey(c.rowKey)}
                            />
                          </td>
                          <td>
                            <strong>{c.fullName}</strong>
                            {c.hebrewName && (
                              <div className="hebrew-text" style={{ fontSize: 13, color: 'var(--gold)' }}>
                                {c.hebrewName}
                              </div>
                            )}
                          </td>
                          <td>
                            {c.ceremonyDate}
                            <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                              {c.serviceType}
                            </div>
                          </td>
                          <td>{c.parasha}</td>
                          <td style={{ fontSize: 12.5 }}>
                            <div>{c.parentEmails || '—'}</div>
                            {c.studentEmail && (
                              <div style={{ color: 'var(--ink-muted)' }}>
                                Student: {c.studentEmail}
                              </div>
                            )}
                          </td>
                          <td>
                            {alreadyImported ? (
                              <span className="badge tier-student">Already Imported</span>
                            ) : (
                              <span className="badge tier-family">
                                {c.shulcloudAccountId || c.shulcloudPersonId || 'CSV Row'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {subTab === 'api' && (
        <div className="two-col-grid">
          <section className="surface-card">
            <div className="card-header">
              <h2 className="card-title">
                <KeyRound size={18} style={{ verticalAlign: -3, marginRight: 6 }} />
                ShulCloud API Setup Steps
              </h2>
            </div>
            <ol
              style={{
                paddingLeft: 20,
                margin: 0,
                color: 'var(--ink-secondary)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                fontSize: 14,
              }}
            >
              <li>
                In ShulCloud, ensure each student has a <strong>Bar/Bat Mitzvah Date</strong> under{' '}
                <strong>Accounts → People → Edit → Lifecycles</strong> and at least one parent email on the household account.
              </li>
              <li>
                Navigate to <strong>Admin → My Lists → SC API Keys</strong> and click{' '}
                <strong>Add New</strong>.
              </li>
              <li>
                Name the key (e.g., <em>Dor L’Dor B’nai Mitzvah Prep</em>), set{' '}
                <strong>Access To: <code>accountList</code></strong>, and click <strong>Create New</strong> to obtain your Key and Secret.
              </li>
              <li>
                For security, never expose your ShulCloud API Secret in browser code. Deploy a tiny server-side proxy (e.g. a Google Cloud Run endpoint storing your ShulCloud Key/Secret in Secret Manager) that queries your ShulCloud <code>accountList</code> API and returns normalized student JSON, then paste that HTTPS proxy URL on the right.
              </li>
            </ol>
          </section>

          <section className="surface-card">
            <div className="card-header">
              <h2 className="card-title">Connection Settings</h2>
            </div>
            <form className="form-grid" onSubmit={handleSaveApiConfig}>
              <div className="field">
                <label htmlFor="sc-domain">Congregation ShulCloud Domain</label>
                <input
                  id="sc-domain"
                  required
                  maxLength={160}
                  placeholder="myshul.shulcloud.com"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="sc-proxy">
                  Secure Sync Proxy HTTPS Endpoint (optional)
                </label>
                <input
                  id="sc-proxy"
                  type="url"
                  maxLength={500}
                  placeholder="https://shulcloud-sync-xxxxx.run.app/bnai-mitzvah"
                  value={proxyUrl}
                  onChange={(e) => setProxyUrl(e.target.value)}
                />
              </div>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={autoSeed}
                  onChange={(e) => setAutoSeed(e.target.checked)}
                />
                <span>Auto-create starter prayer & Torah checklists on import</span>
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={autoInvite}
                  onChange={(e) => setAutoInvite(e.target.checked)}
                />
                <span>Auto-create Parent & Student invitations on import</span>
              </label>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={busy || !proxyUrl.trim()}
                  onClick={handleFetchFromProxy}
                >
                  <RefreshCw size={14} /> Pull Students Now
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  Save Settings
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {subTab === 'export' && (
        <div className="two-col-grid">
          <section className="surface-card">
            <div className="card-header">
              <h2 className="card-title">
                <FileSpreadsheet size={18} style={{ verticalAlign: -3, marginRight: 6 }} />
                Export Roster to ShulCloud CSV
              </h2>
            </div>
            <p style={{ color: 'var(--ink-secondary)', marginTop: 0 }}>
              Download a clean CSV containing all <strong>{students.length}</strong> B’nai Mitzvah students with their ShulCloud Account/Person IDs, Hebrew names, Parasha, Haftarah, assigned clergy, and parent contact emails for updating ShulCloud or executive board reports.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                triggerFileDownload(
                  'bnai-mitzvah-cohort-shulcloud.csv',
                  exportCohortToShulCloudCsv(students),
                  'text/csv;charset=utf-8'
                )
              }
            >
              <Download size={15} /> Download Cohort CSV ({students.length} students)
            </button>
          </section>

          <section className="surface-card">
            <div className="card-header">
              <h2 className="card-title">
                <Calendar size={18} style={{ verticalAlign: -3, marginRight: 6 }} />
                Export Calendar (.ics) for ShulCloud & Google Calendar
              </h2>
            </div>
            <p style={{ color: 'var(--ink-secondary)', marginTop: 0 }}>
              Generate a standard iCalendar (<code>.ics</code>) file including all B’nai Mitzvah ceremonies and scheduled rehearsals/events that can be imported straight into ShulCloud’s calendar, Google Calendar, or Apple Calendar.
            </p>
            <button
              type="button"
              className="btn btn-gold"
              onClick={() =>
                triggerFileDownload(
                  'bnai-mitzvah-calendar.ics',
                  exportEventsToIcs(congregationName, allEvents, students),
                  'text/calendar;charset=utf-8'
                )
              }
            >
              <Download size={15} /> Download iCalendar (.ics)
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
