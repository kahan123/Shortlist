import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { officeOf, peopleAt, tell } from '../common/news';
import type { Person } from '../common/session';
import { type Db, insertMany, openDb } from '../db/db';
import { canMove, type Facts, type Wants, whyNot } from '../rules';

export interface NewDrive {
  company_id?: string;
  title: string;
  kind: 'job' | 'internship';
  place: string;
  ctc: number;
  about: string;
  skills: string[];
  branches: string[];
  min_cgpa: number;
  max_backlogs: number;
  grad_year: number;
  apply_by: string;
}
const DRIVE = `d.*, c.name as company, c.about as company_about, c.site as company_site`;
export const STAGE_WORDS: Record<string, string> = { applied: 'back to applied', test: 'through to the test', interview: 'through to the interview', rejected: 'not selected', withdrawn: 'withdrawn' };

/** Everything the rules need to know about a student, in one row. */
export async function factsOf(db: Db, id: string): Promise<Facts> {
  return (await db.one<Facts>(
    `select s.branch, s.cgpa, s.backlogs, s.grad_year, s.verified,
       (select max(o.ctc) from offers o join applications a on a.id = o.application_id where a.student_id = s.user_id and o.status = 'accepted') as accepted_ctc
     from students s where s.user_id = $1`,
    [id]
  ))!;
}

@Injectable()
export class DrivesService {
  /** A drive, if this person may see it. Every route about a drive starts here. */
  async get(me: Person, id: string): Promise<Wants & { id: string; title: string; company: string; company_id: string; campus_id: string }> {
    const db = await openDb();
    const d = await db.one(`select ${DRIVE} from drives d join companies c on c.id = d.company_id where d.id = $1 and d.campus_id = $2`, [id, me.campus_id]);
    if (!d || (me.role === 'company' && d.company_id !== me.company_id) || (me.role === 'student' && d.status === 'pending')) throw new NotFoundException('That drive isn’t here.');
    return d;
  }

  async list(me: Person) {
    const db = await openDb();
    if (me.role === 'student') {
      const facts = await factsOf(db, me.id);
      const drives = await db.rows(
        `select ${DRIVE}, a.stage, a.id as application_id from drives d join companies c on c.id = d.company_id
         left join applications a on a.drive_id = d.id and a.student_id = $2
         where d.campus_id = $1 and d.status <> 'pending' order by (d.status = 'open' and d.apply_by > now()) desc, d.apply_by`,
        [me.campus_id, me.id]
      );
      return drives.map((d) => ({ ...d, no: d.stage ? [] : whyNot(facts, d) }));
    }
    return db.rows(
      `select ${DRIVE}, count(a.id)::int as applicants, (count(a.id) filter (where a.stage = 'hired'))::int as hired
       from drives d join companies c on c.id = d.company_id left join applications a on a.drive_id = d.id and a.stage <> 'withdrawn'
       where d.campus_id = $1 and ($2::uuid is null or d.company_id = $2) group by d.id, c.id
       order by array_position(array['pending', 'open', 'closed'], d.status), d.apply_by`,
      [me.campus_id, me.role === 'company' ? me.company_id : null]
    );
  }

  async open(me: Person, id: string) {
    const db = await openDb();
    const drive = await this.get(me, id);
    const test = await db.one(
      `select t.id, t.title, t.minutes, t.minus, t.pass_mark, t.opens_at, t.closes_at, (select count(*) from questions q where q.test_id = t.id)::int as questions,
         (select coalesce(sum(marks), 0) from questions q where q.test_id = t.id)::int as marks from tests t where t.drive_id = $1`,
      [id]
    );
    if (me.role !== 'student') {
      const stages = await db.rows(`select stage, count(*)::int as n from applications where drive_id = $1 group by stage`, [id]);
      return { drive, test, stages: Object.fromEntries(stages.map((s) => [s.stage, s.n])) };
    }
    const facts = await factsOf(db, me.id);
    const mine = await db.one(`select id, stage, created_at from applications where drive_id = $1 and student_id = $2`, [id, me.id]);
    if (!mine) return { drive, test, mine: null, no: whyNot(facts, drive) };
    const [steps, attempt, slots, offer] = await Promise.all([
      db.rows(`select stage, note, by_name, at from steps where application_id = $1 order by id`, [mine.id]),
      test && db.one(`select id, started_at, ends_at, submitted_at, case when $2 < now() then score end as score from attempts where test_id = $1 and student_id = $3`, [test.id, test.closes_at, me.id]),
      mine.stage === 'interview' ? db.rows(`select id, starts_at, minutes, place, application_id = $2 as mine from slots where drive_id = $1 and (application_id is null or application_id = $2) order by starts_at`, [id, mine.id]) : [],
      db.one(`select * from offers where application_id = $1`, [mine.id]),
    ]);
    return { drive, test, mine: { ...mine, steps, attempt, slots, offer }, no: [] };
  }

