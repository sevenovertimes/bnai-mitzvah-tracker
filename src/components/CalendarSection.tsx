import { useMemo, useState, type FormEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  MapPin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  ACCESS_LEVEL_META,
  getWritableLevels,
  ROLE_META,
} from '../lib/permissions';
import { lookupCeremonyInfo } from '../lib/jewishCalendar';
import type {
  AccessLevel,
  ActiveRole,
  CalendarEvent,
  CalendarEventType,
  Student,
} from '../types/models';

interface CalendarSectionProps {
  student: Student | null;
  events: CalendarEvent[];
  role: ActiveRole;
  actorUid: string;
  onAddEvent: (
    scope: 'student' | 'congregation',
    data: Omit<
      CalendarEvent,
      | 'id'
      | 'updatedAt'
      | 'createdByUid'
      | 'createdByName'
      | 'createdByRole'
      | 'isCongregationWide'
    >
  ) => Promise<void>;
  onDeleteEvent: (isCongregationWide: boolean, eventId: string) => Promise<void>;
}

const EVENT_TYPE_LABELS: Record<CalendarEventType, string> = {
  tutoring: 'Tutoring',
  rehearsal: 'Rehearsal',
  ceremony: 'B’nai Mitzvah Ceremony',
  deadline: 'Deadline',
  mitzvah_day: 'Mitzvah Project',
  family_meeting: 'Family Meeting',
  temple_event: 'Congregation Event',
};

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

