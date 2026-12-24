'use client';

import Link from 'next/link';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';

export const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ who is here */
export interface Person {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'company' | 'office';
  campus: string;
  demo: boolean;
  company: string | null;
  approved: boolean | null;
}
export const MeContext = createContext<{ me: Person; branches: string[] } | null>(null);
export const useMe = () => useContext(MeContext)!;

/* ------------------------------------------------------------------ small parts */
export function Button({ kind = 'pen', busy, href, children, className = '', ...p }: { kind?: 'pen' | 'plain' | 'no' | 'mark'; busy?: boolean; href?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const c = `btn ${kind} ${className}`;
  if (href) return <Link href={href} className={c}>{children}</Link>;
  return (
    <button type="button" className={c} disabled={busy || p.disabled} aria-busy={busy} {...p}>
      {children}
    </button>
  );
}
export function Field({ label, hint, children, wide }: { label: string; hint?: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={wide ? 'field wide' : 'field'}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
/** Choose several out of a few. */
export function Picks({ all, on, set, label }: { all: string[]; on: string[]; set: (v: string[]) => void; label: string }) {
  return (
    <div className="picks" role="group" aria-label={label}>
      {all.map((x) => (
        <button key={x} type="button" aria-pressed={on.includes(x)} onClick={() => set(on.includes(x) ? on.filter((y) => y !== x) : [...on, x])}>
          {x}
        </button>
      ))}
    </div>
  );
}
/** Words you add one by one: skills. Enter or a comma adds, backspace takes the last one back. */
export function Words({ on, set, placeholder }: { on: string[]; set: (v: string[]) => void; placeholder: string }) {
  const [t, setT] = useState('');
  const add = (s: string) => {
    const v = s.trim().replace(/,$/, '');
    if (v && !on.some((x) => x.toLowerCase() === v.toLowerCase())) set([...on, v]);
    setT('');
  };
  return (
    <div className="words">
      {on.map((x) => (
        <span key={x}>
          {x}
          <button type="button" aria-label={`Remove ${x}`} onClick={() => set(on.filter((y) => y !== x))}>
            ×
          </button>
        </span>
      ))}
      <input
        value={t}
        placeholder={on.length ? '' : placeholder}
        aria-label={placeholder}
        onChange={(e) => (e.target.value.endsWith(',') ? add(e.target.value) : setT(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault(), add(t);
          if (e.key === 'Backspace' && !t && on.length) set(on.slice(0, -1));
        }}
        onBlur={() => add(t)}
      />
    </div>
  );
}
export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      {children}
    </div>
  );
}
export const Wait = () => (
  <div className="wait" role="status" aria-label="Loading">
    <i /><i /><i />
  </div>
);
/** What to show while a page loads or when it can't. */
export function Ready<T>({ of, children }: { of: { data: T | null; error: string; reload: () => void }; children: (d: T) => React.ReactNode }) {
  if (of.data) return <>{children(of.data)}</>;
  if (!of.error) return <Wait />;
  return (
    <Empty title="This didn’t load">
      <p>{of.error}</p>
      <Button onClick={of.reload}>Try again</Button>
    </Empty>
  );
}

/** Where an application stands: a line with five stops. */
export function Track({ stage, small }: { stage: string; small?: boolean }) {
  const stops = ['applied', 'test', 'interview', 'offer', 'hired'];
  const at = stops.indexOf(stage);
  if (at < 0) return <span className={`stage ${stage}`}>{stage === 'rejected' ? 'Not selected' : 'Withdrawn'}</span>;
  return (
    <ol className={small ? 'track small' : 'track'} aria-label={`Stage: ${stops[at]}`}>
      {stops.map((s, i) => (
        <li key={s} className={i < at ? 'past' : i === at ? 'now' : ''}>
          <span>{s[0].toUpperCase() + s.slice(1)}</span>
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------------------------------------------ messages */
let say: (text: string, bad?: boolean) => void = () => {};
/** A short line at the bottom of the page. */
export const toast = (text: string) => say(text);
export const oops = (e: unknown) => say((e as Error).message, true);
export function Toasts() {
  const [t, setT] = useState<{ text: string; bad?: boolean; n: number } | null>(null);
  useEffect(() => {
    say = (text, bad) => setT({ text, bad, n: Date.now() });
  }, []);
  useEffect(() => {
    if (!t) return;
    const id = setTimeout(() => setT(null), 4200);
    return () => clearTimeout(id);
  }, [t]);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {t && (
        <p key={t.n} className={t.bad ? 'bad' : ''}>
          {t.text}
        </p>
      )}
    </div>
  );
}
/** Does something, shows that it is busy, and says what went wrong if it did. */
export function useBusy() {
  const [busy, setBusy] = useState(false);
  const run = async <T,>(work: () => Promise<T>, done?: string): Promise<T | undefined> => {
    setBusy(true);
    try {
      const r = await work();
      if (done) toast(done);
      return r;
    } catch (e) {
      oops(e);
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

/** A sheet of paper over the page. Escape and a click beside it close it, and the keyboard stays inside. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      if (!still()) gsap.fromTo(d.firstElementChild, { y: 60, rotation: -1.6, opacity: 0 }, { y: 0, rotation: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.4)' });
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="over" aria-label={title} onCancel={(e) => (e.preventDefault(), onClose())} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="paper">
        <header>
          <h2>{title}</h2>
          <button type="button" className="x" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>
        {open && children}
      </div>
    </dialog>
  );
}
