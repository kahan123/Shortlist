'use client';

import Link from 'next/link';
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip';
import { api, both, day, field, lpa, near, STAGE, STAGES, time, useLoad } from '@/lib/api';
import { Button, Empty, Field, Ready, Sheet, still, useBusy, useMe } from '@/lib/ui';
import { DriveHead, DriveText } from './DriveText';
import { Paper } from './Paper';
import { Results } from './Results';

gsap.registerPlugin(Flip);

type Tab = 'people' | 'test' | 'times' | 'about';
export function Recruiter({ d: page, reload }: { d: any; reload: () => Promise<void> }) {
  const { drive, test } = page;
  const { me } = useMe();
  const [tab, setTab] = useState<Tab>('people');
  const { busy, run } = useBusy();
  const status = (s: string, done: string) => run(async () => (await api(`/drives/${drive.id}/status`, 'PATCH', { status: s }), await reload()), done);
  return (
    <>
      <DriveHead d={drive}>
        <div className="acts">
          {drive.status === 'pending' && (me.role === 'office' ? <Button busy={busy} onClick={() => status('open', 'It’s open. Everyone who fits got a line about it')}>Approve and open</Button> : <span className="stage pending">Waits for approval</span>)}
          {drive.status === 'open' && <Button kind="plain" busy={busy} onClick={() => status('closed', 'Closed. Nobody new can apply')}>Close the drive</Button>}
          {drive.status === 'closed' && (me.role === 'office' ? <Button kind="plain" busy={busy} onClick={() => status('open', 'Open again')}>Open again</Button> : <span className="stage">Closed</span>)}
        </div>
      </DriveHead>
      <div className="tabs" role="tablist">
        {([['people', 'People'], ['test', 'Test'], ['times', 'Interview times'], ['about', 'The drive']] as [Tab, string][]).map(([k, n]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {n}
          </button>
        ))}
      </div>
      {tab === 'people' && <People drive={drive} test={test} />}
      {tab === 'test' && <TestTab drive={drive} test={test} reload={reload} />}
      {tab === 'times' && <Times drive={drive} />}
      {tab === 'about' && <DriveText d={drive} />}
    </>
  );
}

