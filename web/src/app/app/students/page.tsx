'use client';

import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { lpa, useLoad } from '@/lib/api';
import { Button, Ready, useMe } from '@/lib/ui';

const SHOW = [['', 'Everyone'], ['check', 'To check'], ['waiting', 'Not placed yet'], ['placed', 'Placed']] as const;
export default function Students() {
  const { branches } = useMe();
  const [q, setQ] = useState('');
  const [asked, setAsked] = useState('');
  const [branch, setBranch] = useState('');
  const [show, setShow] = useState('');
  useEffect(() => setShow(new URLSearchParams(location.search).get('show') || ''), []);
  useEffect(() => {
    const t = setTimeout(() => setAsked(q), 250);
    return () => clearTimeout(t);
  }, [q]);
  const list = useLoad<any[]>(`/students?${new URLSearchParams({ q: asked, branch, show })}`);
  return (
    <>
      <div className="head">
        <h1 className="title">Students</h1>
        <a className="btn plain" href="/api/report.csv">
          Download the list
        </a>
      </div>
      <div className="sift">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or roll number" aria-label="Find a student" />
        <select value={branch} onChange={(e) => setBranch(e.target.value)} aria-label="Branch">
          <option value="">Every branch</option>
          {branches.map((b) => <option key={b}>{b}</option>)}
        </select>
        <div className="tabs" role="tablist">
          {SHOW.map(([k, n]) => (
            <button key={k} type="button" role="tab" aria-selected={show === k} onClick={() => setShow(k)}>
              {n}
            </button>
          ))}
        </div>
      </div>
      <Ready of={list}>
        {(l) =>
          l.length ? (
            <ul className="list students">
              {l.map((s) => (
                <li key={s.id}>
                  <Link href={`/app/students/${s.id}`} className="pick">
                    <span className={s.placed ? 'marker on' : 'marker'}>{s.name}</span>
                  </Link>
                  <span className="soft">{s.branch}</span>
                  <span className="tnum">
                    <small>CGPA</small> {Number(s.cgpa).toFixed(2)}
                  </span>
                  <span>{s.placed ? `${s.placed.company}, ${lpa(s.placed.ctc)}` : <span className="soft">{s.applied} {s.applied === 1 ? 'application' : 'applications'}</span>}</span>
                  <span className="end">{!s.verified && <Button href={`/app/students/${s.id}`}>Check marks</Button>}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="soft">Nobody here.</p>
          )
        }
      </Ready>
    </>
  );
}
