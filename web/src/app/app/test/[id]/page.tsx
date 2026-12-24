'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, both, useLoad } from '@/lib/api';
import { Button, Empty, oops, Ready, Sheet, useBusy } from '@/lib/ui';

/** The exam room: nothing on the page but the paper. */
export default function Exam() {
  const { id } = useParams<{ id: string }>();
  const page = useLoad(`/attempts/${id}`);
  return <Ready of={page}>{(p: any) => (p.done ? <Result id={id} drive={p.drive_id} /> : <Sit id={id} paper={p} done={page.reload} />)}</Ready>;
}

function Sit({ id, paper, done }: { id: string; paper: any; done: () => Promise<void> }) {
  const [at, setAt] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>(paper.answers);
  const [flags, setFlags] = useState<Set<string>>(new Set());
  const [unsaved, setUnsaved] = useState<Record<string, number | null>>({});
  const [away, setAway] = useState(paper.away);
  const [warn, setWarn] = useState(false);
  const [finish, setFinish] = useState(false);
  const { busy, run } = useBusy();
  // Counted from the server's answer, not from this computer's clock.
  const end = useRef(performance.now() + paper.left_ms);
  const [left, setLeft] = useState(paper.left_ms);
  const q = paper.questions[at];

  const hand = useCallback(() => run(async () => (await api(`/attempts/${id}/submit`, 'POST'), await done())), [done, id, run]);
  const over = useRef(false);
  useEffect(() => {
    const t = setInterval(() => {
      const ms = Math.max(0, end.current - performance.now());
      setLeft(ms);
      if (!ms && !over.current) {
        over.current = true;
        void hand();
      }
    }, 250);
    return () => clearInterval(t);
  }, [hand]);

  const save = useCallback(
    async (question: string, choice: number | null) => {
      setUnsaved((u) => ({ ...u, [question]: choice }));
      try {
        await api(`/attempts/${id}/answer`, 'PUT', { question, choice });
        setUnsaved((u) => {
          const { [question]: sent, ...rest } = u;
          return sent === choice ? rest : u;
        });
      } catch (e) {
        if ((e as ApiError).status === 403) return void done();
        // No connection: it stays in the list and is sent again below.
      }
    },
    [done, id]
  );
  const open = Object.keys(unsaved).length;
  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => Object.entries(unsaved).forEach(([k, v]) => void save(k, v)), 3000);
    return () => clearInterval(t);
  }, [open, save, unsaved]);

  const choose = (k: number) => {
    const same = answers[q.id] === k;
    setAnswers((a) => {
      const { [q.id]: _, ...rest } = a;
      return same ? rest : { ...rest, [q.id]: k };
    });
    void save(q.id, same ? null : k);
  };

  useEffect(() => {
    const hidden = () => {
      if (!document.hidden) return;
      setWarn(true);
      api(`/attempts/${id}/away`, 'POST').then((r) => setAway(r.away)).catch(() => {});
    };
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('dialog')) return;
      if (e.key === 'ArrowRight') setAt((n) => Math.min(paper.questions.length - 1, n + 1));
      if (e.key === 'ArrowLeft') setAt((n) => Math.max(0, n - 1));
      if (/^[1-6]$/.test(e.key) && q.options[+e.key - 1] !== undefined) choose(+e.key - 1);
    };
    document.addEventListener('visibilitychange', hidden);
    addEventListener('keydown', key);
    return () => (document.removeEventListener('visibilitychange', hidden), removeEventListener('keydown', key));
  });

  const s = Math.ceil(left / 1000);
  const clock = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const n = Object.keys(answers).length;
  return (
    <div className="room">
      <header>
        <b>{paper.title}</b>
        <span className={open ? 'saved no' : 'saved'} role="status">
          {open ? 'Not saved yet, trying again' : 'Saved'}
        </span>
        <time className={s < 60 ? 'late' : ''} role="timer" aria-label={`${clock} left`}>
          {clock}
        </time>
        <Button onClick={() => setFinish(true)}>Hand in</Button>
      </header>
      <div className="room-body">
        <section key={q.id} className="question">
          <p className="soft">
            Question {at + 1} of {paper.questions.length}, {q.topic}, {q.marks} {q.marks === 1 ? 'mark' : 'marks'}
          </p>
          <h1>{q.text}</h1>
          <div role="radiogroup" aria-label="Answers">
            {q.options.map((o: string, k: number) => (
              <button key={k} type="button" role="radio" aria-checked={answers[q.id] === k} onClick={() => choose(k)}>
                <kbd>{k + 1}</kbd>
                <span className={answers[q.id] === k ? 'marker on' : 'marker'}>{o}</span>
              </button>
            ))}
          </div>
          <footer>
            <Button kind="plain" disabled={!at} onClick={() => setAt(at - 1)}>
              Back
            </Button>
            <button type="button" className="quiet" aria-pressed={flags.has(q.id)} onClick={() => setFlags((f) => { const x = new Set(f); x.has(q.id) ? x.delete(q.id) : x.add(q.id); return x; })}>
              {flags.has(q.id) ? 'Unmark this one' : 'Come back to this one'}
            </button>
            {at < paper.questions.length - 1 ? <Button onClick={() => setAt(at + 1)}>Next</Button> : <Button onClick={() => setFinish(true)}>Hand in</Button>}
          </footer>
        </section>
        <nav className="grid" aria-label="Questions">
          {paper.questions.map((x: any, i: number) => (
            <button key={x.id} type="button" onClick={() => setAt(i)} aria-current={i === at ? 'true' : undefined} aria-label={`Question ${i + 1}${answers[x.id] !== undefined ? ', answered' : ''}${flags.has(x.id) ? ', to come back to' : ''}`} className={`${answers[x.id] !== undefined ? 'done' : ''} ${flags.has(x.id) ? 'flag' : ''}`}>
              {i + 1}
            </button>
          ))}
          <p className="soft">
            {n} answered, {paper.questions.length - n} to go
          </p>
        </nav>
      </div>
      <Sheet open={finish} onClose={() => setFinish(false)} title="Hand it in?">
        <p>
          You answered {n} of {paper.questions.length}. {flags.size > 0 && `You wanted to come back to ${flags.size}. `}After this nothing can change.
        </p>
        <Button busy={busy} onClick={hand}>
          Hand in
        </Button>
      </Sheet>
      <Sheet open={warn} onClose={() => setWarn(false)} title="You left the page">
        <p>
          The company sees how often that happens. So far: {away} {away === 1 ? 'time' : 'times'}. The clock kept running.
        </p>
        <Button onClick={() => setWarn(false)}>Back to the test</Button>
      </Sheet>
    </div>
  );
}

