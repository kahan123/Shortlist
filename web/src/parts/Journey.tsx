'use client';

import React, { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { still } from '@/lib/ui';

const RULES = [['Computer, IT or AI', 'You: Computer', true], ['CGPA of 7', 'You: 8.42', true], ['No backlogs', 'You: none', true], ['Batch of 2027', 'You: 2027', true]] as const;
const SLOTS = ['11:00', '11:30', '12:00', '12:30', '1:00', '1:30'];

/** One student's way through a drive, on four sheets of paper you can touch. */
export function Journey() {
  const root = useRef<HTMLElement>(null);
  const [pick, setPick] = useState<number | null>(null);
  const [left, setLeft] = useState(1200);
  const [slot, setSlot] = useState<number | null>(null);
  const [gone, setGone] = useState<number[]>([1]);
  const [yes, setYes] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setLeft((n) => (n > 0 ? n - 1 : 1200)), 1000);
    // Somebody else is booking too.
    const other = setInterval(() => setGone((g) => (g.length < 4 ? [...g, SLOTS.findIndex((_, i) => !g.includes(i) && i !== slot)].filter((i) => i >= 0) : g)), 5200);
    return () => (clearInterval(id), clearInterval(other));
  }, [slot]);

  useEffect(() => {
    if (still()) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.step').forEach((s, i) => {
        const sheet = s.querySelector('.sheet');
        gsap.from(sheet, { x: i % 2 ? -90 : 90, rotation: i % 2 ? -7 : 7, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: s, start: 'top 72%' } });
        gsap.from(s.querySelectorAll('.tick'), { scale: 0, duration: 0.4, ease: 'back.out(2.6)', stagger: 0.16, delay: 0.5, scrollTrigger: { trigger: s, start: 'top 72%' } });
      });
      gsap.fromTo('.thread i', { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.steps', start: 'top 60%', end: 'bottom 70%', scrub: 0.4 } });
    }, root);
    // The list above grows and shrinks, and everything below moves with it.
    let t = 0;
    const moved = new ResizeObserver(() => (clearTimeout(t), (t = window.setTimeout(() => ScrollTrigger.refresh(), 200))));
    moved.observe(document.body);
    return () => (clearTimeout(t), moved.disconnect(), ctx.revert());
  }, []);

  const stamp = (e: React.MouseEvent) => {
    setYes(true);
    if (still()) return;
    const s = (e.currentTarget as HTMLElement).closest('.sheet')!;
    requestAnimationFrame(() => {
      gsap.fromTo(s.querySelector('.stamp'), { scale: 3.2, opacity: 0, rotation: 8 }, { scale: 1, opacity: 1, rotation: -11, duration: 0.34, ease: 'power4.in' });
      gsap.fromTo(s, { y: 0 }, { keyframes: { y: [0, 7, -2, 0] }, duration: 0.35, delay: 0.32 });
    });
  };
  const mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return (
    <section ref={root} className="journey">
      <h2>One drive, seen by one student</h2>
      <div className="steps">
        <div className="thread" aria-hidden>
          <i />
        </div>
        <div className="step">
          <div>
            <h3>Can I apply?</h3>
            <p>Every drive answers that before you ask, and when the answer is no it says why. The server checks again when you press the button.</p>
          </div>
          <div className="sheet">
            <b>Nimbus Labs, Full stack developer</b>
            <span className="soft">8.5 LPA, Ahmedabad</span>
            <ul className="checks">
              {RULES.map(([a, b]) => (
                <li key={a}>
                  <i className="tick">✓</i>
                  {a}
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="step flip">
          <div>
            <h3>The test</h3>
            <p>Every click is saved by itself. Close the laptop, open it again, and you are where you were. The clock that counts is the server’s.</p>
          </div>
          <div className="sheet exam">
            <header>
              <span>Question 5 of 15</span>
              <b className="tnum">{mm}</b>
            </header>
            <p>What is the average time to find a key in a hash map?</p>
            {['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'].map((o, i) => (
              <button key={o} type="button" aria-pressed={pick === i} onClick={() => setPick(pick === i ? null : i)}>
                {o}
              </button>
            ))}
            <span className="soft">{pick === null ? 'Not answered yet' : 'Saved'}</span>
          </div>
        </div>
        <div className="step">
          <div>
            <h3>The interview</h3>
            <p>You pick your own time. When two people press the same one, one of them gets it and the other is told, never both.</p>
          </div>
          <div className="sheet">
            <b>Tarang Pay, Friday</b>
            <div className="slots">
              {SLOTS.map((s, i) => (
                <button key={s} type="button" disabled={gone.includes(i)} aria-pressed={slot === i} onClick={() => setSlot(slot === i ? null : i)}>
                  {s}
                  <small>{gone.includes(i) ? 'Taken' : slot === i ? 'Yours' : 'Free'}</small>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="step flip">
          <div>
            <h3>The offer</h3>
            <p>Before you say yes, it shows what your yes ends. The smaller ones close by themselves, and those places go to somebody else. Only a much bigger one stays open.</p>
          </div>
          <div className="sheet letter">
            <span className="soft">Quillstack</span>
            <b>Dear Aarav, we would like you to join us as a product engineer.</b>
            <p className="big-num">9.5 LPA</p>
            {yes ? <span className="soft">Your application at Nimbus Labs is closed. Tarang Pay pays almost twice as much, so there you stay in the running.</span> : <button type="button" className="btn pen" onClick={stamp}>Say yes</button>}
            <span className="stamp accepted" style={{ opacity: yes ? 1 : 0 }} aria-hidden={!yes}>
              Accepted
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
