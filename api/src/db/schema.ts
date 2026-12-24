/** The tables. Safe to run on every start: nothing here changes a table that already exists. */
export const SCHEMA = [
  `create table if not exists secrets (key text primary key, value text not null)`,

  // Every college is separate. A demo gets a college of its own, which disappears after two days.
  `create table if not exists campuses (
    id uuid primary key, name text not null, join_code text not null unique,
    grad_year int not null, demo boolean not null default false, created_at timestamptz not null default now())`,

  `create table if not exists companies (
    id uuid primary key, campus_id uuid not null references campuses on delete cascade,
    name text not null, about text not null default '', site text not null default '', approved boolean not null default false,
    unique (campus_id, name))`,

  `create table if not exists users (
    id uuid primary key, campus_id uuid not null references campuses on delete cascade,
    role text not null check (role in ('student', 'company', 'office')),
    company_id uuid references companies on delete cascade,
    name text not null, email text not null unique, pass_hash text not null default '',
    created_at timestamptz not null default now())`,

  // What the placement cell has checked (marks, backlogs) and what the student writes (skills, projects).
  `create table if not exists students (
    user_id uuid primary key references users on delete cascade,
    roll text not null, branch text not null, grad_year int not null,
    cgpa numeric(4,2) not null check (cgpa between 0 and 10), backlogs int not null default 0 check (backlogs >= 0),
    verified boolean not null default false,
    phone text not null default '', city text not null default '', headline text not null default '',
    skills text[] not null default '{}', projects jsonb not null default '[]', links jsonb not null default '[]')`,

  `create table if not exists drives (
    id uuid primary key, campus_id uuid not null references campuses on delete cascade,
    company_id uuid not null references companies on delete cascade,
    title text not null, kind text not null check (kind in ('job', 'internship')), place text not null default '',
    ctc numeric(5,2) not null check (ctc >= 0), about text not null default '', skills text[] not null default '{}',
    branches text[] not null, min_cgpa numeric(4,2) not null default 0, max_backlogs int not null default 0, grad_year int not null,
    apply_by timestamptz not null, status text not null default 'pending' check (status in ('pending', 'open', 'closed')),
    created_at timestamptz not null default now())`,

  // One application per student and drive: the database refuses a second one, however fast someone clicks.
  `create table if not exists applications (
    id uuid primary key, drive_id uuid not null references drives on delete cascade,
    student_id uuid not null references students (user_id) on delete cascade,
    stage text not null default 'applied' check (stage in ('applied', 'test', 'interview', 'offer', 'hired', 'rejected', 'withdrawn')),
    created_at timestamptz not null default now(), unique (drive_id, student_id))`,
  `create index if not exists applications_student on applications (student_id)`,

  `create table if not exists steps (
    id bigint generated always as identity primary key, application_id uuid not null references applications on delete cascade,
    stage text not null, note text not null default '', by_name text not null default '', at timestamptz not null default now())`,
  `create index if not exists steps_application on steps (application_id)`,

  `create table if not exists tests (
    id uuid primary key, drive_id uuid not null unique references drives on delete cascade,
    title text not null, minutes int not null check (minutes between 1 and 240),
    minus numeric(3,2) not null default 0, pass_mark int not null default 0,
    opens_at timestamptz not null, closes_at timestamptz not null, check (closes_at > opens_at))`,

  `create table if not exists questions (
    id uuid primary key, test_id uuid not null references tests on delete cascade, position int not null,
    topic text not null default 'General', text text not null, options jsonb not null, answer int not null, marks int not null default 1)`,
  `create index if not exists questions_test on questions (test_id)`,

  // ends_at is decided by the server when the test starts. The clock in the browser is only for show.
  `create table if not exists attempts (
    id uuid primary key, test_id uuid not null references tests on delete cascade,
    student_id uuid not null references students (user_id) on delete cascade,
    question_order uuid[] not null, answers jsonb not null default '{}', away int not null default 0,
    started_at timestamptz not null default now(), ends_at timestamptz not null, submitted_at timestamptz,
    score numeric(6,2), unique (test_id, student_id))`,

  // application_id is unique: one person per slot, and one slot per person.
  `create table if not exists slots (
    id uuid primary key, drive_id uuid not null references drives on delete cascade,
    starts_at timestamptz not null, minutes int not null, place text not null default '',
    application_id uuid unique references applications on delete set null)`,
  `create index if not exists slots_drive on slots (drive_id)`,

  `create table if not exists offers (
    id uuid primary key, application_id uuid not null unique references applications on delete cascade,
    ctc numeric(5,2) not null, joining date not null, respond_by timestamptz not null, note text not null default '',
    status text not null default 'sent' check (status in ('sent', 'accepted', 'declined')),
    created_at timestamptz not null default now(), answered_at timestamptz)`,

  `create table if not exists notices (
    id uuid primary key, campus_id uuid not null references campuses on delete cascade,
    title text not null, body text not null, by_name text not null, at timestamptz not null default now())`,

  `create table if not exists news (
    id bigint generated always as identity primary key, user_id uuid not null references users on delete cascade,
    text text not null, link text not null default '', read boolean not null default false, at timestamptz not null default now())`,
  `create index if not exists news_user on news (user_id, id desc)`,
];
