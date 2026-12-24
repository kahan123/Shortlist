'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { api, both, day, lpa, near, STAGE, time } from '@/lib/api';
import { Button, Sheet, toast, Track, useBusy } from '@/lib/ui';
import { DriveHead, DriveText } from './DriveText';

export function StudentDrive({ d: page, reload }: { d: any; reload: () => Promise<void> }) {
  const { drive, test, mine, no } = page;
  const { busy, run } = useBusy();
  const router = useRouter();
  const [leave, setLeave] = useState(false);
  const act = (path: string, done: string) => run(async () => (await api(path, 'POST'), await reload()), done);
  const start = () => run(async () => router.push(`/app/test/${(await api(`/drives/${drive.id}/start`, 'POST')).id}`));
  const open = test && new Date(test.opens_at) <= new Date();
  const over = test && new Date(test.closes_at) < new Date();
  const days = Object.entries(((mine?.slots || []) as any[]).reduce<Record<string, any[]>>((g, s) => ((g[day(s.starts_at)] ||= []).push(s), g), {}));
  return (
    <>
      <DriveHead d={drive} />
      <div className="two">
        <DriveText d={drive} />
        <aside>
          {!mine && !no.length && (
            <div className="paper">
              <h2>You can apply</h2>
              <p className="soft">Closes {near(drive.apply_by)}. {drive.company} sees your résumé and your marks.</p>
              <Button className="big" busy={busy} onClick={() => act(`/drives/${drive.id}/apply`, `Your application is with ${drive.company}`)}>
                Apply
              </Button>
              <Link href="/app/profile">Look at your résumé first</Link>
            </div>
          )}
          {!mine && no.length > 0 && (
            <div className="paper">
              <h2>You can’t apply</h2>
              <ul className="reasons">
                {no.map((r: string) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}
          {mine && (
            <div className="paper">
              <Track stage={mine.stage} />
              {mine.stage === 'applied' && <p>They have your application. The next step shows up here.</p>}

              {mine.stage === 'test' && test && !mine.attempt?.submitted_at && (
                <>
                  <h2>{test.title}</h2>
                  <p>
                    {test.questions} questions, {test.minutes} minutes.{Number(test.minus) > 0 && ` A wrong answer takes off ${({ 0.25: 'a quarter', 0.33: 'a third', 0.5: 'half' } as Record<number, string>)[Number(test.minus)] || Number(test.minus)} of its marks.`} Once you start, the time runs, also when you close the page.
                  </p>
                  {over ? <p className="soft">This test closed {both(test.closes_at)}.</p> : open ? (
                    <>
                      <Button className="big" busy={busy} onClick={start}>
                        {mine.attempt ? 'Go on with the test' : 'Start the test'}
                      </Button>
                      <p className="soft">Closes {both(test.closes_at)}</p>
                    </>
                  ) : (
                    <p className="soft">Opens {both(test.opens_at)}.</p>
                  )}
                </>
              )}
              {mine.stage === 'test' && !test && <p>You’re through to the test. Its date comes soon.</p>}
              {mine.attempt?.submitted_at && (
                <p>
                  {mine.attempt.score !== null ? (
                    <>
                      Your test: <b>{Number(mine.attempt.score)}</b> of {test.marks}. <Link href={`/app/test/${mine.attempt.id}`}>See every answer</Link>
                    </>
                  ) : (
                    `Your test is handed in. Marks come after it closes for everyone, ${both(test.closes_at)}.`
                  )}
                </p>
              )}

              {mine.stage === 'interview' && (
                <>
                  <h2>{mine.slots.some((s: any) => s.mine) ? 'Your interview' : 'Pick a time'}</h2>
                  {!mine.slots.length && <p>You’re through. {drive.company} hasn’t put up any times yet.</p>}
                  {days.map(([name, slots]) => (
                    <div key={name}>
                      <h3>{name}</h3>
                      <div className="slots">
                        {slots.map((s) => (
                          <button key={s.id} type="button" aria-pressed={!!s.mine} disabled={busy || s.mine} onClick={() => run(async () => { try { await api(`/slots/${s.id}/book`, 'POST'); toast(`${time(s.starts_at)} is yours`); } finally { await reload(); } })}>
                            {time(s.starts_at)}
                            <small>{s.mine ? 'Yours' : 'Free'}</small>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  {mine.slots[0]?.place && <p className="soft">{mine.slots[0].place}. You can still change to another free time.</p>}
                </>
              )}
              {mine.stage === 'offer' && mine.offer && (
                <>
                  <h2>{lpa(mine.offer.ctc)}</h2>
                  <p>You have an offer. Answer it before {both(mine.offer.respond_by)}.</p>
                  <Button href="/app/offers" className="big">
                    Open the offer
                  </Button>
                </>
              )}
              {mine.stage === 'hired' && <p>You said yes. {drive.company} expects you on {day(mine.offer.joining)}.</p>}

              <ol className="log">
                {mine.steps.map((s: any, i: number) => (
                  <li key={i}>
                    <b>{STAGE[s.stage]}</b>
                    <span>
                      {both(s.at)}
                      {s.by_name && `, ${s.by_name}`}
                    </span>
                    {s.note && <p>{s.note}</p>}
                  </li>
                ))}
              </ol>
              {['applied', 'test', 'interview'].includes(mine.stage) && (
                <button type="button" className="quiet" onClick={() => setLeave(true)}>
                  Withdraw my application
                </button>
              )}
            </div>
          )}
        </aside>
      </div>
      <Sheet open={leave} onClose={() => setLeave(false)} title="Withdraw?">
        <p>{drive.company} no longer sees you for this drive. While applications are open you can apply again.</p>
        <Button kind="no" busy={busy} onClick={() => act(`/applications/${mine.id}/withdraw`, 'Withdrawn').then(() => setLeave(false))}>
          Withdraw
        </Button>
      </Sheet>
    </>
  );
}
