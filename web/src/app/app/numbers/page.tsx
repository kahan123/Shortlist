'use client';

import React, { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { lpa, useLoad } from '@/lib/api';
import { Empty, Ready, still } from '@/lib/ui';

export default function Numbers() {
  const stats = useLoad('/stats');
  return (
    <>
      <div className="head">
        <h1 className="title">The year in numbers</h1>
        <a className="btn plain" href="/api/report.csv">
          Download the list
        </a>
      </div>
      <Ready of={stats}>{(s: any) => (s.placed ? <Charts s={s} /> : <Empty title="Nobody is placed yet"><p>The first accepted offer starts this page.</p></Empty>)}</Ready>
    </>
  );
}

function Charts({ s }: { s: any }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (still()) return;
    const ctx = gsap.context(() => {
      gsap.from('.grow', { scaleX: 0, transformOrigin: '0 50%', duration: 0.9, ease: 'power3.out', stagger: 0.06 });
      gsap.from('.dotline i', { scale: 0, duration: 0.5, ease: 'back.out(2.2)', stagger: 0.03 });
    }, root);
    return () => ctx.revert();
  }, []);
  const top = s.highest || 1;
  const most = Math.max(...s.companies.map((c: any) => c.n));
  return (
    <div ref={root} className="numbers">
      <p className="headline">
        <b>{Math.round((s.placed / s.students) * 100)}%</b> placed: {s.placed} of {s.students} students. Half of them for <b>{lpa(s.median)}</b> or more, the best for <b>{lpa(s.highest)}</b>.
      </p>
      <section className="paper">
        <h2>By branch</h2>
        <ul className="hbars">
          {s.branches.map((b: any) => (
            <li key={b.branch}>
              <span>{b.branch}</span>
              <span className="track-bar" role="img" aria-label={`${b.placed} of ${b.of}`}>
                <i className="grow" style={{ width: `${(b.placed / b.of) * 100}%` }} />
              </span>
              <b className="tnum">
                {b.placed} of {b.of}
              </b>
            </li>
          ))}
        </ul>
      </section>
      <section className="paper">
        <h2>Every offer, by pay</h2>
        <div className="dotline" role="img" aria-label={`Accepted offers from ${lpa(s.pay[0])} to ${lpa(top)}, the middle one at ${lpa(s.median)}`}>
          {s.pay.map((p: number, i: number) => (
            <i key={i} style={{ left: `${(p / top) * 96}%`, bottom: s.pay.slice(0, i).filter((x: number) => Math.abs(x - p) < top * 0.02).length * 17 }} title={lpa(p)} />
          ))}
          <span style={{ left: `${(s.median / top) * 96}%` }}>half above {lpa(s.median)}</span>
        </div>
        <p className="axis">
          <span>0</span>
          <span>{lpa(top)}</span>
        </p>
      </section>
      <section className="paper">
        <h2>Who hired</h2>
        <ul className="hbars">
          {s.companies.map((c: any) => (
            <li key={c.company}>
              <span>{c.company}</span>
              <span className="track-bar">
                <i className="grow" style={{ width: `${(c.n / most) * 100}%` }} />
              </span>
              <b className="tnum">{c.n}</b>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
