import { Body, Controller, Get, Header, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { checked } from '../common/body';
import { peopleAt, tell } from '../common/news';
import { For, Me, type Person } from '../common/session';
import { openDb } from '../db/db';
import { BRANCHES, median } from '../rules';

const Id = () => Param('id', ParseUUIDPipe);
const Link = z.object({ name: z.string().trim().min(1).max(40), url: z.string().trim().url('A link has to start with https://').startsWith('https://', 'A link has to start with https://').max(200) });
const Mine = z.object({
  phone: z.string().trim().max(20), city: z.string().trim().max(60), headline: z.string().trim().max(160),
  skills: z.array(z.string().trim().min(1).max(40)).max(30),
  projects: z.array(z.object({ name: z.string().trim().min(1, 'A project needs a name.').max(80), what: z.string().trim().max(600), with: z.string().trim().max(120).default('') })).max(8),
  links: z.array(Link).max(6),
});
const Marks = z.object({ cgpa: z.coerce.number().min(0).max(10), backlogs: z.coerce.number().int().min(0).max(40), branch: z.enum(BRANCHES), verified: z.boolean() });
const STUDENT = `select u.id, u.name, u.email, s.roll, s.branch, s.grad_year, s.cgpa, s.backlogs, s.verified, s.phone, s.city, s.headline, s.skills, s.projects, s.links,
  (select json_build_object('company', c.name, 'ctc', o.ctc, 'title', d.title) from offers o join applications a on a.id = o.application_id join drives d on d.id = a.drive_id join companies c on c.id = d.company_id
   where a.student_id = u.id and o.status = 'accepted' order by o.ctc desc limit 1) as placed,
  (select count(*)::int from applications a where a.student_id = u.id) as applied
  from users u join students s on s.user_id = u.id`;

@Controller()
export class PeopleController {
  /** The numbers on everyone's first page. */
  @Get('home') async home(@Me() me: Person) {
    const db = await openDb();
    const notices = await db.rows(`select id, title, body, by_name, at from notices where campus_id = $1 order by at desc limit 6`, [me.campus_id]);
    if (me.role === 'student') {
      const [student, next] = await Promise.all([
        db.one(`${STUDENT} where u.id = $1`, [me.id]),
        // Everything with a time on it, soonest first.
        db.rows(
          `select * from (
             select 'test' as kind, t.closes_at as at, t.opens_at as from_, c.name as company, d.title, d.id as drive_id from tests t join drives d on d.id = t.drive_id join companies c on c.id = d.company_id
               join applications a on a.drive_id = d.id and a.student_id = $1 and a.stage = 'test' left join attempts at on at.test_id = t.id and at.student_id = $1 where t.closes_at > now() and at.submitted_at is null
             union all select 'interview', s.starts_at, null, c.name, d.title, d.id from slots s join applications a on a.id = s.application_id and a.student_id = $1 join drives d on d.id = s.drive_id join companies c on c.id = d.company_id where s.starts_at > now()
             union all select 'pick', (select min(s.starts_at) from slots s where s.drive_id = d.id and s.application_id is null and s.starts_at > now()), null, c.name, d.title, d.id from applications a join drives d on d.id = a.drive_id join companies c on c.id = d.company_id
               where a.student_id = $1 and a.stage = 'interview' and not exists (select 1 from slots s where s.application_id = a.id) and exists (select 1 from slots s where s.drive_id = d.id and s.application_id is null and s.starts_at > now())
             union all select 'offer', o.respond_by, null, c.name, d.title, d.id from offers o join applications a on a.id = o.application_id and a.student_id = $1 join drives d on d.id = a.drive_id join companies c on c.id = d.company_id where o.status = 'sent' and o.respond_by > now()
           ) x order by at limit 8`,
          [me.id]
        ),
      ]);
      return { student, next, notices };
    }
    if (me.role === 'company') {
      const funnel = await db.rows(`select a.stage, count(*)::int as n from applications a join drives d on d.id = a.drive_id where d.company_id = $1 group by a.stage`, [me.company_id]);
      const today = await db.rows(`select s.starts_at, s.minutes, s.place, u.name, d.title, d.id as drive_id from slots s join drives d on d.id = s.drive_id join applications a on a.id = s.application_id join users u on u.id = a.student_id where d.company_id = $1 and s.starts_at > now() - interval '1 hour' order by s.starts_at limit 8`, [me.company_id]);
      return { funnel: Object.fromEntries(funnel.map((f) => [f.stage, f.n])), interviews: today, notices };
    }
    const wait = await db.one(
      `select (select count(*)::int from drives where campus_id = $1 and status = 'pending') as drives, (select count(*)::int from companies where campus_id = $1 and not approved) as companies,
         (select count(*)::int from students s join users u on u.id = s.user_id where u.campus_id = $1 and not s.verified) as students`,
      [me.campus_id]
    );
    const campus = await db.one(`select join_code, grad_year from campuses where id = $1`, [me.campus_id]);
    return { wait, campus, stats: await this.stats(me), notices };
  }

  @Get('stats') @For('office') async stats(@Me() me: Person) {
    const db = await openDb();
    const people = await db.rows<{ branch: string; ctc: number | null; company: string | null; at: string | null }>(
      `select s.branch, p.ctc, p.company, p.at from students s join users u on u.id = s.user_id
       left join lateral (select o.ctc, c.name as company, o.answered_at as at from offers o join applications a on a.id = o.application_id join drives d on d.id = a.drive_id join companies c on c.id = d.company_id
         where a.student_id = s.user_id and o.status = 'accepted' order by o.ctc desc limit 1) p on true
       where u.campus_id = $1 and s.verified`,
      [me.campus_id]
    );
    const placed = people.filter((p) => p.ctc !== null);
    const pay = placed.map((p) => p.ctc!);
    const count = (key: 'branch' | 'company', of: typeof people) => of.reduce<Record<string, number>>((n, p) => ((n[p[key]!] = (n[p[key]!] || 0) + 1), n), {});
    const all = count('branch', people);
    const got = count('branch', placed);
    return {
      students: people.length, placed: placed.length, median: median(pay), highest: Math.max(0, ...pay),
      branches: Object.entries(all).map(([branch, of]) => ({ branch, of, placed: got[branch] || 0 })).sort((a, b) => b.placed / b.of - a.placed / a.of),
      companies: Object.entries(count('company', placed)).map(([company, n]) => ({ company, n })).sort((a, b) => b.n - a.n),
      pay: pay.sort((a, b) => a - b),
      weeks: await db.rows(`select to_char(date_trunc('week', o.answered_at), 'YYYY-MM-DD') as week, count(*)::int as n from offers o join applications a on a.id = o.application_id join drives d on d.id = a.drive_id where d.campus_id = $1 and o.status = 'accepted' group by 1 order by 1`, [me.campus_id]),
    };
  }

  @Get('students') @For('office') async students(@Me() me: Person, @Query('q') q = '', @Query('branch') branch = '', @Query('show') show = '') {
    const db = await openDb();
    const list = await db.rows(`${STUDENT} where u.campus_id = $1 and ($2 = '' or u.name ilike '%' || $2 || '%' or s.roll ilike '%' || $2 || '%') and ($3 = '' or s.branch = $3) order by s.verified, u.name limit 500`, [me.campus_id, q.trim().slice(0, 60), branch]);
    return show === 'placed' ? list.filter((s) => s.placed) : show === 'waiting' ? list.filter((s) => !s.placed && s.verified) : show === 'check' ? list.filter((s) => !s.verified) : list;
  }

  /** The placement cell sees every student; a company only the ones who applied to it. */
  @Get('students/:id') @For('office', 'company') async student(@Me() me: Person, @Id() id: string) {
    const db = await openDb();
    const s = await db.one(`${STUDENT} where u.id = $1 and u.campus_id = $2 and ($3::uuid is null or exists (select 1 from applications a join drives d on d.id = a.drive_id where a.student_id = u.id and d.company_id = $3))`, [id, me.campus_id, me.company_id]);
    if (!s) throw new NotFoundException('That student isn’t here.');
    const applications = await db.rows(`select a.stage, d.title, d.id as drive_id, c.name as company, a.created_at from applications a join drives d on d.id = a.drive_id join companies c on c.id = d.company_id where a.student_id = $1 and ($2::uuid is null or d.company_id = $2) order by a.created_at desc`, [id, me.company_id]);
    return { ...s, placed: me.role === 'office' ? s.placed : null, applications };
  }
  @Patch('students/:id') @For('office') async check(@Me() me: Person, @Id() id: string, @Body(checked(Marks)) b: z.infer<typeof Marks>) {
    const db = await openDb();
    const s = await db.one(`update students s set cgpa = $3, backlogs = $4, branch = $5, verified = $6 from users u where u.id = s.user_id and s.user_id = $1 and u.campus_id = $2 returning s.user_id`, [id, me.campus_id, b.cgpa, b.backlogs, b.branch, b.verified]);
    if (!s) throw new NotFoundException('That student isn’t here.');
    if (b.verified) await tell(db, [id], 'Your marks are checked. You can apply to drives now.', '/app/drives');
    return { ok: true };
  }

  @Get('profile') @For('student') async profile(@Me() me: Person) {
    return (await openDb()).one(`${STUDENT} where u.id = $1`, [me.id]);
  }
  /** What a student may change: everything about themselves, except the marks. */
  @Patch('profile') @For('student') async save(@Me() me: Person, @Body(checked(Mine)) b: z.infer<typeof Mine>) {
    const db = await openDb();
    await db.rows(`update students set phone = $2, city = $3, headline = $4, skills = $5, projects = $6::jsonb, links = $7::jsonb where user_id = $1`, [me.id, b.phone, b.city, b.headline, b.skills, JSON.stringify(b.projects), JSON.stringify(b.links)]);
    return { ok: true };
  }

  @Get('companies') @For('office') async companies(@Me() me: Person) {
    return (await openDb()).rows(
      `select c.*, (select count(*)::int from drives d where d.company_id = c.id) as drives, (select count(*)::int from offers o join applications a on a.id = o.application_id join drives d on d.id = a.drive_id where d.company_id = c.id and o.status = 'accepted') as hired,
         (select string_agg(u.name || ', ' || u.email, '; ') from users u where u.company_id = c.id) as contact from companies c where c.campus_id = $1 order by c.approved, c.name`,
      [me.campus_id]
    );
  }
  @Post('companies/:id/approve') @For('office') async approve(@Me() me: Person, @Id() id: string) {
    const db = await openDb();
    if (!(await db.one(`update companies set approved = true where id = $1 and campus_id = $2 returning id`, [id, me.campus_id]))) throw new NotFoundException('That company isn’t here.');
    await tell(db, await peopleAt(db, id), `${me.campus} approved your company. You can send drives now.`, '/app/drives/new');
    return { ok: true };
  }

  @Post('notices') @For('office') async notice(@Me() me: Person, @Body(checked(z.object({ title: z.string().trim().min(3, 'Give the notice a title.').max(120), body: z.string().trim().min(3, 'The notice is empty.').max(3000) }))) b: { title: string; body: string }) {
    const db = await openDb();
    await db.tx(async (db) => {
      await db.rows(`insert into notices (id, campus_id, title, body, by_name) values ($1, $2, $3, $4, $5)`, [randomUUID(), me.campus_id, b.title, b.body, me.name]);
      await tell(db, (await db.rows<{ id: string }>(`select id from users where campus_id = $1 and role = 'student'`, [me.campus_id])).map((u) => u.id), `Notice: ${b.title}`, '/app');
    });
    return { ok: true };
  }

  @Get('news') async news(@Me() me: Person) {
    const db = await openDb();
    const items = await db.rows(`select id, text, link, read, at from news where user_id = $1 order by id desc limit 30`, [me.id]);
    return { items, unread: items.filter((n) => !n.read).length };
  }
  @Post('news/read') async read(@Me() me: Person) {
    await (await openDb()).rows(`update news set read = true where user_id = $1 and not read`, [me.id]);
    return { ok: true };
  }

  /** The list every placement cell is asked for at the end of the year. */
  @Get('report.csv') @For('office') @Header('Content-Type', 'text/csv; charset=utf-8') @Header('Content-Disposition', 'attachment; filename="placements.csv"')
  async report(@Me() me: Person) {
    const rows = await (await openDb()).rows(`${STUDENT} where u.campus_id = $1 order by s.branch, s.roll`, [me.campus_id]);
    // A cell that starts with = + - or @ would run as a formula in Excel, so it gets a quote in front.
    const cell = (v: unknown) => `"${String(v ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
    return '\uFEFF' + [['Roll number', 'Name', 'Branch', 'CGPA', 'Backlogs', 'Applications', 'Placed at', 'Role', 'LPA'], ...rows.map((s) => [s.roll, s.name, s.branch, s.cgpa, s.backlogs, s.applied, s.placed?.company, s.placed?.title, s.placed?.ctc])].map((r) => r.map(cell).join(',')).join('\r\n');
  }
}
