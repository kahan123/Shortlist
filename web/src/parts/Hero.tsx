'use client';

import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip';
import { still } from '@/lib/ui';

gsap.registerPlugin(Flip);

/* Sixty invented students. The rules below are the same ones the server uses. */
const FIRST = ['Aarohi', 'Vihaan', 'Diya', 'Kabir', 'Ishita', 'Reyansh', 'Anaya', 'Arjun', 'Saanvi', 'Dhruv', 'Myra', 'Yash', 'Kiara', 'Harsh', 'Riya', 'Parth', 'Tara', 'Nikhil', 'Pooja', 'Rohan'];
const LAST = ['Shah', 'Patel', 'Joshi', 'Mehta', 'Rana', 'Desai', 'Nair', 'Iyer', 'Khan', 'Vyas', 'Reddy', 'Bose', 'Gupta'];
const BRANCH = ['Computer', 'IT', 'Computer', 'Mechanical', 'Electronics', 'Computer', 'Civil', 'IT'];
const PEOPLE = Array.from({ length: 60 }, (_, i) => ({
  id: i, name: `${FIRST[(i * 7) % 20]} ${LAST[(i * 5 + (i >> 2)) % 13]}`, branch: BRANCH[(i * 3 + (i >> 3)) % 8],
  cgpa: Math.round((5.9 + ((i * 37) % 60) / 60 * 3.8) * 10) / 10, backlogs: (i * 11) % 9 === 0 ? 1 + (i % 3) : 0, test: 4 + ((i * 23) % 13),
}));

export function Hero({ children }: { children: React.ReactNode }) {
  const [cgpa, setCgpa] = useState(0);
  const [tech, setTech] = useState(false);
  const [clean, setClean] = useState(false);
  const [test, setTest] = useState(0);
  const [touched, setTouched] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const before = useRef<Flip.FlipState | null>(null);
  const list = useMemo(() => PEOPLE.filter((p) => p.cgpa >= cgpa && (!tech || p.branch === 'Computer' || p.branch === 'IT') && (!clean || !p.backlogs) && p.test >= test), [cgpa, tech, clean, test]);
  const change = (f: () => void, by = true) => {
    if (root.current && !still()) before.current = Flip.getState(root.current.querySelectorAll('.who'));
    if (by) setTouched(true);
    f();
  };

  // Who stays slides to a new place; who goes is struck out and falls.
  useLayoutEffect(() => {
    const word = root.current!.querySelector('.head-word');
    gsap.to(word, { '--w': 50 + (list.length / PEOPLE.length) * 100, duration: still() ? 0 : 0.9, ease: 'power3.out' });
    if (!before.current) return;
    Flip.from(before.current, {
      targets: root.current!.querySelectorAll('.who'), duration: 0.65, ease: 'power3.inOut', absolute: true, stagger: { amount: 0.12 },
      onEnter: (els) => gsap.fromTo(els, { opacity: 0, y: -14 }, { opacity: 1, y: 0, duration: 0.4 }),
      onLeave: (els) => gsap.to(els, { opacity: 0, y: () => 60 + Math.random() * 90, rotation: () => (Math.random() - 0.5) * 24, duration: 0.6, ease: 'power2.in' }),
    });
    before.current = null;
  }, [list]);

  // The first time it shows by itself what it does.
  useLayoutEffect(() => {
    const step = (at: number, f: () => void) => setTimeout(() => !stop && change(f, false), at);
    let stop = false;
    const halt = () => (stop = true);
    const ids = [step(1500, () => setTech(true)), step(2900, () => setCgpa(7)), step(4300, () => setClean(true)), step(5700, () => setTest(11))];
    addEventListener('pointerdown', halt, { once: true });
    addEventListener('keydown', halt, { once: true });
    return () => (ids.forEach(clearTimeout), removeEventListener('pointerdown', halt), removeEventListener('keydown', halt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const best = Math.max(...list.map((p) => p.test), 0);
  return (
    <section ref={root} className="hero">
      <div className="hero-top">
        <h1 className="head-word">Shortlist</h1>
        <p className="count" aria-live="polite">
          <b>{list.length}</b> of {PEOPLE.length}
        </p>
      </div>
      <div className="hero-body">
        <div className="say">
          <p className="lead">Campus placements, from the first drive to the signed offer.</p>
          {children}
          <fieldset className="rules">
            <legend>{touched ? 'Your rules' : 'Try it: who gets in?'}</legend>
            <label>
              <span>
                CGPA of at least <b>{cgpa ? cgpa.toFixed(1) : 'any'}</b>
              </span>
              <input type="range" min={0} max={35} value={cgpa ? (cgpa - 6) * 10 : 0} onChange={(e) => change(() => setCgpa(+e.target.value ? 6 + +e.target.value / 10 : 0))} />
            </label>
            <label>
              <span>
                Test of at least <b>{test || 'any'}</b>
              </span>
              <input type="range" min={0} max={16} value={test} onChange={(e) => change(() => setTest(+e.target.value))} />
            </label>
            <div className="picks">
              <button type="button" aria-pressed={tech} onClick={() => change(() => setTech(!tech))}>
                Computer and IT only
              </button>
              <button type="button" aria-pressed={clean} onClick={() => change(() => setClean(!clean))}>
                No backlogs
              </button>
            </div>
          </fieldset>
        </div>
        <ol className={`people ${list.length < 13 ? 'few' : ''}`} aria-label="Students who fit">
          {list.map((p) => (
            <li key={p.id} className="who" data-flip-id={`p${p.id}`}>
              <span className={list.length < 13 && p.test >= best - 2 ? 'marker on' : 'marker'}>{p.name}</span>
              <small>
                {p.branch}, {p.cgpa.toFixed(1)}
              </small>
            </li>
          ))}
          {!list.length && <li className="nobody">Nobody. Ask for a little less.</li>}
        </ol>
      </div>
    </section>
  );
}
