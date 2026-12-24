'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { api } from '@/lib/api';
import { Button, Field, Toasts, useBusy } from '@/lib/ui';
import { SIDES, useDemo } from '@/parts/Demo';

const BRANCHES = ['Computer', 'IT', 'AI and Data', 'Electronics', 'Electrical', 'Mechanical', 'Civil'];

export default function Enter() {
  const [as, setAs] = useState<'in' | 'student' | 'company' | 'office'>('in');
  const { busy, run } = useBusy();
  const demo = useDemo();
  const router = useRouter();
  const send = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    void run(async () => {
      await (as === 'in' ? api('/auth/login', 'POST', f) : api('/auth/register', 'POST', { ...f, as }));
      router.push('/app');
    });
  };
  return (
    <main className="enter">
      <Link href="/" className="brand">
        Shortlist
      </Link>
      <div className="enter-body">
        <form className="paper" onSubmit={send}>
          <h1>{as === 'in' ? 'Sign in' : 'New here'}</h1>
          <div className="tabs" role="tablist">
            {([['in', 'Sign in'], ['student', 'Student'], ['company', 'Company'], ['office', 'Placement cell']] as const).map(([k, n]) => (
              <button key={k} type="button" role="tab" aria-selected={as === k} onClick={() => setAs(k)}>
                {n}
              </button>
            ))}
          </div>
          {as !== 'in' && (
            <Field label="Your name">
              <input name="name" required minLength={2} autoComplete="name" />
            </Field>
          )}
          <Field label="Email">
            <input name="email" type="email" required autoComplete="email" />
          </Field>
          <Field label="Password" hint={as === 'in' ? undefined : 'At least 8 characters'}>
            <input name="password" type="password" required minLength={as === 'in' ? 1 : 8} autoComplete={as === 'in' ? 'current-password' : 'new-password'} />
          </Field>
          {as === 'office' && (
            <div className="pair">
              <Field label="College">
                <input name="campus" required minLength={2} />
              </Field>
              <Field label="Batch">
                <input name="grad_year" type="number" required defaultValue={new Date().getFullYear() + 1} />
              </Field>
            </div>
          )}
          {as === 'company' && (
            <Field label="Company">
              <input name="company" required minLength={2} />
            </Field>
          )}
          {as === 'student' && (
            <>
              <div className="pair">
                <Field label="Roll number">
                  <input name="roll" required />
                </Field>
                <Field label="Branch">
                  <select name="branch">{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select>
                </Field>
              </div>
              <div className="pair">
                <Field label="CGPA">
                  <input name="cgpa" type="number" step="0.01" min={0} max={10} required />
                </Field>
                <Field label="Backlogs">
                  <input name="backlogs" type="number" min={0} defaultValue={0} required />
                </Field>
              </div>
            </>
          )}
          {(as === 'student' || as === 'company') && (
            <Field label="College code" hint="Six letters from your placement cell">
              <input name="code" required className="code" />
            </Field>
          )}
          <Button type="submit" busy={busy} className="big">
            {as === 'in' ? 'Sign in' : 'Create my account'}
          </Button>
        </form>
        <aside>
          <h2>Or just look around</h2>
          <p>You get a college of your own with sixty invented students. No account needed.</p>
          {SIDES.map((s) => (
            <button key={s.as} type="button" disabled={!!demo.busy} onClick={() => demo.open(s.as)}>
              <b>{demo.busy === s.as ? 'Setting up…' : s.name}</b>
              <span>{s.what}</span>
            </button>
          ))}
        </aside>
      </div>
      <p className="soft">
        Made by <a href="https://kahan-sanghani.me">Kahan Sanghani</a>
      </p>
      <Toasts />
    </main>
  );
}
