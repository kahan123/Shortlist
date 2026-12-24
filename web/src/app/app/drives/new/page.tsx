'use client';

import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { api, field, useLoad } from '@/lib/api';
import { Button, Field, Picks, useBusy, useMe, Words } from '@/lib/ui';

export default function NewDrive() {
  const { me, branches } = useMe();
  const companies = useLoad<any[]>(me.role === 'office' ? '/companies' : null);
  const [on, setOn] = useState<string[]>(['Computer', 'IT']);
  const [skills, setSkills] = useState<string[]>([]);
  const { busy, run } = useBusy();
  const router = useRouter();
  const send = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    void run(async () => {
      const { id } = await api('/drives', 'POST', { ...f, branches: on, skills, apply_by: new Date(f.apply_by).toISOString() });
      router.push(`/app/drives/${id}`);
    }, me.role === 'office' ? 'It’s open. Everyone who fits got a line about it' : 'Sent. The placement cell looks at it first');
  };
  if (me.role === 'company' && !me.approved)
    return (
      <>
        <h1 className="title">New drive</h1>
        <p className="note">The placement cell of {me.campus} still has to approve {me.company}. You get a line here when they do.</p>
      </>
    );
  return (
    <>
      <h1 className="title">New drive</h1>
      <form className="paper form" onSubmit={send}>
        <h2>The work</h2>
        {me.role === 'office' && (
          <Field label="Company" wide>
            <select name="company_id" required>{companies.data?.filter((c) => c.approved).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          </Field>
        )}
        <Field label="Title" wide>
          <input name="title" required minLength={3} placeholder="Full stack developer" />
        </Field>
        <Field label="Kind">
          <select name="kind">
            <option value="job">Job</option>
            <option value="internship">Internship</option>
          </select>
        </Field>
        <Field label="Place">
          <input name="place" placeholder="Ahmedabad" />
        </Field>
        <Field label="Pay, in lakhs a year">
          <input name="ctc" type="number" step="0.01" min={0} required />
        </Field>
        <Field label="Last day to apply">
          <input name="apply_by" type="datetime-local" required defaultValue={field(new Date(Date.now() + 7 * 86_400_000))} />
        </Field>
        <Field label="What will they do?" wide>
          <textarea name="about" rows={6} placeholder="The first three months, the team, a normal day" />
        </Field>
        <div className="field wide">
          <span>Skills</span>
          <Words on={skills} set={setSkills} placeholder="Write one and press Enter" />
        </div>
        <h2>Who can apply</h2>
        <div className="field wide">
          <span>Branches</span>
          <Picks all={branches} on={on} set={setOn} label="Branches" />
        </div>
        <Field label="CGPA of at least">
          <input name="min_cgpa" type="number" step="0.1" min={0} max={10} defaultValue={6.5} required />
        </Field>
        <Field label="Backlogs, at most">
          <input name="max_backlogs" type="number" min={0} defaultValue={0} required />
        </Field>
        <Field label="Batch">
          <input name="grad_year" type="number" defaultValue={new Date().getFullYear() + (new Date().getMonth() > 5 ? 1 : 0)} required />
        </Field>
        <div className="wide">
          <Button type="submit" busy={busy} className="big">
            {me.role === 'office' ? 'Open the drive' : 'Send for approval'}
          </Button>
        </div>
      </form>
    </>
  );
}
