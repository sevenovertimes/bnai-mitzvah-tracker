import { useMemo, useState, type FormEvent } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Copy,
  Edit3,
  ExternalLink,
  ScrollText,
  Sparkles,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  lookupCeremonyInfo,
  translateGregorianToHebrew,
} from '../lib/jewishCalendar';
import type {
  ActiveRole,
  HebrewReadingLevel,
  IntakeSubmission,
  ServiceType,
} from '../types/models';

export interface IntakeFormPayload {
  studentFullName: string;
  studentHebrewName: string;
  studentPronouns: string;
  studentDob: string;
  studentEmail: string;
  schoolGrade: string;
  ceremonyDate: string;
  hebrewDate: string;
  serviceType: ServiceType;
  parasha: string;
  haftarah: string;
  preferredRabbi: string;
  preferredCantor: string;
  parent1Name: string;
  parent1Email: string;
  parent2Name: string;
  parent2Email: string;
  primaryPhone: string;
  hebrewReadingLevel: HebrewReadingLevel;
  learningNotes: string;
  mitzvahIdeas: string;
  familyLogistics: string;
  shulcloudAccountId: string;
  shulcloudPersonId: string;
}

interface IntakeSectionProps {
  role: ActiveRole;
  standaloneMode?: boolean;
  congregationName: string;
  intakes: IntakeSubmission[];
  onSubmitIntake: (
    payload: IntakeFormPayload,
    onboardImmediately: boolean
  ) => Promise<void>;
  onApproveAndOnboard: (intake: IntakeSubmission) => Promise<void>;
  onArchiveIntake: (intakeId: string) => Promise<void>;
  onDeleteIntake: (intakeId: string) => Promise<void>;
  onExitStandalone?: () => void;
}

const SERVICE_TYPES: ServiceType[] = [
  'Shabbat Morning',
  'Shabbat Mincha',
  'Havdalah',
  'Monday/Thursday Morning',
  'Rosh Chodesh',
];

const READING_LEVELS: { value: HebrewReadingLevel; label: string }[] = [
  { value: 'beginner', label: 'Beginner — Building letter/vowel fluency' },
  { value: 'developing', label: 'Developing — Reads prayers with practice' },
  { value: 'proficient', label: 'Proficient — Comfortable decoding Hebrew' },
  { value: 'fluent', label: 'Fluent — Day school / strong Hebrew reader' },
];

