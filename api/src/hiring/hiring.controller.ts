import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { checked } from '../common/body';
import { officeOf, peopleAt, tell } from '../common/news';
import { For, Me, type Person } from '../common/session';
import { insertMany, openDb } from '../db/db';
import { DrivesService } from '../drives/drives.service';
import { DREAM } from '../rules';

const Id = () => Param('id', ParseUUIDPipe);
const Slots = z.object({ from: z.string().refine((s) => !isNaN(Date.parse(s)), 'Choose a day and a time.'), count: z.coerce.number().int().min(1).max(60), minutes: z.coerce.number().int().min(5).max(180), place: z.string().trim().max(120).default('') });
const Offer = z.object({ ctc: z.coerce.number().min(0).max(300), joining: z.string().regex(/^\d{4}-\d\d-\d\d$/, 'Choose the joining date.'), respond_by: z.string().refine((s) => new Date(s) > new Date(), 'The last day to answer has to be in the future.'), note: z.string().trim().max(2000).default('') });

/** From the interview to the signed offer. */
@Controller()
export class HiringController {
  constructor(private readonly drives: DrivesService) {}

  @Get('drives/:id/slots') @For('company', 'office') async slots(@Me() me: Person, @Id() id: string) {
    await this.drives.get(me, id);
    const db = await openDb();
    return db.rows(`select s.*, u.name from slots s left join applications a on a.id = s.application_id left join users u on u.id = a.student_id where s.drive_id = $1 order by s.starts_at`, [id]);
  }

  /** A row of interview times, one after the other. */
  @Post('drives/:id/slots') @For('company', 'office') async addSlots(@Me() me: Person, @Id() id: string, @Body(checked(Slots)) b: z.infer<typeof Slots>) {
    const d = await this.drives.get(me, id);
    const start = Date.parse(b.from);
    if (start < Date.now()) throw new BadRequestException('Those times are in the past.');
    const db = await openDb();
    await db.tx(async (db) => {
      await insertMany(db, 'slots', { id: 'uuid', drive_id: 'uuid', starts_at: 'timestamptz', minutes: 'int', place: 'text' }, Array.from({ length: b.count }, (_, i) => ({ id: randomUUID(), drive_id: id, starts_at: new Date(start + i * b.minutes * 60_000).toISOString(), minutes: b.minutes, place: b.place })));
      const waiting = await db.rows<{ student_id: string }>(`select student_id from applications a where drive_id = $1 and stage = 'interview' and not exists (select 1 from slots s where s.application_id = a.id)`, [id]);
      await tell(db, waiting.map((w) => w.student_id), `${d.company}: pick a time for your interview.`, `/app/drives/${id}`);
    });
    return { ok: true };
  }
  @Delete('slots/:id') @For('company', 'office') async dropSlot(@Me() me: Person, @Id() id: string) {
    const db = await openDb();
    const s = await db.one(`select drive_id from slots where id = $1`, [id]);
    if (!s) throw new NotFoundException('That time is gone already.');
    await this.drives.get(me, s.drive_id);
    if (!(await db.one(`delete from slots where id = $1 and application_id is null returning id`, [id]))) throw new BadRequestException('Someone picked this time. Ask them first.');
    return { ok: true };
  }

  /**
   * Two students press the same slot in the same moment. Both updates ask for a free slot; the database runs
   * them one after the other, so the second one finds none and changes nothing.
   */
  @Post('slots/:id/book') @For('student') async book(@Me() me: Person, @Id() id: string) {
    const db = await openDb();
    return db.tx(async (db) => {
      const a = await db.one(`select a.id, a.drive_id from applications a join slots s on s.drive_id = a.drive_id where s.id = $1 and a.student_id = $2 and a.stage = 'interview' and s.starts_at > now()`, [id, me.id]);
      if (!a) throw new ForbiddenException('This time isn’t open to you.');
      await db.rows(`update slots set application_id = null where application_id = $1`, [a.id]); // the one you had
      const got = await db.one(`update slots set application_id = $2 where id = $1 and application_id is null returning starts_at, place`, [id, a.id]);
      if (!got) throw new BadRequestException('Someone was faster. Pick another time.');
      return got;
    });
  }