/* ------------------------------------------------------------------ the shortlist itself */
function People({ drive, test }: { drive: any; test: any }) {
  const people = useLoad<any[]>(`/drives/${drive.id}/applicants`);
  const [stage, setStage] = useState<string>('');
  const [on, setOn] = useState<Set<string>>(new Set());
  const [cgpa, setCgpa] = useState('');
  const [score, setScore] = useState('');
  const [offer, setOffer] = useState<any>(null);
  const { busy, run } = useBusy();
  const list = useRef<HTMLUListElement>(null);
  const before = useRef<Flip.FlipState | null>(null);
  const all = people.data || [];
  const count = (s: string) => all.filter((p) => p.stage === s).length;
  // Opens where the work is: the first stage that has people in it.
  const now = stage || STAGES.find((s) => count(s)) || 'applied';
  const shown = useMemo(() => all.filter((p) => p.stage === now && (!cgpa || p.cgpa >= +cgpa) && (!score || (p.score ?? -1) >= +score)), [all, now, cgpa, score]);
  const chosen = shown.filter((p) => on.has(p.id));
  const flip = (id: string) => setOn((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  useLayoutEffect(() => {
    if (!before.current) return;
    Flip.from(before.current, { targets: list.current!.children, duration: 0.45, ease: 'power3.inOut', absolute: false });
    before.current = null;
  }, [shown.length]);

  const move = (to: string, done: string) =>
    run(async () => {
      await api(`/drives/${drive.id}/move`, 'POST', { ids: chosen.map((p) => p.id), to });
      const rows = [...list.current!.children].filter((e) => on.has((e as HTMLElement).dataset.id!));
      // They leave the sheet: upwards when they go on, struck out when they don't.
      if (!still()) {
        rows.forEach((r) => r.classList.add(to === 'rejected' ? 'struck' : 'going'));
        await gsap.to(rows, { x: to === 'rejected' ? -40 : 90, opacity: 0, duration: 0.4, stagger: { amount: 0.25 }, delay: to === 'rejected' ? 0.35 : 0.1, ease: 'power2.in' });
        before.current = Flip.getState([...list.current!.children].filter((e) => !rows.includes(e)));
      }
      setOn(new Set());
      await people.reload();
    }, done);
  const n = `${chosen.length} ${chosen.length === 1 ? 'person' : 'people'}`;

  return (
    <Ready of={people}>
      {() => (
        <>
          <div className="stages" role="tablist" aria-label="Stages">
            {[...STAGES, 'rejected'].map((s) => (
              <button key={s} type="button" role="tab" aria-selected={now === s} onClick={() => (setStage(s), setOn(new Set()))}>
                <b className="tnum">{count(s)}</b>
                {STAGE[s]}
              </button>
            ))}
          </div>
          {!all.length ? (
            <Empty title="Nobody has applied yet">
              <p>Every student who fits got a line about this drive.</p>
            </Empty>
          ) : (
            <>
              <div className="sift">
                <label>
                  CGPA of at least <input type="number" step="0.1" min={0} max={10} value={cgpa} onChange={(e) => setCgpa(e.target.value)} placeholder="any" />
                </label>
                {test && (
                  <label>
                    Test of at least <input type="number" min={0} value={score} onChange={(e) => setScore(e.target.value)} placeholder="any" />
                  </label>
                )}
                <span className="soft">{shown.length} on this sheet</span>
                {shown.length > 0 && now !== 'offer' && now !== 'hired' && (
                  <button type="button" className="quiet" onClick={() => setOn(chosen.length === shown.length ? new Set() : new Set(shown.map((p) => p.id)))}>
                    {chosen.length === shown.length ? 'Unmark all' : 'Mark all'}
                  </button>
                )}
              </div>
              <ul className="list" ref={list}>
                {shown.map((p, i) => (
                  <li key={p.id} data-id={p.id} data-flip-id={p.id} className={on.has(p.id) ? 'on' : ''}>
                    <button type="button" className="pick" aria-pressed={on.has(p.id)} disabled={now === 'offer' || now === 'hired'} onClick={() => flip(p.id)}>
                      <span className="tnum no">{i + 1}</span>
                      <span className={on.has(p.id) ? 'marker on' : 'marker'}>{p.name}</span>
                    </button>
                    <span className="soft">{p.branch}</span>
                    <span className="tnum">
                      <small>CGPA</small> {Number(p.cgpa).toFixed(2)}
                    </span>
                    <span className="tnum">
                      {p.score !== null && (
                        <>
                          <small>Test</small> {Number(p.score)}
                          {p.away > 0 && <em title="How often they left the page during the test"> left {p.away}×</em>}
                        </>
                      )}
                      {p.slot && <small className="tnum"> {both(p.slot)}</small>}
                    </span>
                    <span className="end">
                      {now === 'interview' && (
                        <Button kind="plain" onClick={() => setOffer(p)}>
                          Make an offer
                        </Button>
                      )}
                      <Link href={`/app/students/${p.student_id}`}>Résumé</Link>
                    </span>
                  </li>
                ))}
              </ul>
              {!shown.length && <p className="soft">Nobody on this sheet.</p>}
              {chosen.length > 0 && (
                <div className="tray" role="region" aria-label="What to do with the marked people">
                  <b>{n} marked</b>
                  {now === 'applied' && <Button busy={busy} onClick={() => move('test', `${n} through to the test`)}>To the test</Button>}
                  {['applied', 'test', 'rejected'].includes(now) && <Button busy={busy} kind={now === 'applied' ? 'plain' : 'pen'} onClick={() => move('interview', `${n} through to the interview`)}>To the interview</Button>}
                  {now !== 'rejected' && <Button busy={busy} kind="no" onClick={() => move('rejected', `${n} told that they weren’t selected`)}>Not this time</Button>}
                </div>
              )}
            </>
          )}
          <OfferSheet p={offer} drive={drive} onClose={() => setOffer(null)} done={people.reload} />
        </>
      )}
    </Ready>
  );
}

function OfferSheet({ p, drive, onClose, done }: { p: any; drive: any; onClose: () => void; done: () => Promise<void> }) {
  const { busy, run } = useBusy();
  return (
    <Sheet open={!!p} onClose={onClose} title={p ? `An offer for ${p.name}` : ''}>
      {p && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            void run(async () => {
              await api(`/applications/${p.id}/offer`, 'POST', { ...f, respond_by: new Date(f.respond_by).toISOString() });
              onClose();
              await done();
            }, `The offer is with ${p.name}`);
          }}
        >
          <div className="pair">
            <Field label="Pay, in lakhs a year">
              <input name="ctc" type="number" step="0.01" min={0} defaultValue={drive.ctc} required />
            </Field>
            <Field label="Joins on">
              <input name="joining" type="date" required defaultValue={`${drive.grad_year}-07-01`} />
            </Field>
          </div>
          <Field label="They answer before">
            <input name="respond_by" type="datetime-local" required defaultValue={field(new Date(Date.now() + 5 * 86_400_000))} />
          </Field>
          <Field label="A few words to them">
            <textarea name="note" rows={3} placeholder="Why you want them" />
          </Field>
          <Button type="submit" busy={busy}>
            Send the offer
          </Button>
        </form>
      )}
    </Sheet>
  );
}

