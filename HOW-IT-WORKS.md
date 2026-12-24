# How Shortlist works

This is the guide to the code: what happens when somebody presses a button, why it is built this way, and what an interviewer may ask about it. Read it with the files open next to it.

## The picture

```
browser ──► web/ (Next.js pages) ──► /api/… is passed on ──► api/ (NestJS) ──► PostgreSQL
```

- The browser only ever talks to one address. `web/next.config.mjs` passes everything under `/api` to the server. That keeps the sign-in cookie on the same site, so there is nothing to configure for CORS.
- `api/` decides everything. The pages show what they are told, and may hide a button, but never decide whether something is allowed.

## Where to find things

| You want | Look in |
| --- | --- |
| The rules (who may apply, marks, moves) | `api/src/rules.ts` |
| The tables | `api/src/db/schema.ts` |
| How SQL is called | `api/src/db/db.ts` |
| Who is asking and may they | `api/src/common/session.ts` |
| Drives, applying, the shortlist | `api/src/drives/` |
| The online test | `api/src/tests/tests.controller.ts` |
| Interview times and offers | `api/src/hiring/hiring.controller.ts` |
| Résumés, students, numbers | `api/src/people/people.controller.ts` |
| The demo college | `api/src/db/seed.ts` |
| The pages | `web/src/app/`, bigger pieces in `web/src/parts/` |
| Buttons, dialogs, messages | `web/src/lib/ui.tsx` |

## One request, step by step

A student presses **Apply**.

1. `StudentDrive.tsx` calls `api('/drives/…/apply', 'POST')`.
2. `SessionGuard` runs before every route. It reads the cookie, checks its signature, and loads the person **from the database**. The route says `@For('student')`, so a company gets a 403.
3. The body, if there is one, goes through a Zod schema (`checked(…)`). Wrong data never reaches the code behind it.
4. `DrivesService.apply` loads the student's facts and calls `whyNot(facts, drive)`. That function returns a list of reasons in words. Empty means yes. **The same function** fills the list the student saw, so page and server can't disagree.
5. Inside a transaction it inserts the application and the first step of its history.
6. If the student already applied, `unique (drive_id, student_id)` stops the second row, even when two clicks arrive together.

## The five parts worth explaining

### 1. Rules as plain functions

`rules.ts` has no database and no web in it. `whyNot`, `mark`, `canMove` and `median` take values and return values. That makes them easy to test (one line each) and easy to find when a rule changes.

### 2. The test and its clock

- When a student starts, the server writes `ends_at` in the attempt. That is the only clock that counts. The browser gets “milliseconds left” and counts down from there, so a wrong laptop clock changes nothing.
- Every student gets the questions in their own order, saved with the attempt. A reload shows the same order.
- The right answers are never sent to the browser while the test runs.
- Each click is saved by itself. Without internet the click stays in a list, the page says “Not saved yet, trying again”, and it is sent every three seconds until it arrives.
- A test nobody handed in is closed by whoever looks at it next (`handIn`). There is no timer job that could fail at night.
- Marks are shown after the test closes for everyone. Otherwise the first student could tell the others the answers.
- Leaving the page is counted and shown to the company. It is information, not proof, so it changes no marks.

### 3. Two people, one interview time

This is the classic race. Both read “free”, both write. The server does it in one statement that includes the check:

```sql
update slots set application_id = $2 where id = $1 and application_id is null returning starts_at
```

Postgres locks the row, so the second update waits, looks again, finds it taken and changes nothing. No rows changed means “somebody was faster”, and that student is told. Because `application_id` is also `unique`, one person can't hold two times. Changing to another time frees the old one in the same transaction, so whoever loses the race keeps what they had.

### 4. One yes changes five things

Accepting an offer:

1. marks the offer accepted,
2. moves that application to “hired”,
3. withdraws the student's smaller applications,
4. gives their interview times back,
5. tells the company and the placement cell.

All of it happens in **one transaction**. If step 4 fails, step 1 never happened. The transaction starts by locking the student's row (`select … for update`), so pressing yes and no at the same moment can't both win.

The rule for “smaller”: after a yes you stay in the running only where the pay is at least 1.8 times as much. Many colleges call that the dream offer rule. It is one constant, `DREAM`.

### 5. Moving the shortlist

A company marks twenty people and presses “To the interview”. `move` locks those rows, checks each one with `canMove`, and moves them all or none. If one of them already has an offer, nobody moves and the message says who is in the way.

## Sign-in and safety

- Passwords are hashed with bcrypt, which adds a salt of its own to each. The password itself is stored nowhere.
- The session is a signed token (JWT) in a cookie that scripts can't read (`httpOnly`) and other sites can't send (`sameSite: lax`).
- The role is read from the database on every request, never from the token or the page.
- Every query for a college's data has the college's id in it, so one college can't see another.
- All values go to Postgres as parameters (`$1`), never glued into the SQL. That is what stops SQL injection.
- Links in résumés must start with `http`, so nobody can store a `javascript:` link for a recruiter to click.

## The database in one minute

`campuses` → `users` → `students`; `companies` → `drives` → `applications` → `steps` (history), `slots`, `offers`; `drives` → `tests` → `questions`, `attempts`.

Things the database itself guarantees, whatever the code does: one application per student and drive, one attempt per test, one person per time, one offer per application, a CGPA between 0 and 10, only known stages.

## The pages

- `useLoad(path)` loads data and gives `reload`. After an action the page loads its data again. It is simple, and always what the server says.
- `Ready` shows the waiting state, the error with “Try again”, or the page.
- GSAP's Flip plugin does the lists: remember where everything is, change the list, animate from old to new. On the front page the word “Shortlist” is a variable font whose width follows how many people are left.
- People who ask their computer for less motion get none (`prefers-reduced-motion`).

## Questions you may be asked

**Why NestJS and not only Next.js?**
The rules, the test clock and the transactions deserve a server that can be tested without any page. Nest gives guards for roles, modules, and one place where a request comes in. A phone app could use the same server tomorrow.

**Why no ORM?**
The interesting parts here are locks, transactions and reports. In SQL they are short and exact. All SQL goes through three functions in `db.ts`, always with parameters.

**What happens when two students book the same time?**
See part 3. The check and the write are one statement, and the row lock puts the two in a queue.

**Could a student cheat by changing the page?**
They can change what they see. The server doesn't have the right answers in anything it sends, writes down the end time itself, refuses answers after it, and checks the rules again on every action.

**Why is the score not computed in the browser?**
Because then the browser would need the answers.

**What if the server stops in the middle of a test?**
Every answer was saved when it was clicked. After a restart the student opens the test again and goes on with the time that is left.

**How would this grow to 500 colleges?**
The server keeps nothing in memory, so more copies can run next to each other. The first thing I would add is a queue for the news lines, then page-by-page loading in the student list, and a copy of the database for reports.

**What is the hardest part?**
Deciding what a “yes” does. If the other applications were closed in separate steps, an error in between would leave a student hired with an interview still booked. That is why it is one transaction that first locks the student's row.

**What would you do next?**
Email next to the news in the app, uploads for certificates, and a second placement officer who has to confirm changes to marks.
