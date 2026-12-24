'use client';

import React from 'react';
import { useLoad } from '@/lib/api';
import { Empty, Ready } from '@/lib/ui';

/** How everyone did, and how every question did. */
export function Results({ drive }: { drive: string }) {
  const r = useLoad(`/drives/${drive}/results`);
  return (
    <Ready of={r}>
      {({ test, of, people, questions }: any) => {
        if (!people.length)
          return (
            <Empty title="Nobody has handed in yet">
              <p>Marks appear here one by one.</p>
            </Empty>
          );
        const steps = Math.min(of, 12);
        const bars = Array.from({ length: steps }, (_, i) => people.filter((p: any) => Math.min(steps - 1, Math.floor((p.score / of) * steps)) === i).length);
        const most = Math.max(...bars);
        const pass = people.filter((p: any) => p.score >= test.pass_mark).length;
        return (
          <>
            <section className="paper">
              <h3>
                {pass} of {people.length} passed
              </h3>
              <div className="bars" role="img" aria-label={`Marks from 0 to ${of}. ${pass} of ${people.length} reached ${test.pass_mark}.`}>
                {bars.map((n, i) => (
                  <i key={i} style={{ height: `${n ? 8 + (n / most) * 92 : 0}%` }} className={((i + 1) / steps) * of > test.pass_mark ? 'in' : ''}>
                    {n > 0 && <b>{n}</b>}
                  </i>
                ))}
              </div>
              <p className="axis">
                <span>0</span>
                <span>Pass at {test.pass_mark}</span>
                <span>{of} marks</span>
              </p>
            </section>
            <section>
              <h3>Question by question</h3>
              <ol className="asked">
                {questions.map((q: any) => {
                  const k = q.seen ? q.right_ / q.seen : 0;
                  return (
                    <li key={q.id}>
                      <span>{q.text}</span>
                      <span className="soft">{q.topic}</span>
                      <span className="meter" style={{ ['--k' as string]: k }} />
                      <b className="tnum">{Math.round(k * 100)}% right</b>
                      {k < 0.15 && q.seen > 4 && <em>Almost nobody. Is the answer marked correctly?</em>}
                    </li>
                  );
                })}
              </ol>
            </section>
          </>
        );
      }}
    </Ready>
  );
}