/* ------------------------------------------------------------------ the test */
function TestTab({ drive, test, reload }: { drive: any; test: any; reload: () => Promise<void> }) {
  const [edit, setEdit] = useState(false);
  const paper = useLoad(`/drives/${drive.id}/paper`);
  if (edit || (paper.data && !paper.data.test)) return <Ready of={paper}>{(p: any) => <Paper drive={drive} paper={p} done={async () => (setEdit(false), await Promise.all([paper.reload(), reload()]), undefined)} cancel={p.test ? () => setEdit(false) : undefined} />}</Ready>;
  if (!test) return <Ready of={paper}>{() => null}</Ready>;
  return (
    <>
      <div className="head">
        <div>
          <h2>{test.title}</h2>
          <p className="soft">
            {test.questions} questions, {test.marks} marks, {test.minutes} minutes. Open from {both(test.opens_at)} to {both(test.closes_at)}.
          </p>
        </div>
        {paper.data && !paper.data.started && (
          <Button kind="plain" onClick={() => setEdit(true)}>
            Change the test
          </Button>
        )}
      </div>
      <Results drive={drive.id} />
    </>
  );
}

/* ------------------------------------------------------------------ interview times */
function Times({ drive }: { drive: any }) {
  const slots = useLoad<any[]>(`/drives/${drive.id}/slots`);
  const { busy, run } = useBusy();
  const tomorrow = new Date(Date.now() + 86_400_000);
  tomorrow.setHours(11, 0, 0, 0);
  return (
    <div className="two">
      <Ready of={slots}>
        {(list) =>
          list.length ? (
            <div>
              {Object.entries(list.reduce<Record<string, any[]>>((g, s) => ((g[day(s.starts_at)] ||= []).push(s), g), {})).map(([name, l]) => (
                <section key={name}>
                  <h2>{name}</h2>
                  <ul className="rows">
                    {l.map((s) => (
                      <li key={s.id}>
                        <span>
                          <b className="tnum">{time(s.starts_at)}</b>
                          <span className={s.name ? '' : 'soft'}>{s.name || 'Free'}</span>
                          <span className="soft">{s.place}</span>
                          {!s.name && (
                            <button type="button" className="quiet" onClick={() => run(async () => (await api(`/slots/${s.id}`, 'DELETE'), await slots.reload()))}>
                              Remove
                            </button>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <Empty title="No times yet">
              <p>Add a row of them. People you moved to the interview pick their own.</p>
            </Empty>
          )
        }
      </Ready>
      <aside>
        <form
          className="paper"
          onSubmit={(e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            void run(async () => (await api(`/drives/${drive.id}/slots`, 'POST', { ...f, from: new Date(f.from).toISOString() }), await slots.reload()), 'The times are up, and everyone who waits got a line');
          }}
        >
          <h2>Add times</h2>
          <Field label="Starting">
            <input name="from" type="datetime-local" required defaultValue={field(tomorrow)} />
          </Field>
          <div className="pair">
            <Field label="How many">
              <input name="count" type="number" min={1} max={60} defaultValue={6} required />
            </Field>
            <Field label="Minutes each">
              <input name="minutes" type="number" min={5} max={180} defaultValue={30} required />
            </Field>
          </div>
          <Field label="Where">
            <input name="place" placeholder="Seminar hall, or a link" />
          </Field>
          <Button type="submit" busy={busy}>
            Add them
          </Button>
          <p className="soft">Applications close {near(drive.apply_by)}. The pay is {lpa(drive.ctc)}.</p>
        </form>
      </aside>
    </div>
  );
}
