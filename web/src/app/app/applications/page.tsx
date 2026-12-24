'use client';

import Link from 'next/link';
import React from 'react';
import { both, near, useLoad } from '@/lib/api';
import { Button, Empty, Ready, Track } from '@/lib/ui';

/** What each one is waiting for, in a line. */
const line = (a: any) => {
  if (a.stage === 'test') return a.submitted_at ? 'Handed in, waiting for the company' : !a.opens_at ? 'The test’s date comes soon' : new Date(a.closes_at) < new Date() ? 'The test is over' : new Date(a.opens_at) > new Date() ? `The test opens ${both(a.opens_at)}` : `Take the test before ${both(a.closes_at)}`;
  if (a.stage === 'interview') return a.slot ? `${both(a.slot)}${a.slot_place ? `, ${a.slot_place}` : ''}` : 'Pick a time';
  if (a.stage === 'offer') return `Answer before ${both(a.respond_by)}`;
  if (a.stage === 'hired') return 'You said yes';
  return `Moved ${near(a.moved_at)}`;
};
export default function Applications() {
  const list = useLoad<any[]>('/applications');
  return (
    <>
      <h1 className="title">My applications</h1>
      <Ready of={list}>
        {(l) =>
          l.length ? (
            <ul className="mine">
              {l.map((a) => (
                <li key={a.id} className={['rejected', 'withdrawn'].includes(a.stage) ? 'over' : ''}>
                  <Link href={a.stage === 'offer' ? '/app/offers' : `/app/drives/${a.drive_id}`}>
                    <span>
                      <b>{a.company}</b>
                      <span className="soft">
                        {a.title}, {Number(a.ctc)} LPA
                      </span>
                    </span>
                    <Track stage={a.stage} />
                    <span className="what-now">{line(a)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="You haven’t applied anywhere yet">
              <Button href="/app/drives">See what fits you</Button>
            </Empty>
          )
        }
      </Ready>
    </>
  );
}
