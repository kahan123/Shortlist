'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import React from 'react';
import { api, STAGE, useLoad } from '@/lib/api';
import { Button, Field, Ready, useBusy, useMe } from '@/lib/ui';
import { Resume } from '@/parts/Resume';

export default function StudentPage() {
  const { id } = useParams<{ id: string }>();
  const { me, branches } = useMe();
  const page = useLoad(`/students/${id}`);
  const { busy, run } = useBusy();
  return (
    <Ready of={page}>
      {(s: any) => (
        <div className="two">
          <Resume s={s} />
          <aside className="no-print">
            {me.role === 'office' && (
              <form
                className="paper"
                key={String(s.verified)}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = Object.fromEntries(new FormData(e.currentTarget));
                  void run(async () => (await api(`/students/${id}`, 'PATCH', { ...f, verified: true }), await page.reload()), 'Checked. They can apply now');
                }}
              >
                <h2>{s.verified ? 'Marks' : 'Check the marks'}</h2>
                <Field label="Branch">
                  <select name="branch" defaultValue={s.branch}>{branches.map((b) => <option key={b}>{b}</option>)}</select>
                </Field>
                <div className="pair">
                  <Field label="CGPA">
                    <input name="cgpa" type="number" step="0.01" min={0} max={10} defaultValue={s.cgpa} required />
                  </Field>
                  <Field label="Backlogs">
                    <input name="backlogs" type="number" min={0} defaultValue={s.backlogs} required />
                  </Field>
                </div>
                <Button type="submit" busy={busy}>
                  {s.verified ? 'Save' : 'They’re right'}
                </Button>
              </form>
            )}
            <div className="paper">
              <h2>Applications</h2>
              <ul className="rows">
                {s.applications.map((a: any) => (
                  <li key={a.drive_id}>
                    <Link href={`/app/drives/${a.drive_id}`}>
                      <b>{a.company}</b>
                      <span className="soft">{a.title}</span>
                      <span>{STAGE[a.stage]}</span>
                    </Link>
                  </li>
                ))}
                {!s.applications.length && <li className="soft">None yet.</li>}
              </ul>
            </div>
          </aside>
        </div>
      )}
    </Ready>
  );
}