export function IntakeSection({
  role,
  standaloneMode = false,
  congregationName,
  intakes,
  onSubmitIntake,
  onApproveAndOnboard,
  onArchiveIntake,
  onDeleteIntake,
  onExitStandalone,
}: IntakeSectionProps) {
  const isAdmin = role === 'temple_admin';
  const isStaff = isAdmin || role === 'rabbi' || role === 'cantor';

  const [tab, setTab] = useState<'form' | 'queue'>(
    !standaloneMode && isStaff && intakes.some((i) => i.status === 'submitted')
      ? 'queue'
      : 'form'
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Student fields
  const [studentFullName, setStudentFullName] = useState('');
  const [studentHebrewName, setStudentHebrewName] = useState('');
  const [studentPronouns, setStudentPronouns] = useState('');
  const [studentDob, setStudentDob] = useState('');
  const [dobAfterSunset, setDobAfterSunset] = useState(false);
  const [studentEmail, setStudentEmail] = useState('');
  const [schoolGrade, setSchoolGrade] = useState('6th Grade');

  // Ceremony Date & Auto-Calculated Calendar fields
  const [ceremonyDate, setCeremonyDate] = useState('2027-06-19');
  const [serviceType, setServiceType] = useState<ServiceType>('Shabbat Morning');
  const [inIsrael, setInIsrael] = useState(false);
  const [afterSunset, setAfterSunset] = useState(false);
  const [showAliyot, setShowAliyot] = useState(false);
  const [customOverrideOpen, setCustomOverrideOpen] = useState(false);
  const [customHebrewDate, setCustomHebrewDate] = useState('');
  const [customParasha, setCustomParasha] = useState('');
  const [customHaftarah, setCustomHaftarah] = useState('');

  // Clergy & Family fields
  const [preferredRabbi, setPreferredRabbi] = useState('');
  const [preferredCantor, setPreferredCantor] = useState('');
  const [parent1Name, setParent1Name] = useState('');
  const [parent1Email, setParent1Email] = useState('');
  const [parent2Name, setParent2Name] = useState('');
  const [parent2Email, setParent2Email] = useState('');
  const [primaryPhone, setPrimaryPhone] = useState('');
  const [hebrewReadingLevel, setHebrewReadingLevel] =
    useState<HebrewReadingLevel>('developing');
  const [learningNotes, setLearningNotes] = useState('');
  const [mitzvahIdeas, setMitzvahIdeas] = useState('');
  const [familyLogistics, setFamilyLogistics] = useState('');
  const [shulcloudAccountId, setShulcloudAccountId] = useState('');
  const [shulcloudPersonId, setShulcloudPersonId] = useState('');
  const [onboardNow, setOnboardNow] = useState(isAdmin);

  // Live automatic Hebrew date & Torah/Haftarah calculation
  const autoCeremony = useMemo(
    () =>
      lookupCeremonyInfo(ceremonyDate, serviceType, {
        afterSunset,
        inIsrael,
      }),
    [ceremonyDate, serviceType, afterSunset, inIsrael]
  );

  const dobHebrew = useMemo(
    () =>
      studentDob ? translateGregorianToHebrew(studentDob, dobAfterSunset) : null,
    [studentDob, dobAfterSunset]
  );

  const effectiveHebrewDate =
    (customOverrideOpen && customHebrewDate.trim()) ||
    autoCeremony?.hebrewDateEn ||
    '';
  const effectiveParasha =
    (customOverrideOpen && customParasha.trim()) ||
    autoCeremony?.parashaEn ||
    '';
  const effectiveHaftarah =
    (customOverrideOpen && customHaftarah.trim()) ||
    autoCeremony?.haftarah ||
    '';

  const shareableIntakeUrl = (() => {
    const u = new URL(window.location.href);
    u.searchParams.set('view', 'intake');
    return u.toString();
  })();

  function handleCopyShareLink() {
    navigator.clipboard?.writeText(shareableIntakeUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (
      !studentFullName.trim() ||
      !ceremonyDate ||
      !effectiveParasha.trim() ||
      !parent1Name.trim() ||
      !parent1Email.trim()
    ) {
      return;
    }
    setBusy(true);
    setSubmittedNotice(null);
    try {
      await onSubmitIntake(
        {
          studentFullName: studentFullName.trim(),
          studentHebrewName: studentHebrewName.trim(),
          studentPronouns: studentPronouns.trim(),
          studentDob,
          studentEmail: studentEmail.trim().toLowerCase(),
          schoolGrade: schoolGrade.trim(),
          ceremonyDate,
          hebrewDate: effectiveHebrewDate.trim(),
          serviceType,
          parasha: effectiveParasha.trim(),
          haftarah: effectiveHaftarah.trim(),
          preferredRabbi: preferredRabbi.trim(),
          preferredCantor: preferredCantor.trim(),
          parent1Name: parent1Name.trim(),
          parent1Email: parent1Email.trim().toLowerCase(),
          parent2Name: parent2Name.trim(),
          parent2Email: parent2Email.trim().toLowerCase(),
          primaryPhone: primaryPhone.trim(),
          hebrewReadingLevel,
          learningNotes: learningNotes.trim(),
          mitzvahIdeas: mitzvahIdeas.trim(),
          familyLogistics: familyLogistics.trim(),
          shulcloudAccountId: shulcloudAccountId.trim(),
          shulcloudPersonId: shulcloudPersonId.trim(),
        },
        isAdmin && onboardNow
      );

      setSubmittedNotice(
        isAdmin && onboardNow
          ? `${studentFullName.trim()} has been onboarded (${effectiveParasha}, ${effectiveHebrewDate}) with starter prayers, Torah/Haftarah milestones, ceremony calendar event, and family invitations.`
          : `Intake submitted for ${studentFullName.trim()} (${effectiveParasha}, ${effectiveHebrewDate}). Temple administrators can now review and launch their workspace.`
      );

      setStudentFullName('');
      setStudentHebrewName('');
      setStudentEmail('');
      setStudentDob('');
      setCustomOverrideOpen(false);
      setCustomHebrewDate('');
      setCustomParasha('');
      setCustomHaftarah('');
      setParent1Name('');
      setParent1Email('');
      setParent2Name('');
      setParent2Email('');
      setPrimaryPhone('');
      setLearningNotes('');
      setMitzvahIdeas('');
      setFamilyLogistics('');
      setShulcloudAccountId('');
      setShulcloudPersonId('');
    } finally {
      setBusy(false);
    }
  }

  const pendingCount = intakes.filter(
    (i) => i.status === 'submitted' || i.status === 'in_review'
  ).length;

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">
            {standaloneMode
              ? `${congregationName} — B’nai Mitzvah Intake`
              : 'B’nai Mitzvah Starting Intake'}
          </h1>
          <p className="page-subtitle">
            Enter the student’s info and ceremony date—Hebrew date, Torah portion, and Haftarah are calculated automatically.
          </p>
        </div>
        <div className="page-actions">
          {standaloneMode && onExitStandalone && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onExitStandalone}
            >
              Open Full Portal
            </button>
          )}
          {!standaloneMode && (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleCopyShareLink}
              >
                <Copy size={14} />
                {copiedLink ? 'Intake Link Copied!' : 'Copy Shareable Intake URL'}
              </button>
              <a
                href={shareableIntakeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost btn-sm"
              >
                <ExternalLink size={14} /> Open Standalone Intake
              </a>
            </>
          )}
        </div>
      </header>

      {!standaloneMode && (
        <div className="filter-bar">
          <button
            type="button"
            className={`filter-chip ${tab === 'form' ? 'active' : ''}`}
            onClick={() => setTab('form')}
          >
            New Intake Form
          </button>
          <button
            type="button"
            className={`filter-chip ${tab === 'queue' ? 'active' : ''}`}
            onClick={() => setTab('queue')}
          >
            {isStaff ? 'Submitted Intakes' : 'My Submissions'} ({intakes.length}
            {pendingCount > 0 ? ` · ${pendingCount} pending` : ''})
          </button>
        </div>
      )}

      {submittedNotice && (
        <div className="alert-banner alert-info" role="status">
          <span>
            <CheckCircle2 size={15} style={{ verticalAlign: -2, marginRight: 6 }} />
            {submittedNotice}
          </span>
        </div>
      )}

      {(tab === 'form' || standaloneMode) && (
        <section className="surface-card">
          <form className="form-grid" onSubmit={handleFormSubmit}>
            <div>
              <h2 className="card-title" style={{ marginBottom: 4 }}>
                1. Student Information
              </h2>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-muted)' }}>
                Used to initialize the student’s preparation portal and Hebrew calendar milestones.
              </p>
            </div>

            <div className="form-row-2">
              <div className="field">
                <label htmlFor="in-stu-name">Student Full Name *</label>
                <input
                  id="in-stu-name"
                  required
                  maxLength={120}
                  placeholder="e.g., Eli Rosenberg"
                  value={studentFullName}
                  onChange={(e) => setStudentFullName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="in-stu-hebrew">Hebrew Name</label>
                <input
                  id="in-stu-hebrew"
                  className="hebrew-text"
                  maxLength={120}
                  placeholder="אלי בן שמואל ומרים"
                  value={studentHebrewName}
                  onChange={(e) => setStudentHebrewName(e.target.value)}
                />
              </div>
            </div>

            <div className="form-row-3">
              <div className="field">
                <label htmlFor="in-stu-email">Student Google Email (for Student Portal)</label>
                <input
                  id="in-stu-email"
                  type="email"
                  maxLength={200}
                  placeholder="student@example.com"
                  value={studentEmail}
                  onChange={(e) => setStudentEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="in-stu-dob">Date of Birth (Gregorian)</label>
                <input
                  id="in-stu-dob"
                  type="date"
                  value={studentDob}
                  onChange={(e) => setStudentDob(e.target.value)}
                />
                {dobHebrew && (
                  <div
                    style={{
                      fontSize: 12,
                      color: 'var(--brand-primary)',
                      marginTop: 3,
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <span>
                      Hebrew Birthday: <strong>{dobHebrew.hebrewDateEn}</strong> (
                      <span className="hebrew-text">{dobHebrew.hebrewDateHe}</span>)
                    </span>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontWeight: 500,
                        color: 'var(--ink-muted)',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={dobAfterSunset}
                        onChange={(e) => setDobAfterSunset(e.target.checked)}
                      />
                      Born after sunset
                    </label>
                  </div>
                )}
              </div>
              <div className="field">
                <label htmlFor="in-stu-grade">School Grade & Pronouns</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    id="in-stu-grade"
                    maxLength={60}
                    placeholder="6th Grade"
                    value={schoolGrade}
                    onChange={(e) => setSchoolGrade(e.target.value)}
                  />
                  <input
                    aria-label="Preferred pronouns"
                    maxLength={40}
                    placeholder="Pronouns"
                    value={studentPronouns}
                    onChange={(e) => setStudentPronouns(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <hr className="form-divider" />

            <div>
              <h2 className="card-title" style={{ marginBottom: 4 }}>
                2. B’nai Mitzvah Date & Auto-Calculated Torah Portion
              </h2>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-muted)' }}>
                Pick the ceremony date and service slot—Hebrew date, Parasha, Haftarah, and Aliyot populate automatically.
              </p>
            </div>

            <div className="form-row-2">
              <div className="field">
                <label htmlFor="in-date">B’nai Mitzvah Date (Gregorian) *</label>
                <input
                  id="in-date"
                  type="date"
                  required
                  value={ceremonyDate}
                  onChange={(e) => {
                    setCeremonyDate(e.target.value);
                    setCustomHebrewDate('');
                    setCustomParasha('');
                    setCustomHaftarah('');
                  }}
                />
              </div>
              <div className="field">
                <label htmlFor="in-service">Service Type *</label>
                <select
                  id="in-service"
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value as ServiceType)}
                >
                  {SERVICE_TYPES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {autoCeremony && (
              <div className="leyning-card" aria-live="polite">
                <div className="leyning-card-top">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="badge tier-family">
                      <ScrollText size={12} /> Auto-Calculated from Calendar
                    </span>
                    <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                      {autoCeremony.dayOfWeek} · {inIsrael ? 'Israel' : 'Diaspora'} Schedule
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontSize: 12.5 }}>
                    <label className="checkbox-row" style={{ fontSize: 12.5 }}>
                      <input
                        type="checkbox"
                        checked={afterSunset}
                        onChange={(e) => setAfterSunset(e.target.checked)}
                      />
                      <span>After sundown</span>
                    </label>
                    <label className="checkbox-row" style={{ fontSize: 12.5 }}>
                      <input
                        type="checkbox"
                        checked={inIsrael}
                        onChange={(e) => setInIsrael(e.target.checked)}
                      />
                      <span>Israel schedule</span>
                    </label>
                  </div>
                </div>

                <div className="leyning-grid">
                  <div className="leyning-stat">
                    <div className="leyning-stat-label">Hebrew Date</div>
                    <div className="leyning-stat-value">{effectiveHebrewDate}</div>
                    <div className="leyning-stat-sub hebrew-text">
                      {autoCeremony.hebrewDateHe}
                    </div>
                  </div>
                  <div className="leyning-stat">
                    <div className="leyning-stat-label">Torah Portion (Parasha)</div>
                    <div className="leyning-stat-value">
                      {effectiveParasha}
                      {autoCeremony.parashaHe && (
                        <span
                          className="hebrew-text"
                          style={{ marginLeft: 8, color: 'var(--gold)', fontSize: 15 }}
                        >
                          {autoCeremony.parashaHe}
                        </span>
                      )}
                    </div>
                    {autoCeremony.torahSummary && (
                      <div className="leyning-stat-sub">{autoCeremony.torahSummary}</div>
                    )}
                  </div>
                  <div className="leyning-stat">
                    <div className="leyning-stat-label">Haftarah & Maftir</div>
                    <div className="leyning-stat-value">
                      {effectiveHaftarah || 'No Haftarah for this service'}
                    </div>
                    {autoCeremony.maftirVerses && (
                      <div className="leyning-stat-sub">
                        Maftir: {autoCeremony.maftirVerses}
                      </div>
                    )}
                  </div>
                </div>

                {autoCeremony.specialNote && (
                  <div
                    style={{
                      marginTop: 10,
                      fontSize: 12.5,
                      color: 'var(--brand-primary)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <span>
                      <Calendar size={13} style={{ verticalAlign: -2, marginRight: 5 }} />
                      {autoCeremony.specialNote}
                    </span>
                    {!autoCeremony.isShabbat &&
                      (serviceType === 'Shabbat Morning' ||
                        serviceType === 'Shabbat Mincha' ||
                        serviceType === 'Havdalah') && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            setCeremonyDate(autoCeremony.nearestShabbatIso)
                          }
                        >
                          Snap Date to Shabbat ({autoCeremony.nearestShabbatIso})
                        </button>
                      )}
                  </div>
                )}

                <div
                  style={{
                    marginTop: 10,
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 10,
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  {autoCeremony.aliyot.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setShowAliyot((prev) => !prev)}
                    >
                      {showAliyot ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      {showAliyot
                        ? 'Hide Aliyot Breakdown'
                        : `View All ${autoCeremony.aliyot.length} Aliyot & Maftir Verses`}
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      if (!customOverrideOpen) {
                        setCustomHebrewDate(effectiveHebrewDate);
                        setCustomParasha(effectiveParasha);
                        setCustomHaftarah(effectiveHaftarah);
                      }
                      setCustomOverrideOpen((prev) => !prev);
                    }}
                  >
                    <Edit3 size={13} />
                    {customOverrideOpen
                      ? 'Use Auto-Calculated Values'
                      : 'Override Portion Manually'}
                  </button>
                </div>

                {showAliyot && autoCeremony.aliyot.length > 0 && (
                  <div className="aliyot-list">
                    {autoCeremony.aliyot.map((al) => (
                      <div key={al.key} className="aliyah-row">
                        <strong>{al.label}</strong>
                        <span style={{ color: 'var(--ink-secondary)' }}>
                          {al.verses}
                          {al.verseCount ? ` (${al.verseCount}v)` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {customOverrideOpen && (
                  <div className="form-row-3" style={{ marginTop: 12 }}>
                    <div className="field">
                      <label htmlFor="in-hdate-override">Hebrew Date Override</label>
                      <input
                        id="in-hdate-override"
                        maxLength={80}
                        value={customHebrewDate}
                        onChange={(e) => setCustomHebrewDate(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="in-parasha-override">Torah Portion Override</label>
                      <input
                        id="in-parasha-override"
                        maxLength={120}
                        value={customParasha}
                        onChange={(e) => setCustomParasha(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="in-haftarah-override">Haftarah Override</label>
                      <input
                        id="in-haftarah-override"
                        maxLength={120}
                        value={customHaftarah}
                        onChange={(e) => setCustomHaftarah(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="form-row-2">
              <div className="field">
                <label htmlFor="in-rabbi">Assigned / Preferred Rabbi</label>
                <input
                  id="in-rabbi"
                  maxLength={120}
                  placeholder="e.g., Rabbi Miriam Levy"
                  value={preferredRabbi}
                  onChange={(e) => setPreferredRabbi(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="in-cantor">Assigned / Preferred Cantor or Tutor</label>
                <input
                  id="in-cantor"
                  maxLength={120}
                  placeholder="e.g., Cantor Daniel Rosen"
                  value={preferredCantor}
                  onChange={(e) => setPreferredCantor(e.target.value)}
                />
              </div>
            </div>

            <hr className="form-divider" />

            <div>
              <h2 className="card-title" style={{ marginBottom: 4 }}>
                3. Parents / Guardians & ShulCloud Record
              </h2>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-muted)' }}>
                Parent Google emails automatically receive Parent Portal invitations upon onboarding.
              </p>
            </div>

            <div className="form-row-2">
              <div className="field">
                <label htmlFor="in-p1-name">Parent / Guardian 1 Name *</label>
                <input
                  id="in-p1-name"
                  required
                  maxLength={120}
                  placeholder="e.g., Miriam Rosenberg"
                  value={parent1Name}
                  onChange={(e) => setParent1Name(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="in-p1-email">Parent / Guardian 1 Google Email *</label>
                <input
                  id="in-p1-email"
                  type="email"
                  required
                  maxLength={200}
                  placeholder="miriam@example.com"
                  value={parent1Email}
                  onChange={(e) => setParent1Email(e.target.value)}
                />
              </div>
            </div>

            <div className="form-row-3">
              <div className="field">
                <label htmlFor="in-p2-name">Parent / Guardian 2 Name</label>
                <input
                  id="in-p2-name"
                  maxLength={120}
                  placeholder="e.g., Sam Rosenberg"
                  value={parent2Name}
                  onChange={(e) => setParent2Name(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="in-p2-email">Parent / Guardian 2 Google Email</label>
                <input
                  id="in-p2-email"
                  type="email"
                  maxLength={200}
                  placeholder="sam@example.com"
                  value={parent2Email}
                  onChange={(e) => setParent2Email(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="in-phone">Primary Family Phone</label>
                <input
                  id="in-phone"
                  type="tel"
                  maxLength={40}
                  placeholder="(555) 234-5678"
                  value={primaryPhone}
                  onChange={(e) => setPrimaryPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="form-row-2">
              <div className="field">
                <label htmlFor="in-sc-acct">ShulCloud Account ID (optional)</label>
                <input
                  id="in-sc-acct"
                  maxLength={64}
                  placeholder="e.g., SC-1042"
                  value={shulcloudAccountId}
                  onChange={(e) => setShulcloudAccountId(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="in-sc-person">ShulCloud Person ID (optional)</label>
                <input
                  id="in-sc-person"
                  maxLength={64}
                  placeholder="e.g., SC-P-4412"
                  value={shulcloudPersonId}
                  onChange={(e) => setShulcloudPersonId(e.target.value)}
                />
              </div>
            </div>

            <hr className="form-divider" />

            <div>
              <h2 className="card-title" style={{ marginBottom: 4 }}>
                4. Learning Profile, Mitzvah Ideas & Ceremony Notes
              </h2>
            </div>

            <div className="field">
              <label htmlFor="in-hebrew-lvl">Current Hebrew Reading Level *</label>
              <select
                id="in-hebrew-lvl"
                value={hebrewReadingLevel}
                onChange={(e) =>
                  setHebrewReadingLevel(e.target.value as HebrewReadingLevel)
                }
              >
                {READING_LEVELS.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-row-2">
              <div className="field">
                <label htmlFor="in-learning">Learning Style / Accommodations</label>
                <textarea
                  id="in-learning"
                  rows={3}
                  maxLength={1500}
                  placeholder="Audio recordings helpful, dyslexia support, preferred tutoring days, etc."
                  value={learningNotes}
                  onChange={(e) => setLearningNotes(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="in-mitzvah">Early Mitzvah Project Interests</label>
                <textarea
                  id="in-mitzvah"
                  rows={3}
                  maxLength={1500}
                  placeholder="Animal rescue, food pantry, senior visits, environmental cleanup..."
                  value={mitzvahIdeas}
                  onChange={(e) => setMitzvahIdeas(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="in-logistics">
                Family & Sanctuary Logistics (Accessibility, Interfaith Honors, Kiddush)
              </label>
              <textarea
                id="in-logistics"
                rows={2}
                maxLength={1500}
                placeholder="Bimah ramp needs, out-of-town family, sibling coordination, dietary notes..."
                value={familyLogistics}
                onChange={(e) => setFamilyLogistics(e.target.value)}
              />
            </div>

            {isAdmin && (
              <div
                style={{
                  background: 'var(--brand-soft)',
                  border: '1px solid var(--brand-soft-border)',
                  borderRadius: 8,
                  padding: '12px 14px',
                }}
              >
                <label className="checkbox-row" style={{ fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={onboardNow}
                    onChange={(e) => setOnboardNow(e.target.checked)}
                  />
                  <span>
                    Immediately onboard as an active student (creates student workspace, starter prayers, real Maftir/Haftarah/Torah milestones, ceremony calendar event, and family invitations)
                  </span>
                </label>
              </div>
            )}

            <div className="form-actions">
              <button
                type="submit"
                id="btn-submit-intake"
                className="btn btn-primary"
                disabled={busy}
              >
                <Sparkles size={16} />
                {busy
                  ? 'Saving…'
                  : isAdmin && onboardNow
                  ? 'Onboard Student Now'
                  : 'Submit Intake Form'}
              </button>
            </div>
          </form>
        </section>
      )}

      {!standaloneMode && tab === 'queue' && (
        <div className="stack-list">
          {intakes.length === 0 ? (
            <div className="empty-state">
              <h3>No intake submissions yet</h3>
              <p>
                Share the intake URL with incoming families or fill out the New Intake Form tab directly.
              </p>
            </div>
          ) : (
            intakes.map((item) => (
              <article key={item.id} className="item-card">
                <div className="item-top">
                  <div className="item-title-block">
                    <div className="item-title-line">
                      <h2 className="item-title">{item.studentFullName}</h2>
                      {item.studentHebrewName && (
                        <span className="item-hebrew hebrew-text">
                          {item.studentHebrewName}
                        </span>
                      )}
                      {item.shulcloudAccountId && (
                        <span className="badge tier-family">
                          ShulCloud {item.shulcloudAccountId}
                        </span>
                      )}
                    </div>
                    <div className="item-meta">
                      <strong>{item.ceremonyDate}</strong>
                      {item.hebrewDate && <span>({item.hebrewDate})</span>}
                      <span>· {item.serviceType}</span>
                      <span>· {item.parasha}</span>
                      {item.haftarah && <span>· Haftarah: {item.haftarah}</span>}
                    </div>
                  </div>
                  <span
                    className={`status-pill status-${
                      item.status === 'converted'
                        ? 'approved'
                        : item.status === 'archived'
                        ? 'cancelled'
                        : 'submitted'
                    }`}
                  >
                    {item.status === 'converted'
                      ? 'Onboarded'
                      : item.status === 'archived'
                      ? 'Archived'
                      : 'Pending Review'}
                  </span>
                </div>

                <div className="item-meta" style={{ marginTop: 10 }}>
                  <span>
                    Parents: <strong>{item.parent1Name}</strong> ({item.parent1Email})
                    {item.parent2Name ? ` & ${item.parent2Name}` : ''}
                    {item.parent2Email ? ` (${item.parent2Email})` : ''}
                  </span>
                  {item.studentEmail && <span>· Student: {item.studentEmail}</span>}
                </div>

                {(item.learningNotes || item.mitzvahIdeas || item.familyLogistics) && (
                  <div className="dvar-box" style={{ marginTop: 12 }}>
                    {item.learningNotes && (
                      <p className="item-body" style={{ marginTop: 0 }}>
                        <strong>Learning Notes:</strong> {item.learningNotes}
                      </p>
                    )}
                    {item.mitzvahIdeas && (
                      <p className="item-body" style={{ marginTop: 6 }}>
                        <strong>Mitzvah Ideas:</strong> {item.mitzvahIdeas}
                      </p>
                    )}
                    {item.familyLogistics && (
                      <p className="item-body" style={{ marginTop: 6 }}>
                        <strong>Family & Sanctuary Logistics:</strong>{' '}
                        {item.familyLogistics}
                      </p>
                    )}
                  </div>
                )}

                {isAdmin && (
                  <div className="item-controls">
                    <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                      Submitted by {item.submittedByName} on {item.createdAt.slice(0, 10)}
                    </span>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {item.status !== 'converted' && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await onApproveAndOnboard(item);
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          <UserPlus size={14} /> Approve & Onboard Student
                        </button>
                      )}
                      {item.status === 'submitted' && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onArchiveIntake(item.id)}
                        >
                          <ClipboardCheck size={14} /> Archive
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        onClick={() => onDeleteIntake(item.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
}
