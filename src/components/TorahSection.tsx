import { useState, type FormEvent } from 'react';
import { CheckCircle2, Edit3, Plus, Save, Trash2, X } from 'lucide-react';
import { ROLE_META } from '../lib/permissions';
import type {
  ActiveRole,
  MilestoneStatus,
  Student,
  TorahMilestone,
  TorahSectionType,
} from '../types/models';

interface TorahSectionProps {
  student: Student;
  milestones: TorahMilestone[];
  role: ActiveRole;
  onAdd: (
    item: Omit<
      TorahMilestone,
      'id' | 'updatedAt' | 'createdByUid' | 'createdByName' | 'createdByRole'
    >
  ) => Promise<void>;
  onUpdate: (
    id: string,
    patch: Partial<Omit<TorahMilestone, 'id'>>
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const SECTION_LABELS: Record<TorahSectionType, string> = {
  aliyah: 'Torah Aliyah',
  maftir: 'Maftir',
  haftarah: 'Haftarah',
  trope: 'Trope / Cantillation',
  dvar_torah: 'D’var Torah',
};

const STATUS_LABELS: Record<MilestoneStatus, string> = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  ready: 'Ready for Scroll',
  approved: 'Clergy Approved',
};

export function TorahSection({
  student,
  milestones,
  role,
  onAdd,
  onUpdate,
  onDelete,
}: TorahSectionProps) {
  const [showModal, setShowModal] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [draftBuffer, setDraftBuffer] = useState('');
  const [feedbackBuffer, setFeedbackBuffer] = useState('');

  // Add form state
  const [sectionType, setSectionType] = useState<TorahSectionType>('aliyah');
  const [title, setTitle] = useState('');
  const [verses, setVerses] = useState('');
  const [leadRole, setLeadRole] = useState<'rabbi' | 'cantor' | 'student'>('cantor');
  const [dueDate, setDueDate] = useState('');
  const [draftText, setDraftText] = useState('');
  const [busy, setBusy] = useState(false);

  const perms = ROLE_META[role];

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      await onAdd({
        sectionType,
        title: title.trim(),
        verses: verses.trim(),
        status: 'in_progress',
        clergyApproved: false,
        leadRole,
        dueDate: dueDate || '',
        draftText: draftText.trim(),
        clergyFeedback: '',
      });
      setTitle('');
      setVerses('');
      setDueDate('');
      setDraftText('');
      setShowModal(false);
    } finally {
      setBusy(false);
    }
  }

  function startEditingDraft(item: TorahMilestone) {
    setEditingDraftId(item.id);
    setDraftBuffer(item.draftText || '');
    setFeedbackBuffer(item.clergyFeedback || '');
  }

  async function saveDraft(item: TorahMilestone) {
    setBusy(true);
    try {
      const patch: Partial<Omit<TorahMilestone, 'id'>> = {
        draftText: draftBuffer.trim(),
      };
      if (perms.canApproveClergy) {
        patch.clergyFeedback = feedbackBuffer.trim();
      }
      await onUpdate(item.id, patch);
      setEditingDraftId(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Torah Portion & D’var Torah</h1>
          <p className="page-subtitle">
            <strong>{student.parasha}</strong>
            {student.haftarah ? ` · Haftarah: ${student.haftarah}` : ''} — Track
            Aliyot, Maftir, Haftarah chanting, trope mastery, and D’var Torah drafts.
          </p>
        </div>
        <div className="page-actions">
          {perms.canAddPrayersOrTorah && (
            <button
              type="button"
              id="btn-add-torah"
              className="btn btn-primary"
              onClick={() => setShowModal(true)}
            >
              <Plus size={16} /> Add Portion Section
            </button>
          )}
        </div>
      </header>

      {milestones.length === 0 ? (
        <div className="empty-state">
          <h3>No Torah milestones assigned yet</h3>
          <p>Add Aliyot, Maftir, Haftarah verses, or a D’var Torah workspace.</p>
        </div>
      ) : (
        <div className="stack-list">
          {milestones.map((item) => {
            const isEditing = editingDraftId === item.id;
            return (
              <article key={item.id} className="item-card">
                <div className="item-top">
                  <div className="item-title-block">
                    <div className="item-title-line">
                      <span className="badge tier-family">
                        {SECTION_LABELS[item.sectionType]}
                      </span>
                      <h2 className="item-title">{item.title}</h2>
                    </div>
                    <div className="item-meta">
                      {item.verses && <strong>{item.verses}</strong>}
                      <span>Lead: {item.leadRole}</span>
                      {item.dueDate && <span>Target: {item.dueDate}</span>}
                      {item.clergyApproved && (
                        <span className="approved-tag">
                          <CheckCircle2 size={13} /> Approved by Clergy
                        </span>
                      )}
                    </div>
                  </div>
                  <span className={`status-pill status-${item.status}`}>
                    {STATUS_LABELS[item.status]}
                  </span>
                </div>

                {!isEditing ? (
                  <>
                    {item.draftText && (
                      <div className="dvar-box">
                        <div className="dvar-box-label">
                          {item.sectionType === 'dvar_torah'
                            ? 'D’var Torah Draft'
                            : 'Study & Translation Notes'}
                        </div>
                        <p className="item-body" style={{ marginTop: 0 }}>
                          {item.draftText}
                        </p>
                      </div>
                    )}
                    {item.clergyFeedback && (
                      <div
                        className="dvar-box"
                        style={{
                          background: 'var(--brand-soft)',
                          borderColor: 'var(--brand-soft-border)',
                        }}
                      >
                        <div className="dvar-box-label" style={{ color: 'var(--brand-primary)' }}>
                          Rabbi / Cantor Feedback
                        </div>
                        <p className="item-body" style={{ marginTop: 0 }}>
                          {item.clergyFeedback}
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="form-grid" style={{ marginTop: 14 }}>
                    <div className="field">
                      <label>
                        {item.sectionType === 'dvar_torah'
                          ? 'D’var Torah Draft (Editable by Student, Parents & Clergy)'
                          : 'Study & Practice Notes'}
                      </label>
                      <textarea
                        rows={5}
                        maxLength={4000}
                        value={draftBuffer}
                        onChange={(e) => setDraftBuffer(e.target.value)}
                      />
                    </div>
                    {perms.canApproveClergy && (
                      <div className="field">
                        <label>Rabbi / Cantor Feedback</label>
                        <textarea
                          rows={3}
                          maxLength={2000}
                          value={feedbackBuffer}
                          onChange={(e) => setFeedbackBuffer(e.target.value)}
                        />
                      </div>
                    )}
                    <div className="form-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setEditingDraftId(null)}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={busy}
                        onClick={() => saveDraft(item)}
                      >
                        <Save size={14} /> Save Changes
                      </button>
                    </div>
                  </div>
                )}

                <div className="item-controls">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => startEditingDraft(item)}
                  >
                    <Edit3 size={14} />
                    {item.sectionType === 'dvar_torah'
                      ? 'Edit D’var Torah Draft'
                      : 'Edit Notes / Feedback'}
                  </button>

                  {perms.canApproveClergy && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                      <select
                        aria-label={`Status for ${item.title}`}
                        value={item.status}
                        onChange={(e) =>
                          onUpdate(item.id, {
                            status: e.target.value as MilestoneStatus,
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
                            status: !item.clergyApproved ? 'approved' : 'in_progress',
                          })
                        }
                      >
                        <CheckCircle2 size={14} />
                        {item.clergyApproved ? 'Unapprove' : 'Approve Section'}
                      </button>

                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        title="Delete section"
                        onClick={() => onDelete(item.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Add Torah Portion Section</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form className="form-grid" onSubmit={handleCreate}>
              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="torah-type">Section Type</label>
                  <select
                    id="torah-type"
                    value={sectionType}
                    onChange={(e) =>
                      setSectionType(e.target.value as TorahSectionType)
                    }
                  >
                    {Object.entries(SECTION_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="torah-lead">Primary Guide</label>
                  <select
                    id="torah-lead"
                    value={leadRole}
                    onChange={(e) =>
                      setLeadRole(e.target.value as 'rabbi' | 'cantor' | 'student')
                    }
                  >
                    <option value="cantor">Cantor</option>
                    <option value="rabbi">Rabbi</option>
                    <option value="student">Student</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label htmlFor="torah-title">Title</label>
                <input
                  id="torah-title"
                  required
                  maxLength={140}
                  placeholder="e.g., Third Aliyah or D'var Torah Outline"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="torah-verses">Chapter & Verses</label>
                  <input
                    id="torah-verses"
                    maxLength={120}
                    placeholder="e.g., Exodus 25:10–25:22"
                    value={verses}
                    onChange={(e) => setVerses(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="torah-due">Target Date</label>
                  <input
                    id="torah-due"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="torah-draft">Initial Notes or Draft</label>
                <textarea
                  id="torah-draft"
                  rows={3}
                  maxLength={4000}
                  placeholder="Key themes, trope reminders, or D'var Torah opening..."
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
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
                  {busy ? 'Saving…' : 'Save Section'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
