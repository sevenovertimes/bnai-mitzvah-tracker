import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BookOpen,
  Calendar as CalendarIcon,
  Clock,
  Eye,
  HeartHandshake,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Menu,
  MessageSquareLock,
  ScrollText,
  Shield,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  getStandaloneBrowserUrl,
  isEmbeddedPreview,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import {
  ACCESS_LEVEL_META,
  canSeeAccessLevel,
  getVisibleLevels,
  ROLE_META,
} from './lib/permissions';
import { SAMPLE_CONGREGATION } from './lib/sampleData';
import {
  addCalendarEvent,
  addMitzvahEntry,
  addPrayerItem,
  addSharedNote,
  addTorahMilestone,
  addTutoringSession,
  bootstrapTemple,
  createOrUpdateInvite,
  createStudent,
  deleteCalendarEvent,
  deleteInvite,
  deleteMitzvahEntry,
  deletePrayerItem,
  deleteSharedNote,
  deleteTorahMilestone,
  deleteTutoringSession,
  fetchTempleConfig,
  resolveOrCreateUserProfile,
  seedSampleCongregation,
  subscribeAdminPeople,
  subscribeCongregationEvents,
  subscribeStudents,
  subscribeStudentWorkspace,
  subscribeUserProfile,
  updateMitzvahEntry,
  updatePrayerItem,
  updateTorahMilestone,
  updateTutoringSession,
  updateUserAccess,
} from './lib/store';
import type {
  ActiveRole,
  AppSection,
  CalendarEvent,
  MitzvahEntry,
  PrayerItem,
  RoleInvite,
  SharedNote,
  Student,
  TempleConfig,
  TorahMilestone,
  TutoringSession,
  UserProfile,
} from './types/models';
import { OverviewSection } from './components/OverviewSection';
import { PrayersSection } from './components/PrayersSection';
import { TorahSection } from './components/TorahSection';
import { TutoringSection } from './components/TutoringSection';
import { MitzvahSection } from './components/MitzvahSection';
import { CalendarSection } from './components/CalendarSection';
import { NotesSection } from './components/NotesSection';
import { PeopleSection } from './components/PeopleSection';

const PREVIEW_ROLES: ActiveRole[] = [
  'temple_admin',
  'rabbi',
  'cantor',
  'parent',
  'student',
];

