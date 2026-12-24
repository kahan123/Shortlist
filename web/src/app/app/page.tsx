'use client';

import Link from 'next/link';
import React, { useState } from 'react';
import { api, both, lpa, near, useLoad } from '@/lib/api';
import { Button, Empty, Field, Ready, Sheet, useBusy, useMe } from '@/lib/ui';

const hello = () => (new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening');

export default function Today() {
  const { me } = useMe();
  const home = useLoad('/home');
  const first = me.name.replace('Prof. ', '').split(' ')[0];
  return (
    <>
      <h1 className="title">
        {hello()}, {first}
      </h1>
      <Ready of={home}>{(d: any) => (me.role === 'student' ? <Student d={d} /> : me.role === 'company' ? <Company d={d} /> : <Office d={d} reload={home.reload} />)}</Ready>
    </>
  );
}

function Notices({ list, children }: { list: any[]; children?: React.ReactNode }) {
  return (
    <section>
      <div className="head">
        <h2>Notice board</h2>
        {children}
      </div>
      <div className="board">
        {list.map((n) => (
          <article key={n.id} className="pin">
            <h3>{n.title}</h3>
            <p>{n.body}</p>
            <small>
              {n.by_name}, {near(n.at)}
            </small>
          </article>
        ))}
        {!list.length && <p className="soft">Nothing on the board.</p>}
      </div>
    </section>
  );
}

const WHAT: Record<string, (n: any) => [string, string, string]> = {
  test: (n) => [`Take the test for ${n.company}`, new Date(n.from_) > new Date() ? `Opens ${both(n.from_)}` : `Open now, closes ${both(n.at)}`, `/app/drives/${n.drive_id}`],
  interview: (n) => [`Interview with ${n.company}`, both(n.at), `/app/drives/${n.drive_id}`],
  pick: (n) => [`Pick a time for ${n.company}`, `The first one is ${both(n.at)}`, `/app/drives/${n.drive_id}`],
  offer: (n) => [`Answer ${n.company}’s offer`, `Before ${both(n.at)}`, '/app/offers'],
};
function Student({ d }: { d: any }) {
  return (
    <>
      {!d.student.verified && <p className="note">The placement cell still has to check your marks. You can look at drives, and apply once that is done.</p>}
      {d.student.placed && (
        <p className="note good">
          You’re placed at <b>{d.student.placed.company}</b>, {lpa(d.student.placed.ctc)}. Congratulations.
        </p>
      )}
      <section>
        <h2>What’s next</h2>
        <ol className="next">
          {d.next.map((n: any) => {
            const [what, when, href] = WHAT[n.kind](n);
            return (
              <li key={n.kind + n.drive_id}>
                <Link href={href}>
                  <span className="when">{near(n.at)}</span>
                  <b>{what}</b>
                  <span className="soft">{when}</span>
                </Link>
              </li>
            );
          })}
        </ol>
        {!d.next.length && (
          <Empty title="Nothing waits for you">
            <p>When a company moves you on, it shows up here with its date.</p>
            <Button href="/app/drives">See the drives</Button>
          </Empty>
        )}
      </section>
      <Notices list={d.notices} />
    </>
  );
}

function Company({ d }: { d: any }) {
  const f = d.funnel;
  const past: Record<string, string[]> = { Applied: ['applied', 'test', 'interview', 'offer', 'hired', 'rejected'], Test: ['test', 'interview', 'offer', 'hired'], Interview: ['interview', 'offer', 'hired'], Offer: ['offer', 'hired'], Hired: ['hired'] };
  const n = (name: string) => past[name].reduce((s, k) => s + (f[k] || 0), 0);
  const all = Math.max(1, n('Applied'));
  return (
    <>
      <section>
        <h2>From applied to hired</h2>
        <ol className="funnel">
          {Object.keys(past).map((name) => (
            <li key={name} style={{ ['--k' as string]: n(name) / all }}>
              <b className="tnum">{n(name)}</b>
              <span>{name}</span>
            </li>
          ))}
        </ol>
        <Button href="/app/drives">Open your drives</Button>
      </section>
      <section>
        <h2>Interviews coming up</h2>
        {d.interviews.length ? (
          <ul className="rows">
            {d.interviews.map((s: any) => (
              <li key={s.starts_at + s.name}>
                <Link href={`/app/drives/${s.drive_id}`}>
                  <b className="tnum">{both(s.starts_at)}</b>
                  <span>{s.name}</span>
                  <span className="soft">{s.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="soft">None are booked. Move people to the interview, add times, and they pick their own.</p>
        )}
      </section>
      <Notices list={d.notices} />
    </>
  );
}

function Office({ d, reload }: { d: any; reload: () => void }) {
  const [write, setWrite] = useState(false);
  const { busy, run } = useBusy();
  const wait = [[d.wait.drives, 'drive to approve', 'drives to approve', '/app/drives'], [d.wait.companies, 'company to approve', 'companies to approve', '/app/companies'], [d.wait.students, 'student’s marks to check', 'students’ marks to check', '/app/students?show=check']] as const;
  const s = d.stats;
  return (
    <>
      <section>
        <h2>Waiting for you</h2>
        <ul className="wait-list">
          {wait.filter(([n]) => n > 0).map(([n, one, many, href]) => (
            <li key={href}>
              <Link href={href}>
                <b className="tnum">{n}</b>
                {n === 1 ? one : many}
              </Link>
            </li>
          ))}
          {!wait.some(([n]) => n > 0) && <li className="soft">Nothing. Everything is checked.</li>}
        </ul>
      </section>
      <section>
        <h2>Placed so far</h2>
        <Link href="/app/numbers" className="placed" aria-label={`${s.placed} of ${s.students} students are placed`}>
          <span className="dots" aria-hidden>
            {Array.from({ length: s.students }, (_, i) => (
              <i key={i} className={i < s.placed ? 'on' : ''} />
            ))}
          </span>
          <span>
            <b>
              {s.placed} of {s.students}
            </b>{' '}
            students, half of them for {lpa(s.median)} or more
          </span>
        </Link>
      </section>
      <Notices list={d.notices}>
        <Button kind="plain" onClick={() => setWrite(true)}>
          Write a notice
        </Button>
      </Notices>
      <p className="soft">
        Students and companies join with the code <b className="code">{d.campus.join_code}</b>.
      </p>
      <Sheet open={write} onClose={() => setWrite(false)} title="Write a notice">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget));
            void run(async () => {
              await api('/notices', 'POST', f);
              setWrite(false);
              reload();
            }, 'It’s on the board, and every student got a line about it');
          }}
        >
          <Field label="Title">
            <input name="title" required minLength={3} autoFocus />
          </Field>
          <Field label="What should they know?">
            <textarea name="body" rows={5} required minLength={3} />
          </Field>
          <Button type="submit" busy={busy}>
            Pin it
          </Button>
        </form>
      </Sheet>
    </>
  );
}
