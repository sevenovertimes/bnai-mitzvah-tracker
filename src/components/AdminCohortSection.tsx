import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ClipboardList,
  CloudDownload,
  Eye,
  Plus,
  Search,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  ActiveRole,
  AppSection,
  IntakeSubmission,
  Student,
} from '../types/models';

interface AdminCohortSectionProps {
  students: Student[];
  intakes: IntakeSubmission[];
  role: ActiveRole;
  onSelectStudent: (studentId: string, goTo?: AppSection) => void;
  onPreviewFamilyView: (studentId: string) => void;
  onNavigate: (section: AppSection) => void;
}

function daysUntil(dateStr: string): number {
  const target = new Date(`${dateStr}T10:00:00`);
  const now = new Date();
  return Math.max(0, Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
}

export function AdminCohortSection({
  students,
  intakes,
  role,
  onSelectStudent,
  onPreviewFamilyView,
  onNavigate,
}: AdminCohortSectionProps) {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'upcoming90' | 'shulcloud'>('all');

  const pendingIntakes = intakes.filter(
    (i) => i.status === 'submitted' || i.status === 'in_review'
  );
  const shulcloudLinkedCount = students.filter(
    (s) => Boolean(s.shulcloudAccountId || s.shulcloudPersonId)
  ).length;
  const upcoming90Count = students.filter((s) => daysUntil(s.ceremonyDate) <= 90).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (filterMode === 'upcoming90' && daysUntil(s.ceremonyDate) > 90) return false;
      if (filterMode === 'shulcloud' && !s.shulcloudAccountId && !s.shulcloudPersonId) {
        return false;
      }
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.parasha.toLowerCase().includes(q) ||
        (s.assignedRabbiName || '').toLowerCase().includes(q) ||
        (s.assignedCantorName || '').toLowerCase().includes(q) ||
        (s.shulcloudAccountId || '').toLowerCase().includes(q)
      );
    });
  }, [students, search, filterMode]);

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Congregation B’nai Mitzvah Cohort</h1>
          <p className="page-subtitle">
            Admin & clergy overview of every upcoming student, intake pipeline, and ShulCloud sync status.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate('shulcloud')}
          >
            <CloudDownload size={16} /> ShulCloud Sync
          </button>
          <button
            type="button"
            id="btn-cohort-new-intake"
            className="btn btn-primary"
            onClick={() => onNavigate('intake')}
          >
            <Plus size={16} /> New Student Intake
          </button>
        </div>
      </header>

      <section className="metrics-grid" aria-label="Congregation cohort metrics">
        <div className="metric-tile">
          <div className="metric-label">Active Students</div>
          <div className="metric-value">{students.length}</div>
          <div className="metric-sub">Across all upcoming cohorts</div>
        </div>
        <div className="metric-tile">
          <div className="metric-label">Next 90 Days</div>
          <div className="metric-value">{upcoming90Count}</div>
          <div className="metric-sub">Ceremonies approaching soon</div>
        </div>
        <div
          className="metric-tile"
          style={{ cursor: 'pointer' }}
          onClick={() => onNavigate('intake')}
        >
          <div className="metric-label">Pending Intakes</div>
          <div className="metric-value">{pendingIntakes.length}</div>
          <div className="metric-sub">Ready for admin onboarding</div>
        </div>
        <div
          className="metric-tile"
          style={{ cursor: 'pointer' }}
          onClick={() => onNavigate('shulcloud')}
        >
          <div className="metric-label">ShulCloud Linked</div>
          <div className="metric-value">
            {shulcloudLinkedCount}/{students.length}
          </div>
          <div className="metric-sub">Matched to ShulCloud Account ID</div>
        </div>
      </section>

      {pendingIntakes.length > 0 && (
        <div className="alert-banner alert-info" style={{ alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ClipboardList size={18} style={{ color: 'var(--brand-primary)' }} />
            <span>
              <strong>{pendingIntakes.length} new B’nai Mitzvah intake submission(s)</strong>{' '}
              waiting for review and onboarding.
            </span>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onNavigate('intake')}
          >
            Review Intake Queue
          </button>
        </div>
      )}

      <div
        className="filter-bar"
        style={{ justifyContent: 'space-between', marginBottom: 16 }}
      >
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`filter-chip ${filterMode === 'all' ? 'active' : ''}`}
            onClick={() => setFilterMode('all')}
          >
            All Students ({students.length})
          </button>
          <button
            type="button"
            className={`filter-chip ${filterMode === 'upcoming90' ? 'active' : ''}`}
            onClick={() => setFilterMode('upcoming90')}
          >
            Next 90 Days ({upcoming90Count})
          </button>
          <button
            type="button"
            className={`filter-chip ${filterMode === 'shulcloud' ? 'active' : ''}`}
            onClick={() => setFilterMode('shulcloud')}
          >
            ShulCloud Linked ({shulcloudLinkedCount})
          </button>
        </div>

        <div className="search-input-wrap">
          <Search size={15} style={{ color: 'var(--ink-muted)' }} />
          <input
            type="search"
            aria-label="Search students by name, parasha, clergy, or ShulCloud ID"
            placeholder="Search student, parasha, rabbi, ShulCloud ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <h3>No matching students</h3>
          <p>
            Start a new B’nai Mitzvah intake or import your upcoming roster from ShulCloud.
          </p>
        </div>
      ) : (
        <section className="surface-card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="matrix-table-wrap">
            <table className="matrix-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Ceremony Date</th>
                  <th>Torah Portion</th>
                  <th>Clergy Team</th>
                  <th>Source / ShulCloud</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => {
                  const days = daysUntil(s.ceremonyDate);
                  return (
                    <tr key={s.id}>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: 15 }}>{s.fullName}</div>
                        {s.hebrewName && (
                          <div
                            className="hebrew-text"
                            style={{ fontSize: 13.5, color: 'var(--gold)' }}
                          >
                            {s.hebrewName}
                          </div>
                        )}
                        {s.familyContactNames && (
                          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                            {s.familyContactNames}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          <Calendar size={13} style={{ verticalAlign: -2, marginRight: 4 }} />
                          {s.ceremonyDate}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                          {days} days · {s.serviceType}
                        </div>
                        {s.hebrewDate && (
                          <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                            {s.hebrewDate}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{s.parasha}</div>
                        {s.haftarah && (
                          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                            {s.haftarah}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontSize: 13 }}>
                          {s.assignedRabbiName && (
                            <div>
                              <UserCheck size={12} style={{ verticalAlign: -1, marginRight: 4 }} />
                              {s.assignedRabbiName}
                            </div>
                          )}
                          {s.assignedCantorName && (
                            <div style={{ color: 'var(--ink-secondary)' }}>
                              <Sparkles size={12} style={{ verticalAlign: -1, marginRight: 4 }} />
                              {s.assignedCantorName}
                            </div>
                          )}
                        </div>
                      </td>
                      <td>
                        {s.shulcloudAccountId || s.shulcloudPersonId ? (
                          <span className="badge tier-family">
                            ShulCloud {s.shulcloudAccountId || s.shulcloudPersonId}
                          </span>
                        ) : (
                          <span className="badge tier-student">
                            {s.intakeSource === 'intake_form'
                              ? 'Intake Form'
                              : 'Direct Entry'}
                          </span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            title="Inspect Student / Parent Portal View"
                            onClick={() => onPreviewFamilyView(s.id)}
                          >
                            <Eye size={14} /> Family View
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onSelectStudent(s.id, 'overview')}
                          >
                            Prep File <ArrowRight size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {role === 'temple_admin' && (
        <section className="surface-card" style={{ marginTop: 20 }}>
          <div className="card-header">
            <h2 className="card-title">
              <Users size={17} style={{ verticalAlign: -3, marginRight: 6 }} />
              Administrator Quick Links
            </h2>
          </div>
          <div className="filter-bar" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate('intake')}
            >
              Open B’nai Mitzvah Intake Form & Shareable Link
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate('shulcloud')}
            >
              Import Cohort from ShulCloud CSV / API
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate('people')}
            >
              Manage Rabbis, Cantors & Family Access
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate('settings')}
            >
              Edit Congregational Settings & Contact Info
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
