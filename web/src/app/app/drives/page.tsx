'use client';

import Link from 'next/link';
import React, { useState } from 'react';
import { lpa, near, useLoad } from '@/lib/api';
import { Button, Empty, Ready, Track, useMe } from '@/lib/ui';

export default function Drives() {
  const { me } = useMe();
  const drives = useLoad<any[]>('/drives');
  const [show, setShow] = useState<'can' | 'all'>('can');
  return (
    <>
      <div className="head">
        <h1 className="title">Drives</h1>
        {me.role === 'student' ? (
          <div className="tabs" role="tablist">
            {([['can', 'I can apply'], ['all', 'All of them']] as const).map(([k, n]) => (
              <button key={k} type="button" role="tab" aria-selected={show === k} onClick={() => setShow(k)}>
                {n}
              </button>
            ))}
          </div>
        ) : (
          <Button href="/app/drives/new">New drive</Button>
        )}
      </div>
      <Ready of={drives}>
        {(list) => {
          const shown = me.role === 'student' && show === 'can' ? list.filter((d) => d.stage || !d.no.length) : list;
          if (!shown.length)
            return (
              <Empty title={me.role === 'student' ? 'Nothing fits you right now' : 'No drives yet'}>
                {me.role === 'student' ? <Button onClick={() => setShow('all')}>See all of them, and why not</Button> : <Button href="/app/drives/new">Plan the first one</Button>}
              </Empty>
            );
          return (
            <ul className="drives">
              {shown.map((d) => (
                <li key={d.id} className={d.no?.length ? 'cannot' : ''}>
                  <Link href={`/app/drives/${d.id}`}>
                    <span className="pay">
                      <b>{Number(d.ctc)}</b> LPA
                    </span>
                    <span className="what">
                      <b>{d.title}</b>
                      <span>
                        {d.company}
                        {d.place && `, ${d.place}`}
                        {d.kind === 'internship' && ', internship'}
                      </span>
                      {d.no?.length > 0 && <em>{d.no[0]}</em>}
                    </span>
                    <span className="side">
                      {me.role === 'student' ? (
                        d.stage ? <Track stage={d.stage} small /> : <span className="soft">{new Date(d.apply_by) > new Date() ? `Closes ${near(d.apply_by)}` : 'Closed'}</span>
                      ) : (
                        <>
                          {d.status === 'pending' ? <span className="stage pending">Waits for approval</span> : <span className="tnum">{d.applicants} applied{d.hired > 0 && `, ${d.hired} hired`}</span>}
                          <span className="soft">{d.status === 'closed' ? 'Closed' : new Date(d.apply_by) > new Date() ? `Closes ${near(d.apply_by)}` : 'Applications closed'}</span>
                        </>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          );
        }}
      </Ready>
    </>
  );
}
