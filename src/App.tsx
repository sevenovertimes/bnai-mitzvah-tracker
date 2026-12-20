import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowLeft,
  BookOpen,
  Calendar as CalendarIcon,
  ClipboardList,
  Clock,
  CloudDownload,
  Eye,
  Globe,
  HeartHandshake,
  Home,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageSquareLock,
  Phone,
  ScrollText,
  Settings,
  Shield,
  Sparkles,
  UserCheck,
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
  isStaffRole,
  ROLE_META,
} from './lib/permissions';
import {
  SAMPLE_CONGREGATION,
  SAMPLE_INTAKES,
  SAMPLE_TEMPLE_CONFIG,
} from './lib/sampleData';
import type { ShulCloudCandidateRow } from './lib/shulcloud';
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
  deleteIntakeRecord,
  deleteInvite,
  deleteMitzvahEntry,
  deletePrayerItem,
  deleteSharedNote,
  deleteTorahMilestone,
  deleteTutoringSession,
  fetchTempleConfig,
  importShulCloudCandidates,
  onboardStudentWithStarterKit,
  resolveOrCreateUserProfile,
  saveShulCloudConfig,
  seedSampleCongregation,
  submitIntakeRecord,
  subscribeAdminPeople,
  subscribeCongregationEvents,
  subscribeIntakes,
  subscribeShulCloudConfig,
  subscribeStudents,
  subscribeStudentWorkspace,
  subscribeTempleConfig,
  subscribeUserProfile,
  updateIntakeRecord,
  updateMitzvahEntry,
  updatePrayerItem,
  updateTempleConfig,
  updateTorahMilestone,
  updateTutoringSession,
  updateUserAccess,
} from './lib/store';
import type {
  ActiveRole,
  AppSection,
  CalendarEvent,
  IntakeSubmission,
  MitzvahEntry,
  PortalMode,
  PrayerItem,
  RoleInvite,
  SharedNote,
  ShulCloudConfig,
  Student,
  TempleConfig,
  TorahMilestone,
  TutoringSession,
  UserProfile,
} from './types/models';
import { AdminCohortSection } from './components/AdminCohortSection';
import { CalendarSection } from './components/CalendarSection';
import { IntakeSection, type IntakeFormPayload } from './components/IntakeSection';
import { MitzvahSection } from './components/MitzvahSection';
import { NotesSection } from './components/NotesSection';
import { OverviewSection } from './components/OverviewSection';
import { PeopleSection } from './components/PeopleSection';
import { PrayersSection } from './components/PrayersSection';
import { ShulCloudSection } from './components/ShulCloudSection';
import { TempleSettingsSection } from './components/TempleSettingsSection';
import { TorahSection } from './components/TorahSection';
import { TutoringSection } from './components/TutoringSection';

const PREVIEW_ROLES: ActiveRole[] = [
  'temple_admin',
  'rabbi',
  'cantor',
  'parent',
  'student',
];

function getInitialPortalMode(): PortalMode {
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view');
  if (view === 'intake') return 'intake';
  if (view === 'family' || view === 'student' || view === 'parent') return 'family';
  return 'admin';
}

