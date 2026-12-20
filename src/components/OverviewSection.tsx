import {
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  HeartHandshake,
  Lock,
  ScrollText,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { ACCESS_LEVEL_META, ROLE_META } from '../lib/permissions';
import type {
  ActiveRole,
  AppSection,
  CalendarEvent,
  MitzvahEntry,
  PrayerItem,
  SharedNote,
  Student,
  TorahMilestone,
  TutoringSession,
} from '../types/models';

interface OverviewSectionProps {
  student: Student;
  role: ActiveRole;
  prayers: PrayerItem[];
  torahMilestones: TorahMilestone[];
  tutoringSessions: TutoringSession[];
  mitzvahProjects: MitzvahEntry[];
  allEvents: CalendarEvent[];
  notes: SharedNote[];
  onNavigate: (section: AppSection) => void;
}

function daysUntil(dateStr: string): number {
  const target = new Date(`${dateStr}T10:00:00`);
  const now = new Date();
  const diff = target.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

function formatReadableDate(dateStr: string): string {
  const dt = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function OverviewSection({
  student,
  role,
  prayers,
  torahMilestones,
  tutoringSessions,
  mitzvahProjects,
  allEvents,
  notes,
  onNavigate,
}: OverviewSectionProps) {
  const daysLeft = daysUntil(student.ceremonyDate);
  const readyPrayers = prayers.filter(
    (p) => p.status === 'mastered' || p.status === 'ready' || p.clergyApproved
  ).length;
  const prayerPct = prayers.length
    ? Math.round((readyPrayers / prayers.length) * 100)
    : 0;

  const readyTorah = torahMilestones.filter(
    (m) => m.status === 'approved' || m.status === 'ready' || m.clergyApproved
  ).length;
  const torahPct = torahMilestones.length
    ? Math.round((readyTorah / torahMilestones.length) * 100)
    : 0;

  const completedSessions = tutoringSessions.filter(
    (s) => s.attendance === 'completed'
  ).length;
  const upcomingSessions = tutoringSessions.filter(
    (s) => s.attendance === 'scheduled'
  ).length;

  const totalMitzvahHours = mitzvahProjects.reduce(
    (sum, item) => sum + (Number(item.hoursLogged) || 0),
    0
  );
  const proposalTarget =
    mitzvahProjects.find((m) => m.targetHours && m.targetHours > 0)
      ?.targetHours || 18;
  const mitzvahPct = Math.min(
    100,
    Math.round((totalMitzvahHours / proposalTarget) * 100)
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const upcomingEvents = allEvents
    .filter((ev) => ev.eventDate >= todayIso)
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate))
    .slice(0, 5);

  const recentNotes = notes.slice(0, 4);
  const roleInfo = ROLE_META[role];

  return (
    <div>
      <section className="student-hero" aria-label="Student preparation summary">
        <div>
          <div className="student-name-row">
            <h1>{student.fullName}</h1>
            {student.hebrewName && (
              <span className="student-hebrew-name hebrew-text">
                {student.hebrewName}
              </span>
            )}
          </div>
          <div className="student-meta-strip">
            <span className="meta-item">
              <ScrollText size={15} />
              <strong>{student.parasha}</strong>
              {student.haftarah ? ` · Haftarah: ${student.haftarah}` : ''}
            </span>
            <span className="meta-item">
              <CalendarIcon size={15} />
              {student.serviceType}
              {student.hebrewDate ? ` (${student.hebrewDate})` : ''}
            </span>
            {student.assignedRabbiName && (
              <span className="meta-item">
                <UserCheck size={15} />
                {student.assignedRabbiName}
              </span>
            )}
            {student.assignedCantorName && (
              <span className="meta-item">
                <Sparkles size={15} />
                {student.assignedCantorName}
              </span>
            )}
          </div>
        </div>

        <div className="countdown-box">
          <div className="countdown-num">{daysLeft}</div>
          <div className="countdown-label">Days to Ceremony</div>
          <div className="countdown-date">
            {formatReadableDate(student.ceremonyDate)}
          </div>
        </div>
      </section>

      <section className="metrics-grid" aria-label="Preparation milestones">
        <div
          className="metric-tile"
          style={{ cursor: 'pointer' }}
          onClick={() => onNavigate('prayers')}
        >
          <div className="metric-label">Prayers & Blessings</div>
          <div className="metric-value">
            {readyPrayers}/{prayers.length}
          </div>
          <div className="metric-sub">{prayerPct}% ready or mastered</div>
          <div className="progress-track">
            <div className="progress-fill sage" style={{ width: `${prayerPct}%` }} />
          </div>
        </div>

        <div
          className="metric-tile"
          style={{ cursor: 'pointer' }}
          onClick={() => onNavigate('torah')}
        >
          <div className="metric-label">Torah & D’var Torah</div>
          <div className="metric-value">
            {readyTorah}/{torahMilestones.length}
          </div>
          <div className="metric-sub">{torahPct}% sections ready</div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${torahPct}%` }} />
          </div>
        </div>

        <div
          className="metric-tile"
          style={{ cursor: 'pointer' }}
          onClick={() => onNavigate('tutoring')}
        >
          <div className="metric-label">Tutoring Sessions</div>
          <div className="metric-value">{completedSessions}</div>
          <div className="metric-sub">
            completed · {upcomingSessions} scheduled
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${
                  completedSessions + upcomingSessions
                    ? Math.round(
                        (completedSessions / (completedSessions + upcomingSessions)) *
                          100
                      )
                    : 0
                }%`,
              }}
            />
          </div>
        </div>

        <div
          className="metric-tile"
          style={{ cursor: 'pointer' }}
          onClick={() => onNavigate('mitzvah')}
        >
          <div className="metric-label">Mitzvah Project</div>
          <div className="metric-value">
            {totalMitzvahHours} / {proposalTarget}h
          </div>
          <div className="metric-sub">{mitzvahPct}% of service hour goal</div>
          <div className="progress-track">
            <div className="progress-fill gold" style={{ width: `${mitzvahPct}%` }} />
          </div>
        </div>
      </section>

      <div className="two-col-grid">
        <section className="surface-card">
          <div className="card-header">
            <h2 className="card-title">Upcoming Schedule</h2>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNavigate('calendar')}
            >
              Open Calendar
            </button>
          </div>
          {upcomingEvents.length === 0 ? (
            <div className="empty-state">
              <h3>No upcoming events</h3>
              <p>Add rehearsals, tutoring sessions, or deadlines on the calendar.</p>
            </div>
          ) : (
            <div className="stack-list">
              {upcomingEvents.map((ev) => {
                const tier = ACCESS_LEVEL_META[ev.accessLevel];
                return (
                  <div key={ev.id} className="item-card">
                    <div className="item-top">
                      <div className="item-title-block">
                        <div className="item-title" style={{ fontSize: 16 }}>
                          {ev.title}
                        </div>
                        <div className="item-meta">
                          <span>
                            <Clock size={12} style={{ verticalAlign: -1 }} />{' '}
                            {formatReadableDate(ev.eventDate)}
                            {ev.startTime ? ` · ${ev.startTime}` : ''}
                          </span>
                          {ev.location && <span>{ev.location}</span>}
                        </div>
                      </div>
                      <span className={`badge ${tier.badgeClass}`}>
                        {tier.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="surface-card">
          <div className="card-header">
            <h2 className="card-title">Recent Notes ({roleInfo.label} View)</h2>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNavigate('notes')}
            >
              All Notes
            </button>
          </div>
          {recentNotes.length === 0 ? (
            <div className="empty-state">
              <h3>No notes yet</h3>
              <p>Clergy, parents, and students can share updates in Notes & Access.</p>
            </div>
          ) : (
            <div className="stack-list">
              {recentNotes.map((note) => {
                const tier = ACCESS_LEVEL_META[note.accessLevel];
                return (
                  <div key={note.id} className="item-card">
                    <div className="item-top">
                      <div className="item-title" style={{ fontSize: 16 }}>
                        {note.title}
                      </div>
                      <span className={`badge ${tier.badgeClass}`}>
                        <Lock size={11} />
                        {tier.label}
                      </span>
                    </div>
                    <p className="item-body" style={{ marginTop: 6 }}>
                      {note.body.length > 150
                        ? `${note.body.slice(0, 150)}…`
                        : note.body}
                    </p>
                    <div className="item-meta" style={{ marginTop: 8 }}>
                      <span>
                        By {note.createdByName} ({ROLE_META[note.createdByRole].shortLabel})
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <section className="surface-card" style={{ marginTop: 20 }}>
        <div className="card-header">
          <h2 className="card-title">Quick Navigation</h2>
        </div>
        <div className="filter-bar" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onNavigate('prayers')}
          >
            <BookOpen size={15} /> Log Prayer Practice
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onNavigate('torah')}
          >
            <ScrollText size={15} /> Edit D’var Torah Draft
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onNavigate('mitzvah')}
          >
            <HeartHandshake size={15} /> Log Mitzvah Hours
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onNavigate('calendar')}
          >
            <CheckCircle2 size={15} /> Schedule Rehearsal or Session
          </button>
        </div>
      </section>
    </div>
  );
}
