import { BadRequestException, Body, Controller, Get, Post, Res, UnauthorizedException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Response } from 'express';
import { z } from 'zod';
import { checked } from '../common/body';
import { officeOf, tell } from '../common/news';
import { For, Me, type Person, personOf, signIn, signOut } from '../common/session';
import { openDb } from '../db/db';
import { makeDemo } from '../db/seed';
import { BRANCHES } from '../rules';

const Email = z.string().trim().toLowerCase().email('That email doesn’t look right.').max(120);
const Password = z.string().min(8, 'Use at least 8 characters for the password.').max(100);
const Name = z.string().trim().min(2, 'Write a name.').max(80);
const SignIn = z.object({ email: Email, password: z.string().max(100) });
const Register = z.discriminatedUnion('as', [
  z.object({ as: z.literal('office'), name: Name, email: Email, password: Password, campus: Name, grad_year: z.coerce.number().int().min(2020).max(2040) }),
  z.object({ as: z.literal('company'), name: Name, email: Email, password: Password, code: z.string().trim().toUpperCase(), company: Name }),
  z.object({
    as: z.literal('student'), name: Name, email: Email, password: Password, code: z.string().trim().toUpperCase(),
    roll: z.string().trim().min(2, 'Write your roll number.').max(30), branch: z.enum(BRANCHES),
    cgpa: z.coerce.number().min(0).max(10, 'A CGPA is at most 10.'), backlogs: z.coerce.number().int().min(0).max(40),
  }),
]);

@Controller('auth')
@For('anyone')
export class AuthController {
  @Get('me')
  me(@Me() me: Person | undefined) {
    return { me: me || null, branches: BRANCHES };
  }

  @Post('login')
  async login(@Body(checked(SignIn)) b: z.infer<typeof SignIn>, @Res({ passthrough: true }) res: Response) {
    const db = await openDb();
    const u = await db.one<{ id: string; pass_hash: string }>(`select id, pass_hash from users where email = $1`, [b.email]);
    // The same answer for a wrong email and a wrong password, so nobody can find out who has an account.
    if (!u?.pass_hash || !(await bcrypt.compare(b.password, u.pass_hash))) throw new UnauthorizedException('Email or password is wrong.');
    await signIn(res, u.id);
    return { me: await personOf(db, u.id) };
  }

  @Post('register')
  async register(@Body(checked(Register)) b: z.infer<typeof Register>, @Res({ passthrough: true }) res: Response) {
    const db = await openDb();
    if (await db.one(`select 1 from users where email = $1`, [b.email])) throw new BadRequestException('There is already an account with this email.');
    const id = randomUUID();
    const hash = await bcrypt.hash(b.password, 10);
    await db.tx(async (db) => {
      if (b.as === 'office') {
        const campus = randomUUID();
        await db.rows(`insert into campuses (id, name, join_code, grad_year) values ($1, $2, $3, $4)`, [campus, b.campus, randomUUID().slice(0, 6).toUpperCase(), b.grad_year]);
        await db.rows(`insert into users (id, campus_id, role, name, email, pass_hash) values ($1, $2, 'office', $3, $4, $5)`, [id, campus, b.name, b.email, hash]);
        return;
      }
      const campus = await db.one<{ id: string; grad_year: number }>(`select id, grad_year from campuses where join_code = $1`, [b.code]);
      if (!campus) throw new BadRequestException('No college has that code. Ask your placement cell.');
      if (b.as === 'company') {
        const company = randomUUID();
        if (await db.one(`select 1 from companies where campus_id = $1 and lower(name) = lower($2)`, [campus.id, b.company])) throw new BadRequestException('That company is already here.');
        await db.rows(`insert into companies (id, campus_id, name) values ($1, $2, $3)`, [company, campus.id, b.company]);
        await db.rows(`insert into users (id, campus_id, role, company_id, name, email, pass_hash) values ($1, $2, 'company', $3, $4, $5, $6)`, [id, campus.id, company, b.name, b.email, hash]);
        await tell(db, await officeOf(db, campus.id), `${b.company} wants to recruit here.`, '/app/companies');
      } else {
        await db.rows(`insert into users (id, campus_id, role, name, email, pass_hash) values ($1, $2, 'student', $3, $4, $5)`, [id, campus.id, b.name, b.email, hash]);
        await db.rows(`insert into students (user_id, roll, branch, grad_year, cgpa, backlogs) values ($1, $2, $3, $4, $5, $6)`, [id, b.roll, b.branch, campus.grad_year, b.cgpa, b.backlogs]);
        await tell(db, await officeOf(db, campus.id), `${b.name} signed up. Check their marks.`, `/app/students/${id}`);
      }
    });
    await signIn(res, id);
    return { me: await personOf(db, id) };
  }

  /** A college of your own to try things in. Nobody else sees it, and it is deleted after two days. */
  @Post('demo')
  async demo(@Body(checked(z.object({ as: z.enum(['student', 'company', 'office']) }))) b: { as: 'student' | 'company' | 'office' }, @Me() me: Person | undefined, @Res({ passthrough: true }) res: Response) {
    const db = await openDb();
    // Already in a demo? Then change sides in the same college, to see what the others see.
    const id = me?.demo ? await sideOf(me, b.as) : (await makeDemo(db))[b.as];
    await signIn(res, id);
    return { me: await personOf(db, id) };
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    signOut(res);
    return { ok: true };
  }
}

async function sideOf(me: Person, role: string): Promise<string> {
  const db = await openDb();
  const u = await db.one<{ id: string }>(`select id from users where campus_id = $1 and role = $2 and email like 'demo.%' limit 1`, [me.campus_id, role]);
  return u?.id || me.id;
}
