'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
import { api, near, useLoad } from '@/lib/api';
import { MeContext, type Person, Toasts, Wait } from '@/lib/ui';
import { SIDES } from '@/parts/Demo';

const NAV: Record<Person['role'], [string, string][]> = {
  student: [['/app', 'Today'], ['/app/drives', 'Drives'], ['/app/applications', 'My applications'], ['/app/offers', 'Offers'], ['/app/profile', 'Résumé']],
  company: [['/app', 'Today'], ['/app/drives', 'Drives'], ['/app/drives/new', 'New drive']],
  office: [['/app', 'Today'], ['/app/drives', 'Drives'], ['/app/students', 'Students'], ['/app/companies', 'Companies'], ['/app/numbers', 'The year in numbers']],
};

function Bell() {
  const news = useLoad<{ items: { id: number; text: string; link: string; read: boolean; at: string }[]; unread: number }>('/news');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => {
    void news.reload();
    setOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  useEffect(() => {
    const id = setInterval(() => !document.hidden && void news.reload(), 30_000);
    const away = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    addEventListener('pointerdown', away);
    addEventListener('keydown', key);
    return () => (clearInterval(id), removeEventListener('pointerdown', away), removeEventListener('keydown', key));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const n = news.data?.unread || 0;
  return (
    <div className="bell" ref={box}>
      <button
        type="button"
        aria-label={n ? `News, ${n} new` : 'News'}
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          if (!open && n) void api('/news/read', 'POST');
        }}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 10a6 6 0 1 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7ZM10 20.500a2.200 2.200 0 0 0 4 0" />
        </svg>
        {n > 0 && <b>{n}</b>}
      </button>
      {open && (
        <ul>
          {news.data?.items.map((i) => (
            <li key={i.id} className={i.read ? '' : 'new'}>
              <Link href={i.link || '/app'}>
                {i.text}
                <small>{near(i.at)}</small>
              </Link>
            </li>
          ))}
          {!news.data?.items.length && <li className="soft">Nothing yet.</li>}
        </ul>
      )}
    </div>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const [who, setWho] = useState<{ me: Person; branches: string[] } | null>(null);
  const router = useRouter();
  const path = usePathname();
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    api('/auth/me').then((r) => (r.me ? setWho(r) : router.replace('/enter'))).catch(() => router.replace('/enter'));
  }, [router, turn]);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    scrollTo(0, 0);
    // On a phone the menu is wider than the screen: bring the page you are on into it.
    const on = nav.current?.querySelector<HTMLElement>('[aria-current]');
    if (on) nav.current!.scrollLeft = on.offsetLeft - nav.current!.clientWidth / 2 + on.offsetWidth / 2;
  }, [path, who]);
  if (!who) return <Wait />;
  const { me } = who;
  const exam = path.startsWith('/app/test/');
  const side = async (as: string) => {
    if (as === me.role) return;
    await api('/auth/demo', 'POST', { as });
    setWho(null);
    router.push('/app');
    setTurn((n) => n + 1);
  };
  const at = NAV[me.role].map(([h]) => h).filter((h) => path === h || (h !== '/app' && path.startsWith(h))).sort((a, b) => b.length - a.length)[0];
  return (
    <MeContext.Provider value={who}>
      {!exam && (
        <header className="bar">
          {me.demo && (
            <div className="demo-bar">
              <span>This college is yours to try. See it as</span>
              <div role="group" aria-label="Change sides">
                {SIDES.map((s) => (
                  <button key={s.as} type="button" aria-pressed={me.role === s.as} onClick={() => side(s.as)}>
                    {s.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="bar-main">
            <Link href="/app" className="brand">
              Shortlist
            </Link>
            <nav aria-label="Main" ref={nav}>
              {NAV[me.role].map(([href, name]) => (
                <Link key={href} href={href} aria-current={at === href ? 'page' : undefined}>
                  {name}
                </Link>
              ))}
            </nav>
            <Bell />
            <details className="me">
              <summary aria-label="Your account">{me.name.replace('Prof. ', '').split(' ').map((w) => w[0]).slice(0, 2).join('')}</summary>
              <div>
                <b>{me.name}</b>
                <span>{me.company || me.campus}</span>
                <button type="button" onClick={() => api('/auth/logout', 'POST').then(() => router.push('/'))}>
                  Sign out
                </button>
              </div>
            </details>
          </div>
        </header>
      )}
      <main className={exam ? 'exam-page' : 'page'} key={`${me.id}${path}`}>
        {children}
      </main>
      {!exam && (
        <footer className="foot">
          Made by <a href="https://kahan-sanghani.me">Kahan Sanghani</a>, full stack developer
        </footer>
      )}
      <Toasts />
    </MeContext.Provider>
  );
}