export function CalendarSection({
  student,
  events,
  role,
  actorUid,
  onAddEvent,
  onDeleteEvent,
}: CalendarSectionProps) {
  const today = new Date();
  const todayIso = toIsoDate(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [showModal, setShowModal] = useState(false);

  // Form state
  const [scope, setScope] = useState<'student' | 'congregation'>(
    student ? 'student' : 'congregation'
  );
  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState<CalendarEventType>('tutoring');
  const [eventDate, setEventDate] = useState(selectedDate);
  const [startTime, setStartTime] = useState('16:00');
  const [endTime, setEndTime] = useState('16:45');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [accessLevel, setAccessLevel] = useState<AccessLevel>('student_visible');
  const [busy, setBusy] = useState(false);

  const perms = ROLE_META[role];
  const writableLevels = getWritableLevels(role);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.eventDate) || [];
      list.push(ev);
      map.set(ev.eventDate, list);
    }
    return map;
  }, [events]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    const cells: { iso: string; day: number; inMonth: boolean }[] = [];

    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const dt = new Date(viewYear, viewMonth - 1, d);
      cells.push({
        iso: toIsoDate(dt.getFullYear(), dt.getMonth(), dt.getDate()),
        day: d,
        inMonth: false,
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        iso: toIsoDate(viewYear, viewMonth, d),
        day: d,
        inMonth: true,
      });
    }

    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const needed = 7 - remainder;
      for (let d = 1; d <= needed; d++) {
        const dt = new Date(viewYear, viewMonth + 1, d);
        cells.push({
          iso: toIsoDate(dt.getFullYear(), dt.getMonth(), dt.getDate()),
          day: d,
          inMonth: false,
        });
      }
    }

    return cells;
  }, [viewYear, viewMonth]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    'en-US',
    { month: 'long', year: 'numeric' }
  );

  const selectedDayEvents = eventsByDate.get(selectedDate) || [];

  function shiftMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  function openAddModal(forDate?: string) {
    setEventDate(forDate || selectedDate);
    setScope(student ? 'student' : 'congregation');
    setAccessLevel(writableLevels[0] || 'student_visible');
    setShowModal(true);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !eventDate) return;
    setBusy(true);
    try {
      const effectiveScope =
        perms.canCreateCongregationEvents && scope === 'congregation'
          ? 'congregation'
          : 'student';
      await onAddEvent(effectiveScope, {
        title: title.trim(),
        eventType,
        eventDate,
        startTime,
        endTime,
        location: location.trim(),
        description: description.trim(),
        accessLevel,
        studentName:
          effectiveScope === 'student' && student ? student.fullName : '',
      });
      setTitle('');
      setLocation('');
      setDescription('');
      setShowModal(false);
      setSelectedDate(eventDate);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Preparation Calendar</h1>
          <p className="page-subtitle">
            Unified schedule of tutoring sessions, sanctuary rehearsals, deadlines, mitzvah days, and congregation Shabbat events.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setViewYear(today.getFullYear());
              setViewMonth(today.getMonth());
              setSelectedDate(todayIso);
            }}
          >
            Today
          </button>
          <button
            type="button"
            id="btn-add-event"
            className="btn btn-primary"
            onClick={() => openAddModal()}
          >
            <Plus size={16} /> Add Calendar Event
          </button>
        </div>
      </header>

      <div className="calendar-layout">
        <section className="surface-card">
          <div className="calendar-header">
            <h2 className="calendar-month-title">{monthLabel}</h2>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="calendar-grid" role="grid" aria-label={monthLabel}>
            {DOW.map((d) => (
              <div key={d} className="cal-dow">
                {d}
              </div>
            ))}
            {calendarCells.map((cell) => {
              const dayEvents = eventsByDate.get(cell.iso) || [];
              const isSelected = cell.iso === selectedDate;
              const isToday = cell.iso === todayIso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  className={`cal-cell ${!cell.inMonth ? 'other-month' : ''} ${
                    isSelected ? 'selected' : ''
                  } ${isToday ? 'today' : ''}`}
                  onClick={() => setSelectedDate(cell.iso)}
                >
                  <span className="cal-day-num">{cell.day}</span>
                  <div className="cal-event-dot-row">
                    {dayEvents.slice(0, 2).map((ev) => (
                      <span
                        key={ev.id}
                        className={`cal-mini-pill evt-${ev.eventType}`}
                        title={ev.title}
                      >
                        {ev.title}
                      </span>
                    ))}
                    {dayEvents.length > 2 && (
                      <span
                        style={{
                          fontSize: 10,
                          color: 'var(--ink-muted)',
                          fontWeight: 600,
                        }}
                      >
                        +{dayEvents.length - 2} more
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <aside className="stack-list">
          <section className="surface-card">
            <div className="card-header" style={{ marginBottom: 8 }}>
              <div>
                <h2 className="card-title">{selectedDate}</h2>
                {(() => {
                  const info = lookupCeremonyInfo(selectedDate, 'Shabbat Morning');
                  if (!info) return null;
                  return (
                    <div style={{ fontSize: 12.5, color: 'var(--brand-primary)', marginTop: 3 }}>
                      <strong>{info.hebrewDateEn}</strong>{' '}
                      <span className="hebrew-text">({info.hebrewDateHe})</span>
                      {info.parashaEn && (
                        <div style={{ color: 'var(--ink-secondary)', marginTop: 2 }}>
                          {info.parashaEn}
                          {info.haftarah ? ` · Haftarah: ${info.haftarah}` : ''}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => openAddModal(selectedDate)}
              >
                <Plus size={14} /> Add Here
              </button>
            </div>

            {selectedDayEvents.length === 0 ? (
              <p style={{ color: 'var(--ink-muted)', fontSize: 14, margin: 0 }}>
                No events scheduled on this date for your access level.
              </p>
            ) : (
              <div className="stack-list">
                {selectedDayEvents.map((ev) => {
                  const tier = ACCESS_LEVEL_META[ev.accessLevel];
                  const canDelete =
                    perms.canApproveClergy || ev.createdByUid === actorUid;
                  return (
                    <div key={ev.id} className="item-card">
                      <div className="item-top">
                        <div className="item-title-block">
                          <div className="item-title" style={{ fontSize: 16 }}>
                            {ev.title}
                          </div>
                          <div className="item-meta">
                            <span>{EVENT_TYPE_LABELS[ev.eventType]}</span>
                            {ev.isCongregationWide && (
                              <span>· Congregation-Wide</span>
                            )}
                          </div>
                        </div>
                        <span className={`badge ${tier.badgeClass}`}>
                          <Lock size={11} /> {tier.label}
                        </span>
                      </div>
                      <div className="item-meta" style={{ marginTop: 8 }}>
                        {ev.startTime && (
                          <span>
                            <Clock size={12} style={{ verticalAlign: -1 }} />{' '}
                            {ev.startTime}
                            {ev.endTime ? `–${ev.endTime}` : ''}
                          </span>
                        )}
                        {ev.location && (
                          <span>
                            <MapPin size={12} style={{ verticalAlign: -1 }} />{' '}
                            {ev.location}
                          </span>
                        )}
                      </div>
                      {ev.description && (
                        <p className="item-body" style={{ marginTop: 8 }}>
                          {ev.description}
                        </p>
                      )}
                      {canDelete && (
                        <div style={{ marginTop: 10, textAlign: 'right' }}>
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-sm"
                            onClick={() =>
                              onDeleteEvent(Boolean(ev.isCongregationWide), ev.id)
                            }
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="surface-card">
            <div className="card-header">
              <h2 className="card-title">All Upcoming Milestones</h2>
            </div>
            <div className="stack-list">
              {events
                .filter((e) => e.eventDate >= todayIso)
                .slice(0, 6)
                .map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    className="item-card"
                    style={{ textAlign: 'left', width: '100%', cursor: 'pointer' }}
                    onClick={() => {
                      const [y, m] = ev.eventDate.split('-').map(Number);
                      if (y && m) {
                        setViewYear(y);
                        setViewMonth(m - 1);
                      }
                      setSelectedDate(ev.eventDate);
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                        alignItems: 'center',
                      }}
                    >
                      <strong style={{ fontSize: 13.5 }}>{ev.title}</strong>
                      <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                        {ev.eventDate}
                      </span>
                    </div>
                  </button>
                ))}
            </div>
          </section>
        </aside>
      </div>

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Add Calendar Event</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form className="form-grid" onSubmit={handleCreate}>
              <div className="field">
                <label htmlFor="ev-title">Event Title</label>
                <input
                  id="ev-title"
                  required
                  maxLength={140}
                  placeholder="e.g., Bimah Rehearsal or Practice Block"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="ev-type">Category</label>
                  <select
                    id="ev-type"
                    value={eventType}
                    onChange={(e) =>
                      setEventType(e.target.value as CalendarEventType)
                    }
                  >
                    {Object.entries(EVENT_TYPE_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="ev-date">Date</label>
                  <input
                    id="ev-date"
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="ev-start">Start Time</label>
                  <input
                    id="ev-start"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="ev-end">End Time</label>
                  <input
                    id="ev-end"
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="ev-access">Visibility Level</label>
                  <select
                    id="ev-access"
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

                {perms.canCreateCongregationEvents && (
                  <div className="field">
                    <label htmlFor="ev-scope">Calendar Scope</label>
                    <select
                      id="ev-scope"
                      value={scope}
                      onChange={(e) =>
                        setScope(e.target.value as 'student' | 'congregation')
                      }
                    >
                      {student && (
                        <option value="student">
                          Student ({student.fullName})
                        </option>
                      )}
                      <option value="congregation">Congregation-Wide</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="field">
                <label htmlFor="ev-loc">Location or Meeting Link</label>
                <input
                  id="ev-loc"
                  maxLength={140}
                  placeholder="Main Sanctuary, Rabbi Study, or Zoom"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="ev-desc">Notes</label>
                <textarea
                  id="ev-desc"
                  rows={3}
                  maxLength={1500}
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
                  {busy ? 'Saving…' : 'Save Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
