-- SIGNAL — co-teachers: share a class with up to 3 other teachers.
--
--   classroom_co_teachers  teacher ↔ classroom, for teachers who don't own it
--   co_teacher_invites     pending invitations, addressed to a Google email
--
-- The class owner (classrooms.teacher_id) invites a colleague by email. The
-- colleague signs in at /teach with that Google account, creates a teacher
-- account if they don't have one, and accepts. From then on they see the same
-- roster, progress and activity as the owner, and can share the join code.
--
-- The owner keeps the class settings: rename, close/reopen joining, reset the
-- join code, delete the class, remove students, and manage co-teachers.
-- A co-teacher can leave the class at any time.
--
-- Up to 3 co-teachers per class, counting pending (unexpired) invites, so the
-- owner can never have more than 3 seats out at once.
--
-- Apply after 0003_teacher_accounts.sql. Spec: spec/infrastructure/classrooms.md

-- ── Tables ──────────────────────────────────────────────────────────────────

create table if not exists public.classroom_co_teachers (
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  teacher_id   uuid not null references auth.users (id) on delete cascade,
  added_by     uuid references auth.users (id) on delete set null,
  added_at     timestamptz not null default now(),
  primary key (classroom_id, teacher_id)
);

create index if not exists classroom_co_teachers_teacher_idx on public.classroom_co_teachers (teacher_id);

