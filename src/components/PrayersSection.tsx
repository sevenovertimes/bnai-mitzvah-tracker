import { useState, type FormEvent } from 'react';
import { CheckCircle2, Plus, Trash2, X } from 'lucide-react';
import { ROLE_META } from '../lib/permissions';
import type {
  ActiveRole,
  PrayerCategory,
  PrayerItem,
  PrayerStatus,
} from '../types/models';

interface PrayersSectionProps {
  prayers: PrayerItem[];
  role: ActiveRole;
  onAdd: (item: Omit<PrayerItem, 'id' | 'updatedAt' | 'createdByUid' | 'createdByName' | 'createdByRole'>) => Promise<void>;
  onUpdate: (id: string, patch: Partial<Omit<PrayerItem, 'id'>>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  actorName: string;
}

const CATEGORIES: PrayerCategory[] = [
  'Shacharit',
  'Torah Service',
  'Musaf',
  'Blessings',
  'Chanting',
];

const STATUS_LABELS: Record<PrayerStatus, string> = {
  not_started: 'Not Started',
  learning: 'Learning',
  practicing: 'Practicing',
  ready: 'Ready',
  mastered: 'Mastered',
};

export function PrayersSection({
  prayers,
  role,
  onAdd,
  onUpdate,
  onDelete,
  actorName,
}: PrayersSectionProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | PrayerCategory>('all');
  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState('');
  const [hebrewTitle, setHebrewTitle] = useState('');
  const [category, setCategory] = useState<PrayerCategory>('Shacharit');
  const [status, setStatus] = useState<PrayerStatus>('learning');
  const [studentNotes, setStudentNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const perms = ROLE_META[role];
  const filtered =
    categoryFilter === 'all'
      ? prayers
      : prayers.filter((p) => p.category === categoryFilter);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      await onAdd({
        title: title.trim(),
        hebrewTitle: hebrewTitle.trim(),
        category,
        status: perms.canApproveClergy ? status : 'learning',
        clergyApproved: false,
        studentConfidence: 2,
        practiceCount: 0,
        studentNotes: studentNotes.trim(),
      });
      setTitle('');
      setHebrewTitle('');
      setStudentNotes('');
      setShowModal(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Prayers & Blessings</h1>
          <p className="page-subtitle">
            Track liturgical mastery, daily practice runs, student confidence, and clergy sign-off.
          </p>
        </div>
        <div className="page-actions">
          {perms.canAddPrayersOrTorah && (
            <button
              type="button"
              id="btn-add-prayer"
              className="btn btn-primary"
              onClick={() => setShowModal(true)}
            >
              <Plus size={16} /> Add Prayer
            </button>
          )}
        </div>
      </header>

      <div className="filter-bar" role="tablist" aria-label="Prayer categories">
        <button
          type="button"
          className={`filter-chip ${categoryFilter === 'all' ? 'active' : ''}`}
          onClick={() => setCategoryFilter('all')}
        >
          All ({prayers.length})
        </button>
        {CATEGORIES.map((cat) => {
          const count = prayers.filter((p) => p.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              className={`filter-chip ${categoryFilter === cat ? 'active' : ''}`}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <h3>No prayers in this section yet</h3>
          <p>Add Shabbat prayers, Torah blessings, or chanting assignments to begin tracking.</p>
        </div>
      ) : (
        <div className="stack-list">
          {filtered.map((item) => (
            <article key={item.id} className="item-card">
              <div className="item-top">
                <div className="item-title-block">
                  <div className="item-title-line">
                    <h2 className="item-title">{item.title}</h2>
                    {item.hebrewTitle && (
                      <span className="item-hebrew hebrew-text">
                        {item.hebrewTitle}
                      </span>
                    )}
                  </div>
                  <div className="item-meta">
                    <span>{item.category}</span>
                    <span>·</span>
                    <span>{item.practiceCount} practice sessions logged</span>
                    {item.clergyApproved && (
                      <span className="approved-tag">
                        <CheckCircle2 size={13} /> Clergy Signed Off
                        {item.approvedByName ? ` (${item.approvedByName})` : ''}
                      </span>
                    )}
                  </div>
                </div>
                <span className={`status-pill status-${item.status}`}>
                  {STATUS_LABELS[item.status]}
                </span>
              </div>

              {item.studentNotes && (
                <p className="item-body">{item.studentNotes}</p>
              )}

              <div className="item-controls">
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <span style={{ fontSize: 12.5, color: 'var(--ink-muted)', fontWeight: 600 }}>
                      Confidence:
                    </span>
                    <div className="confidence-dots">
                      {[1, 2, 3, 4, 5].map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          title={`Set confidence to ${lvl} of 5`}
                          className={`confidence-btn ${
                            item.studentConfidence >= lvl ? 'filled' : ''
                          }`}
                          onClick={() =>
                            onUpdate(item.id, { studentConfidence: lvl })
                          }
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      onUpdate(item.id, {
                        practiceCount: (item.practiceCount || 0) + 1,
                      })
                    }
                  >
                    +1 Practice Logged
                  </button>
                </div>

                {perms.canApproveClergy && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                    <select
                      aria-label={`Status for ${item.title}`}
                      value={item.status}
                      onChange={(e) =>
                        onUpdate(item.id, {
                          status: e.target.value as PrayerStatus,
                        })
                      }
                      style={{
                        padding: '5px 8px',
                        borderRadius: 6,
                        border: '1px solid var(--border-strong)',
                        fontSize: 12.5,
                        background: '#fff',
                      }}
                    >
                      {Object.entries(STATUS_LABELS).map(([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      className={`btn btn-sm ${
                        item.clergyApproved ? 'btn-secondary' : 'btn-gold'
                      }`}
                      onClick={() =>
                        onUpdate(item.id, {
                          clergyApproved: !item.clergyApproved,
                          approvedByName: !item.clergyApproved ? actorName : '',
                          status: !item.clergyApproved ? 'mastered' : item.status,
                        })
                      }
                    >
                      <CheckCircle2 size={14} />
                      {item.clergyApproved ? 'Revoke Sign-Off' : 'Clergy Sign-Off'}
                    </button>

                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      title="Delete prayer"
                      onClick={() => onDelete(item.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Add Prayer or Blessing</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form className="form-grid" onSubmit={handleSubmit}>
              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="prayer-title">Prayer Name</label>
                  <input
                    id="prayer-title"
                    required
                    maxLength={120}
                    placeholder="e.g., Mi Chamocha"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prayer-hebrew">Hebrew Title (optional)</label>
                  <input
                    id="prayer-hebrew"
                    className="hebrew-text"
                    maxLength={120}
                    placeholder="מִי כָמֹכָה"
                    value={hebrewTitle}
                    onChange={(e) => setHebrewTitle(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="prayer-cat">Service Section</label>
                  <select
                    id="prayer-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PrayerCategory)}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                {perms.canApproveClergy && (
                  <div className="field">
                    <label htmlFor="prayer-status">Initial Status</label>
                    <select
                      id="prayer-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as PrayerStatus)}
                    >
                      {Object.entries(STATUS_LABELS).map(([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="field">
                <label htmlFor="prayer-notes">Practice Notes / Melody Cues</label>
                <textarea
                  id="prayer-notes"
                  rows={3}
                  maxLength={1000}
                  placeholder="Add key melody cues, trope reminders, or page numbers..."
                  value={studentNotes}
                  onChange={(e) => setStudentNotes(e.target.value)}
                />
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Saving…' : 'Save Prayer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
