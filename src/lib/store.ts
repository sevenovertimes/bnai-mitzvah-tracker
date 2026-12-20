import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getVisibleLevels, isStaffRole } from './permissions';
import { SAMPLE_CONGREGATION } from './sampleData';
import type {
  ActiveRole,
  CalendarEvent,
  IntakeSource,
  IntakeStatus,
  IntakeSubmission,
  MitzvahEntry,
  PrayerItem,
  RoleInvite,
  SharedNote,
  ShulCloudConfig,
  Student,
  TempleConfig,
  TorahMilestone,
  TutoringSession,
  UserProfile,
  UserRole,
} from '../types/models';
import type { ShulCloudCandidateRow } from './shulcloud';
import { lookupCeremonyInfo } from './jewishCalendar';

export async function fetchTempleConfig(): Promise<TempleConfig | null> {
  const path = 'config/temple';
  try {
    const snap = await getDoc(doc(db, 'config', 'temple'));
    return snap.exists() ? (snap.data() as TempleConfig) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export function subscribeTempleConfig(
  onChange: (cfg: TempleConfig | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'config', 'temple'),
    (snap) => {
      onChange(snap.exists() ? (snap.data() as TempleConfig) : null);
    },
    (err) => handleFirestoreError(err, OperationType.GET, 'config/temple')
  );
}

export async function updateTempleConfig(
  patch: Omit<TempleConfig, 'founderUid' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = 'config/temple';
  try {
    await updateDoc(doc(db, 'config', 'temple'), {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function bootstrapTemple(
  congregationName: string,
  user: User
): Promise<{ config: TempleConfig; profile: UserProfile }> {
  const now = new Date().toISOString();
  const cleanName = congregationName.trim().slice(0, 120) || 'My Congregation';
  const emailLower = (user.email || '').trim().toLowerCase();
  const displayName = (user.displayName || emailLower || 'Temple Administrator').slice(0, 120);

  const config: TempleConfig = {
    congregationName: cleanName,
    denomination: '',
    streetAddress: '',
    cityStateZip: '',
    phone: '',
    contactEmail: '',
    websiteUrl: '',
    defaultLocation: 'Main Sanctuary',
    coordinatorName: '',
    coordinatorEmail: '',
    officeHours: '',
    inIsraelDefault: false,
    mitzvahHoursGoal: 18,
    welcomeNote: '',
    founderUid: user.uid,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, 'config', 'temple'), config);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'config/temple');
  }

  const profile: UserProfile = {
    uid: user.uid,
    email: emailLower,
    displayName,
    role: 'temple_admin',
    title: 'Founding Temple Admin',
    assignedStudentIds: [],
    createdAt: now,
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, 'users', user.uid), profile);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`);
  }

  return { config, profile };
}

export async function resolveOrCreateUserProfile(
  user: User
): Promise<UserProfile> {
  const userPath = `users/${user.uid}`;
  try {
    const existing = await getDoc(doc(db, 'users', user.uid));
    if (existing.exists()) {
      return existing.data() as UserProfile;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  const emailLower = (user.email || '').trim().toLowerCase();
  let matchedInvite: RoleInvite | null = null;

  if (emailLower && user.emailVerified) {
    try {
      const invSnap = await getDoc(doc(db, 'invites', emailLower));
      if (invSnap.exists()) {
        matchedInvite = {
          id: invSnap.id,
          ...(invSnap.data() as Omit<RoleInvite, 'id'>),
        };
      }
    } catch {
      // No invite exists or unreadable; proceed with pending role
      matchedInvite = null;
    }
  }

  const now = new Date().toISOString();
  const profile: UserProfile = {
    uid: user.uid,
    email: emailLower,
    displayName: (
      matchedInvite?.displayName ||
      user.displayName ||
      emailLower ||
      'Congregation Member'
    ).slice(0, 120),
    role: matchedInvite ? matchedInvite.role : 'pending',
    title: matchedInvite?.title || '',
    assignedStudentIds: matchedInvite ? matchedInvite.assignedStudentIds : [],
    createdAt: now,
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, 'users', user.uid), profile);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, userPath);
  }

  return profile;
}

export function subscribeUserProfile(
  uid: string,
  onChange: (profile: UserProfile | null) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onChange(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (err) => handleFirestoreError(err, OperationType.GET, path)
  );
}

export function subscribeStudents(
  role: UserRole,
  assignedStudentIds: string[],
  onChange: (students: Student[]) => void
): Unsubscribe {
  if (role === 'pending') {
    onChange([]);
    return () => {};
  }

  if (isStaffRole(role)) {
    return onSnapshot(
      collection(db, 'students'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Student, 'id'>) }))
          .sort((a, b) => a.ceremonyDate.localeCompare(b.ceremonyDate));
        onChange(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'students')
    );
  }

  if (!assignedStudentIds.length) {
    onChange([]);
    return () => {};
  }

  const map = new Map<string, Student>();
  const unsubs: Unsubscribe[] = assignedStudentIds.map((sid) =>
    onSnapshot(
      doc(db, 'students', sid),
      (snap) => {
        if (snap.exists()) {
          map.set(sid, { id: snap.id, ...(snap.data() as Omit<Student, 'id'>) });
        } else {
          map.delete(sid);
        }
        onChange(
          Array.from(map.values()).sort((a, b) =>
            a.ceremonyDate.localeCompare(b.ceremonyDate)
          )
        );
      },
      (err) => handleFirestoreError(err, OperationType.GET, `students/${sid}`)
    )
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}

function buildAccessQuery(colPath: string, role: UserRole) {
  const ref = collection(db, colPath);
  if (role === 'temple_admin') {
    return ref;
  }
  const levels = getVisibleLevels(role);
  if (levels.length === 1) {
    return query(ref, where('accessLevel', '==', levels[0]));
  }
  return query(ref, where('accessLevel', 'in', levels));
}

export interface WorkspaceCallbacks {
  onPrayers: (items: PrayerItem[]) => void;
  onTorah: (items: TorahMilestone[]) => void;
  onTutoring: (items: TutoringSession[]) => void;
  onMitzvah: (items: MitzvahEntry[]) => void;
  onStudentEvents: (items: CalendarEvent[]) => void;
  onNotes: (items: SharedNote[]) => void;
}

export function subscribeStudentWorkspace(
  studentId: string,
  role: UserRole,
  cb: WorkspaceCallbacks
): Unsubscribe {
  if (role === 'pending' || !studentId) {
    cb.onPrayers([]);
    cb.onTorah([]);
    cb.onTutoring([]);
    cb.onMitzvah([]);
    cb.onStudentEvents([]);
    cb.onNotes([]);
    return () => {};
  }

  const base = `students/${studentId}`;
  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      collection(db, `${base}/prayers`),
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PrayerItem, 'id'>) }))
          .sort((a, b) => a.category.localeCompare(b.category) || a.title.localeCompare(b.title));
        cb.onPrayers(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `${base}/prayers`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, `${base}/torahMilestones`),
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<TorahMilestone, 'id'>) }))
          .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
        cb.onTorah(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `${base}/torahMilestones`)
    )
  );

  unsubs.push(
    onSnapshot(
      buildAccessQuery(`${base}/tutoringSessions`, role),
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<TutoringSession, 'id'>) }))
          .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
        cb.onTutoring(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `${base}/tutoringSessions`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, `${base}/mitzvahProjects`),
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MitzvahEntry, 'id'>) }))
          .sort((a, b) => b.entryDate.localeCompare(a.entryDate));
        cb.onMitzvah(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `${base}/mitzvahProjects`)
    )
  );

  unsubs.push(
    onSnapshot(
      buildAccessQuery(`${base}/calendarEvents`, role),
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CalendarEvent, 'id'>) }))
          .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
        cb.onStudentEvents(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `${base}/calendarEvents`)
    )
  );

  unsubs.push(
    onSnapshot(
      buildAccessQuery(`${base}/notes`, role),
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<SharedNote, 'id'>) }))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        cb.onNotes(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `${base}/notes`)
    )
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}

export function subscribeCongregationEvents(
  role: UserRole,
  onChange: (items: CalendarEvent[]) => void
): Unsubscribe {
  if (role === 'pending') {
    onChange([]);
    return () => {};
  }
  return onSnapshot(
    buildAccessQuery('congregationEvents', role),
    (snap) => {
      const items = snap.docs
        .map((d) => ({
          id: d.id,
          isCongregationWide: true,
          ...(d.data() as Omit<CalendarEvent, 'id'>),
        }))
        .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
      onChange(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'congregationEvents')
  );
}

export function subscribeAdminPeople(
  onUsers: (users: UserProfile[]) => void,
  onInvites: (invites: RoleInvite[]) => void
): Unsubscribe {
  const u1 = onSnapshot(
    collection(db, 'users'),
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as UserProfile)
        .sort((a, b) => a.displayName.localeCompare(b.displayName));
      onUsers(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'users')
  );

  const u2 = onSnapshot(
    collection(db, 'invites'),
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<RoleInvite, 'id'>) }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onInvites(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'invites')
  );

  return () => {
    u1();
    u2();
  };
}

// --- Mutations ---

export async function createStudent(
  data: Omit<Student, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const now = new Date().toISOString();
  try {
    const ref = await addDoc(collection(db, 'students'), {
      ...data,
      createdAt: now,
      updatedAt: now,
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'students');
  }
}

export async function deleteStudentRecord(studentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'students', studentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `students/${studentId}`);
  }
}

export async function addPrayerItem(
  studentId: string,
  data: Omit<PrayerItem, 'id' | 'updatedAt'>
): Promise<void> {
  const path = `students/${studentId}/prayers`;
  try {
    await addDoc(collection(db, path), {
      ...data,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updatePrayerItem(
  studentId: string,
  prayerId: string,
  patch: Partial<Omit<PrayerItem, 'id'>>
): Promise<void> {
  const path = `students/${studentId}/prayers/${prayerId}`;
  try {
    await updateDoc(doc(db, path), {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deletePrayerItem(
  studentId: string,
  prayerId: string
): Promise<void> {
  const path = `students/${studentId}/prayers/${prayerId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function addTorahMilestone(
  studentId: string,
  data: Omit<TorahMilestone, 'id' | 'updatedAt'>
): Promise<void> {
  const path = `students/${studentId}/torahMilestones`;
  try {
    await addDoc(collection(db, path), {
      ...data,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateTorahMilestone(
  studentId: string,
  milestoneId: string,
  patch: Partial<Omit<TorahMilestone, 'id'>>
): Promise<void> {
  const path = `students/${studentId}/torahMilestones/${milestoneId}`;
  try {
    await updateDoc(doc(db, path), {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTorahMilestone(
  studentId: string,
  milestoneId: string
): Promise<void> {
  const path = `students/${studentId}/torahMilestones/${milestoneId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function addTutoringSession(
  studentId: string,
  data: Omit<TutoringSession, 'id' | 'updatedAt'>
): Promise<void> {
  const path = `students/${studentId}/tutoringSessions`;
  try {
    await addDoc(collection(db, path), {
      ...data,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateTutoringSession(
  studentId: string,
  sessionId: string,
  patch: Partial<Omit<TutoringSession, 'id'>>
): Promise<void> {
  const path = `students/${studentId}/tutoringSessions/${sessionId}`;
  try {
    await updateDoc(doc(db, path), {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTutoringSession(
  studentId: string,
  sessionId: string
): Promise<void> {
  const path = `students/${studentId}/tutoringSessions/${sessionId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function addMitzvahEntry(
  studentId: string,
  data: Omit<MitzvahEntry, 'id' | 'updatedAt'>
): Promise<void> {
  const path = `students/${studentId}/mitzvahProjects`;
  try {
    await addDoc(collection(db, path), {
      ...data,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateMitzvahEntry(
  studentId: string,
  entryId: string,
  patch: Partial<Omit<MitzvahEntry, 'id'>>
): Promise<void> {
  const path = `students/${studentId}/mitzvahProjects/${entryId}`;
  try {
    await updateDoc(doc(db, path), {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteMitzvahEntry(
  studentId: string,
  entryId: string
): Promise<void> {
  const path = `students/${studentId}/mitzvahProjects/${entryId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function addCalendarEvent(
  studentId: string | null,
  data: Omit<CalendarEvent, 'id' | 'updatedAt' | 'isCongregationWide'>
): Promise<void> {
  const path = studentId
    ? `students/${studentId}/calendarEvents`
    : 'congregationEvents';
  try {
    await addDoc(collection(db, path), {
      ...data,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteCalendarEvent(
  studentId: string | null,
  eventId: string
): Promise<void> {
  const path = studentId
    ? `students/${studentId}/calendarEvents/${eventId}`
    : `congregationEvents/${eventId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function addSharedNote(
  studentId: string,
  data: Omit<SharedNote, 'id' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const now = new Date().toISOString();
  const path = `students/${studentId}/notes`;
  try {
    await addDoc(collection(db, path), {
      ...data,
      createdAt: now,
      updatedAt: now,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteSharedNote(
  studentId: string,
  noteId: string
): Promise<void> {
  const path = `students/${studentId}/notes/${noteId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createOrUpdateInvite(
  invite: Omit<RoleInvite, 'id' | 'createdAt'>
): Promise<void> {
  const emailLower = invite.email.trim().toLowerCase();
  const path = `invites/${emailLower}`;
  try {
    await setDoc(doc(db, 'invites', emailLower), {
      ...invite,
      email: emailLower,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteInvite(emailLower: string): Promise<void> {
  const path = `invites/${emailLower}`;
  try {
    await deleteDoc(doc(db, 'invites', emailLower));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function updateUserAccess(
  uid: string,
  role: ActiveRole | 'pending',
  assignedStudentIds: string[],
  title?: string
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      role,
      assignedStudentIds,
      title: title ?? '',
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function seedSampleCongregation(adminProfile: UserProfile): Promise<void> {
  const batch = writeBatch(db);
  const now = new Date().toISOString();

  for (const stu of SAMPLE_CONGREGATION.students) {
    const stuRef = doc(db, 'students', stu.id);
    const { id: _id, ...stuData } = stu;
    batch.set(stuRef, {
      ...stuData,
      createdByUid: adminProfile.uid,
      createdAt: now,
      updatedAt: now,
    });

    const data = SAMPLE_CONGREGATION.byStudent[stu.id];
    if (!data) continue;

    for (const pr of data.prayers) {
      const { id, ...rest } = pr;
      batch.set(doc(db, `students/${stu.id}/prayers`, id), {
        ...rest,
        createdByUid: adminProfile.uid,
        updatedAt: now,
      });
    }
    for (const tm of data.torahMilestones) {
      const { id, ...rest } = tm;
      batch.set(doc(db, `students/${stu.id}/torahMilestones`, id), {
        ...rest,
        createdByUid: adminProfile.uid,
        updatedAt: now,
      });
    }
    for (const ts of data.tutoringSessions) {
      const { id, ...rest } = ts;
      batch.set(doc(db, `students/${stu.id}/tutoringSessions`, id), {
        ...rest,
        createdByUid: adminProfile.uid,
        updatedAt: now,
      });
    }
    for (const mp of data.mitzvahProjects) {
      const { id, ...rest } = mp;
      batch.set(doc(db, `students/${stu.id}/mitzvahProjects`, id), {
        ...rest,
        createdByUid: adminProfile.uid,
        updatedAt: now,
      });
    }
    for (const ce of data.calendarEvents) {
      const { id, isCongregationWide: _icw, ...rest } = ce;
      batch.set(doc(db, `students/${stu.id}/calendarEvents`, id), {
        ...rest,
        createdByUid: adminProfile.uid,
        updatedAt: now,
      });
    }
    for (const nt of data.notes) {
      const { id, ...rest } = nt;
      batch.set(doc(db, `students/${stu.id}/notes`, id), {
        ...rest,
        createdByUid: adminProfile.uid,
        createdAt: rest.createdAt || now,
        updatedAt: now,
      });
    }
  }

  for (const cg of SAMPLE_CONGREGATION.congregationEvents) {
    const { id, isCongregationWide: _icw, ...rest } = cg;
    batch.set(doc(db, 'congregationEvents', id), {
      ...rest,
      createdByUid: adminProfile.uid,
      updatedAt: now,
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'students (seed batch)');
  }
}

// --- Intake Submissions & Onboarding ---

export function subscribeIntakes(
  role: UserRole,
  uid: string,
  onChange: (items: IntakeSubmission[]) => void
): Unsubscribe {
  if (!uid) {
    onChange([]);
    return () => {};
  }
  const q = isStaffRole(role)
    ? collection(db, 'intakeSubmissions')
    : query(collection(db, 'intakeSubmissions'), where('submittedByUid', '==', uid));

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<IntakeSubmission, 'id'>),
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onChange(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'intakeSubmissions')
  );
}

export async function submitIntakeRecord(
  data: Omit<IntakeSubmission, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const now = new Date().toISOString();
  try {
    const ref = await addDoc(collection(db, 'intakeSubmissions'), {
      ...data,
      createdAt: now,
      updatedAt: now,
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'intakeSubmissions');
  }
}

export async function updateIntakeRecord(
  intakeId: string,
  patch: Partial<Omit<IntakeSubmission, 'id'>>
): Promise<void> {
  const path = `intakeSubmissions/${intakeId}`;
  try {
    await updateDoc(doc(db, path), {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteIntakeRecord(intakeId: string): Promise<void> {
  const path = `intakeSubmissions/${intakeId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

function parseEmailList(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,\s;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
}

export async function onboardStudentWithStarterKit(
  admin: UserProfile,
  studentData: Omit<Student, 'id' | 'createdAt' | 'updatedAt' | 'createdByUid'>,
  options: {
    autoSeedChecklist: boolean;
    autoCreateInvites: boolean;
    intakeIdToMarkConverted?: string;
    mitzvahIdeas?: string;
    familyLogistics?: string;
  }
): Promise<string> {
  const now = new Date().toISOString();
  const batch = writeBatch(db);
  const stuRef = doc(collection(db, 'students'));
  const studentId = stuRef.id;

  batch.set(stuRef, {
    ...studentData,
    createdByUid: admin.uid,
    createdAt: now,
    updatedAt: now,
  });

  if (options.autoSeedChecklist) {
    const starterPrayers: Array<{
      title: string;
      hebrewTitle: string;
      category: PrayerItem['category'];
    }> = [
      { title: 'Barechu', hebrewTitle: 'בָּרְכוּ', category: 'Shacharit' },
      { title: "Shema & V'ahavta", hebrewTitle: 'שְׁמַע וְאָהַבְתָּ', category: 'Shacharit' },
      { title: 'Torah Blessings (Before & After)', hebrewTitle: 'בִּרְכוֹת הַתּוֹרָה', category: 'Torah Service' },
      { title: 'Haftarah Blessings', hebrewTitle: 'בִּרְכוֹת הַהַפְטָרָה', category: 'Chanting' },
    ];
    for (const pr of starterPrayers) {
      batch.set(doc(collection(db, `students/${studentId}/prayers`)), {
        title: pr.title,
        hebrewTitle: pr.hebrewTitle,
        category: pr.category,
        status: 'not_started',
        clergyApproved: false,
        studentConfidence: 1,
        practiceCount: 0,
        studentNotes: '',
        createdByUid: admin.uid,
        createdByName: admin.displayName,
        createdByRole: 'temple_admin',
        updatedAt: now,
      });
    }

    const autoCal = lookupCeremonyInfo(
      studentData.ceremonyDate,
      studentData.serviceType
    );
    const primaryAliyahVerses =
      autoCal?.aliyot[0]?.verses || autoCal?.torahSummary || '';
    const maftirVerses = autoCal?.maftirVerses || '';
    const haftarahCitation = studentData.haftarah || autoCal?.haftarah || '';

    batch.set(doc(collection(db, `students/${studentId}/torahMilestones`)), {
      sectionType: 'aliyah',
      title: `${studentData.parasha} — Primary Aliyah`,
      verses: primaryAliyahVerses.slice(0, 120),
      status: 'not_started',
      clergyApproved: false,
      leadRole: 'cantor',
      draftText: '',
      clergyFeedback: '',
      dueDate: '',
      createdByUid: admin.uid,
      createdByName: admin.displayName,
      createdByRole: 'temple_admin',
      updatedAt: now,
    });

    if (maftirVerses) {
      batch.set(doc(collection(db, `students/${studentId}/torahMilestones`)), {
        sectionType: 'maftir',
        title: `${studentData.parasha} — Maftir`,
        verses: maftirVerses.slice(0, 120),
        status: 'not_started',
        clergyApproved: false,
        leadRole: 'cantor',
        draftText: '',
        clergyFeedback: '',
        dueDate: '',
        createdByUid: admin.uid,
        createdByName: admin.displayName,
        createdByRole: 'temple_admin',
        updatedAt: now,
      });
    }

    if (haftarahCitation) {
      batch.set(doc(collection(db, `students/${studentId}/torahMilestones`)), {
        sectionType: 'haftarah',
        title: `Haftarah — ${studentData.parasha}`,
        verses: haftarahCitation.slice(0, 120),
        status: 'not_started',
        clergyApproved: false,
        leadRole: 'cantor',
        draftText: '',
        clergyFeedback: '',
        dueDate: '',
        createdByUid: admin.uid,
        createdByName: admin.displayName,
        createdByRole: 'temple_admin',
        updatedAt: now,
      });
    }

    batch.set(doc(collection(db, `students/${studentId}/torahMilestones`)), {
      sectionType: 'dvar_torah',
      title: `D’var Torah — ${studentData.parasha}`,
      verses: (autoCal?.torahSummary || haftarahCitation).slice(0, 120),
      status: 'not_started',
      clergyApproved: false,
      leadRole: 'rabbi',
      draftText: '',
      clergyFeedback: '',
      dueDate: '',
      createdByUid: admin.uid,
      createdByName: admin.displayName,
      createdByRole: 'temple_admin',
      updatedAt: now,
    });

    batch.set(doc(collection(db, `students/${studentId}/calendarEvents`)), {
      title: `${studentData.fullName} B’nai Mitzvah Service`,
      eventType: 'ceremony',
      eventDate: studentData.ceremonyDate,
      startTime: studentData.serviceType === 'Shabbat Mincha' ? '17:00' : '10:00',
      endTime: studentData.serviceType === 'Shabbat Mincha' ? '18:45' : '12:15',
      location: 'Main Sanctuary',
      description: `${studentData.serviceType} — ${studentData.parasha}`,
      accessLevel: 'student_visible',
      studentName: studentData.fullName,
      createdByUid: admin.uid,
      createdByName: admin.displayName,
      createdByRole: 'temple_admin',
      updatedAt: now,
    });

    if (options.mitzvahIdeas?.trim()) {
      batch.set(doc(collection(db, `students/${studentId}/mitzvahProjects`)), {
        entryType: 'proposal',
        title: 'Initial Mitzvah Project Ideas (From Intake)',
        organization: '',
        description: options.mitzvahIdeas.trim().slice(0, 2500),
        hoursLogged: 0,
        targetHours: 18,
        entryDate: now.slice(0, 10),
        status: 'planned',
        clergyApproved: false,
        createdByUid: admin.uid,
        createdByName: admin.displayName,
        createdByRole: 'temple_admin',
        updatedAt: now,
      });
    }

    if (options.familyLogistics?.trim()) {
      batch.set(doc(collection(db, `students/${studentId}/notes`)), {
        title: 'Family & Sanctuary Logistics (From Intake)',
        body: options.familyLogistics.trim().slice(0, 3000),
        category: 'logistics',
        accessLevel: 'family_team',
        createdByUid: admin.uid,
        createdByName: admin.displayName,
        createdByRole: 'temple_admin',
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  if (options.autoCreateInvites) {
    const parentEmails = parseEmailList(studentData.parentEmails);
    for (const email of parentEmails) {
      batch.set(doc(db, 'invites', email), {
        email,
        displayName: studentData.familyContactNames || email,
        role: 'parent',
        title: 'Parent / Guardian',
        assignedStudentIds: [studentId],
        invitedByUid: admin.uid,
        invitedByName: admin.displayName,
        createdAt: now,
      });
    }
    const stuEmail = parseEmailList(studentData.studentEmail)[0];
    if (stuEmail && !parentEmails.includes(stuEmail)) {
      batch.set(doc(db, 'invites', stuEmail), {
        email: stuEmail,
        displayName: studentData.fullName,
        role: 'student',
        title: "B'nai Mitzvah Student",
        assignedStudentIds: [studentId],
        invitedByUid: admin.uid,
        invitedByName: admin.displayName,
        createdAt: now,
      });
    }
  }

  if (options.intakeIdToMarkConverted) {
    batch.update(doc(db, 'intakeSubmissions', options.intakeIdToMarkConverted), {
      status: 'converted' as IntakeStatus,
      convertedStudentId: studentId,
      updatedAt: now,
    });
  }

  try {
    await batch.commit();
    return studentId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'students (onboard batch)');
  }
}

// --- ShulCloud Config & Batch Import ---

export function subscribeShulCloudConfig(
  onChange: (cfg: ShulCloudConfig | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'config', 'shulcloud'),
    (snap) => {
      onChange(snap.exists() ? (snap.data() as ShulCloudConfig) : null);
    },
    (err) => handleFirestoreError(err, OperationType.GET, 'config/shulcloud')
  );
}

export async function saveShulCloudConfig(
  adminUid: string,
  cfg: Omit<ShulCloudConfig, 'updatedByUid' | 'updatedAt'>
): Promise<void> {
  const path = 'config/shulcloud';
  try {
    await setDoc(doc(db, 'config', 'shulcloud'), {
      ...cfg,
      updatedByUid: adminUid,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function importShulCloudCandidates(
  admin: UserProfile,
  candidates: ShulCloudCandidateRow[],
  options: {
    source: IntakeSource;
    autoSeedChecklist: boolean;
    autoCreateInvites: boolean;
  }
): Promise<number> {
  let imported = 0;
  for (const row of candidates) {
    await onboardStudentWithStarterKit(
      admin,
      {
        fullName: row.fullName,
        hebrewName: row.hebrewName,
        ceremonyDate: row.ceremonyDate,
        hebrewDate: row.hebrewDate,
        parasha: row.parasha,
        haftarah: row.haftarah,
        serviceType: row.serviceType,
        assignedRabbiName: row.assignedRabbiName,
        assignedCantorName: row.assignedCantorName,
        familyContactNames: row.parentNames,
        parentEmails: row.parentEmails,
        studentEmail: row.studentEmail,
        shulcloudAccountId: row.shulcloudAccountId,
        shulcloudPersonId: row.shulcloudPersonId,
        intakeSource: options.source,
      },
      {
        autoSeedChecklist: options.autoSeedChecklist,
        autoCreateInvites: options.autoCreateInvites,
      }
    );
    imported++;
  }
  return imported;
}
