# Classrooms Spec

## Purpose

Let teachers onboard a class of students and follow each student's progress through SIGNAL: who has started, which chapter and step they're on, who is stuck, and who has gone quiet.

Builds on Google sign-in + the `game_state` cloud save (`authentication.md`, `0001_game_state.sql`).

---

## Roles — teacher accounts are separate

Teaching requires a **teacher account**: a row in `public.teachers` (name + school), created through the onboarding form the first time someone signs in at `/teach` (`0003_teacher_accounts.sql`).

- Only teacher accounts can create classes (RLS on `classrooms` insert).
- Teacher accounts can't join classes as students (`join_classroom` refuses; `/join` explains and links to `/teach`).
- A Google account that's already a student in a class can't register as a teacher (RLS on `teachers` insert) — teachers use their school account.
- Clients may write `full_name` and `school` only. `verified` is reserved for manual review by SIGNAL staff (service role / dashboard) and isn't enforced yet.
- Students are ordinary player accounts — no registration step.

## Onboarding flow

### Teacher

1. Opens `/teach` (linked from the landing footer as "for teachers") → Google sign-in (returns to `/teach`).
2. First time only: **Create your teacher account** — name (prefilled from Google), school/organization, and a confirmation they're an educator.
3. Creates a class by name. The database issues a 6-character **join code** from an unambiguous alphabet (no `0/O`, `1/I/L`).
4. **Invite students** dialog: copy the invite link (`/join/<CODE>`) or code, or **Show on projector** (full-screen code).
5. Class menu: rename, close/reopen joining (roster stays, no new students), reset join code (old code + links stop working), delete class (students keep their own game progress).

### Student

1. Opens `/join/<CODE>` or types the code at `/join` → Google sign-in (returns to the same join URL).
2. Sees the class name, the teacher's name, and a plain disclosure of what the teacher will see. Taps **JOIN CLASS**.
3. Lands on `/play`. Progress from before joining counts — the teacher sees the student's whole save.
4. Can **LEAVE** any class from `/join` at any time; the teacher loses access immediately.

Students never need a code to play — classes are opt-in.

## What teachers see (`/teach`)

The console is a standard shadcn-style dashboard (sidebar of classes, breadcrumb header, cards, table, sheets/dialogs) — deliberately not the game's terminal look. See "Design system" below.

- **Class stats:** students, active this week, average chapters cleared, stuck now, not started.
- **Chapter progress funnel:** per built chapter, how many students cleared it and how many are currently in it (in each student's current language).
- **Roster:** name/email, status, chapters cleared (n / available in their language), "now on" (chapter · step), last active, XP, 14-day activity sparkline. Sortable; filterable by status. Auto-refreshes every 60s while visible. **EXPORT CSV** (one 0/1 column per chapter).
- **Student drawer:** chapter checklist, other languages played, practice stats over 30 days (submissions, pass rate, hints, game overs, XP/level, zen idioms), a readable activity timeline, and **REMOVE FROM CLASS**.

### Status rules (`src/lib/classroom/summary.ts`)

| Status | Rule (first match wins) |
| --- | --- |
| NOT STARTED | no chapter cleared in any language and no recorded activity |
| FINISHED | cleared every chapter available in their current language |
| IDLE | no activity (save or event) for 7+ days |
| STUCK | 5+ failed submissions on their current step since it was last cleared |
| ACTIVE | otherwise |

Teachers cannot see: the code students write, their chats with Maya, or other classes' students. Teachers cannot change student progress.

## Co-teachers (`supabase/migrations/0004_co_teachers.sql`)

A class has one **owner** (the teacher who created it, `classrooms.teacher_id`) and up to **3 co-teachers** for joint supervision. Pending, unexpired invites count toward the 3, so the owner can never have more than 3 seats out at once.

### What each role can do

| | Owner | Co-teacher |
| --- | --- | --- |
| Roster, stats, chapter chart, student drawer, CSV | ✓ | ✓ (same data) |
| Invite students (link, code, projector) | ✓ | ✓ |
| Rename, close/reopen joining, reset join code, delete class | ✓ | — |
| Remove students | ✓ | — (drawer says only the owner can) |
| Invite / remove co-teachers, revoke invites | ✓ | — |
| See who teaches the class | ✓ | ✓ |
| Leave the class | — | ✓ |

Ownership transfer is not built (see Later).

### Inviting (owner)

1. Class header → **Co-teachers** → enter the colleague's email → **Invite**. `invite_co_teacher(cid, email)` checks ownership, email shape, not-yourself, not-already-a-co-teacher and the seat limit (class row locked `for update` so two invites can't take the last seat). Re-inviting the same email refreshes the 14-day expiry and returns the **same** invite id.
2. SIGNAL doesn't send email. The dialog shows the invite link `/teach/invite/<id>` with **Copy**, **Share…** (Web Share — WhatsApp etc. on Android) and **Email it** (`mailto:`). Pending invites stay listed with copy-link and revoke.
3. The link is not a secret: it only works for the Google account whose email the invite names (checked server-side against `auth.users.email`).

