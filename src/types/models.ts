export type UserRole =
  | 'temple_admin'
  | 'rabbi'
  | 'cantor'
  | 'parent'
  | 'student'
  | 'pending';

export type ActiveRole = Exclude<UserRole, 'pending'>;

export type PortalMode = 'admin' | 'family' | 'intake';

export type AccessLevel =
  | 'student_visible'
  | 'family_team'
  | 'clergy_only'
  | 'admin_only';

export type ServiceType =
  | 'Shabbat Morning'
  | 'Shabbat Mincha'
  | 'Havdalah'
  | 'Monday/Thursday Morning'
  | 'Rosh Chodesh';

export type HebrewReadingLevel =
  | 'beginner'
  | 'developing'
  | 'proficient'
  | 'fluent';

export type IntakeStatus = 'submitted' | 'in_review' | 'converted' | 'archived';

export type IntakeSource =
  | 'manual'
  | 'intake_form'
  | 'shulcloud_csv'
  | 'shulcloud_api';

export type PrayerCategory =
  | 'Shacharit'
  | 'Torah Service'
  | 'Musaf'
  | 'Blessings'
  | 'Chanting';

export type PrayerStatus =
  | 'not_started'
  | 'learning'
  | 'practicing'
  | 'ready'
  | 'mastered';

export type TorahSectionType =
  | 'aliyah'
  | 'maftir'
  | 'haftarah'
  | 'trope'
  | 'dvar_torah';

export type MilestoneStatus =
  | 'not_started'
  | 'in_progress'
  | 'ready'
  | 'approved';

export type FocusArea =
  | 'prayers'
  | 'torah_cantillation'
  | 'haftarah'
  | 'dvar_torah'
  | 'rehearsal'
  | 'mitzvah_project';

export type AttendanceStatus =
  | 'scheduled'
  | 'completed'
  | 'cancelled'
  | 'rescheduled';

export type MitzvahEntryType =
  | 'proposal'
  | 'hours_log'
  | 'milestone'
  | 'reflection';

export type MitzvahStatus =
  | 'planned'
  | 'in_progress'
  | 'submitted'
  | 'approved';

export type CalendarEventType =
  | 'tutoring'
  | 'rehearsal'
  | 'ceremony'
  | 'deadline'
  | 'mitzvah_day'
  | 'family_meeting'
  | 'temple_event';

export type NoteCategory =
  | 'general'
  | 'prayer'
  | 'torah'
  | 'tutoring'
  | 'mitzvah'
  | 'logistics';

export interface TempleConfig {
  congregationName: string;
  denomination?: string;
  streetAddress?: string;
  cityStateZip?: string;
  phone?: string;
  contactEmail?: string;
  websiteUrl?: string;
  defaultLocation?: string;
  coordinatorName?: string;
  coordinatorEmail?: string;
  officeHours?: string;
  inIsraelDefault?: boolean;
  mitzvahHoursGoal?: number;
  welcomeNote?: string;
  founderUid: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ShulCloudConfig {
  shulcloudDomain: string;
  syncProxyUrl?: string;
  autoCreateInvites: boolean;
  autoSeedChecklist: boolean;
  lastSyncedAt?: string;
  lastSyncSummary?: string;
  updatedByUid: string;
  updatedAt: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  title?: string;
  assignedStudentIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface RoleInvite {
  id: string;
  email: string;
  displayName?: string;
  role: ActiveRole;
  title?: string;
  assignedStudentIds: string[];
  invitedByUid: string;
  invitedByName?: string;
  createdAt: string;
}

export interface IntakeSubmission {
  id: string;
  studentFullName: string;
  studentHebrewName?: string;
  studentPronouns?: string;
  studentDob?: string;
  studentEmail?: string;
  schoolGrade?: string;
  ceremonyDate: string;
  hebrewDate?: string;
  serviceType: ServiceType;
  parasha: string;
  haftarah?: string;
  preferredRabbi?: string;
  preferredCantor?: string;
  parent1Name: string;
  parent1Email: string;
  parent2Name?: string;
  parent2Email?: string;
  primaryPhone?: string;
  hebrewReadingLevel: HebrewReadingLevel;
  learningNotes?: string;
  mitzvahIdeas?: string;
  familyLogistics?: string;
  shulcloudAccountId?: string;
  shulcloudPersonId?: string;
  status: IntakeStatus;
  convertedStudentId?: string;
  submittedByUid: string;
  submittedByEmail: string;
  submittedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface Student {
  id: string;
  fullName: string;
  hebrewName?: string;
  ceremonyDate: string;
  hebrewDate?: string;
  parasha: string;
  haftarah?: string;
  serviceType: ServiceType;
  assignedRabbiName?: string;
  assignedCantorName?: string;
  familyContactNames?: string;
  studentEmail?: string;
  parentEmails?: string;
  hebrewReadingLevel?: HebrewReadingLevel;
  learningNotes?: string;
  shulcloudAccountId?: string;
  shulcloudPersonId?: string;
  intakeSource?: IntakeSource;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface PrayerItem {
  id: string;
  title: string;
  hebrewTitle?: string;
  category: PrayerCategory;
  status: PrayerStatus;
  clergyApproved: boolean;
  approvedByName?: string;
  studentConfidence: number;
  practiceCount: number;
  studentNotes?: string;
  createdByUid: string;
  createdByName: string;
  createdByRole: ActiveRole;
  updatedAt: string;
}

export interface TorahMilestone {
  id: string;
  sectionType: TorahSectionType;
  title: string;
  verses?: string;
  status: MilestoneStatus;
  clergyApproved: boolean;
  leadRole: 'rabbi' | 'cantor' | 'student';
  draftText?: string;
  clergyFeedback?: string;
  dueDate?: string;
  createdByUid: string;
  createdByName: string;
  createdByRole: ActiveRole;
  updatedAt: string;
}

export interface TutoringSession {
  id: string;
  sessionDate: string;
  startTime?: string;
  durationMinutes: number;
  instructorName: string;
  instructorRole: 'rabbi' | 'cantor' | 'temple_admin';
  focusArea: FocusArea;
  attendance: AttendanceStatus;
  summary?: string;
  homework?: string;
  accessLevel: AccessLevel;
  createdByUid: string;
  createdByName: string;
  createdByRole: ActiveRole;
  updatedAt: string;
}

export interface MitzvahEntry {
  id: string;
  entryType: MitzvahEntryType;
  title: string;
  organization?: string;
  description?: string;
  hoursLogged: number;
  targetHours?: number;
  entryDate: string;
  status: MitzvahStatus;
  clergyApproved: boolean;
  createdByUid: string;
  createdByName: string;
  createdByRole: ActiveRole;
  updatedAt: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  eventType: CalendarEventType;
  eventDate: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  description?: string;
  accessLevel: AccessLevel;
  studentName?: string;
  isCongregationWide?: boolean;
  createdByUid: string;
  createdByName: string;
  createdByRole: ActiveRole;
  updatedAt: string;
}

export interface SharedNote {
  id: string;
  title: string;
  body: string;
  category: NoteCategory;
  accessLevel: AccessLevel;
  createdByUid: string;
  createdByName: string;
  createdByRole: ActiveRole;
  createdAt: string;
  updatedAt: string;
}

export type AppSection =
  | 'cohort'
  | 'intake'
  | 'shulcloud'
  | 'settings'
  | 'overview'
  | 'prayers'
  | 'torah'
  | 'tutoring'
  | 'mitzvah'
  | 'calendar'
  | 'notes'
  | 'people';
