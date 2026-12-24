import { type CanActivate, createParamDecorator, type ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { Request, Response } from 'express';
import { type Db, openDb } from '../db/db';

export type Role = 'student' | 'company' | 'office';
export interface Person {
  id: string;
  name: string;
  email: string;
  role: Role;
  campus_id: string;
  campus: string;
  demo: boolean;
  company_id: string | null;
  company: string | null;
  approved: boolean | null;
}
const COOKIE = 'shortlist';
const DAYS = 14;

/** The key that signs sessions is made once and kept in the database, so there is no setting to forget. */
let key: Promise<string> | null = null;
async function secret(db: Db): Promise<string> {
  return (key ??= (async () => {
    await db.rows(`insert into secrets (key, value) values ('session', $1) on conflict do nothing`, [randomBytes(48).toString('hex')]);
    return (await db.one<{ value: string }>(`select value from secrets where key = 'session'`))!.value;
  })());
}
export async function signIn(res: Response, userId: string) {
  const token = jwt.sign({ id: userId }, await secret(await openDb()), { expiresIn: `${DAYS}d` });
  // httpOnly: scripts on the page can't read it. lax: other websites can't send it along.
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: !!process.env.VERCEL, maxAge: DAYS * 86_400_000, path: '/' });
}
export const signOut = (res: Response) => res.clearCookie(COOKIE, { path: '/' });

export async function personOf(db: Db, id: string): Promise<Person | null> {
  return db.one<Person>(
    `select u.id, u.name, u.email, u.role, u.campus_id, c.name as campus, c.demo, u.company_id, co.name as company, co.approved
     from users u join campuses c on c.id = u.campus_id left join companies co on co.id = u.company_id where u.id = $1`,
    [id]
  );
}

const FOR = 'for';
/** Which roles may call this. Without it anyone signed in may; with 'anyone' nobody has to be. */
export const For = (...roles: (Role | 'anyone')[]) => SetMetadata(FOR, roles);
/** The person asking, as a parameter of a route. */
export const Me = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().person as Person);

/** Runs before every route: who is this, and may they? The role comes from the database each time, never from the browser. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const roles = this.reflector.getAllAndOverride<(Role | 'anyone')[]>(FOR, [ctx.getHandler(), ctx.getClass()]) || [];
    const req = ctx.switchToHttp().getRequest<Request & { person?: Person | null }>();
    const db = await openDb();
    const token = req.cookies?.[COOKIE];
    if (token) {
      try {
        const { id } = jwt.verify(token, await secret(db)) as { id: string };
        req.person = await personOf(db, id);
      } catch {
        req.person = null; // Too old, or not ours.
      }
    }
    if (roles.includes('anyone')) return true;
    if (!req.person) throw new UnauthorizedException('Please sign in.');
    if (roles.length && !roles.includes(req.person.role)) throw new ForbiddenException('This isn’t open to you.');
    return true;
  }
}
