import { useState, type FormEvent } from 'react';
import { Shield, Trash2, UserPlus, Users, X } from 'lucide-react';
import { ACCESS_LEVEL_META, ROLE_META } from '../lib/permissions';
import type {
  ActiveRole,
  RoleInvite,
  ServiceType,
  Student,
  UserProfile,
} from '../types/models';

interface PeopleSectionProps {
  role: ActiveRole;
  isLive: boolean;
  students: Student[];
  users: UserProfile[];
  invites: RoleInvite[];
  onCreateStudent: (
    data: Omit<Student, 'id' | 'createdAt' | 'updatedAt' | 'createdByUid'>
  ) => Promise<void>;
  onCreateInvite: (
    data: Omit<RoleInvite, 'id' | 'createdAt' | 'invitedByUid' | 'invitedByName'>
  ) => Promise<void>;
  onDeleteInvite: (emailLower: string) => Promise<void>;
  onUpdateUser: (
    uid: string,
    role: ActiveRole | 'pending',
    assignedStudentIds: string[],
    title?: string
  ) => Promise<void>;
}

const SERVICE_TYPES: ServiceType[] = [
  'Shabbat Morning',
  'Shabbat Mincha',
  'Havdalah',
  'Monday/Thursday Morning',
  'Rosh Chodesh',
];

const ALL_ROLES: ActiveRole[] = [
  'temple_admin',
  'rabbi',
  'cantor',
  'parent',
  'student',
];