function Result({ id, drive }: { id: string; drive: string }) {
  const r = useLoad(`/attempts/${id}/result`);
  const router = useRouter();
  useEffect(() => void (r.error && oops(new Error(r.error))), [r.error]);
  return (
    <div className="after">
      <Ready of={r}>
        {(d: any) =>
          !d.ready ? (
            <Empty title="Handed in">
              <p>Your marks and every answer come here when the test closes for everyone, {both(d.closes_at)}.</p>
              <Button onClick={() => router.push(`/app/drives/${drive}`)}>Back to the drive</Button>
            </Empty>
          ) : (
            <>
              <h1 className="title">
                {d.score} of {d.of}
              </h1>
              <p className="lead">
                Place {d.place.rank} of {d.place.of}. {d.right} right, {d.wrong} wrong, {d.empty} left empty.
              </p>
              <ul className="topics">
                {Object.entries(d.topics as Record<string, { got: number; of: number }>).map(([t, v]) => (
                  <li key={t}>
                    <span>{t}</span>
                    <span className="meter" style={{ ['--k' as string]: v.got / v.of }} />
                    <b className="tnum">
                      {v.got} of {v.of}
                    </b>
                  </li>
                ))}
              </ul>
              <ol className="review">
                {d.questions.map((q: any) => (
                  <li key={q.id} className={q.mine === null ? 'empty-one' : q.mine === q.answer ? 'right' : 'wrong'}>
                    <p>{q.text}</p>
                    <span>
                      <span className="marker on">{q.options[q.answer]}</span>
                      {q.mine !== null && q.mine !== q.answer && <s>{q.options[q.mine]}</s>}
                      {q.mine === null && <em>You left it empty</em>}
                    </span>
                  </li>
                ))}
              </ol>
              <Link href={`/app/drives/${drive}`}>Back to the drive</Link>
            </>
          )
        }
      </Ready>
    </div>
  );
}