export default function App() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [templeConfig, setTempleConfig] = useState<TempleConfig | null>(null);
  const [templeChecked, setTempleChecked] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  // Guest preview role switcher
  const [previewRole, setPreviewRole] = useState<ActiveRole>('temple_admin');
  const [activeSection, setActiveSection] = useState<AppSection>('overview');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    SAMPLE_CONGREGATION.students[0].id
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Live Firestore state
  const [liveStudents, setLiveStudents] = useState<Student[]>([]);
  const [livePrayers, setLivePrayers] = useState<PrayerItem[]>([]);
  const [liveTorah, setLiveTorah] = useState<TorahMilestone[]>([]);
  const [liveTutoring, setLiveTutoring] = useState<TutoringSession[]>([]);
  const [liveMitzvah, setLiveMitzvah] = useState<MitzvahEntry[]>([]);
  const [liveStudentEvents, setLiveStudentEvents] = useState<CalendarEvent[]>([]);
  const [liveCongregationEvents, setLiveCongregationEvents] = useState<
    CalendarEvent[]
  >([]);
  const [liveNotes, setLiveNotes] = useState<SharedNote[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminInvites, setAdminInvites] = useState<RoleInvite[]>([]);

  // Temple initialization state (when first user signs in)
  const [newCongregationName, setNewCongregationName] = useState(
    'Congregation Beit Shalom'
  );
  const [seedSampleOnSetup, setSeedSampleOnSetup] = useState(true);
  const [setupBusy, setSetupBusy] = useState(false);

  // UI feedback / errors
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [standaloneAuthUrl, setStandaloneAuthUrl] = useState<string | null>(null);

  const isLive = Boolean(authUser && templeConfig && userProfile && userProfile.role !== 'pending');
  const activeRole: ActiveRole =
    isLive && userProfile && userProfile.role !== 'pending'
      ? userProfile.role
      : previewRole;

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthReady(true);
      setErrorMessage(null);
      if (!user) {
        setTempleConfig(null);
        setTempleChecked(false);
        setUserProfile(null);
        setLiveStudents([]);
        return;
      }

      try {
        const cfg = await fetchTempleConfig();
        setTempleConfig(cfg);
        setTempleChecked(true);
        if (cfg) {
          const prof = await resolveOrCreateUserProfile(user);
          setUserProfile(prof);
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to load congregation settings.'
        );
      }
    });
    return () => unsub();
  }, []);

  // Live user profile listener (picks up admin role approvals immediately!)
  useEffect(() => {
    if (!authUser || !templeConfig) return;
    const unsub = subscribeUserProfile(authUser.uid, (prof) => {
      if (prof) setUserProfile(prof);
    });
    return () => unsub();
  }, [authUser, templeConfig]);

  // Live students listener
  useEffect(() => {
    if (!isLive || !userProfile) return;
    const unsub = subscribeStudents(
      userProfile.role,
      userProfile.assignedStudentIds || [],
      (list) => {
        setLiveStudents(list);
        if (list.length > 0) {
          setSelectedStudentId((prev) =>
            list.some((s) => s.id === prev) ? prev : list[0].id
          );
        }
      }
    );
    return () => unsub();
  }, [isLive, userProfile]);

  // Live student workspace listeners
  useEffect(() => {
    if (!isLive || !userProfile || !selectedStudentId) return;
    if (!liveStudents.some((s) => s.id === selectedStudentId)) return;

    const unsub = subscribeStudentWorkspace(selectedStudentId, userProfile.role, {
      onPrayers: setLivePrayers,
      onTorah: setLiveTorah,
      onTutoring: setLiveTutoring,
      onMitzvah: setLiveMitzvah,
      onStudentEvents: setLiveStudentEvents,
      onNotes: setLiveNotes,
    });
    return () => unsub();
  }, [isLive, userProfile, selectedStudentId, liveStudents]);

  // Live congregation events listener
  useEffect(() => {
    if (!isLive || !userProfile) return;
    return subscribeCongregationEvents(userProfile.role, setLiveCongregationEvents);
  }, [isLive, userProfile]);

  // Live admin people & invites listener
  useEffect(() => {
    if (!isLive || !userProfile || userProfile.role !== 'temple_admin') return;
    return subscribeAdminPeople(setAdminUsers, setAdminInvites);
  }, [isLive, userProfile]);

  // Visible students (preview vs live)
  const visibleStudents = useMemo(() => {
    if (isLive) return liveStudents;
    if (previewRole === 'parent' || previewRole === 'student') {
      return [SAMPLE_CONGREGATION.students[0]];
    }
    return SAMPLE_CONGREGATION.students;
  }, [isLive, liveStudents, previewRole]);

  const currentStudent: Student | null = useMemo(() => {
    if (visibleStudents.length === 0) return null;
    return (
      visibleStudents.find((s) => s.id === selectedStudentId) || visibleStudents[0]
    );
  }, [visibleStudents, selectedStudentId]);

  // Workspace data (either live Firestore or role-filtered sample preview)
  const sampleData = currentStudent
    ? SAMPLE_CONGREGATION.byStudent[currentStudent.id]
    : undefined;

  const prayers = isLive ? livePrayers : sampleData?.prayers || [];
  const torahMilestones = isLive ? liveTorah : sampleData?.torahMilestones || [];
  const mitzvahProjects = isLive ? liveMitzvah : sampleData?.mitzvahProjects || [];

  const tutoringSessions = useMemo(() => {
    if (isLive) return liveTutoring;
    return (sampleData?.tutoringSessions || []).filter((s) =>
      canSeeAccessLevel(previewRole, s.accessLevel)
    );
  }, [isLive, liveTutoring, sampleData, previewRole]);

  const notes = useMemo(() => {
    if (isLive) return liveNotes;
    return (sampleData?.notes || []).filter((n) =>
      canSeeAccessLevel(previewRole, n.accessLevel)
    );
  }, [isLive, liveNotes, sampleData, previewRole]);

  const allCalendarEvents = useMemo(() => {
    if (isLive) {
      return [...liveStudentEvents, ...liveCongregationEvents].sort((a, b) =>
        a.eventDate.localeCompare(b.eventDate)
      );
    }
    const stuEvs = (sampleData?.calendarEvents || []).filter((e) =>
      canSeeAccessLevel(previewRole, e.accessLevel)
    );
    const congEvs = SAMPLE_CONGREGATION.congregationEvents.filter((e) =>
      canSeeAccessLevel(previewRole, e.accessLevel)
    );
    return [...stuEvs, ...congEvs].sort((a, b) =>
      a.eventDate.localeCompare(b.eventDate)
    );
  }, [isLive, liveStudentEvents, liveCongregationEvents, sampleData, previewRole]);

  async function ensureSignedInForWrite(): Promise<boolean> {
    if (isLive && authUser && userProfile) return true;
    const res = await signInWithGoogle();
    if (res.needsStandaloneBrowser && res.standaloneUrl) {
      setStandaloneAuthUrl(res.standaloneUrl);
      setErrorMessage(res.errorMessage || null);
      return false;
    }
    if (res.errorMessage) {
      setErrorMessage(res.errorMessage);
      return false;
    }
    if (res.user) {
      setBannerMessage(
        'Signed in with Google! Complete setup below or retry your action to save to the congregation workspace.'
      );
    }
    return false;
  }

  async function handleSignInClick() {
    setErrorMessage(null);
    const res = await signInWithGoogle();
    if (res.needsStandaloneBrowser && res.standaloneUrl) {
      setStandaloneAuthUrl(res.standaloneUrl);
      setErrorMessage(res.errorMessage || null);
    } else if (res.errorMessage) {
      setErrorMessage(res.errorMessage);
    }
  }

  async function handleBootstrapSubmit(e: FormEvent) {
    e.preventDefault();
    if (!authUser) return;
    setSetupBusy(true);
    setErrorMessage(null);
    try {
      const { config, profile } = await bootstrapTemple(
        newCongregationName,
        authUser
      );
      setTempleConfig(config);
      setUserProfile(profile);
      if (seedSampleOnSetup) {
        await seedSampleCongregation(profile);
      }
      setBannerMessage(
        `Congregation "${config.congregationName}" is ready! You are signed in as Temple Admin.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to initialize congregation.'
      );
    } finally {
      setSetupBusy(false);
    }
  }

  async function runGuardedWrite(fn: () => Promise<void>) {
    setErrorMessage(null);
    if (!(await ensureSignedInForWrite())) return;
    try {
      await fn();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save changes.'
      );
    }
  }

  const actorUid = userProfile?.uid || 'preview-user';
  const actorName =
    userProfile?.displayName || `${ROLE_META[activeRole].label} (Preview)`;
  const congregationTitle =
    templeConfig?.congregationName || SAMPLE_CONGREGATION.congregationName;

  const navItems: {
    id: AppSection;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'prayers', label: 'Prayers', icon: BookOpen, count: prayers.length },
    {
      id: 'torah',
      label: 'Torah Portion',
      icon: ScrollText,
      count: torahMilestones.length,
    },
    {
      id: 'tutoring',
      label: 'Tutoring',
      icon: Clock,
      count: tutoringSessions.length,
    },
    {
      id: 'mitzvah',
      label: 'Mitzvah Project',
      icon: HeartHandshake,
      count: mitzvahProjects.length,
    },
    {
      id: 'calendar',
      label: 'Calendar',
      icon: CalendarIcon,
      count: allCalendarEvents.length,
    },
    {
      id: 'notes',
      label: 'Notes & Access',
      icon: MessageSquareLock,
      count: notes.length,
    },
    { id: 'people', label: 'People & Roles', icon: Users },
  ];

  // Special State 1: Signed in, congregation not yet initialized (First-time Founding Admin setup)
  if (authReady && authUser && templeChecked && !templeConfig) {
    return (
      <div className="app-shell">
        <header className="topbar">
          <div className="topbar-left">
            <div className="brand-mark">
              <div className="brand-emblem">ד</div>
              <div className="brand-text">
                <span className="brand-title">Dor L’Dor</span>
                <span className="brand-subtitle">B’nai Mitzvah Preparation Hub</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => signOutUser()}
          >
            <LogOut size={15} /> Sign Out
          </button>
        </header>

        <main
          style={{
            maxWidth: 560,
            margin: '54px auto',
            padding: '0 20px',
            width: '100%',
          }}
        >
          <section className="surface-card">
            <h1 className="page-title" style={{ fontSize: 28, marginBottom: 8 }}>
              Initialize Your Congregation Workspace
            </h1>
            <p style={{ color: 'var(--ink-secondary)', marginTop: 0 }}>
              Welcome, <strong>{authUser.displayName || authUser.email}</strong>. You are the first administrator to sign in, which grants you founding <strong>Temple Admin</strong> access so you can add students and invite rabbis, cantors, parents, and students.
            </p>
            {errorMessage && (
              <div className="alert-banner alert-error" role="alert">
                {errorMessage}
              </div>
            )}
            <form className="form-grid" onSubmit={handleBootstrapSubmit}>
              <div className="field">
                <label htmlFor="init-cong-name">Congregation / Temple Name</label>
                <input
                  id="init-cong-name"
                  required
                  maxLength={120}
                  value={newCongregationName}
                  onChange={(e) => setNewCongregationName(e.target.value)}
                />
              </div>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={seedSampleOnSetup}
                  onChange={(e) => setSeedSampleOnSetup(e.target.checked)}
                />
                <span>
                  Start with 3 sample B’nai Mitzvah students, prayers, Torah milestones, and calendar events
                </span>
              </label>
              <div className="form-actions">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={setupBusy}
                >
                  <Sparkles size={16} />
                  {setupBusy ? 'Creating Workspace…' : 'Create Congregation Workspace'}
                </button>
              </div>
            </form>
          </section>
        </main>
      </div>
    );
  }

  // Special State 2: Signed in, waiting for Temple Admin approval
  if (authReady && authUser && templeConfig && userProfile?.role === 'pending') {
    return (
      <div className="app-shell">
        <header className="topbar">
          <div className="topbar-left">
            <div className="brand-mark">
              <div className="brand-emblem">ד</div>
              <div className="brand-text">
                <span className="brand-title">Dor L’Dor</span>
                <span className="brand-subtitle">{templeConfig.congregationName}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => signOutUser()}
          >
            <LogOut size={15} /> Sign Out
          </button>
        </header>
        <main
          style={{
            maxWidth: 560,
            margin: '54px auto',
            padding: '0 20px',
            width: '100%',
          }}
        >
          <section className="surface-card">
            <span className="badge tier-clergy" style={{ marginBottom: 12 }}>
              <Lock size={12} /> Pending Temple Admin Approval
            </span>
            <h1 className="page-title" style={{ fontSize: 28, marginBottom: 10 }}>
              Access Request Received
            </h1>
            <p style={{ color: 'var(--ink-secondary)' }}>
              Your account (<strong>{userProfile.email}</strong>) is registered for{' '}
              <strong>{templeConfig.congregationName}</strong>. For family and student privacy, a Temple Administrator must assign your role (Rabbi, Cantor, Temple Admin, Parent, or Student) and link any assigned student records before data becomes visible.
            </p>
            <p style={{ color: 'var(--ink-muted)', fontSize: 13.5 }}>
              This page will unlock automatically the moment a Temple Administrator approves your access in People & Roles.
            </p>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {!authUser && (
        <div className="preview-banner" role="region" aria-label="Interactive role preview">
          <div className="preview-banner-left">
            <span className="preview-label">
              <Eye size={14} /> Interactive Preview — Inspect Access Level:
            </span>
            <div className="role-switcher-group">
              {PREVIEW_ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`role-switch-btn ${previewRole === r ? 'active' : ''}`}
                  onClick={() => setPreviewRole(r)}
                >
                  {ROLE_META[r].label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            id="btn-banner-signin"
            className="btn btn-gold btn-sm"
            onClick={handleSignInClick}
          >
            <LogIn size={14} /> Sign in with Google to Save
          </button>
        </div>
      )}

      <header className="topbar">
        <div className="topbar-left">
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileNavOpen((prev) => !prev)}
          >
            {mobileNavOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
          <div className="brand-mark">
            <div className="brand-emblem">ד</div>
            <div className="brand-text">
              <span className="brand-title">Dor L’Dor</span>
              <span className="brand-subtitle">{congregationTitle}</span>
            </div>
          </div>
        </div>

        <div className="topbar-right">
          {visibleStudents.length > 0 && (
            <div className="student-picker-wrap">
              <span className="student-picker-label">Student</span>
              <select
                aria-label="Select active student"
                className="student-picker-select"
                value={currentStudent?.id || ''}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                disabled={visibleStudents.length === 1}
              >
                {visibleStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName}
                  </option>
                ))}
              </select>
            </div>
          )}

          {authUser ? (
            <div className="account-pill">
              <Shield size={14} style={{ color: 'var(--brand-primary)' }} />
              <strong>{ROLE_META[activeRole].shortLabel}</strong>
              <span style={{ color: 'var(--ink-muted)' }}>·</span>
              <span>{userProfile?.displayName || authUser.email}</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                title="Sign out"
                onClick={() => signOutUser()}
                style={{ padding: '3px 6px' }}
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              id="btn-header-signin"
              className="btn btn-primary btn-sm"
              onClick={handleSignInClick}
            >
              <LogIn size={14} /> Sign in with Google
            </button>
          )}
        </div>
      </header>

      <div className="workspace-body">
        <aside className={`sidebar ${mobileNavOpen ? 'mobile-open' : ''}`}>
          <nav className="nav-list" aria-label="Workspace sections">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  id={`nav-${item.id}`}
                  className={`nav-item ${activeSection === item.id ? 'active' : ''}`}
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileNavOpen(false);
                  }}
                >
                  <span className="nav-item-main">
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span className="nav-count">{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="sidebar-role-card">
            <div className="sidebar-role-title">
              <Shield size={14} style={{ color: 'var(--brand-primary)' }} />
              <span>{ROLE_META[activeRole].label} Access</span>
            </div>
            <p className="sidebar-role-desc">{ROLE_META[activeRole].studentScope}</p>
            <div className="tier-chips-wrap">
              {getVisibleLevels(activeRole).map((lvl) => (
                <span
                  key={lvl}
                  className={`badge ${ACCESS_LEVEL_META[lvl].badgeClass}`}
                >
                  {ACCESS_LEVEL_META[lvl].label}
                </span>
              ))}
            </div>
          </div>
        </aside>

        <main className="main-content">
          {bannerMessage && (
            <div className="alert-banner alert-info" role="status">
              <span>{bannerMessage}</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setBannerMessage(null)}
              >
                <X size={15} />
              </button>
            </div>
          )}

          {(errorMessage || standaloneAuthUrl || isEmbeddedPreview()) && (
            <div className="alert-banner alert-warn" role="alert">
              <div>
                {errorMessage && <div>{errorMessage}</div>}
                {(standaloneAuthUrl || isEmbeddedPreview()) && !authUser && (
                  <div style={{ marginTop: errorMessage ? 6 : 0 }}>
                    <a
                      href={standaloneAuthUrl || getStandaloneBrowserUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontWeight: 600 }}
                    >
                      Open in Browser to Sign In
                    </a>
                  </div>
                )}
              </div>
              {errorMessage && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setErrorMessage(null)}
                >
                  <X size={15} />
                </button>
              )}
            </div>
          )}

          {!currentStudent && activeSection !== 'people' && activeSection !== 'calendar' ? (
            <div className="empty-state">
              <h3>No student assigned yet</h3>
              <p>
                {activeRole === 'temple_admin'
                  ? 'Add your first B’nai Mitzvah student in People & Roles to begin tracking prayers, Torah portions, tutoring, and mitzvah projects.'
                  : 'Ask a Temple Administrator to link your account to a student profile.'}
              </p>
              {activeRole === 'temple_admin' && (
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ marginTop: 12 }}
                  onClick={() => setActiveSection('people')}
                >
                  Go to People & Roles
                </button>
              )}
            </div>
          ) : (
            <>
              {activeSection === 'overview' && currentStudent && (
                <OverviewSection
                  student={currentStudent}
                  role={activeRole}
                  prayers={prayers}
                  torahMilestones={torahMilestones}
                  tutoringSessions={tutoringSessions}
                  mitzvahProjects={mitzvahProjects}
                  allEvents={allCalendarEvents}
                  notes={notes}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'prayers' && currentStudent && (
                <PrayersSection
                  prayers={prayers}
                  role={activeRole}
                  actorName={actorName}
                  onAdd={(data) =>
                    runGuardedWrite(() =>
                      addPrayerItem(currentStudent.id, {
                        ...data,
                        createdByUid: actorUid,
                        createdByName: actorName,
                        createdByRole: activeRole,
                      })
                    )
                  }
                  onUpdate={(id, patch) =>
                    runGuardedWrite(() =>
                      updatePrayerItem(currentStudent.id, id, patch)
                    )
                  }
                  onDelete={(id) =>
                    runGuardedWrite(() => deletePrayerItem(currentStudent.id, id))
                  }
                />
              )}

              {activeSection === 'torah' && currentStudent && (
                <TorahSection
                  student={currentStudent}
                  milestones={torahMilestones}
                  role={activeRole}
                  onAdd={(data) =>
                    runGuardedWrite(() =>
                      addTorahMilestone(currentStudent.id, {
                        ...data,
                        createdByUid: actorUid,
                        createdByName: actorName,
                        createdByRole: activeRole,
                      })
                    )
                  }
                  onUpdate={(id, patch) =>
                    runGuardedWrite(() =>
                      updateTorahMilestone(currentStudent.id, id, patch)
                    )
                  }
                  onDelete={(id) =>
                    runGuardedWrite(() =>
                      deleteTorahMilestone(currentStudent.id, id)
                    )
                  }
                />
              )}

              {activeSection === 'tutoring' && currentStudent && (
                <TutoringSection
                  sessions={tutoringSessions}
                  role={activeRole}
                  actorName={actorName}
                  onAdd={(data) =>
                    runGuardedWrite(() =>
                      addTutoringSession(currentStudent.id, {
                        ...data,
                        createdByUid: actorUid,
                        createdByName: actorName,
                        createdByRole: activeRole,
                      })
                    )
                  }
                  onUpdate={(id, patch) =>
                    runGuardedWrite(() =>
                      updateTutoringSession(currentStudent.id, id, patch)
                    )
                  }
                  onDelete={(id) =>
                    runGuardedWrite(() =>
                      deleteTutoringSession(currentStudent.id, id)
                    )
                  }
                />
              )}

              {activeSection === 'mitzvah' && currentStudent && (
                <MitzvahSection
                  entries={mitzvahProjects}
                  role={activeRole}
                  actorUid={actorUid}
                  onAdd={(data) =>
                    runGuardedWrite(() =>
                      addMitzvahEntry(currentStudent.id, {
                        ...data,
                        createdByUid: actorUid,
                        createdByName: actorName,
                        createdByRole: activeRole,
                      })
                    )
                  }
                  onUpdate={(id, patch) =>
                    runGuardedWrite(() =>
                      updateMitzvahEntry(currentStudent.id, id, patch)
                    )
                  }
                  onDelete={(id) =>
                    runGuardedWrite(() =>
                      deleteMitzvahEntry(currentStudent.id, id)
                    )
                  }
                />
              )}

              {activeSection === 'calendar' && (
                <CalendarSection
                  student={currentStudent}
                  events={allCalendarEvents}
                  role={activeRole}
                  actorUid={actorUid}
                  onAddEvent={(scope, data) =>
                    runGuardedWrite(() =>
                      addCalendarEvent(
                        scope === 'student' && currentStudent
                          ? currentStudent.id
                          : null,
                        {
                          ...data,
                          createdByUid: actorUid,
                          createdByName: actorName,
                          createdByRole: activeRole,
                        }
                      )
                    )
                  }
                  onDeleteEvent={(isCong, id) =>
                    runGuardedWrite(() =>
                      deleteCalendarEvent(
                        isCong ? null : currentStudent?.id || null,
                        id
                      )
                    )
                  }
                />
              )}

              {activeSection === 'notes' && currentStudent && (
                <NotesSection
                  notes={notes}
                  role={activeRole}
                  actorUid={actorUid}
                  onAdd={(data) =>
                    runGuardedWrite(() =>
                      addSharedNote(currentStudent.id, {
                        ...data,
                        createdByUid: actorUid,
                        createdByName: actorName,
                        createdByRole: activeRole,
                      })
                    )
                  }
                  onDelete={(id) =>
                    runGuardedWrite(() => deleteSharedNote(currentStudent.id, id))
                  }
                />
              )}

              {activeSection === 'people' && (
                <PeopleSection
                  role={activeRole}
                  isLive={isLive}
                  students={visibleStudents}
                  users={adminUsers}
                  invites={adminInvites}
                  onCreateStudent={(data) =>
                    runGuardedWrite(async () => {
                      const id = await createStudent({
                        ...data,
                        createdByUid: actorUid,
                      });
                      setSelectedStudentId(id);
                      setBannerMessage(`Added student ${data.fullName}.`);
                    })
                  }
                  onCreateInvite={(data) =>
                    runGuardedWrite(async () => {
                      await createOrUpdateInvite({
                        ...data,
                        invitedByUid: actorUid,
                        invitedByName: actorName,
                      });
                      setBannerMessage(
                        `Saved invitation for ${data.email} (${ROLE_META[data.role].label}).`
                      );
                    })
                  }
                  onDeleteInvite={(emailLower) =>
                    runGuardedWrite(() => deleteInvite(emailLower))
                  }
                  onUpdateUser={(uid, newRole, assignedIds, title) =>
                    runGuardedWrite(async () => {
                      await updateUserAccess(uid, newRole, assignedIds, title);
                      setBannerMessage('Updated user access and student assignments.');
                    })
                  }
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
