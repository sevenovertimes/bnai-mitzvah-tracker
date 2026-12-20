import { useState, type FormEvent } from 'react';
import { Lock, Plus, Trash2, X } from 'lucide-react';
import {
  ACCESS_LEVEL_META,
  getVisibleLevels,
  getWritableLevels,
  ROLE_META,
} from '../lib/permissions';
import type {
  AccessLevel,
  ActiveRole,
  NoteCategory,
  SharedNote,
} from '../types/models';

interface NotesSectionProps {
  notes: SharedNote[];
  role: ActiveRole;
  actorUid: string;
  onAdd: (
    data: Omit<
      SharedNote,
      | 'id'
      | 'createdAt'
      | 'updatedAt'
      | 'createdByUid'
      | 'createdByName'
      | 'createdByRole'
    >
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const CATEGORIES: { value: NoteCategory; label: string }[] = [
  { value: 'general', label: 'General' },
  { value: 'prayer', label: 'Prayers' },
  { value: 'torah', label: 'Torah Portion' },
  { value: 'tutoring', label: 'Tutoring' },
  { value: 'mitzvah', label: 'Mitzvah Project' },
  { value: 'logistics', label: 'Ceremony & Logistics' },
];

export function NotesSection({
  notes,
  role,
  actorUid,
  onAdd,
  onDelete,
}: NotesSectionProps) {
  const [tierFilter, setTierFilter] = useState<'all' | AccessLevel>('all');
  const [showModal, setShowModal] = useState(false);

  const visibleLevels = getVisibleLevels(role);
  const writableLevels = getWritableLevels(role);
  const perms = ROLE_META[role];

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<NoteCategory>('general');
  const [accessLevel, setAccessLevel] = useState<AccessLevel>(
    writableLevels[0] || 'student_visible'
  );
  const [busy, setBusy] = useState(false);

  const filtered =
    tierFilter === 'all'
      ? notes
      : notes.filter((n) => n.accessLevel === tierFilter);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setBusy(true);
    try {
      await onAdd({
        title: title.trim(),
        body: body.trim(),
        category,
        accessLevel,
      });
      setTitle('');
      setBody('');
      setShowModal(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Team Notes & Access Tiers</h1>
          <p className="page-subtitle">
            Share updates across rabbis, cantors, temple admins, parents, and students—with strict audience boundaries on every note.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            id="btn-add-note"
            className="btn btn-primary"
            onClick={() => {
              setAccessLevel(writableLevels[0] || 'student_visible');
              setShowModal(true);
            }}
          >
            <Plus size={16} /> Add Note
          </button>
        </div>
      </header>

      <div className="filter-bar">
        <button
          type="button"
          className={`filter-chip ${tierFilter === 'all' ? 'active' : ''}`}
          onClick={() => setTierFilter('all')}
        >
          All Accessible ({notes.length})
        </button>
        {visibleLevels.map((lvl) => (
          <button
            key={lvl}
            type="button"
            className={`filter-chip ${tierFilter === lvl ? 'active' : ''}`}
            onClick={() => setTierFilter(lvl)}
          >
            {ACCESS_LEVEL_META[lvl].label} (
            {notes.filter((n) => n.accessLevel === lvl).length})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <h3>No notes in this visibility tier yet</h3>
          <p>Post an update, encouragement, or coordination note for your permitted audience.</p>
        </div>
      ) : (
        <div className="stack-list">
          {filtered.map((note) => {
            const tier = ACCESS_LEVEL_META[note.accessLevel];
            const canDelete =
              perms.canApproveClergy || note.createdByUid === actorUid;
            return (
              <article key={note.id} className="item-card">
                <div className="item-top">
                  <div className="item-title-block">
                    <h2 className="item-title">{note.title}</h2>
                    <div className="item-meta">
                      <span>
                        By <strong>{note.createdByName}</strong> (
                        {ROLE_META[note.createdByRole].label})
                      </span>
                      <span>·</span>
                      <span style={{ textTransform: 'capitalize' }}>
                        {note.category}
                      </span>
                      <span>·</span>
                      <span>{note.createdAt.slice(0, 10)}</span>
                    </div>
                  </div>
                  <span
                    className={`badge ${tier.badgeClass}`}
                    title={tier.audience}
                  >
                    <Lock size={11} /> {tier.label}
                  </span>
                </div>

                <p className="item-body">{note.body}</p>

                {canDelete && (
                  <div className="item-controls">
                    <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                      {tier.audience}
                    </span>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      onClick={() => onDelete(note.id)}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Add Role-Scoped Note</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form className="form-grid" onSubmit={handleSubmit}>
              <div className="field">
                <label htmlFor="note-title">Headline</label>
                <input
                  id="note-title"
                  required
                  maxLength={140}
                  placeholder="e.g., Rehearsal Feedback or Honors List Reminder"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="note-cat">Topic</label>
                  <select
                    id="note-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as NoteCategory)}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="note-access">Access Level (Who Can See)</label>
                  <select
                    id="note-access"
                    value={accessLevel}
                    onChange={(e) =>
                      setAccessLevel(e.target.value as AccessLevel)
                    }
                  >
                    {writableLevels.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {ACCESS_LEVEL_META[lvl].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div
                style={{
                  fontSize: 12.5,
                  color: 'var(--ink-secondary)',
                  background: 'var(--bg-canvas)',
                  padding: '8px 11px',
                  borderRadius: 6,
                }}
              >
                <Lock size={12} style={{ verticalAlign: -1, marginRight: 6 }} />
                {ACCESS_LEVEL_META[accessLevel].audience}
              </div>

              <div className="field">
                <label htmlFor="note-body">Message</label>
                <textarea
                  id="note-body"
                  required
                  rows={4}
                  maxLength={3000}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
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
                  {busy ? 'Posting…' : 'Post Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
