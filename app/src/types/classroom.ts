/**
 * Classroom types — teachers, classes, rosters, and the activity log the
 * teacher dashboard reads. Mirrors supabase/migrations/0002_classrooms.sql.
 */

import type { LanguageId } from "./game";

/** A dedicated teacher account (public.teachers). Only teachers can create classes. */
export interface TeacherAccount {
  id: string;
  fullName: string;
  school: string;
  /** Set by SIGNAL staff after review; clients can't write it. */
  verified: boolean;
  createdAt: string;
}

export interface Classroom {
  id: string;
  /** The owner — the teacher who created the class. */
  teacherId: string;
  name: string;
  joinCode: string;
  joiningOpen: boolean;
  createdAt: string;
  /** The signed-in teacher's role here. Owners manage the class; co-teachers follow it. */
  role: ClassroomRole;
  /** Shared classes: who owns it (for "Shared by …"). Empty for your own classes. */
  ownerName: string;
}

export type ClassroomRole = "owner" | "co_teacher";

/** Most co-teachers a class can have, counting pending invites (0004_co_teachers.sql). */
export const MAX_CO_TEACHERS = 3;

/** Someone who teaches a class — the owner or a co-teacher (classroom_teachers RPC). */
export interface ClassroomTeacher {
  teacherId: string;
  fullName: string;
  school: string;
  email: string | null;
  avatarUrl: string | null;
  isOwner: boolean;
  /** Owner: when the class was created. Co-teacher: when they accepted. */
  addedAt: string;
}

/** An invite the owner has sent and that hasn't been accepted yet. */
export interface SentCoTeacherInvite {
  id: string;
  email: string;
  createdAt: string;
  expiresAt: string;
}

/** An invite addressed to the signed-in teacher's email. */
export interface ReceivedCoTeacherInvite {
  id: string;
  classroomId: string;
  classroomName: string;
  ownerName: string;
  ownerSchool: string;
  studentCount: number;
  expiresAt: string;
}

/** What an invite link shows, whoever opens it (co_teacher_invite_preview RPC). */
export interface CoTeacherInvitePreview {
  classroomName: string;
  ownerName: string;
  /** e.g. `a•••@school.org` — enough to pick the right Google account. */
  invitedEmailHint: string;
  /** Addressed to the signed-in account's email. */
  forYou: boolean;
  expired: boolean;
  /** The signed-in teacher already owns or co-teaches the class. */
  alreadyTeaching: boolean;
}

/** What a student sees before joining (from the classroom_preview RPC). */
export interface ClassroomPreview {
  classroomId: string;
  name: string;
  teacherName: string;
  teacherSchool: string;
  /** Co-teachers who can also see joined students' progress. */
  coTeacherNames: string[];
  joiningOpen: boolean;
  alreadyMember: boolean;
  /** The caller teaches (owns or co-teaches) this class. */
  isTeacher: boolean;
  /** The caller has a teacher account (and so can't join as a student). */
  callerIsTeacher: boolean;
}

/** A class the signed-in student belongs to. */
export interface StudentClassroom {
  id: string;
  name: string;
  teacherName: string;
  teacherSchool: string;
  joinedAt: string;
}

export interface Profile {
  id: string;
  displayName: string;
  email: string | null;
  avatarUrl: string | null;
}

export type ProgressEventKind =
  | "chapter_start"
  | "submit"
  | "step_complete"
  | "chapter_complete"
  | "hint"
  | "game_over";

export interface ProgressEvent {
  kind: ProgressEventKind;
  language: LanguageId;
  chapterId: string;
  stepId: string | null;
  /** submit: { success, attempt } · step/chapter_complete: { xp } · game_over: { cause } · hint: { level } */
  data: Record<string, string | number | boolean>;
  createdAt: string;
}

/** One student's raw rows, as fetched for the roster. */
export interface RosterRow {
  profile: Profile;
  joinedAt: string;
  /** The student's game_state blob (null if they've never loaded the game). */
  state: unknown;
  stateUpdatedAt: string | null;
  /** Newest first. */
  events: ProgressEvent[];
}

export type StudentStatus = "not_started" | "active" | "stuck" | "idle" | "finished";

export interface LanguageProgressSummary {
  language: LanguageId;
  /** Chapter ids cleared, in play order. */
  completedChapterIds: string[];
  /** Chapters playable in this language. */
  availableCount: number;
}

export interface StudentSummary {
  studentId: string;
  name: string;
  email: string | null;
  avatarUrl: string | null;
  joinedAt: string;
  status: StudentStatus;
  xp: number;
  level: number;
  /** The language they're currently set to learn in. */
  language: LanguageId;
  /** Progress in `language` — what the roster shows. */
  progress: LanguageProgressSummary;
  /** Every language they've cleared at least one chapter in. */
  otherLanguages: LanguageProgressSummary[];
  lastActiveAt: string | null;
  /** Where their latest activity was. `cleared` = it was finishing that chapter. */
  nowOn: { chapterId: string; stepId: string | null; language: LanguageId; cleared?: boolean } | null;
  /** Failed submissions on the step they're on, since they last cleared it. */
  failsOnCurrentStep: number;
  /** Totals over the fetched activity window. */
  submissions: number;
  successfulSubmissions: number;
  hintsUsed: number;
  gameOvers: number;
  /** Zen idioms followed / met. */
  zenLearned: number;
  zenSeen: number;
  /** Activity counts per day, oldest → today. */
  dailyActivity: number[];
}

export interface ChapterFunnelEntry {
  chapterId: string;
  title: string;
  isBoss: boolean;
  /** Students who cleared it (in their current language). */
  completed: number;
  /** Students whose latest activity is in it and who haven't cleared it. */
  inProgress: number;
}

export interface ClassSummary {
  studentCount: number;
  activeThisWeek: number;
  stuck: number;
  notStarted: number;
  avgChaptersCompleted: number;
  funnel: ChapterFunnelEntry[];
}