create table if not exists public.co_teacher_invites (
  id           uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms (id) on delete cascade,
  -- Always stored lower-cased and trimmed (the RPC normalizes it).
  email        text not null check (email = lower(btrim(email)) and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  invited_by   uuid not null references auth.users (id) on delete cascade,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '14 days',
  unique (classroom_id, email)
);

create index if not exists co_teacher_invites_email_idx on public.co_teacher_invites (email);

-- ── Helpers ─────────────────────────────────────────────────────────────────

-- The most co-teachers (accepted + pending) one class may have.
create or replace function public.max_co_teachers()
returns int
language sql
immutable
as $$ select 3 $$;

-- The caller's sign-in email, from auth.users (authoritative — not client-set).
create or replace function public.my_email()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select lower(btrim(email)) from auth.users where id = auth.uid();
$$;

create or replace function public.is_co_teacher(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from classroom_co_teachers where classroom_id = cid and teacher_id = auth.uid());
$$;

-- Owner or co-teacher: may read the class's roster and student progress.
create or replace function public.can_view_classroom(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_classroom_teacher(cid) or public.is_co_teacher(cid);
$$;

-- Teachers who share at least one class with the caller (owner or co-teacher
-- on both sides), so co-teachers can see each other's names.
create or replace function public.co_teaches_with(tid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  with mine as (
    select id as cid from classrooms where teacher_id = auth.uid()
    union
    select classroom_id from classroom_co_teachers where teacher_id = auth.uid()
  )
  select exists (
    select 1 from mine
    where exists (select 1 from classrooms c where c.id = mine.cid and c.teacher_id = tid)
       or exists (select 1 from classroom_co_teachers x where x.classroom_id = mine.cid and x.teacher_id = tid)
  );
$$;

-- Redefine the 0002 helpers so every policy built on them (profiles,
-- game_state, progress_events) extends to co-teachers automatically.

-- True when the caller teaches (owns or co-teaches) a class this student is in.
create or replace function public.teaches_student(sid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from classroom_members m
    join classrooms c on c.id = m.classroom_id
    where m.student_id = sid
      and (
        c.teacher_id = auth.uid()
        or exists (select 1 from classroom_co_teachers x where x.classroom_id = c.id and x.teacher_id = auth.uid())
      )
  );
$$;

-- True when this user owns or co-teaches a class the caller belongs to.
create or replace function public.is_my_teacher(tid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from classroom_members m
    join classrooms c on c.id = m.classroom_id
    where m.student_id = auth.uid()
      and (
        c.teacher_id = tid
        or exists (select 1 from classroom_co_teachers x where x.classroom_id = c.id and x.teacher_id = tid)
      )
  );
$$;

-- ── Policies ────────────────────────────────────────────────────────────────

alter table public.classroom_co_teachers enable row level security;
alter table public.co_teacher_invites enable row level security;

-- classrooms: co-teachers can read (not change) the classes they share.
drop policy if exists "read classrooms" on public.classrooms;
create policy "read classrooms" on public.classrooms
  for select to authenticated
  using (teacher_id = auth.uid() or public.is_co_teacher(id) or public.is_classroom_member(id));

-- classroom_members: co-teachers read the roster. Removing stays owner-only
-- (the 0002 "leave or remove" policy is unchanged).
drop policy if exists "read memberships" on public.classroom_members;
create policy "read memberships" on public.classroom_members
  for select to authenticated
  using (student_id = auth.uid() or public.can_view_classroom(classroom_id));

-- profiles + teachers: co-teachers can see each other.
drop policy if exists "read profiles" on public.profiles;
create policy "read profiles" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.teaches_student(id) or public.is_my_teacher(id) or public.co_teaches_with(id));

drop policy if exists "read teachers" on public.teachers;
create policy "read teachers" on public.teachers
  for select to authenticated
  using (id = auth.uid() or public.is_my_teacher(id) or public.co_teaches_with(id));

-- classroom_co_teachers: everyone teaching the class can see who else does.
-- Rows are only created by accept_co_teacher_invite (no insert policy). The
-- owner can remove a co-teacher; a co-teacher can leave.
drop policy if exists "read co-teachers" on public.classroom_co_teachers;
create policy "read co-teachers" on public.classroom_co_teachers
  for select to authenticated
  using (public.can_view_classroom(classroom_id));

drop policy if exists "remove or leave co-teaching" on public.classroom_co_teachers;
create policy "remove or leave co-teaching" on public.classroom_co_teachers
  for delete to authenticated
  using (teacher_id = auth.uid() or public.is_classroom_teacher(classroom_id));

-- co_teacher_invites: the owner sees and revokes their class's invites; the
-- invitee sees and declines invites addressed to their email. Created only by
-- invite_co_teacher (no insert policy) so the 3-seat limit holds.
drop policy if exists "read invites" on public.co_teacher_invites;
create policy "read invites" on public.co_teacher_invites
  for select to authenticated
  using (public.is_classroom_teacher(classroom_id) or email = public.my_email());

drop policy if exists "revoke or decline invites" on public.co_teacher_invites;
create policy "revoke or decline invites" on public.co_teacher_invites
  for delete to authenticated
  using (public.is_classroom_teacher(classroom_id) or email = public.my_email());

-- ── RPCs ────────────────────────────────────────────────────────────────────

-- Owner invites a colleague by email. Re-inviting the same email refreshes the
-- expiry and returns the same invite id (so the link the owner shares is stable).
create or replace function public.invite_co_teacher(cid uuid, invitee_email text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  addr text := lower(btrim(invitee_email));
  c classrooms%rowtype;
  existing uuid;
  seats int;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  -- Lock the class row so two invites can't both take the last seat.
  select * into c from classrooms where id = cid for update;
  if not found or c.teacher_id <> auth.uid() then
    raise exception 'only the class owner can invite co-teachers' using errcode = '42501';
  end if;
  if addr !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'that doesn''t look like an email address' using errcode = 'P0001';
  end if;
  if addr = public.my_email() then
    raise exception 'that''s your own email — you already teach this class' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from classroom_co_teachers x join auth.users u on u.id = x.teacher_id
    where x.classroom_id = cid and lower(u.email) = addr
  ) then
    raise exception 'that teacher already co-teaches this class' using errcode = 'P0001';
  end if;

  select id into existing from co_teacher_invites where classroom_id = cid and email = addr;
  if existing is not null then
    update co_teacher_invites set expires_at = now() + interval '14 days', invited_by = auth.uid() where id = existing;
    return existing;
  end if;

  select
    (select count(*) from classroom_co_teachers where classroom_id = cid)
    + (select count(*) from co_teacher_invites where classroom_id = cid and expires_at > now())
  into seats;
  if seats >= public.max_co_teachers() then
    raise exception 'a class can have up to 3 co-teachers — remove one or revoke an invite first' using errcode = 'P0001';
  end if;

  -- Clear an expired invite for this address before re-issuing.
  delete from co_teacher_invites where classroom_id = cid and email = addr;
  insert into co_teacher_invites (classroom_id, email, invited_by)
  values (cid, addr, auth.uid())
  returning id into existing;
  return existing;
end;
$$;

-- Pending invites addressed to the caller's email, with what they need to decide.
create or replace function public.my_co_teacher_invites()
returns table (
  invite_id uuid,
  classroom_id uuid,
  classroom_name text,
  owner_name text,
  owner_school text,
  student_count int,
  expires_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    i.id,
    c.id,
    c.name,
    coalesce(nullif(t.full_name, ''), nullif(p.display_name, ''), 'A teacher'),
    coalesce(t.school, ''),
    (select count(*)::int from classroom_members m where m.classroom_id = c.id),
    i.expires_at
  from co_teacher_invites i
  join classrooms c on c.id = i.classroom_id
  left join teachers t on t.id = c.teacher_id
  left join profiles p on p.id = c.teacher_id
  where i.email = public.my_email()
    and i.expires_at > now()
    and c.teacher_id <> auth.uid()
    and not exists (select 1 from classroom_co_teachers x where x.classroom_id = c.id and x.teacher_id = auth.uid())
  order by i.created_at;
$$;

-- What an invite link shows before (or instead of) accepting — including when
-- the caller is signed in with a different Google account than the invite's.
create or replace function public.co_teacher_invite_preview(invite uuid)
returns table (
  classroom_name text,
  owner_name text,
  invited_email_hint text,
  for_you boolean,
  expired boolean,
  already_teaching boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.name,
    coalesce(nullif(t.full_name, ''), nullif(p.display_name, ''), 'A teacher'),
    -- j•••@school.org — enough to pick the right account, not the full address.
    left(i.email, 1) || '•••@' || split_part(i.email, '@', 2),
    i.email = public.my_email(),
    i.expires_at <= now(),
    c.teacher_id = auth.uid()
      or exists (select 1 from classroom_co_teachers x where x.classroom_id = c.id and x.teacher_id = auth.uid())
  from co_teacher_invites i
  join classrooms c on c.id = i.classroom_id
  left join teachers t on t.id = c.teacher_id
  left join profiles p on p.id = c.teacher_id
  where i.id = invite;
$$;

-- Accept: needs a teacher account signed in with the invited email.
create or replace function public.accept_co_teacher_invite(invite uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  i co_teacher_invites%rowtype;
  owner uuid;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  select * into i from co_teacher_invites where id = invite;
  if not found then
    raise exception 'this invite was revoked or already used' using errcode = 'P0002';
  end if;
  if i.email <> public.my_email() then
    raise exception 'this invite is for a different google account' using errcode = '42501';
  end if;
  if i.expires_at <= now() then
    raise exception 'this invite has expired — ask the class owner to send a new one' using errcode = 'P0001';
  end if;
  if not public.is_teacher(auth.uid()) then
    raise exception 'create your teacher account first' using errcode = 'P0001';
  end if;
  select teacher_id into owner from classrooms where id = i.classroom_id for update;
  if owner = auth.uid() then
    delete from co_teacher_invites where id = invite;
    return i.classroom_id;
  end if;
  -- The invite already holds a seat, so this can't exceed the limit unless the
  -- data was changed by hand; check anyway.
  if (select count(*) from classroom_co_teachers where classroom_id = i.classroom_id) >= public.max_co_teachers() then
    raise exception 'this class already has 3 co-teachers' using errcode = 'P0001';
  end if;
  insert into classroom_co_teachers (classroom_id, teacher_id, added_by)
  values (i.classroom_id, auth.uid(), i.invited_by)
  on conflict do nothing;
  delete from co_teacher_invites where id = invite;
  return i.classroom_id;
end;
$$;

-- Everyone teaching a class (owner first), for the Teachers dialog.
create or replace function public.classroom_teachers(cid uuid)
returns table (
  teacher_id uuid,
  full_name text,
  school text,
  email text,
  avatar_url text,
  is_owner boolean,
  added_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select * from (
    select c.teacher_id, coalesce(nullif(t.full_name, ''), p.display_name, ''), coalesce(t.school, ''), p.email, p.avatar_url, true, c.created_at
    from classrooms c
    left join teachers t on t.id = c.teacher_id
    left join profiles p on p.id = c.teacher_id
    where c.id = cid and public.can_view_classroom(cid)
    union all
    select x.teacher_id, coalesce(nullif(t.full_name, ''), p.display_name, ''), coalesce(t.school, ''), p.email, p.avatar_url, false, x.added_at
    from classroom_co_teachers x
    left join teachers t on t.id = x.teacher_id
    left join profiles p on p.id = x.teacher_id
    where x.classroom_id = cid and public.can_view_classroom(cid)
  ) rows
  order by 6 desc, 7;
$$;

-- The student-facing preview now also names the co-teachers, so the
-- disclosure ("who will see your progress") is complete.
drop function if exists public.classroom_preview(text);
create function public.classroom_preview(code text)
returns table (
  classroom_id uuid,
  name text,
  teacher_name text,
  teacher_school text,
  co_teacher_names text[],
  joining_open boolean,
  already_member boolean,
  is_teacher boolean,
  caller_is_teacher boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id,
    c.name,
    coalesce(nullif(t.full_name, ''), nullif(p.display_name, ''), 'your teacher'),
    coalesce(t.school, ''),
    coalesce((
      select array_agg(coalesce(nullif(ct.full_name, ''), nullif(cp.display_name, ''), 'a co-teacher') order by x.added_at)
      from classroom_co_teachers x
      left join teachers ct on ct.id = x.teacher_id
      left join profiles cp on cp.id = x.teacher_id
      where x.classroom_id = c.id
    ), '{}'),
    c.joining_open,
    exists (select 1 from classroom_members m where m.classroom_id = c.id and m.student_id = auth.uid()),
    c.teacher_id = auth.uid() or public.is_co_teacher(c.id),
    public.is_teacher(auth.uid())
  from classrooms c
  left join teachers t on t.id = c.teacher_id
  left join profiles p on p.id = c.teacher_id
  where c.join_code = upper(btrim(code));
$$;

-- join_classroom: co-teachers can't join their own class as students either
-- (teacher accounts already can't join any class, so this is belt and braces).
create or replace function public.join_classroom(code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  c classrooms%rowtype;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  select * into c from classrooms where join_code = upper(btrim(code));
  if not found then
    raise exception 'no class with that code' using errcode = 'P0002';
  end if;
  if c.teacher_id = auth.uid() or public.is_co_teacher(c.id) then
    raise exception 'you teach this class' using errcode = 'P0001';
  end if;
  if public.is_teacher(auth.uid()) then
    raise exception 'teacher accounts can''t join classes as students' using errcode = 'P0001';
  end if;
  if exists (select 1 from classroom_members where classroom_id = c.id and student_id = auth.uid()) then
    return c.id;
  end if;
  if not c.joining_open then
    raise exception 'this class is closed to new students' using errcode = 'P0001';
  end if;
  insert into classroom_members (classroom_id, student_id) values (c.id, auth.uid());
  return c.id;
end;
$$;

-- ── Grants ──────────────────────────────────────────────────────────────────

revoke all on function public.my_email() from public, anon;
revoke all on function public.is_co_teacher(uuid) from public, anon;
revoke all on function public.can_view_classroom(uuid) from public, anon;
revoke all on function public.co_teaches_with(uuid) from public, anon;
revoke all on function public.invite_co_teacher(uuid, text) from public, anon;
revoke all on function public.my_co_teacher_invites() from public, anon;
revoke all on function public.co_teacher_invite_preview(uuid) from public, anon;
revoke all on function public.accept_co_teacher_invite(uuid) from public, anon;
revoke all on function public.classroom_teachers(uuid) from public, anon;
revoke all on function public.classroom_preview(text) from public, anon;

grant execute on function public.my_email() to authenticated;
grant execute on function public.is_co_teacher(uuid) to authenticated;
grant execute on function public.can_view_classroom(uuid) to authenticated;
grant execute on function public.co_teaches_with(uuid) to authenticated;
grant execute on function public.invite_co_teacher(uuid, text) to authenticated;
grant execute on function public.my_co_teacher_invites() to authenticated;
grant execute on function public.co_teacher_invite_preview(uuid) to authenticated;
grant execute on function public.accept_co_teacher_invite(uuid) to authenticated;
grant execute on function public.classroom_teachers(uuid) to authenticated;
grant execute on function public.classroom_preview(text) to authenticated;