  @Post('applications/:id/offer') @For('company', 'office') async offer(@Me() me: Person, @Id() id: string, @Body(checked(Offer)) b: z.infer<typeof Offer>) {
    const db = await openDb();
    const a = await db.one(`select a.drive_id, a.student_id from applications a where a.id = $1`, [id]);
    if (!a) throw new NotFoundException('That application isn’t here.');
    const d = await this.drives.get(me, a.drive_id);
    await db.tx(async (db) => {
      if (!(await db.one(`update applications set stage = 'offer' where id = $1 and stage = 'interview' returning id`, [id]))) throw new BadRequestException('An offer comes after the interview.');
      await db.rows(`insert into offers (id, application_id, ctc, joining, respond_by, note) values ($1, $2, $3, $4, $5, $6)`, [randomUUID(), id, b.ctc, b.joining, b.respond_by, b.note]);
      await db.rows(`insert into steps (application_id, stage, note, by_name) values ($1, 'offer', $2, $3)`, [id, `${b.ctc} LPA`, me.company || me.campus]);
      await tell(db, [a.student_id], `${d.company} made you an offer: ${b.ctc} LPA. Answer it in time.`, '/app/offers');
      await tell(db, await officeOf(db, me.campus_id), `${d.company} made an offer for ${d.title}.`, `/app/drives/${a.drive_id}`);
    });
    return { ok: true };
  }

  @Get('offers') @For('student') async offers(@Me() me: Person) {
    const db = await openDb();
    const offers = await db.rows(
      `select o.*, o.respond_by < now() and o.status = 'sent' as late, d.title, d.place, d.id as drive_id, c.name as company from offers o join applications a on a.id = o.application_id
       join drives d on d.id = a.drive_id join companies c on c.id = d.company_id where a.student_id = $1 order by o.created_at desc`,
      [me.id]
    );
    const open = await db.rows(`select a.id, d.ctc, c.name as company from applications a join drives d on d.id = a.drive_id join companies c on c.id = d.company_id where a.student_id = $1 and a.stage in ('applied', 'test', 'interview')`, [me.id]);
    // What saying yes would do, shown before it is done.
    return offers.map((o) => ({ ...o, ends: open.filter((a) => a.ctc < o.ctc * DREAM).map((a) => a.company), stays: open.filter((a) => a.ctc >= o.ctc * DREAM).map((a) => a.company) }));
  }

  /** One yes changes several things: this offer, the student's other applications, their slots. All of it, or none. */
  @Post('offers/:id/answer') @For('student') async answer(@Me() me: Person, @Id() id: string, @Body(checked(z.object({ accept: z.boolean() }))) b: { accept: boolean }) {
    const db = await openDb();
    return db.tx(async (db) => {
      // Holding the student's row makes two answers at once wait for each other.
      await db.rows(`select 1 from students where user_id = $1 for update`, [me.id]);
      const o = await db.one(
        `select o.id, o.ctc, o.status, o.respond_by < now() as late, o.application_id, d.id as drive_id, d.company_id, d.title, c.name as company from offers o
         join applications a on a.id = o.application_id join drives d on d.id = a.drive_id join companies c on c.id = d.company_id where o.id = $1 and a.student_id = $2`,
        [id, me.id]
      );
      if (!o) throw new NotFoundException('That offer isn’t yours.');
      if (o.status !== 'sent') throw new BadRequestException('You already answered this offer.');
      if (o.late) throw new BadRequestException('The last day to answer has passed. Talk to your placement cell.');
      await db.rows(`update offers set status = $2, answered_at = now() where id = $1`, [id, b.accept ? 'accepted' : 'declined']);
      await db.rows(`update applications set stage = $2 where id = $1`, [o.application_id, b.accept ? 'hired' : 'rejected']);
      await db.rows(`insert into steps (application_id, stage, note, by_name) values ($1, $2, $3, $4)`, [o.application_id, b.accept ? 'hired' : 'rejected', b.accept ? 'Offer accepted' : 'Offer declined', me.name]);
      let ended: { id: string }[] = [];
      if (b.accept) {
        ended = await db.rows(`update applications a set stage = 'withdrawn' from drives d where d.id = a.drive_id and a.student_id = $1 and a.stage in ('applied', 'test', 'interview') and d.ctc < $2 returning a.id`, [me.id, o.ctc * DREAM]);
        await db.rows(`update slots set application_id = null where application_id = any($1)`, [ended.map((e) => e.id)]);
        await insertMany(db, 'steps', { application_id: 'uuid', stage: 'text', note: 'text', by_name: 'text' }, ended.map((e) => ({ application_id: e.id, stage: 'withdrawn', note: `Accepted ${o.company}`, by_name: me.campus })));
      }
      await tell(db, [...(await peopleAt(db, o.company_id)), ...(await officeOf(db, me.campus_id))], `${me.name} ${b.accept ? 'accepted' : 'declined'} the offer for ${o.title}.`, `/app/drives/${o.drive_id}`);
      return { ended: ended.length };
    });
  }
}
