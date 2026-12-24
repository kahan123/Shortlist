import { type Db, insertMany } from '../db/db';

/** A line in someone's bell. Called inside the same transaction as what it tells about, so the two never disagree. */
export async function tell(db: Db, userIds: string[], text: string, link = '') {
  await insertMany(db, 'news', { user_id: 'uuid', text: 'text', link: 'text' }, [...new Set(userIds)].map((user_id) => ({ user_id, text, link })));
}
export const officeOf = async (db: Db, campusId: string) => (await db.rows<{ id: string }>(`select id from users where campus_id = $1 and role = 'office'`, [campusId])).map((u) => u.id);
export const peopleAt = async (db: Db, companyId: string) => (await db.rows<{ id: string }>(`select id from users where company_id = $1`, [companyId])).map((u) => u.id);