  async create(me: Person, b: NewDrive) {
    const db = await openDb();
    const company = me.role === 'company' ? me.company_id : b.company_id;
    const c = company && (await db.one<{ name: string; approved: boolean }>(`select name, approved from companies where id = $1 and campus_id = $2`, [company, me.campus_id]));
    if (!c) throw new BadRequestException('Choose a company.');
    if (!c.approved) throw new ForbiddenException('The placement cell still has to approve this company.');
    if (new Date(b.apply_by) < new Date()) throw new BadRequestException('The last date to apply is in the past.');
    const id = randomUUID();
    const status = me.role === 'office' ? 'open' : 'pending';
    await db.tx(async (db) => {
      await db.rows(
        `insert into drives (id, campus_id, company_id, title, kind, place, ctc, about, skills, branches, min_cgpa, max_backlogs, grad_year, apply_by, status)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
        [id, me.campus_id, company, b.title, b.kind, b.place, b.ctc, b.about, b.skills, b.branches, b.min_cgpa, b.max_backlogs, b.grad_year, b.apply_by, status]
      );
      if (status === 'pending') await tell(db, await officeOf(db, me.campus_id), `${c.name} sent a drive to approve: ${b.title}.`, `/app/drives/${id}`);
      else await this.announce(db, id);
    });
    return { id };
  }

  /** Tells every student who can apply, and only them. */
  private async announce(db: Db, id: string) {
    const d = (await db.one(`select ${DRIVE} from drives d join companies c on c.id = d.company_id where d.id = $1`, [id]))!;
    const fits = await db.rows<{ user_id: string }>(
      `select s.user_id from students s join users u on u.id = s.user_id
       where u.campus_id = $1 and s.verified and s.branch = any($2) and s.cgpa >= $3 and s.backlogs <= $4 and s.grad_year = $5`,
      [d.campus_id, d.branches, d.min_cgpa, d.max_backlogs, d.grad_year]
    );
    await tell(db, fits.map((f) => f.user_id), `${d.company} is hiring: ${d.title}, ${d.ctc} LPA. You can apply.`, `/app/drives/${id}`);
  }

  async setStatus(me: Person, id: string, status: 'open' | 'closed') {
    const db = await openDb();
    const d = await this.get(me, id);
    if (me.role === 'company' && (d.status === 'pending' || status === 'open')) throw new ForbiddenException('Only the placement cell can open a drive.');
    await db.tx(async (db) => {
      await db.rows(`update drives set status = $2 where id = $1`, [id, status]);
      if (d.status === 'pending' && status === 'open') {
        await this.announce(db, id);
        await tell(db, await peopleAt(db, d.company_id), `${d.title} is approved and open.`, `/app/drives/${id}`);
      }
    });
    return { ok: true };
  }

  async apply(me: Person, id: string) {
    const db = await openDb();
    const d = await this.get(me, id);
    // Asked again here: what the page showed could be old, or made up.
    const no = whyNot(await factsOf(db, me.id), d);
    if (no.length) throw new ForbiddenException(no[0]);
    return db.tx(async (db) => {
      const a = await db.one<{ id: string }>(
        `insert into applications (id, drive_id, student_id) values ($1, $2, $3)
         on conflict (drive_id, student_id) do update set stage = 'applied' where applications.stage = 'withdrawn' returning id`,
        [randomUUID(), id, me.id]
      );
      if (!a) throw new BadRequestException('You already applied.');
      await db.rows(`insert into steps (application_id, stage, by_name) values ($1, 'applied', $2)`, [a.id, me.name]);
      return a;
    });
  }

  async withdraw(me: Person, applicationId: string) {
    const db = await openDb();
    await db.tx(async (db) => {
      const a = await db.one(`update applications set stage = 'withdrawn' where id = $1 and student_id = $2 and stage in ('applied', 'test', 'interview') returning id`, [applicationId, me.id]);
      if (!a) throw new BadRequestException('This application can’t be withdrawn any more.');
      await db.rows(`update slots set application_id = null where application_id = $1`, [applicationId]);
      await db.rows(`insert into steps (application_id, stage, by_name) values ($1, 'withdrawn', $2)`, [applicationId, me.name]);
    });
    return { ok: true };
  }

  async applicants(me: Person, id: string) {
    await this.get(me, id);
    const db = await openDb();
    return db.rows(
      `select a.id, a.stage, a.created_at, u.id as student_id, u.name, s.roll, s.branch, s.cgpa, s.backlogs, s.skills, s.headline,
         t.score, t.submitted_at, t.away, sl.starts_at as slot, o.status as offer
       from applications a join students s on s.user_id = a.student_id join users u on u.id = s.user_id
       left join tests te on te.drive_id = a.drive_id left join attempts t on t.test_id = te.id and t.student_id = a.student_id
       left join slots sl on sl.application_id = a.id left join offers o on o.application_id = a.id
       where a.drive_id = $1 and a.stage <> 'withdrawn' order by t.score desc nulls last, s.cgpa desc, u.name`,
      [id]
    );
  }

  /** Moves many people at once: the shortlist. Either everyone moves, or nobody does. */
  async move(me: Person, driveId: string, ids: string[], to: string, note: string) {
    const d = await this.get(me, driveId);
    const db = await openDb();
    return db.tx(async (db) => {
      const list = await db.rows<{ id: string; stage: string; student_id: string; name: string }>(
        `select a.id, a.stage, a.student_id, u.name from applications a join users u on u.id = a.student_id where a.drive_id = $1 and a.id = any($2) for update of a`,
        [driveId, ids]
      );
      const stuck = list.find((a) => !canMove(a.stage, to));
      if (stuck) throw new BadRequestException(`${stuck.name} can’t go from “${stuck.stage}” to “${to}”.`);
      await db.rows(`update applications set stage = $2 where id = any($1)`, [list.map((a) => a.id), to]);
      if (to !== 'interview') await db.rows(`update slots set application_id = null where application_id = any($1)`, [list.map((a) => a.id)]);
      await insertMany(db, 'steps', { application_id: 'uuid', stage: 'text', note: 'text', by_name: 'text' }, list.map((a) => ({ application_id: a.id, stage: to, note, by_name: me.company || me.campus })));
      await tell(db, list.map((a) => a.student_id), `${d.company}, ${d.title}: you are ${STAGE_WORDS[to]}.`, `/app/drives/${driveId}`);
      return { moved: list.length };
    });
  }

  async mine(me: Person) {
    const db = await openDb();
    return db.rows(
      `select a.id, a.stage, a.created_at, d.id as drive_id, d.title, d.ctc, d.kind, c.name as company, sl.starts_at as slot, sl.place as slot_place,
         t.opens_at, t.closes_at, at.submitted_at, o.id as offer_id, o.status as offer, o.respond_by,
         (select max(s.at) from steps s where s.application_id = a.id) as moved_at
       from applications a join drives d on d.id = a.drive_id join companies c on c.id = d.company_id
       left join slots sl on sl.application_id = a.id left join tests t on t.drive_id = d.id left join attempts at on at.test_id = t.id and at.student_id = a.student_id
       left join offers o on o.application_id = a.id
       where a.student_id = $1 order by (a.stage in ('rejected', 'withdrawn')), moved_at desc`,
      [me.id]
    );
  }
}
