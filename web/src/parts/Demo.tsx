'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { oops } from '@/lib/ui';

export const SIDES = [
  { as: 'student', name: 'Student', what: 'A test that is open now, an interview to book and an offer to answer.' },
  { as: 'company', name: 'Company', what: 'A pile of applicants, their marks, and a shortlist to make.' },
  { as: 'office', name: 'Placement cell', what: 'Sixty students, a drive to approve, and the numbers for the year.' },
] as const;

/** Opens a college of your own, on the side you choose. */
export function useDemo() {
  const [busy, setBusy] = useState('');
  const router = useRouter();
  const open = async (as: string) => {
    setBusy(as);
    try {
      await api('/auth/demo', 'POST', { as });
      router.push('/app');
    } catch (e) {
      oops(e);
      setBusy('');
    }
  };
  return { busy, open };
}
export function DemoButtons() {
  const { busy, open } = useDemo();
  return (
    <div className="demo">
      <button type="button" className="btn pen big" disabled={!!busy} onClick={() => open('student')}>
        {busy ? 'Setting up your college…' : 'Look inside'}
      </button>
      <a className="btn plain big" href="/enter">
        Sign in
      </a>
    </div>
  );
}
export function Sides() {
  const { busy, open } = useDemo();
  return (
    <div className="sides">
      {SIDES.map((s) => (
        <button key={s.as} type="button" disabled={!!busy} onClick={() => open(s.as)}>
          <img src={`/shots/${s.as}.webp`} alt="" loading="lazy" />
          <b>{s.name}</b>
          <span>{s.what}</span>
          <em>{busy === s.as ? 'Setting up…' : `Open as ${s.as === 'office' ? 'the placement cell' : `a ${s.as}`}`}</em>
        </button>
      ))}
    </div>
  );
}
