import type { AccessLevel, ActiveRole, UserRole } from '../types/models';

export interface RoleMeta {
  id: ActiveRole;
  label: string;
  shortLabel: string;
  summary: string;
  studentScope: string;
  visibleLevels: AccessLevel[];
  writableLevels: AccessLevel[];
  canApproveClergy: boolean;
  canManageStudents: boolean;
  canManagePeople: boolean;
  canCreateCongregationEvents: boolean;
  canLogTutoringSessions: boolean;
  canAddPrayersOrTorah: boolean;
}

export const ROLE_META: Record<ActiveRole, RoleMeta> = {
  temple_admin: {
    id: 'temple_admin',
    label: 'Temple Admin',
    shortLabel: 'Admin',
    summary:
      'Full congregation oversight across all students, clergy schedules, role assignments, and confidential administrative notes.',
    studentScope: 'All congregation students',
    visibleLevels: ['student_visible', 'family_team', 'clergy_only', 'admin_only'],
    writableLevels: ['student_visible', 'family_team', 'clergy_only', 'admin_only'],
    canApproveClergy: true,
    canManageStudents: true,
    canManagePeople: true,
    canCreateCongregationEvents: true,
    canLogTutoringSessions: true,
    canAddPrayersOrTorah: true,
  },
  rabbi: {
    id: 'rabbi',
    label: 'Rabbi',
    shortLabel: 'Rabbi',
    summary:
      'Mentors students on Torah portion, D\'var Torah, mitzvah projects, and spiritual readiness with private clergy notes.',
    studentScope: 'All congregation students',
    visibleLevels: ['student_visible', 'family_team', 'clergy_only'],
    writableLevels: ['student_visible', 'family_team', 'clergy_only'],
    canApproveClergy: true,
    canManageStudents: false,
    canManagePeople: false,
    canCreateCongregationEvents: true,
    canLogTutoringSessions: true,
    canAddPrayersOrTorah: true,
  },
  cantor: {
    id: 'cantor',
    label: 'Cantor',
    shortLabel: 'Cantor',
    summary:
      'Guides prayer mastery, trope cantillation, Torah and Haftarah chanting, tutoring logs, and clergy readiness notes.',
    studentScope: 'All congregation students',
    visibleLevels: ['student_visible', 'family_team', 'clergy_only'],
    writableLevels: ['student_visible', 'family_team', 'clergy_only'],
    canApproveClergy: true,
    canManageStudents: false,
    canManagePeople: false,
    canCreateCongregationEvents: true,
    canLogTutoringSessions: true,
    canAddPrayersOrTorah: true,
  },
  parent: {
    id: 'parent',
    label: 'Parent / Guardian',
    shortLabel: 'Parent',
    summary:
      'Tracks their child\'s preparation, logs home practice and mitzvah hours, adds family schedule items, and coordinates with clergy.',
    studentScope: 'Linked child(ren) only',
    visibleLevels: ['student_visible', 'family_team'],
    writableLevels: ['student_visible', 'family_team'],
    canApproveClergy: false,
    canManageStudents: false,
    canManagePeople: false,
    canCreateCongregationEvents: false,
    canLogTutoringSessions: false,
    canAddPrayersOrTorah: true,
  },
  student: {
    id: 'student',
    label: 'Student',
    shortLabel: 'Student',
    summary:
      'Logs daily prayer practice and confidence, drafts their D\'var Torah, records mitzvah project hours and reflections, and manages study reminders.',
    studentScope: 'Own preparation workspace only',
    visibleLevels: ['student_visible'],
    writableLevels: ['student_visible'],
    canApproveClergy: false,
    canManageStudents: false,
    canManagePeople: false,
    canCreateCongregationEvents: false,
    canLogTutoringSessions: false,
    canAddPrayersOrTorah: false,
  },
};

export const ACCESS_LEVEL_META: Record<
  AccessLevel,
  { label: string; audience: string; badgeClass: string }
> = {
  student_visible: {
    label: 'Student & Team',
    audience: 'Visible to student, parents, cantor, rabbi, and temple admins',
    badgeClass: 'tier-student',
  },
  family_team: {
    label: 'Parents & Clergy',
    audience: 'Visible to parents, cantor, rabbi, and temple admins (hidden from student)',
    badgeClass: 'tier-family',
  },
  clergy_only: {
    label: 'Clergy & Admin',
    audience: 'Confidential to rabbis, cantors, and temple admins (hidden from family)',
    badgeClass: 'tier-clergy',
  },
  admin_only: {
    label: 'Temple Admin Only',
    audience: 'Restricted to temple administrators only',
    badgeClass: 'tier-admin',
  },
};

export function isStaffRole(role: UserRole): boolean {
  return role === 'temple_admin' || role === 'rabbi' || role === 'cantor';
}

export function getVisibleLevels(role: UserRole): AccessLevel[] {
  if (role === 'pending') return [];
  return ROLE_META[role].visibleLevels;
}

export function getWritableLevels(role: UserRole): AccessLevel[] {
  if (role === 'pending') return [];
  return ROLE_META[role].writableLevels;
}

export function canSeeAccessLevel(role: UserRole, level: AccessLevel): boolean {
  return getVisibleLevels(role).includes(level);
}

export function roleDisplayName(role: UserRole): string {
  if (role === 'pending') return 'Pending Approval';
  return ROLE_META[role].label;
}
