import { useState, type FormEvent } from 'react';
import { CheckCircle2, HeartHandshake, Plus, Trash2, X } from 'lucide-react';
import { ROLE_META } from '../lib/permissions';
import type {
  ActiveRole,
  MitzvahEntry,
  MitzvahEntryType,
  MitzvahStatus,
} from '../types/models';

interface MitzvahSectionProps {
  entries: MitzvahEntry[];
  role: ActiveRole;
  actorUid: string;
  onAdd: (
    item: Omit<
      MitzvahEntry,
      'id' | 'updatedAt' | 'createdByUid' | 'createdByName' | 'createdByRole'
    >
  ) => Promise<void>;
  onUpdate: (
    id: string,
    patch: Partial<Omit<MitzvahEntry, 'id'>>
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const ENTRY_LABELS: Record<MitzvahEntryType, string> = {
  proposal: 'Project Proposal',
  hours_log: 'Volunteer Hours',
  milestone: 'Milestone',
  reflection: 'Reflection',
};

const STATUS_LABELS: Record<MitzvahStatus, string> = {
  planned: 'Planned',
  in_progress: 'In Progress',
  submitted: 'Submitted for Review',
  approved: 'Clergy Approved',
};

export function MitzvahSection({
  entries,
  role,
  actorUid,
  onAdd,
  onUpdate,
  onDelete,
}: MitzvahSectionProps) {
  const [showModal, setShowModal] = useState(false);
  const [entryType, setEntryType] = useState<MitzvahEntryType>('hours_log');
  const [title, setTitle] = useState('');
  const [organization, setOrganization] = useState('');
  const [description, setDescription] = useState('');
  const [hoursLogged, setHoursLogged] = useState(2);
  const [targetHours, setTargetHours] = useState(18);
  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);

  const perms = ROLE_META[role];
  const totalHours = entries.reduce((sum, e) => sum + (Number(e.hoursLogged) || 0), 0);
  const goalHours =
    entries.find((e) => e.targetHours && e.targetHours > 0)?.targetHours || 18;
  const pct = Math.min(100, Math.round((totalHours / goalHours) * 100));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      await onAdd({
        entryType,
        title: title.trim(),
        organization: organization.trim(),
        description: description.trim(),
        hoursLogged: entryType === 'hours_log' ? Math.max(0, Number(hoursLogged) || 0) : 0,
        targetHours: entryType === 'proposal' ? Math.max(1, Number(targetHours) || 18) : 0,
        entryDate,
        status: perms.canApproveClergy ? 'approved' : 'submitted',
        clergyApproved: perms.canApproveClergy,
      });
      setTitle('');
      setDescription('');
      setShowModal(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Mitzvah Project</h1>
          <p className="page-subtitle">
            Document tzedakah initiatives, volunteer service hours, reflections, and rabbi approval.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            id="btn-add-mitzvah"
            className="btn btn-primary"
            onClick={() => setShowModal(true)}
          >
            <Plus size={16} /> Log Hours or Entry
          </button>
        </div>
      </header>

      <section className="surface-card" style={{ marginBottom: 20 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <div>
            <div className="metric-label">Service Hours Progress (Chai Goal)</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 4 }}>
              <span className="font-serif" style={{ fontSize: 30, fontWeight: 600 }}>
                {totalHours} hours
              </span>
              <span style={{ color: 'var(--ink-secondary)', fontSize: 14 }}>
                of {goalHours} hour goal ({pct}%)
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--gold)' }}>
            <HeartHandshake size={24} />
            <span style={{ fontWeight: 600, fontSize: 14 }}>
              {entries.filter((e) => e.clergyApproved).length} of {entries.length} entries approved
            </span>
          </div>
        </div>
        <div className="progress-track" style={{ height: 10, marginTop: 14 }}>
          <div className="progress-fill gold" style={{ width: `${pct}%` }} />
        </div>
      </section>

      {entries.length === 0 ? (
        <div className="empty-state">
          <h3>No mitzvah project entries yet</h3>
          <p>Start by adding a project proposal, volunteer hours log, or personal reflection.</p>
        </div>
      ) : (
        <div className="stack-list">
          {entries.map((entry) => {
            const canDelete =
              perms.canApproveClergy ||
              (!entry.clergyApproved && entry.createdByUid === actorUid);
            return (
              <article key={entry.id} className="item-card">
                <div className="item-top">
                  <div className="item-title-block">
                    <div className="item-title-line">
                      <span className="badge tier-student">
                        {ENTRY_LABELS[entry.entryType]}
                      </span>
                      <h2 className="item-title">{entry.title}</h2>
                    </div>
                    <div className="item-meta">
                      {entry.organization && <strong>{entry.organization}</strong>}
                      <span>{entry.entryDate}</span>
                      {entry.hoursLogged > 0 && (
                        <span>
                          <strong>{entry.hoursLogged} hrs</strong> logged
                        </span>
                      )}
                      <span>
                        Added by {entry.createdByName} (
                        {ROLE_META[entry.createdByRole].shortLabel})
                      </span>
                      {entry.clergyApproved && (
                        <span className="approved-tag">
                          <CheckCircle2 size={13} /> Clergy Approved
                        </span>
                      )}
                    </div>
                  </div>
                  <span className={`status-pill status-${entry.status}`}>
                    {STATUS_LABELS[entry.status]}
                  </span>
                </div>

                {entry.description && (
                  <p className="item-body">{entry.description}</p>
                )}

                {(perms.canApproveClergy || canDelete) && (
                  <div className="item-controls">
                    <div style={{ display: 'flex', gap: 8 }}>
                      {perms.canApproveClergy && (
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            entry.clergyApproved ? 'btn-secondary' : 'btn-gold'
                          }`}
                          onClick={() =>
                            onUpdate(entry.id, {
                              clergyApproved: !entry.clergyApproved,
                              status: !entry.clergyApproved ? 'approved' : 'submitted',
                            })
                          }
                        >
                          <CheckCircle2 size={14} />
                          {entry.clergyApproved ? 'Revoke Approval' : 'Approve Entry'}
                        </button>
                      )}
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        onClick={() => onDelete(entry.id)}
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    )}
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
              <h2 className="modal-title">Add Mitzvah Project Entry</h2>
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
                  <label htmlFor="mz-type">Entry Type</label>
                  <select
                    id="mz-type"
                    value={entryType}
                    onChange={(e) =>
                      setEntryType(e.target.value as MitzvahEntryType)
                    }
                  >
                    {Object.entries(ENTRY_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="mz-date">Date</label>
                  <input
                    id="mz-date"
                    type="date"
                    required
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="mz-title">Title</label>
                <input
                  id="mz-title"
                  required
                  maxLength={140}
                  placeholder="e.g., Sunday Pantry Packing Shift"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="mz-org">Partner Organization</label>
                  <input
                    id="mz-org"
                    maxLength={140}
                    placeholder="e.g., Westside Community Food Pantry"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                  />
                </div>
                {entryType === 'hours_log' && (
                  <div className="field">
                    <label htmlFor="mz-hours">Hours Served</label>
                    <input
                      id="mz-hours"
                      type="number"
                      step="0.5"
                      min="0"
                      max="500"
                      value={hoursLogged}
                      onChange={(e) => setHoursLogged(Number(e.target.value))}
                    />
                  </div>
                )}
                {entryType === 'proposal' && (
                  <div className="field">
                    <label htmlFor="mz-goal">Target Hours Goal</label>
                    <input
                      id="mz-goal"
                      type="number"
                      min="1"
                      max="500"
                      value={targetHours}
                      onChange={(e) => setTargetHours(Number(e.target.value))}
                    />
                  </div>
                )}
              </div>

              <div className="field">
                <label htmlFor="mz-desc">Details & Reflection</label>
                <textarea
                  id="mz-desc"
                  rows={4}
                  maxLength={2500}
                  placeholder="Describe what you did, who it helped, or what this mitzvah means to you..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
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
                  {busy ? 'Saving…' : 'Save Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
