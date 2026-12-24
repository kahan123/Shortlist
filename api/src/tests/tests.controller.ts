import { BadRequestException, Body, Controller, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { checked } from '../common/body';
import { For, Me, type Person } from '../common/session';
import { type Db, insertMany, openDb } from '../db/db';
import { DrivesService } from '../drives/drives.service';
import { mark, type Question, shuffled } from '../rules';

const Id = () => Param('id', ParseUUIDPipe);
const when = z.string().refine((s) => !isNaN(Date.parse(s)), 'Choose a day and a time.');
const Paper = z
  .object({
    title: z.string().trim().min(3, 'Give the test a title.').max(120),
    minutes: z.coerce.number().int().min(1).max(240),
    minus: z.coerce.number().min(0).max(1),
    pass_mark: z.coerce.number().int().min(0),
    opens_at: when,
    closes_at: when,
    questions: z
      .array(z.object({ topic: z.string().trim().max(40).default('General'), text: z.string().trim().min(3, 'A question has no text.').max(1000), options: z.array(z.string().trim().min(1, 'An option is empty.').max(300)).min(2, 'Every question needs at least two options.').max(6), answer: z.number().int().min(0), marks: z.coerce.number().int().min(1).max(20) }).refine((q) => q.answer < q.options.length, 'Mark the right answer of every question.'))
      .min(1, 'Add at least one question.').max(200),
  })
  .refine((t) => new Date(t.closes_at) > new Date(t.opens_at), 'The test has to close after it opens.');

/** A test that ran out of time is handed in with whatever was saved. Whoever looks next does it. */
async function handIn(db: Db, attemptId: string, late: boolean) {
  await db.tx(async (db) => {
    const a = await db.one(`select a.*, t.minus from attempts a join tests t on t.id = a.test_id where a.id = $1 for update of a`, [attemptId]);
    if (!a || a.submitted_at) return;
    const questions = await db.rows<Question>(`select id, answer, marks, topic from questions where test_id = $1`, [a.test_id]);
    const { score } = mark(questions, a.answers, a.minus);
    await db.rows(`update attempts set submitted_at = ${late ? 'ends_at' : 'least(now(), ends_at)'}, score = $2 where id = $1`, [attemptId, score]);
  });
}
/** Seconds of grace for an answer that was clicked in time but travelled slowly. */
const GRACE = 5;

@Controller()
export class TestsController {
  constructor(private readonly drives: DrivesService) {}

  @Get('drives/:id/paper') @For('company', 'office') async paper(@Me() me: Person, @Id() id: string) {
    await this.drives.get(me, id);
    const db = await openDb();
    const test = await db.one(`select * from tests where drive_id = $1`, [id]);
    if (!test) return { test: null, questions: [], started: 0 };
    const [questions, started] = await Promise.all([db.rows(`select id, topic, text, options, answer, marks from questions where test_id = $1 order by position`, [test.id]), db.one(`select count(*)::int as n from attempts where test_id = $1`, [test.id])]);
    return { test, questions, started: started!.n };
  }

  @Put('drives/:id/paper') @For('company', 'office') async save(@Me() me: Person, @Id() id: string, @Body(checked(Paper)) b: z.infer<typeof Paper>) {
    await this.drives.get(me, id);
    const db = await openDb();
    await db.tx(async (db) => {
      const old = await db.one(`select id, (select count(*) from attempts a where a.test_id = t.id)::int as started from tests t where drive_id = $1 for update`, [id]);
      if (old?.started) throw new BadRequestException('Someone already started this test, so it can’t change any more.');
      const testId = old?.id || randomUUID();
      const row = [testId, id, b.title, b.minutes, b.minus, b.pass_mark, b.opens_at, b.closes_at];
      await db.rows(
        `insert into tests (id, drive_id, title, minutes, minus, pass_mark, opens_at, closes_at) values ($1, $2, $3, $4, $5, $6, $7, $8)
         on conflict (drive_id) do update set title = $3, minutes = $4, minus = $5, pass_mark = $6, opens_at = $7, closes_at = $8`,
        row
      );
      await db.rows(`delete from questions where test_id = $1`, [testId]);
      await insertMany(db, 'questions', { id: 'uuid', test_id: 'uuid', position: 'int', topic: 'text', text: 'text', options: 'jsonb', answer: 'int', marks: 'int' }, b.questions.map((q, position) => ({ ...q, id: randomUUID(), test_id: testId, position })));
    });
    return { ok: true };
  }

  /** Opens the test, or the one already running: after a crash or a reload everything is as it was. */
  @Post('drives/:id/start') @For('student') async start(@Me() me: Person, @Id() id: string) {
    const db = await openDb();
    const test = await db.one(`select t.*, now() < opens_at as early, now() > closes_at as over from tests t where drive_id = $1`, [id]);
    const mine = await db.one(`select stage from applications where drive_id = $1 and student_id = $2`, [id, me.id]);
    if (!test || mine?.stage !== 'test') throw new ForbiddenException('This test isn’t for you, or not yet.');
    let attempt = await db.one<{ id: string }>(`select id from attempts where test_id = $1 and student_id = $2`, [test.id, me.id]);
    if (!attempt) {
      if (test.early) throw new ForbiddenException('The test hasn’t opened yet.');
      if (test.over) throw new ForbiddenException('The test is over.');
      const order = shuffled((await db.rows<{ id: string }>(`select id from questions where test_id = $1`, [test.id])).map((q) => q.id));
      // Whichever comes first: your minutes, or the end for everyone.
      attempt = await db.one(
        `insert into attempts (id, test_id, student_id, question_order, ends_at) values ($1, $2, $3, $4, least(now() + make_interval(mins => $5), $6))
         on conflict (test_id, student_id) do update set test_id = excluded.test_id returning id`,
        [randomUUID(), test.id, me.id, order, test.minutes, test.closes_at]
      );
    }
    return { id: attempt!.id };
  }

  private async own(db: Db, me: Person, id: string) {
    const a = await db.one(`select a.*, t.title, t.minus, t.closes_at, t.drive_id, now() as now, now() > a.ends_at + make_interval(secs => ${GRACE}) as over, now() > t.closes_at as closed from attempts a join tests t on t.id = a.test_id where a.id = $1 and a.student_id = $2`, [id, me.id]);
    if (!a) throw new NotFoundException('That test isn’t yours.');
    return a;
  }

  /** The paper as the student sees it. The right answers are not in here, not even hidden. */
  @Get('attempts/:id') @For('student') async sit(@Me() me: Person, @Id() id: string) {
    const db = await openDb();
    const a = await this.own(db, me, id);
    if (!a.submitted_at && a.over) {
      await handIn(db, id, true);
      return { done: true, drive_id: a.drive_id };
    }
    if (a.submitted_at) return { done: true, drive_id: a.drive_id };
    const all = await db.rows(`select id, topic, text, options, marks from questions where test_id = $1`, [a.test_id]);
    const by = new Map(all.map((q) => [q.id, q]));
    return { done: false, title: a.title, minus: a.minus, drive_id: a.drive_id, left_ms: new Date(a.ends_at).getTime() - new Date(a.now).getTime(), answers: a.answers, away: a.away, questions: a.question_order.map((q: string) => by.get(q)).filter(Boolean) };
  }

  /** Every click is saved by itself. An answer that comes after the end is refused, whatever the browser's clock says. */
  @Put('attempts/:id/answer') @For('student') async answer(@Me() me: Person, @Id() id: string, @Body(checked(z.object({ question: z.string().uuid(), choice: z.number().int().min(0).max(5).nullable() }))) b: { question: string; choice: number | null }) {
    const db = await openDb();
    const saved = await db.one(
      `update attempts set answers = case when $4::int is null then answers - $3::text else jsonb_set(answers, array[$3::text], to_jsonb($4::int)) end
       where id = $1 and student_id = $2 and submitted_at is null and now() <= ends_at + make_interval(secs => ${GRACE}) and $3::uuid = any(question_order) returning id`,
      [id, me.id, b.question, b.choice]
    );
    if (!saved) throw new ForbiddenException('The time is up. What you answered before is handed in.');
    return { ok: true };
  }

  /** The page was left. It is only counted: a person decides what it means. */
  @Post('attempts/:id/away') @For('student') async away(@Me() me: Person, @Id() id: string) {
    const db = await openDb();
    return (await db.one(`update attempts set away = away + 1 where id = $1 and student_id = $2 and submitted_at is null returning away`, [id, me.id])) || { away: 0 };
  }

  @Post('attempts/:id/submit') @For('student') async submit(@Me() me: Person, @Id() id: string) {
    const db = await openDb();
    const a = await this.own(db, me, id);
    await handIn(db, id, a.over);
    return { drive_id: a.drive_id };
  }

  /** Marks and answers, once the test is over for everyone. */
  @Get('attempts/:id/result') @For('student') async result(@Me() me: Person, @Id() id: string) {
    const db = await openDb();
    const a = await this.own(db, me, id);
    if (!a.submitted_at || !a.closed) return { ready: false, closes_at: a.closes_at };
    const questions = await db.rows(`select id, topic, text, options, answer, marks from questions where test_id = $1 order by position`, [a.test_id]);
    const place = await db.one(`select count(*)::int + 1 as rank, (select count(*)::int from attempts where test_id = $1 and score is not null) as of from attempts where test_id = $1 and score > $2`, [a.test_id, a.score]);
    return { ready: true, ...mark(questions, a.answers, a.minus), place, questions: questions.map((q) => ({ ...q, mine: a.answers[q.id] ?? null })) };
  }

  /** How everyone did, and how each question did: one that nobody gets right is probably wrong itself. */
  @Get('drives/:id/results') @For('company', 'office') async results(@Me() me: Person, @Id() id: string) {
    await this.drives.get(me, id);
    const db = await openDb();
    const test = await db.one(`select * from tests where drive_id = $1`, [id]);
    if (!test) return null;
    const late = await db.rows<{ id: string }>(`select id from attempts where test_id = $1 and submitted_at is null and ends_at < now() - interval '1 minute'`, [test.id]);
    for (const a of late) await handIn(db, a.id, true);
    const [people, questions] = await Promise.all([
      db.rows(`select a.id, u.name, s.roll, s.branch, a.score, a.away, a.submitted_at, extract(epoch from a.submitted_at - a.started_at)::int as seconds from attempts a join users u on u.id = a.student_id join students s on s.user_id = u.id where a.test_id = $1 and a.submitted_at is not null order by a.score desc, seconds`, [test.id]),
      db.rows(
        `select q.id, q.topic, q.text, q.marks, count(a.id)::int as seen,
           (count(*) filter (where (a.answers ->> q.id::text)::int = q.answer))::int as right_, (count(*) filter (where a.answers ? q.id::text))::int as tried
         from questions q left join attempts a on a.test_id = q.test_id and a.submitted_at is not null where q.test_id = $1 group by q.id order by q.position`,
        [test.id]
      ),
    ]);
    return { test, of: questions.reduce((n, q) => n + q.marks, 0), people, questions };
  }
}