### Onboarding and finding shared classes (co-teacher)

Two ways in, same result:

- **Invite link** `/teach/invite/<id>` → Google sign-in (return path keeps the invite URL) → first time only, the normal teacher onboarding (name + school + educator/school-consent checkboxes; copy notes the invitation is waiting) → dashboard with the invitation card highlighted → **Accept**.
- **Just `/teach`** with the invited Google account → the dashboard lists every pending invitation addressed to that email (`my_co_teacher_invites()`): owner, school, class name, student count → **Accept** / **Decline**.

After accepting, the class appears in the sidebar under **Shared with you** (icon + "Shared by <owner>" badge in the class header) and opens straight away. The URL drops back to `/teach`.

When an invite link can't be accepted, `co_teacher_invite_preview(id)` explains why instead of a dead end: signed in with a **different Google account** (shows a masked `a•••@school.org` hint + **Switch account**), **expired**, **revoked/used**, or **already teaching** the class.

Requirements to accept (`accept_co_teacher_invite`): signed in, email matches, not expired, has a teacher account. A Google account that's a student in any class can't create a teacher account (0003 rule) and so can't co-teach.

### Students

`classroom_preview` now returns `co_teacher_names`; `/join` shows "taught by Owner · with A, B" and the disclosure names every teacher plus "any co-teacher they add later". Privacy policy updated to match.

### Data model and RLS

| Table | Purpose |
| --- | --- |
| `classroom_co_teachers` | `(classroom_id, teacher_id)`, `added_by`, `added_at`. **No insert policy** — rows come only from `accept_co_teacher_invite`. Delete: the owner (remove) or the co-teacher themself (leave). |
| `co_teacher_invites` | `id`, `classroom_id`, lower-cased `email`, `invited_by`, `expires_at` (14 days), unique per class+email. **No insert policy** — only `invite_co_teacher`. Read/delete: the owner (revoke) or the invitee by email (decline). Accepting deletes the row. |

Helpers: `is_co_teacher(cid)`, `can_view_classroom(cid)` (owner or co-teacher), `co_teaches_with(tid)`, `my_email()`, `max_co_teachers()` = 3. `teaches_student` and `is_my_teacher` are redefined to include co-teachers, which extends every 0002 policy built on them (profiles, game_state, progress_events) without touching those policies. Owner-only policies (`update/delete own classrooms`, `leave or remove`, `rotate_join_code`) are unchanged.

RPCs: `invite_co_teacher`, `my_co_teacher_invites`, `co_teacher_invite_preview`, `accept_co_teacher_invite`, `classroom_teachers(cid)` (owner first, for the dialog).

The client tolerates a database without 0004 (missing table/function → no shared classes, no invitations), so deploying the app before the migration doesn't break the console — but co-teaching won't work until it's applied.

Tested against a scratch Postgres with a stubbed `auth` schema: 58 role-by-role checks (invite limits, wrong-account accept, expiry, owner-only powers, leave/remove, student visibility). Script: `.context/pgtest/scenario.sh` in the workspace that built it; re-create from this section if needed.

## Data model (`supabase/migrations/0002_classrooms.sql`)

| Table | Purpose |
| --- | --- |
| `profiles` | display name / email / avatar. Created by trigger on sign-up, backfilled for existing users, refreshed by the client on every sign-in. |
| `teachers` | teacher accounts: `full_name`, `school`, `verified` (staff-only). Backfilled for anyone who created a class before 0003. |
| `classrooms` | `teacher_id`, `name`, unique `join_code`, `joining_open`. Insert requires a teacher account. |
| `classroom_members` | `(classroom_id, student_id)`, `joined_at`. **No insert policy** — rows are only created by the `join_classroom` RPC, so a code is the only way in. |
| `progress_events` | append-only activity log: `chapter_start`, `submit` (`{success, attempt}`), `step_complete` (`{xp, attempts}`), `chapter_complete`, `hint` (`{level}`), `game_over` (`{cause}`). |