export function PeopleSection({
  role,
  isLive,
  students,
  users,
  invites,
  onCreateStudent,
  onCreateInvite,
  onDeleteInvite,
  onUpdateUser,
}: PeopleSectionProps) {
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);

  // Add Student form
  const [fullName, setFullName] = useState('');
  const [hebrewName, setHebrewName] = useState('');
  const [ceremonyDate, setCeremonyDate] = useState('2027-06-12');
  const [hebrewDate, setHebrewDate] = useState('');
  const [parasha, setParasha] = useState('');
  const [haftarah, setHaftarah] = useState('');
  const [serviceType, setServiceType] = useState<ServiceType>('Shabbat Morning');
  const [assignedRabbiName, setAssignedRabbiName] = useState('');
  const [assignedCantorName, setAssignedCantorName] = useState('');
  const [familyContactNames, setFamilyContactNames] = useState('');

  // Invite form
  const [invEmail, setInvEmail] = useState('');
  const [invName, setInvName] = useState('');
  const [invRole, setInvRole] = useState<ActiveRole>('rabbi');
  const [invTitle, setInvTitle] = useState('');
  const [invStudents, setInvStudents] = useState<string[]>([]);

  // Edit user form
  const [editRole, setEditRole] = useState<ActiveRole | 'pending'>('parent');
  const [editTitle, setEditTitle] = useState('');
  const [editStudents, setEditStudents] = useState<string[]>([]);

  const [busy, setBusy] = useState(false);
  const isAdmin = role === 'temple_admin';

  function toggleStudentInList(list: string[], id: string): string[] {
    return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  }

  async function handleStudentSubmit(e: FormEvent) {
    e.preventDefault();
    if (!fullName.trim() || !parasha.trim() || !ceremonyDate) return;
    setBusy(true);
    try {
      await onCreateStudent({
        fullName: fullName.trim(),
        hebrewName: hebrewName.trim(),
        ceremonyDate,
        hebrewDate: hebrewDate.trim(),
        parasha: parasha.trim(),
        haftarah: haftarah.trim(),
        serviceType,
        assignedRabbiName: assignedRabbiName.trim(),
        assignedCantorName: assignedCantorName.trim(),
        familyContactNames: familyContactNames.trim(),
      });
      setFullName('');
      setHebrewName('');
      setParasha('');
      setHaftarah('');
      setHebrewDate('');
      setShowStudentModal(false);
    } finally {
      setBusy(false);
    }
  }

  async function handleInviteSubmit(e: FormEvent) {
    e.preventDefault();
    if (!invEmail.trim()) return;
    setBusy(true);
    try {
      const needsStudents = invRole === 'parent' || invRole === 'student';
      await onCreateInvite({
        email: invEmail.trim().toLowerCase(),
        displayName: invName.trim(),
        role: invRole,
        title: invTitle.trim(),
        assignedStudentIds: needsStudents ? invStudents : [],
      });
      setInvEmail('');
      setInvName('');
      setInvTitle('');
      setInvStudents([]);
      setShowInviteModal(false);
    } finally {
      setBusy(false);
    }
  }

  async function handleEditUserSubmit(e: FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setBusy(true);
    try {
      const needsStudents = editRole === 'parent' || editRole === 'student';
      await onUpdateUser(
        editingUser.uid,
        editRole,
        needsStudents ? editStudents : [],
        editTitle.trim()
      );
      setEditingUser(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">People, Students & Access Levels</h1>
          <p className="page-subtitle">
            Manage B’nai Mitzvah candidates, invite rabbis, cantors, parents, and students, and review data visibility rules.
          </p>
        </div>
        {isAdmin && (
          <div className="page-actions">
            <button
              type="button"
              id="btn-add-student"
              className="btn btn-secondary"
              onClick={() => setShowStudentModal(true)}
            >
              <Users size={16} /> Add Student
            </button>
            <button
              type="button"
              id="btn-invite-member"
              className="btn btn-primary"
              onClick={() => setShowInviteModal(true)}
            >
              <UserPlus size={16} /> Invite Collaborator
            </button>
          </div>
        )}
      </header>

      <section className="surface-card" style={{ marginBottom: 22 }}>
        <div className="card-header">
          <h2 className="card-title">
            <Shield size={18} style={{ verticalAlign: -3, marginRight: 6 }} />
            Multi-Level Access Matrix
          </h2>
        </div>
        <div className="matrix-table-wrap">
          <table className="matrix-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Student Scope</th>
                <th>Visible Data Tiers</th>
                <th>Key Contributions</th>
              </tr>
            </thead>
            <tbody>
              {ALL_ROLES.map((r) => {
                const meta = ROLE_META[r];
                return (
                  <tr key={r}>
                    <td>
                      <strong>{meta.label}</strong>
                      {r === role && (
                        <span
                          className="badge tier-family"
                          style={{ marginLeft: 8 }}
                        >
                          Current View
                        </span>
                      )}
                    </td>
                    <td>{meta.studentScope}</td>
                    <td>
                      <div className="tier-chips-wrap">
                        {meta.visibleLevels.map((lvl) => (
                          <span
                            key={lvl}
                            className={`badge ${ACCESS_LEVEL_META[lvl].badgeClass}`}
                          >
                            {ACCESS_LEVEL_META[lvl].label}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td style={{ color: 'var(--ink-secondary)' }}>{meta.summary}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {isAdmin && isLive && (
        <div className="two-col-grid">
          <section className="surface-card">
            <div className="card-header">
              <h2 className="card-title">Registered Accounts ({users.length})</h2>
            </div>
            {users.length === 0 ? (
              <p style={{ color: 'var(--ink-muted)' }}>No accounts registered yet.</p>
            ) : (
              <div className="stack-list">
                {users.map((u) => (
                  <div key={u.uid} className="item-card">
                    <div className="item-top">
                      <div>
                        <div style={{ fontWeight: 600 }}>{u.displayName}</div>
                        <div className="item-meta">
                          <span>{u.email}</span>
                          {u.title && <span>· {u.title}</span>}
                        </div>
                        {(u.role === 'parent' || u.role === 'student') && (
                          <div className="item-meta" style={{ marginTop: 4 }}>
                            Linked students:{' '}
                            {u.assignedStudentIds.length
                              ? u.assignedStudentIds
                                  .map(
                                    (id) =>
                                      students.find((s) => s.id === id)?.fullName || id
                                  )
                                  .join(', ')
                              : 'None assigned yet'}
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          className={`badge ${
                            u.role === 'pending' ? 'tier-clergy' : 'tier-family'
                          }`}
                        >
                          {u.role === 'pending'
                            ? 'Pending Approval'
                            : ROLE_META[u.role].label}
                        </span>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setEditingUser(u);
                            setEditRole(u.role === 'pending' ? 'parent' : u.role);
                            setEditTitle(u.title || '');
                            setEditStudents(u.assignedStudentIds || []);
                          }}
                        >
                          Edit Access
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="surface-card">
            <div className="card-header">
              <h2 className="card-title">Pre-Authorized Invites ({invites.length})</h2>
            </div>
            {invites.length === 0 ? (
              <div className="empty-state">
                <h3>No pending invitations</h3>
                <p>
                  Invite rabbis, cantors, temple admins, parents, or students by their Google email so their role activates automatically on first sign-in.
                </p>
              </div>
            ) : (
              <div className="stack-list">
                {invites.map((inv) => (
                  <div key={inv.id} className="item-card">
                    <div className="item-top">
                      <div>
                        <div style={{ fontWeight: 600 }}>
                          {inv.displayName || inv.email}
                        </div>
                        <div className="item-meta">
                          <span>{inv.email}</span>
                          <span>· {ROLE_META[inv.role].label}</span>
                        </div>
                        {inv.assignedStudentIds.length > 0 && (
                          <div className="item-meta" style={{ marginTop: 4 }}>
                            Students:{' '}
                            {inv.assignedStudentIds
                              .map(
                                (id) =>
                                  students.find((s) => s.id === id)?.fullName || id
                              )
                              .join(', ')}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        onClick={() => onDeleteInvite(inv.email)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {showStudentModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowStudentModal(false)}
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Add B’nai Mitzvah Student</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowStudentModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form className="form-grid" onSubmit={handleStudentSubmit}>
              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="stu-name">Student Full Name</label>
                  <input
                    id="stu-name"
                    required
                    maxLength={120}
                    placeholder="e.g., Eli Rosenberg"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="stu-hebrew">Hebrew Name</label>
                  <input
                    id="stu-hebrew"
                    className="hebrew-text"
                    maxLength={120}
                    placeholder="אלי בן..."
                    value={hebrewName}
                    onChange={(e) => setHebrewName(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="stu-date">Ceremony Date</label>
                  <input
                    id="stu-date"
                    type="date"
                    required
                    value={ceremonyDate}
                    onChange={(e) => setCeremonyDate(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="stu-hdate">Hebrew Date (optional)</label>
                  <input
                    id="stu-hdate"
                    maxLength={80}
                    placeholder="e.g., 7 Sivan 5787"
                    value={hebrewDate}
                    onChange={(e) => setHebrewDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="stu-parasha">Torah Portion (Parasha)</label>
                  <input
                    id="stu-parasha"
                    required
                    maxLength={120}
                    placeholder="e.g., Parashat Naso"
                    value={parasha}
                    onChange={(e) => setParasha(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="stu-haftarah">Haftarah</label>
                  <input
                    id="stu-haftarah"
                    maxLength={120}
                    placeholder="e.g., Judges 13:2–25"
                    value={haftarah}
                    onChange={(e) => setHaftarah(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="stu-service">Service Type</label>
                  <select
                    id="stu-service"
                    value={serviceType}
                    onChange={(e) =>
                      setServiceType(e.target.value as ServiceType)
                    }
                  >
                    {SERVICE_TYPES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="stu-family">Parent / Guardian Names</label>
                  <input
                    id="stu-family"
                    maxLength={160}
                    placeholder="e.g., Sam & Miriam Rosenberg"
                    value={familyContactNames}
                    onChange={(e) => setFamilyContactNames(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="stu-rabbi">Assigned Rabbi</label>
                  <input
                    id="stu-rabbi"
                    maxLength={120}
                    placeholder="Rabbi Miriam Levy"
                    value={assignedRabbiName}
                    onChange={(e) => setAssignedRabbiName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="stu-cantor">Assigned Cantor / Tutor</label>
                  <input
                    id="stu-cantor"
                    maxLength={120}
                    placeholder="Cantor Daniel Rosen"
                    value={assignedCantorName}
                    onChange={(e) => setAssignedCantorName(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowStudentModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Creating…' : 'Create Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showInviteModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowInviteModal(false)}
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Invite Congregation Collaborator</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowInviteModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form className="form-grid" onSubmit={handleInviteSubmit}>
              <div className="field">
                <label htmlFor="inv-email">Google Account Email</label>
                <input
                  id="inv-email"
                  type="email"
                  required
                  maxLength={200}
                  placeholder="rabbi.levy@example.com"
                  value={invEmail}
                  onChange={(e) => setInvEmail(e.target.value)}
                />
              </div>
              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="inv-name">Display Name</label>
                  <input
                    id="inv-name"
                    maxLength={120}
                    placeholder="Rabbi Miriam Levy"
                    value={invName}
                    onChange={(e) => setInvName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="inv-role">Access Role</label>
                  <select
                    id="inv-role"
                    value={invRole}
                    onChange={(e) => setInvRole(e.target.value as ActiveRole)}
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_META[r].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label htmlFor="inv-title">Title (optional)</label>
                <input
                  id="inv-title"
                  maxLength={80}
                  placeholder="e.g., Senior Rabbi, Hazzan, Education Director"
                  value={invTitle}
                  onChange={(e) => setInvTitle(e.target.value)}
                />
              </div>

              {(invRole === 'parent' || invRole === 'student') && (
                <div className="field">
                  <label>Assigned Student(s)</label>
                  <div className="checkbox-list">
                    {students.map((s) => (
                      <label key={s.id} className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={invStudents.includes(s.id)}
                          onChange={() =>
                            setInvStudents((prev) =>
                              toggleStudentInList(prev, s.id)
                            )
                          }
                        />
                        <span>
                          {s.fullName} ({s.parasha})
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowInviteModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Saving…' : 'Save Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingUser && (
        <div className="modal-backdrop" onClick={() => setEditingUser(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Edit Access: {editingUser.displayName}</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setEditingUser(null)}
              >
                <X size={18} />
              </button>
            </div>
            <form className="form-grid" onSubmit={handleEditUserSubmit}>
              <div className="field">
                <label htmlFor="ed-role">Role</label>
                <select
                  id="ed-role"
                  value={editRole}
                  onChange={(e) =>
                    setEditRole(e.target.value as ActiveRole | 'pending')
                  }
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_META[r].label}
                    </option>
                  ))}
                  <option value="pending">Pending (No Access)</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="ed-title">Title</label>
                <input
                  id="ed-title"
                  maxLength={80}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
              </div>
              {(editRole === 'parent' || editRole === 'student') && (
                <div className="field">
                  <label>Linked Student(s)</label>
                  <div className="checkbox-list">
                    {students.map((s) => (
                      <label key={s.id} className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={editStudents.includes(s.id)}
                          onChange={() =>
                            setEditStudents((prev) =>
                              toggleStudentInList(prev, s.id)
                            )
                          }
                        />
                        <span>
                          {s.fullName} ({s.parasha})
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditingUser(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Updating…' : 'Update Access'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