export default function App() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [templeConfig, setTempleConfig] = useState<TempleConfig | null>(null);
  const [templeChecked, setTempleChecked] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  // Portal mode & role preview
  const [portalMode, setPortalMode] = useState<PortalMode>(getInitialPortalMode);
  const [previewRole, setPreviewRole] = useState<ActiveRole>('temple_admin');
  const [familyPreviewRole, setFamilyPreviewRole] = useState<'parent' | 'student'>('parent');
  const [activeSection, setActiveSection] = useState<AppSection>('cohort');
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
  const [liveCongregationEvents, setLiveCongregationEvents] = useState<CalendarEvent[]>([]);
  const [liveNotes, setLiveNotes] = useState<SharedNote[]>([]);
  const [liveIntakes, setLiveIntakes] = useState<IntakeSubmission[]>([]);
  const [shulCloudConfig, setShulCloudConfig] = useState<ShulCloudConfig | null>(null);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminInvites, setAdminInvites] = useState<RoleInvite[]>([]);

  // Temple initialization state
  const [newCongregationName, setNewCongregationName] = useState(
    'Congregation Beit Shalom'
  );
  const [seedSampleOnSetup, setSeedSampleOnSetup] = useState(true);
  const [setupBusy, setSetupBusy] = useState(false);

  // UI notices
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [standaloneAuthUrl, setStandaloneAuthUrl] = useState<string | null>(null);

  const isLive = Boolean(
    authUser && templeConfig && userProfile && userProfile.role !== 'pending'
  );
  const actualRole: ActiveRole =
    isLive && userProfile && userProfile.role !== 'pending'
      ? userProfile.role
      : previewRole;

  const canUseAdminPortal = isStaffRole(actualRole);

  // Determine effective portal view and effective display role
  const effectivePortal: PortalMode =
    portalMode === 'intake'
      ? 'intake'
      : !canUseAdminPortal
      ? 'family'
      : portalMode;

  const effectiveDisplayRole: ActiveRole =
    effectivePortal === 'family' && canUseAdminPortal
      ? familyPreviewRole
      : actualRole;

  function switchPortalMode(next: PortalMode) {
    setPortalMode(next);
    const url = new URL(window.location.href);
    if (next === 'intake') {
      url.searchParams.set('view', 'intake');
    } else if (next === 'family') {
      url.searchParams.set('view', 'family');
      if (
        activeSection === 'cohort' ||
        activeSection === 'shulcloud' ||
        activeSection === 'people' ||
        activeSection === 'settings'
      ) {
        setActiveSection('overview');
      }
    } else {
      url.searchParams.delete('view');
      setActiveSection('cohort');
    }
    window.history.replaceState({}, '', url.toString());
  }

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
        setLiveIntakes([]);
        setShulCloudConfig(null);
        return;
      }

      try {
        const cfg = await fetchTempleConfig();
        setTempleConfig(cfg);
        setTempleChecked(true);
        if (cfg) {
          const prof = await resolveOrCreateUserProfile(user);
          setUserProfile(prof);
          if (prof.role === 'parent' || prof.role === 'student') {
            setActiveSection('overview');
          }
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to load congregation settings.'
        );
      }
    });
    return () => unsub();
  }, []);

  // Live temple config & user profile listeners
  useEffect(() => {
    if (!authUser || !templeConfig) return;
    const u1 = subscribeUserProfile(authUser.uid, (prof) => {
      if (prof) setUserProfile(prof);
    });
    const u2 = subscribeTempleConfig((cfg) => {
      if (cfg) setTempleConfig(cfg);
    });
    return () => {
      u1();
      u2();
    };
  }, [authUser, Boolean(templeConfig)]);

  // Live students listener
  useEffect(() => {
    if (!isLive || !userProfile) return;
    return subscribeStudents(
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
  }, [isLive, userProfile]);

  // Live intake submissions listener (all signed-in users can see their own; staff see all)
  useEffect(() => {
    if (!authUser || !templeConfig || !userProfile) return;
    return subscribeIntakes(userProfile.role, authUser.uid, setLiveIntakes);
  }, [authUser, templeConfig, userProfile]);

  // Live student workspace listeners
  useEffect(() => {
    if (!isLive || !userProfile || !selectedStudentId) return;
    if (!liveStudents.some((s) => s.id === selectedStudentId)) return;

    return subscribeStudentWorkspace(selectedStudentId, userProfile.role, {
      onPrayers: setLivePrayers,
      onTorah: setLiveTorah,
      onTutoring: setLiveTutoring,
      onMitzvah: setLiveMitzvah,
      onStudentEvents: setLiveStudentEvents,
      onNotes: setLiveNotes,
    });
  }, [isLive, userProfile, selectedStudentId, liveStudents]);

  // Live congregation events listener
  useEffect(() => {
    if (!isLive || !userProfile) return;
    return subscribeCongregationEvents(userProfile.role, setLiveCongregationEvents);
  }, [isLive, userProfile]);

  // Live admin people, invites & ShulCloud config listeners
  useEffect(() => {
    if (!isLive || !userProfile || userProfile.role !== 'temple_admin') return;
    const u1 = subscribeAdminPeople(setAdminUsers, setAdminInvites);
    const u2 = subscribeShulCloudConfig(setShulCloudConfig);
    return () => {
      u1();
      u2();
    };
  }, [isLive, userProfile]);

  // Visible students
  const visibleStudents = useMemo(() => {
    if (isLive) return liveStudents;
    if (effectiveDisplayRole === 'parent' || effectiveDisplayRole === 'student') {
      return [SAMPLE_CONGREGATION.students[0]];
    }
    return SAMPLE_CONGREGATION.students;
  }, [isLive, liveStudents, effectiveDisplayRole]);

  const currentStudent: Student | null = useMemo(() => {
    if (visibleStudents.length === 0) return null;
    return (
      visibleStudents.find((s) => s.id === selectedStudentId) ||
      visibleStudents[0]
    );
  }, [visibleStudents, selectedStudentId]);

  const sampleData = currentStudent
    ? SAMPLE_CONGREGATION.byStudent[currentStudent.id]
    : undefined;

  const prayers = isLive ? livePrayers : sampleData?.prayers || [];
  const torahMilestones = isLive
    ? liveTorah
    : sampleData?.torahMilestones || [];
  const mitzvahProjects = isLive
    ? liveMitzvah
    : sampleData?.mitzvahProjects || [];
  const intakes = authUser && templeConfig ? liveIntakes : SAMPLE_INTAKES;

  const tutoringSessions = useMemo(() => {
    const raw = isLive ? liveTutoring : sampleData?.tutoringSessions || [];
    return raw.filter((s) =>
      canSeeAccessLevel(effectiveDisplayRole, s.accessLevel)
    );
  }, [isLive, liveTutoring, sampleData, effectiveDisplayRole]);

  const notes = useMemo(() => {
    const raw = isLive ? liveNotes : sampleData?.notes || [];
    return raw.filter((n) =>
      canSeeAccessLevel(effectiveDisplayRole, n.accessLevel)
    );
  }, [isLive, liveNotes, sampleData, effectiveDisplayRole]);

  const allCalendarEvents = useMemo(() => {
    const raw = isLive
      ? [...liveStudentEvents, ...liveCongregationEvents]
      : [
          ...(sampleData?.calendarEvents || []),
          ...SAMPLE_CONGREGATION.congregationEvents,
        ];
    return raw
      .filter((e) => canSeeAccessLevel(effectiveDisplayRole, e.accessLevel))
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  }, [
    isLive,
    liveStudentEvents,
    liveCongregationEvents,
    sampleData,
    effectiveDisplayRole,
  ]);

  async function ensureSignedInForWrite(allowPending = false): Promise<boolean> {
    if (authUser && templeConfig && userProfile) {
      if (allowPending || userProfile.role !== 'pending') return true;
    }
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
        'Signed in with Google! Complete setup below or retry your action to save.'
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

  async function runGuardedWrite(
    fn: () => Promise<void>,
    allowPending = false
  ) {
    setErrorMessage(null);
    if (!(await ensureSignedInForWrite(allowPending))) return;
    try {
      await fn();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save changes.'
      );
    }
  }

  async function handleSubmitIntake(
    payload: IntakeFormPayload,
    onboardImmediately: boolean
  ) {
    await runGuardedWrite(async () => {
      if (!authUser || !userProfile) return;
      const emailLower = (authUser.email || '').trim().toLowerCase();

      if (onboardImmediately && userProfile.role === 'temple_admin') {
        const parentNames = [payload.parent1Name, payload.parent2Name]
          .filter(Boolean)
          .join(' & ');
        const parentEmails = [payload.parent1Email, payload.parent2Email]
          .filter(Boolean)
          .join(', ');

        const newStuId = await onboardStudentWithStarterKit(
          userProfile,
          {
            fullName: payload.studentFullName,
            hebrewName: payload.studentHebrewName,
            ceremonyDate: payload.ceremonyDate,
            hebrewDate: payload.hebrewDate,
            parasha: payload.parasha,
            haftarah: payload.haftarah,
            serviceType: payload.serviceType,
            assignedRabbiName: payload.preferredRabbi,
            assignedCantorName: payload.preferredCantor,
            familyContactNames: parentNames,
            parentEmails,
            studentEmail: payload.studentEmail,
            hebrewReadingLevel: payload.hebrewReadingLevel,
            learningNotes: payload.learningNotes,
            shulcloudAccountId: payload.shulcloudAccountId,
            shulcloudPersonId: payload.shulcloudPersonId,
            intakeSource: 'intake_form',
          },
          {
            autoSeedChecklist: true,
            autoCreateInvites: true,
            mitzvahIdeas: payload.mitzvahIdeas,
            familyLogistics: payload.familyLogistics,
          }
        );

        await submitIntakeRecord({
          ...payload,
          status: 'converted',
          convertedStudentId: newStuId,
          submittedByUid: authUser.uid,
          submittedByEmail: emailLower,
          submittedByName: userProfile.displayName,
        });

        setSelectedStudentId(newStuId);
        setBannerMessage(
          `Onboarded ${payload.studentFullName} with starter prayers, Torah milestones, ceremony calendar event, and family invitations.`
        );
      } else {
        await submitIntakeRecord({
          ...payload,
          status: 'submitted',
          convertedStudentId: '',
          submittedByUid: authUser.uid,
          submittedByEmail: emailLower,
          submittedByName: userProfile.displayName,
        });
        setBannerMessage(`Intake submitted for ${payload.studentFullName}.`);
      }
    }, true);
  }

  async function handleApproveAndOnboardIntake(item: IntakeSubmission) {
    await runGuardedWrite(async () => {
      if (!userProfile || userProfile.role !== 'temple_admin') return;
      const parentNames = [item.parent1Name, item.parent2Name]
        .filter(Boolean)
        .join(' & ');
      const parentEmails = [item.parent1Email, item.parent2Email]
        .filter(Boolean)
        .join(', ');

      const newStuId = await onboardStudentWithStarterKit(
        userProfile,
        {
          fullName: item.studentFullName,
          hebrewName: item.studentHebrewName,
          ceremonyDate: item.ceremonyDate,
          hebrewDate: item.hebrewDate,
          parasha: item.parasha,
          haftarah: item.haftarah,
          serviceType: item.serviceType,
          assignedRabbiName: item.preferredRabbi,
          assignedCantorName: item.preferredCantor,
          familyContactNames: parentNames,
          parentEmails,
          studentEmail: item.studentEmail,
          hebrewReadingLevel: item.hebrewReadingLevel,
          learningNotes: item.learningNotes,
          shulcloudAccountId: item.shulcloudAccountId,
          shulcloudPersonId: item.shulcloudPersonId,
          intakeSource: 'intake_form',
        },
        {
          autoSeedChecklist: true,
          autoCreateInvites: true,
          intakeIdToMarkConverted: item.id,
          mitzvahIdeas: item.mitzvahIdeas,
          familyLogistics: item.familyLogistics,
        }
      );

      setSelectedStudentId(newStuId);
      setBannerMessage(
        `Approved & onboarded ${item.studentFullName}! Their preparation workspace and family invites are now active.`
      );
    });
  }

  async function handleImportShulCloud(
    candidates: ShulCloudCandidateRow[],
    options: {
      source: 'shulcloud_csv' | 'shulcloud_api';
      autoSeedChecklist: boolean;
      autoCreateInvites: boolean;
    }
  ): Promise<number> {
    if (!(await ensureSignedInForWrite())) return 0;
    if (!userProfile || userProfile.role !== 'temple_admin') return 0;
    const count = await importShulCloudCandidates(userProfile, candidates, options);
    await saveShulCloudConfig(userProfile.uid, {
      shulcloudDomain: shulCloudConfig?.shulcloudDomain || 'yourshul.shulcloud.com',
      syncProxyUrl: shulCloudConfig?.syncProxyUrl || '',
      autoCreateInvites: options.autoCreateInvites,
      autoSeedChecklist: options.autoSeedChecklist,
      lastSyncedAt: new Date().toISOString(),
      lastSyncSummary: `Imported ${count} student(s) via ${options.source}`,
    });
    setBannerMessage(`Imported ${count} student(s) from ShulCloud.`);
    return count;
  }

  const actorUid = userProfile?.uid || 'preview-user';
  const actorName =
    userProfile?.displayName ||
    `${ROLE_META[effectiveDisplayRole].label} (Preview)`;
  const activeTempleSettings = useMemo(
    () => ({
      congregationName:
        templeConfig?.congregationName || SAMPLE_TEMPLE_CONFIG.congregationName,
      denomination:
        templeConfig !== null
          ? templeConfig.denomination || ''
          : SAMPLE_TEMPLE_CONFIG.denomination,
      streetAddress:
        templeConfig !== null
          ? templeConfig.streetAddress || ''
          : SAMPLE_TEMPLE_CONFIG.streetAddress,
      cityStateZip:
        templeConfig !== null
          ? templeConfig.cityStateZip || ''
          : SAMPLE_TEMPLE_CONFIG.cityStateZip,
      phone:
        templeConfig !== null ? templeConfig.phone || '' : SAMPLE_TEMPLE_CONFIG.phone,
      contactEmail:
        templeConfig !== null
          ? templeConfig.contactEmail || ''
          : SAMPLE_TEMPLE_CONFIG.contactEmail,
      websiteUrl:
        templeConfig !== null
          ? templeConfig.websiteUrl || ''
          : SAMPLE_TEMPLE_CONFIG.websiteUrl,
      defaultLocation:
        templeConfig !== null
          ? templeConfig.defaultLocation || 'Main Sanctuary'
          : SAMPLE_TEMPLE_CONFIG.defaultLocation,
      coordinatorName:
        templeConfig !== null
          ? templeConfig.coordinatorName || ''
          : SAMPLE_TEMPLE_CONFIG.coordinatorName,
      coordinatorEmail:
        templeConfig !== null
          ? templeConfig.coordinatorEmail || ''
          : SAMPLE_TEMPLE_CONFIG.coordinatorEmail,
      officeHours:
        templeConfig !== null
          ? templeConfig.officeHours || ''
          : SAMPLE_TEMPLE_CONFIG.officeHours,
      inIsraelDefault:
        templeConfig !== null
          ? Boolean(templeConfig.inIsraelDefault)
          : SAMPLE_TEMPLE_CONFIG.inIsraelDefault,
      mitzvahHoursGoal:
        templeConfig !== null
          ? templeConfig.mitzvahHoursGoal ?? 18
          : SAMPLE_TEMPLE_CONFIG.mitzvahHoursGoal,
      welcomeNote:
        templeConfig !== null
          ? templeConfig.welcomeNote || ''
          : SAMPLE_TEMPLE_CONFIG.welcomeNote,
    }),
    [templeConfig]
  );

  const congregationTitle = activeTempleSettings.congregationName;
  const fullTempleAddress = [
    activeTempleSettings.streetAddress,
    activeTempleSettings.cityStateZip,
  ]
    .filter(Boolean)
    .join(', ');

  const templeContactCard = (
    <section
      className="surface-card"
      style={{ marginTop: 28, background: 'var(--bg-surface)' }}
      aria-label="Congregation contact information"
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <div>
          <strong style={{ fontFamily: 'var(--font-serif)', fontSize: 18 }}>
            {activeTempleSettings.congregationName}
          </strong>
          {activeTempleSettings.denomination && (
            <span style={{ color: 'var(--ink-muted)', fontSize: 13, marginLeft: 8 }}>
              · {activeTempleSettings.denomination}
            </span>
          )}
        </div>
        {activeTempleSettings.websiteUrl && (
          <a
            href={activeTempleSettings.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontSize: 13, fontWeight: 600 }}
          >
            <Globe size={13} style={{ verticalAlign: -2, marginRight: 4 }} />
            Visit Congregation Website
          </a>
        )}
      </div>
      {activeTempleSettings.welcomeNote && (
        <p style={{ margin: '8px 0 0', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
          {activeTempleSettings.welcomeNote}
        </p>
      )}
      <div className="student-meta-strip" style={{ marginTop: 10 }}>
        {fullTempleAddress && (
          <span className="meta-item">
            <MapPin size={14} /> {fullTempleAddress}
          </span>
        )}
        {activeTempleSettings.phone && (
          <span className="meta-item">
            <Phone size={14} /> {activeTempleSettings.phone}
          </span>
        )}
        {activeTempleSettings.contactEmail && (
          <span className="meta-item">
            <Mail size={14} /> {activeTempleSettings.contactEmail}
          </span>
        )}
        {activeTempleSettings.coordinatorName && (
          <span className="meta-item">
            <UserCheck size={14} /> {activeTempleSettings.coordinatorName}
            {activeTempleSettings.coordinatorEmail
              ? ` (${activeTempleSettings.coordinatorEmail})`
              : ''}
          </span>
        )}
        {activeTempleSettings.officeHours && (
          <span className="meta-item">
            <Clock size={14} /> {activeTempleSettings.officeHours}
          </span>
        )}
      </div>
    </section>
  );

  const pendingIntakeCount = intakes.filter(
    (i) => i.status === 'submitted' || i.status === 'in_review'
  ).length;

  // Special State 1: First-time Founding Admin Setup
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
              Welcome, <strong>{authUser.displayName || authUser.email}</strong>. Initialize your congregation as founding <strong>Temple Admin</strong> so you can add students, run the intake portal, sync with ShulCloud, and invite rabbis, cantors, parents, and students.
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

  // Special State 2: Standalone Shareable Intake Site (?view=intake)
  if (effectivePortal === 'intake') {
    return (
      <div className="app-shell">
        <header className="topbar">
          <div className="topbar-left">
            <div className="brand-mark">
              <div className="brand-emblem">ד</div>
              <div className="brand-text">
                <span className="brand-title">Dor L’Dor</span>
                <span className="brand-subtitle">{congregationTitle} · Intake Site</span>
              </div>
            </div>
          </div>
          <div className="topbar-right">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => switchPortalMode(canUseAdminPortal ? 'admin' : 'family')}
            >
              <ArrowLeft size={14} /> Back to Portal
            </button>
            {authUser ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => signOutUser()}
              >
                <LogOut size={14} /> Sign Out
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleSignInClick}
              >
                <LogIn size={14} /> Sign in with Google
              </button>
            )}
          </div>
        </header>

        <main className="family-portal-shell" style={{ maxWidth: 920 }}>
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
          {errorMessage && (
            <div className="alert-banner alert-error" role="alert">
              <span>{errorMessage}</span>
            </div>
          )}
          <IntakeSection
            role={actualRole}
            standaloneMode
            congregationName={congregationTitle}
            intakes={intakes}
            onSubmitIntake={handleSubmitIntake}
            onApproveAndOnboard={handleApproveAndOnboardIntake}
            onArchiveIntake={(id) =>
              runGuardedWrite(() => updateIntakeRecord(id, { status: 'archived' }))
            }
            onDeleteIntake={(id) => runGuardedWrite(() => deleteIntakeRecord(id))}
            onExitStandalone={() =>
              switchPortalMode(canUseAdminPortal ? 'admin' : 'family')
            }
          />
          {templeContactCard}
        </main>
      </div>
    );
  }

  // Special State 3: Signed in, waiting for Temple Admin approval (still offers Intake Form!)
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
          <div className="topbar-right">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => switchPortalMode('intake')}
            >
              <ClipboardList size={14} /> Submit B’nai Mitzvah Intake
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => signOutUser()}
            >
              <LogOut size={15} /> Sign Out
            </button>
          </div>
        </header>
        <main
          style={{
            maxWidth: 600,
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
              <strong>{templeConfig.congregationName}</strong>. For family and student privacy, a Temple Administrator must assign your role and link your student record before portal data becomes visible.
            </p>
            <p style={{ color: 'var(--ink-muted)', fontSize: 13.5 }}>
              Are you a parent or family submitting starting B’nai Mitzvah information? You can fill out the intake form right now while waiting for portal approval:
            </p>
            <button
              type="button"
              className="btn btn-primary"
              style={{ marginTop: 8 }}
              onClick={() => switchPortalMode('intake')}
            >
              <ClipboardList size={15} /> Open B’nai Mitzvah Intake Form
            </button>
          </section>
        </main>
      </div>
    );
  }

  // Shared section renderer (used by both Admin View and Student/Parent View)
  function renderActiveSection() {
    if (activeSection === 'cohort' && effectivePortal === 'admin') {
      return (
        <AdminCohortSection
          students={visibleStudents}
          intakes={intakes}
          role={actualRole}
          onSelectStudent={(id, goTo = 'overview') => {
            setSelectedStudentId(id);
            setActiveSection(goTo);
          }}
          onPreviewFamilyView={(id) => {
            setSelectedStudentId(id);
            switchPortalMode('family');
            setActiveSection('overview');
          }}
          onNavigate={setActiveSection}
        />
      );
    }

    if (activeSection === 'intake') {
      return (
        <IntakeSection
          role={actualRole}
          congregationName={congregationTitle}
          intakes={intakes}
          onSubmitIntake={handleSubmitIntake}
          onApproveAndOnboard={handleApproveAndOnboardIntake}
          onArchiveIntake={(id) =>
            runGuardedWrite(() => updateIntakeRecord(id, { status: 'archived' }))
          }
          onDeleteIntake={(id) => runGuardedWrite(() => deleteIntakeRecord(id))}
        />
      );
    }

    if (activeSection === 'settings' && effectivePortal === 'admin') {
      return (
        <TempleSettingsSection
          role={actualRole}
          config={activeTempleSettings}
          onSave={(values) =>
            runGuardedWrite(async () => {
              await updateTempleConfig(values);
              setBannerMessage(
                `Updated congregational settings for ${values.congregationName}.`
              );
            })
          }
        />
      );
    }

    if (activeSection === 'shulcloud' && effectivePortal === 'admin') {
      return (
        <ShulCloudSection
          role={actualRole}
          congregationName={congregationTitle}
          students={visibleStudents}
          allEvents={allCalendarEvents}
          shulCloudConfig={shulCloudConfig}
          onSaveConfig={(cfg) =>
            runGuardedWrite(async () => {
              if (!userProfile) return;
              await saveShulCloudConfig(userProfile.uid, cfg);
            })
          }
          onImportCandidates={handleImportShulCloud}
        />
      );
    }

    if (activeSection === 'people' && effectivePortal === 'admin') {
      return (
        <PeopleSection
          role={actualRole}
          isLive={isLive}
          students={visibleStudents}
          users={adminUsers}
          invites={adminInvites}
          onCreateStudent={(data) =>
            runGuardedWrite(async () => {
              const id = await createStudent({
                ...data,
                intakeSource: 'manual',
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
      );
    }

    if (activeSection === 'calendar') {
      return (
        <CalendarSection
          student={currentStudent}
          events={allCalendarEvents}
          role={effectiveDisplayRole}
          actorUid={actorUid}
          onAddEvent={(scope, data) =>
            runGuardedWrite(() =>
              addCalendarEvent(
                scope === 'student' && currentStudent ? currentStudent.id : null,
                {
                  ...data,
                  createdByUid: actorUid,
                  createdByName: actorName,
                  createdByRole: actualRole,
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
      );
    }

    if (!currentStudent) {
      return (
        <div className="empty-state">
          <h3>No student assigned yet</h3>
          <p>
            {actualRole === 'temple_admin'
              ? 'Use the Intake Portal or ShulCloud Sync to onboard your first B’nai Mitzvah student.'
              : 'Ask a Temple Administrator to link your account to a student profile.'}
          </p>
        </div>
      );
    }

    if (activeSection === 'prayers') {
      return (
        <PrayersSection
          prayers={prayers}
          role={effectiveDisplayRole}
          actorName={actorName}
          onAdd={(data) =>
            runGuardedWrite(() =>
              addPrayerItem(currentStudent.id, {
                ...data,
                createdByUid: actorUid,
                createdByName: actorName,
                createdByRole: actualRole,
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
      );
    }

    if (activeSection === 'torah') {
      return (
        <TorahSection
          student={currentStudent}
          milestones={torahMilestones}
          role={effectiveDisplayRole}
          onAdd={(data) =>
            runGuardedWrite(() =>
              addTorahMilestone(currentStudent.id, {
                ...data,
                createdByUid: actorUid,
                createdByName: actorName,
                createdByRole: actualRole,
              })
            )
          }
          onUpdate={(id, patch) =>
            runGuardedWrite(() =>
              updateTorahMilestone(currentStudent.id, id, patch)
            )
          }
          onDelete={(id) =>
            runGuardedWrite(() => deleteTorahMilestone(currentStudent.id, id))
          }
        />
      );
    }

    if (activeSection === 'tutoring') {
      return (
        <TutoringSection
          sessions={tutoringSessions}
          role={effectiveDisplayRole}
          actorName={actorName}
          onAdd={(data) =>
            runGuardedWrite(() =>
              addTutoringSession(currentStudent.id, {
                ...data,
                createdByUid: actorUid,
                createdByName: actorName,
                createdByRole: actualRole,
              })
            )
          }
          onUpdate={(id, patch) =>
            runGuardedWrite(() =>
              updateTutoringSession(currentStudent.id, id, patch)
            )
          }
          onDelete={(id) =>
            runGuardedWrite(() => deleteTutoringSession(currentStudent.id, id))
          }
        />
      );
    }

    if (activeSection === 'mitzvah') {
      return (
        <MitzvahSection
          entries={mitzvahProjects}
          role={effectiveDisplayRole}
          actorUid={actorUid}
          onAdd={(data) =>
            runGuardedWrite(() =>
              addMitzvahEntry(currentStudent.id, {
                ...data,
                createdByUid: actorUid,
                createdByName: actorName,
                createdByRole: actualRole,
              })
            )
          }
          onUpdate={(id, patch) =>
            runGuardedWrite(() =>
              updateMitzvahEntry(currentStudent.id, id, patch)
            )
          }
          onDelete={(id) =>
            runGuardedWrite(() => deleteMitzvahEntry(currentStudent.id, id))
          }
        />
      );
    }

    if (activeSection === 'notes') {
      return (
        <NotesSection
          notes={notes}
          role={effectiveDisplayRole}
          actorUid={actorUid}
          onAdd={(data) =>
            runGuardedWrite(() =>
              addSharedNote(currentStudent.id, {
                ...data,
                createdByUid: actorUid,
                createdByName: actorName,
                createdByRole: actualRole,
              })
            )
          }
          onDelete={(id) =>
            runGuardedWrite(() => deleteSharedNote(currentStudent.id, id))
          }
        />
      );
    }

    return (
      <OverviewSection
        student={currentStudent}
        role={effectiveDisplayRole}
        prayers={prayers}
        torahMilestones={torahMilestones}
        tutoringSessions={tutoringSessions}
        mitzvahProjects={mitzvahProjects}
        allEvents={allCalendarEvents}
        notes={notes}
        onNavigate={setActiveSection}
      />
    );
  }

  const adminCongregationNav: {
    id: AppSection;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }[] = [
    {
      id: 'cohort',
      label: 'Cohort Dashboard',
      icon: LayoutDashboard,
      count: visibleStudents.length,
    },
    {
      id: 'intake',
      label: 'Intake Portal',
      icon: ClipboardList,
      count: pendingIntakeCount || undefined,
    },
    ...(actualRole === 'temple_admin'
      ? [
          {
            id: 'shulcloud' as AppSection,
            label: 'ShulCloud Sync',
            icon: CloudDownload,
          },
          {
            id: 'settings' as AppSection,
            label: 'Temple Settings',
            icon: Settings,
          },
        ]
      : []),
    { id: 'people', label: 'People & Roles', icon: Users },
  ];

  const studentFileNav: {
    id: AppSection;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }[] = [
    { id: 'overview', label: 'Student Overview', icon: Home },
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
  ];

  const familyNav: {
    id: AppSection;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }[] = [
    { id: 'overview', label: 'My Journey', icon: Home },
    { id: 'prayers', label: 'Prayers', icon: BookOpen, count: prayers.length },
    {
      id: 'torah',
      label: 'Torah & D’var Torah',
      icon: ScrollText,
      count: torahMilestones.length,
    },
    {
      id: 'tutoring',
      label: 'Tutoring & Homework',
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
      label: 'Family Calendar',
      icon: CalendarIcon,
      count: allCalendarEvents.length,
    },
    {
      id: 'notes',
      label: 'Messages & Notes',
      icon: MessageSquareLock,
      count: notes.length,
    },
    { id: 'intake', label: 'Intake Form', icon: ClipboardList },
  ];

  const alertsBlock = (
    <>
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
    </>
  );

  return (
    <div className="app-shell">
      {!authUser && (
        <div className="preview-banner" role="region" aria-label="Interactive role preview">
          <div className="preview-banner-left">
            <span className="preview-label">
              <Eye size={14} /> Interactive Preview — Inspect Role:
            </span>
            <div className="role-switcher-group">
              {PREVIEW_ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`role-switch-btn ${previewRole === r ? 'active' : ''}`}
                  onClick={() => {
                    setPreviewRole(r);
                    if (r === 'parent' || r === 'student') {
                      setPortalMode('family');
                      setActiveSection('overview');
                    } else {
                      setPortalMode('admin');
                      setActiveSection('cohort');
                    }
                  }}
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
          {effectivePortal === 'admin' && (
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileNavOpen((prev) => !prev)}
            >
              {mobileNavOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          )}
          <div className="brand-mark">
            <div className="brand-emblem">ד</div>
            <div className="brand-text">
              <span className="brand-title">Dor L’Dor</span>
              <span className="brand-subtitle">
                {congregationTitle} ·{' '}
                {effectivePortal === 'admin'
                  ? 'Admin & Clergy Portal'
                  : 'Student & Parent Portal'}
              </span>
            </div>
          </div>
        </div>

        {canUseAdminPortal && (
          <div className="portal-switcher" role="tablist" aria-label="Portal View Switcher">
            <button
              type="button"
              id="switch-admin-view"
              className={`portal-switch-btn ${effectivePortal === 'admin' ? 'active' : ''}`}
              onClick={() => switchPortalMode('admin')}
            >
              <Shield size={14} /> Admin View
            </button>
            <button
              type="button"
              id="switch-family-view"
              className={`portal-switch-btn ${effectivePortal === 'family' ? 'active' : ''}`}
              onClick={() => switchPortalMode('family')}
            >
              <Home size={14} /> Student / Parent View
            </button>
            <button
              type="button"
              id="switch-intake-view"
              className="portal-switch-btn"
              onClick={() => switchPortalMode('intake')}
            >
              <ClipboardList size={14} /> Intake Site
            </button>
          </div>
        )}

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
              <strong>{ROLE_META[actualRole].shortLabel}</strong>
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
              <LogIn size={14} /> Sign in
            </button>
          )}
        </div>
      </header>

      {effectivePortal === 'family' ? (
        <main className="family-portal-shell">
          {canUseAdminPortal && (
            <div className="family-preview-strip">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <strong>Previewing Student / Parent Portal</strong>
                <span style={{ color: 'var(--ink-secondary)' }}>as:</span>
                <button
                  type="button"
                  className={`filter-chip ${familyPreviewRole === 'parent' ? 'active' : ''}`}
                  onClick={() => setFamilyPreviewRole('parent')}
                >
                  Parent View
                </button>
                <button
                  type="button"
                  className={`filter-chip ${familyPreviewRole === 'student' ? 'active' : ''}`}
                  onClick={() => setFamilyPreviewRole('student')}
                >
                  Student View
                </button>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => switchPortalMode('admin')}
              >
                <ArrowLeft size={14} /> Return to Admin View
              </button>
            </div>
          )}

          <nav className="family-nav-bar" aria-label="Student and Parent Portal Navigation">
            {familyNav.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`family-nav-tab ${activeSection === item.id ? 'active' : ''}`}
                  onClick={() => setActiveSection(item.id)}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                  {typeof item.count === 'number' && (
                    <span className="nav-count">{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>

          {alertsBlock}
          {renderActiveSection()}
          {templeContactCard}
        </main>
      ) : (
        <div className="workspace-body">
          <aside className={`sidebar ${mobileNavOpen ? 'mobile-open' : ''}`}>
            <nav className="nav-list" aria-label="Admin and Clergy navigation">
              <div className="nav-section-label">Congregation Admin</div>
              {adminCongregationNav.map((item) => {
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

              <div className="nav-section-label" style={{ marginTop: 8 }}>
                Student Prep File
              </div>
              {studentFileNav.map((item) => {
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
                <span>{ROLE_META[actualRole].label} Access</span>
              </div>
              <p className="sidebar-role-desc">
                {ROLE_META[actualRole].studentScope}
              </p>
              <div className="tier-chips-wrap">
                {getVisibleLevels(actualRole).map((lvl) => (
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
            {alertsBlock}
            {renderActiveSection()}
          </main>
        </div>
      )}
    </div>
  );
}