RPCs (all `security definer`, `authenticated` only): `classroom_preview(code)` (returns teacher name + school, co-teacher names, and whether the caller is a teacher account), `join_classroom(code)`, `rotate_join_code(cid)`. Co-teacher RPCs: see Co-teachers.

### RLS summary

- Teachers: full control of their own `classrooms`; read + delete their classes' memberships; **read-only** on their students' `profiles`, `game_state`, `progress_events`.
- Students: read their own memberships and the classes/teachers they belong to; leave (delete own membership); insert their own `progress_events`. Cannot see classmates.
- Cross-table checks go through `security definer` helpers (`is_classroom_teacher`, `is_classroom_member`, `teaches_student`, `is_my_teacher`) to avoid policy recursion.

## Client architecture

- `src/lib/classroom/activity.ts` — `recordActivity()` fire-and-forget sink. `AuthProvider` sets the user via `setActivityUser()`; signed-out play records nothing. Called from `useGame` (submit / step / chapter / hint / timer game over) and `play/page.tsx` (chapter start, boss outcomes) next to the existing analytics calls.
- `src/lib/classroom/api.ts` — Supabase reads/writes, throws `ClassroomError` with player-facing messages.
- `src/lib/classroom/summary.ts` — pure roster math (tested in `summary.test.ts`).
- `src/data/classroom.ts` — built chapters in play order (`Challenge.chapter` ↔ id). **Add new chapters here** when they ship, in step with `CHAPTERS` in `play/page.tsx`.
- `src/components/teacher/` — the console: `TeacherConsole` (sign-in → teacher account → dashboard gates), `TeacherSignIn`, `TeacherOnboarding`, `TeacherDashboard` (sidebar shell), `ClassPage`, `StudentsTable`, `StudentSheet`, `charts`, `status`.
- `src/components/teacher-ui/` — shadcn-style primitives (see Design system).
- `src/components/classroom/` — the student join flow (`JoinClassroom`), in the game look.
- Sign-in return path: `signInWithGoogle(returnPath)` sets the OAuth `redirectTo` **and** stashes the path in sessionStorage (`src/lib/storage/return-path.ts`), so the round-trip lands back on `/join/<CODE>` or `/teach` even if Supabase falls back to the Site URL.

## Setup checklist

1. Apply `supabase/migrations/0002_classrooms.sql`, `0003_teacher_accounts.sql`, then `0004_co_teachers.sql` (SQL editor or `supabase db push`).
2. Supabase → Auth → URL Configuration → Redirect URLs: allow `https://<prod-domain>/**` and `http://localhost:3000/**` (needed for `/teach`, `/teach/invite/*` and `/join/*` returns).

## Design system (teacher console only)

- Primitives in `src/components/teacher-ui/` mirror shadcn/ui (new-york, neutral): Button, Card, Badge, Input/Label, Table, Dialog, Sheet, DropdownMenu, Avatar, Progress, Skeleton, Separator. Icons from `lucide-react`. Font: Geist / Geist Mono (`app/teach/layout.tsx`).
- Tokens are `tc-*` (`bg-tc-card`, `text-tc-muted-foreground`, …), defined in `globals.css` and only resolved inside `.teacher-ui`. Light by default, dark via `prefers-color-scheme`.
- Charts follow the dataviz method: one blue ramp (`tc-chart-1` cleared, `tc-chart-2` in progress), legend + hover tooltips; status badges use the reserved status hues (`tc-good`, `tc-warning`, `tc-critical`) always with an icon and label.
- `shadcn init` is intentionally not used: it would rewrite the game's global `--color-*` tokens.

## Visual QA

`test-visual/capture-classroom.mjs` drives `/teach` (signed out, onboarding, dashboard, chart hover, student sheet, filters, menu, invite, projector, dark mode, mobile) and `/join` against a faked Supabase (planted session + intercepted REST) with an 8-student fixture roster.

## Later

- Assignments / target chapter per class, due dates.
- Teacher-only notes per student.
- Transfer class ownership to a co-teacher (e.g. when the owner leaves the school).
- Send co-teacher invites by email from SIGNAL (today the owner shares the link).
- Pruning `progress_events` older than a school year.
