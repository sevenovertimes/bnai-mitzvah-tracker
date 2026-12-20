import { useState, type FormEvent } from 'react';
import { Calendar, Clock, Lock, Plus, Trash2, X } from 'lucide-react';
import { ACCESS_LEVEL_META, getWritableLevels, ROLE_META } from '../lib/permissions';
import type {
  AccessLevel,
  ActiveRole,
  AttendanceStatus,
  FocusArea,
  TutoringSession,
} from '../types/models';

interface TutoringSectionProps {
  sessions: TutoringSession[];
  role: ActiveRole;
  actorName: string;
  onAdd: (
    item: Omit<
      TutoringSession,
      'id' | 'updatedAt' | 'createdByUid' | 'createdByName' | 'createdByRole'
    >
  ) => Promise<void>;
  onUpdate: (
    id: string,
    patch: Partial<Omit<TutoringSession, 'id'>>
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const FOCUS_LABELS: Record<FocusArea, string> = {
  prayers: 'Prayers & Liturgy',
  torah_cantillation: 'Torah Cantillation',
  haftarah: 'Haftarah',
  dvar_torah: 'D’var Torah',
  rehearsal: 'Sanctuary Rehearsal',
  mitzvah_project: 'Mitzvah Project',
};

const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  scheduled: 'Scheduled',
  completed: 'Completed',
  rescheduled: 'Rescheduled',
  cancelled: 'Cancelled',
};

export function TutoringSection({
  sessions,
  role,
  actorName,
  onAdd,
  onUpdate,
  onDelete,
}: TutoringSectionProps) {
  const [filter, setFilter] = useState<'all' | AttendanceStatus>('all');
  const [showModal, setShowModal] = useState(false);

  const [sessionDate, setSessionDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [startTime, setStartTime] = useState('16:00');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [instructorName, setInstructorName] = useState(actorName);
  const [instructorRole, setInstructorRole] = useState<
    'rabbi' | 'cantor' | 'temple_admin'
  >(role === 'rabbi' || role === 'cantor' ? role : 'cantor');
  const [focusArea, setFocusArea] = useState<FocusArea>('torah_cantillation');
  const [attendance, setAttendance] = useState<AttendanceStatus>('scheduled');
  const [accessLevel, setAccessLevel] = useState<AccessLevel>('student_visible');
  const [summary, setSummary] = useState('');
  const [homework, setHomework] = useState('');
  const [busy, setBusy] = useState(false);

  const perms = ROLE_META[role];
  const writableLevels = getWritableLevels(role);
  const filtered =
    filter === 'all' ? sessions : sessions.filter((s) => s.attendance === filter);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!sessionDate || !instructorName.trim()) return;
    setBusy(true);
    try {
      await onAdd({
        sessionDate,
        startTime,
        durationMinutes: Math.max(10, Math.min(240, Number(durationMinutes) || 45)),
        instructorName: instructorName.trim(),
        instructorRole,
        focusArea,
        attendance,
        summary: summary.trim(),
        homework: homework.trim(),
        accessLevel,
      });
      setSummary('');
      setHomework('');
      setShowModal(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Tutoring & Mentoring Sessions</h1>
          <p className="page-subtitle">
            Log sessions with rabbis and cantors, track practice homework, and keep private clergy or parent notes scoped appropriately.
          </p>
        </div>
        <div className="page-actions">
          {perms.canLogTutoringSessions && (
            <button
              type="button"
              id="btn-add-session"
              className="btn btn-primary"
              onClick={() => {
                setInstructorName(actorName);
                setShowModal(true);
              }}
            >
              <Plus size={16} /> Log / Schedule Session
            </button>
          )}
        </div>
      </header>

      <div className="filter-bar">
        {(['all', 'scheduled', 'completed', 'rescheduled', 'cancelled'] as const).map(
          (st) => (
            <button
              key={st}
              type="button"
              className={`filter-chip ${filter === st ? 'active' : ''}`}
              onClick={() => setFilter(st)}
            >
              {st === 'all' ? `All (${sessions.length})` : ATTENDANCE_LABELS[st]}
            </button>
          )
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <h3>No tutoring sessions match this filter</h3>
          <p>Rabbis, cantors, and temple admins can schedule or record sessions here.</p>
        </div>
      ) : (
        <div className="stack-list">
          {filtered.map((s) => {
            const tier = ACCESS_LEVEL_META[s.accessLevel];
            return (
              <article key={s.id} className="item-card">
                <div className="item-top">
                  <div className="item-title-block">
                    <div className="item-title-line">
                      <h2 className="item-title">{FOCUS_LABELS[s.focusArea]}</h2>
                      <span className={`badge ${tier.badgeClass}`}>
                        <Lock size={11} /> {tier.label}
                      </span>
                    </div>
                    <div className="item-meta">
                      <span>
                        <Calendar size={13} style={{ verticalAlign: -2 }} />{' '}
                        {s.sessionDate}
                        {s.startTime ? ` at ${s.startTime}` : ''}
                      </span>
                      <span>
                        <Clock size={13} style={{ verticalAlign: -2 }} />{' '}
                        {s.durationMinutes} min
                      </span>
                      <span>
                        With <strong>{s.instructorName}</strong> (
                        {ROLE_META[s.instructorRole].shortLabel})
                      </span>
                    </div>
                  </div>
                  <span className={`status-pill status-${s.attendance}`}>
                    {ATTENDANCE_LABELS[s.attendance]}
                  </span>
                </div>

                {s.summary && <p className="item-body">{s.summary}</p>}

                {s.homework && (
                  <div className="dvar-box" style={{ marginTop: 12 }}>
                    <div className="dvar-box-label">Practice Homework</div>
                    <p className="item-body" style={{ marginTop: 0 }}>
                      {s.homework}
                    </p>
                  </div>
                )}

                {perms.canLogTutoringSessions && (
                  <div className="item-controls">
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                        Attendance:
                      </span>
                      <select
                        aria-label={`Attendance for session on ${s.sessionDate}`}
                        value={s.attendance}
                        onChange={(e) =>
                          onUpdate(s.id, {
                            attendance: e.target.value as AttendanceStatus,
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
                        {Object.entries(ATTENDANCE_LABELS).map(([val, label]) => (
                          <option key={val} value={val}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      onClick={() => onDelete(s.id)}
                    >
                      <Trash2 size={14} /> Remove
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
              <h2 className="modal-title">Log or Schedule Tutoring Session</h2>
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
                  <label htmlFor="sess-date">Date</label>
                  <input
                    id="sess-date"
                    type="date"
                    required
                    value={sessionDate}
                    onChange={(e) => setSessionDate(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="sess-time">Start Time</label>
                  <input
                    id="sess-time"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="sess-instructor">Instructor Name</label>
                  <input
                    id="sess-instructor"
                    required
                    maxLength={120}
                    value={instructorName}
                    onChange={(e) => setInstructorName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="sess-role">Instructor Role</label>
                  <select
                    id="sess-role"
                    value={instructorRole}
                    onChange={(e) =>
                      setInstructorRole(
                        e.target.value as 'rabbi' | 'cantor' | 'temple_admin'
                      )
                    }
                  >
                    <option value="cantor">Cantor</option>
                    <option value="rabbi">Rabbi</option>
                    <option value="temple_admin">Temple Admin / Tutor</option>
                  </select>
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="sess-focus">Focus Area</label>
                  <select
                    id="sess-focus"
                    value={focusArea}
                    onChange={(e) => setFocusArea(e.target.value as FocusArea)}
                  >
                    {Object.entries(FOCUS_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="sess-duration">Duration (min)</label>
                  <input
                    id="sess-duration"
                    type="number"
                    min={10}
                    max={240}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="sess-attendance">Status</label>
                  <select
                    id="sess-attendance"
                    value={attendance}
                    onChange={(e) =>
                      setAttendance(e.target.value as AttendanceStatus)
                    }
                  >
                    {Object.entries(ATTENDANCE_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="sess-access">Who Can View This Session?</label>
                  <select
                    id="sess-access"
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

              <div className="field">
                <label htmlFor="sess-summary">Session Summary / Observations</label>
                <textarea
                  id="sess-summary"
                  rows={3}
                  maxLength={2000}
                  placeholder="What was covered during this session?"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="sess-homework">Practice Homework</label>
                <textarea
                  id="sess-homework"
                  rows={2}
                  maxLength={1500}
                  placeholder="Specific verses, prayers, or draft revisions for next time..."
                  value={homework}
                  onChange={(e) => setHomework(e.target.value)}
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
                  {busy ? 'Saving…' : 'Save Session'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
