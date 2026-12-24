'use client';

import React, { useEffect, useState } from 'react';
import { api, useLoad } from '@/lib/api';
import { Button, Field, Ready, useBusy, Words } from '@/lib/ui';
import { Resume } from '@/parts/Resume';

export default function Profile() {
  const page = useLoad('/profile');
  return (
    <>
      <div className="head no-print">
        <h1 className="title">Your résumé</h1>
        <Button kind="plain" onClick={() => print()}>
          Print or save as PDF
        </Button>
      </div>
      <Ready of={page}>{(s: any) => <Editor saved={s} />}</Ready>
    </>
  );
}

function Editor({ saved }: { saved: any }) {
  const [s, setS] = useState(saved);
  const [dirty, setDirty] = useState(false);
  const { busy, run } = useBusy();
  const put = (p: any) => (setS((o: any) => ({ ...o, ...p })), setDirty(true));
  const project = (i: number, p: any) => put({ projects: s.projects.map((x: any, k: number) => (k === i ? { ...x, ...p } : x)) });
  const link = (i: number, p: any) => put({ links: s.links.map((x: any, k: number) => (k === i ? { ...x, ...p } : x)) });
  // Leaving with changes that aren't saved asks first.
  useEffect(() => {
    if (!dirty) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', stay);
    return () => removeEventListener('beforeunload', stay);
  }, [dirty]);
  return (
    <div className="two resume-page">
      <form
        className="no-print"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            await api('/profile', 'PATCH', { phone: s.phone, city: s.city, headline: s.headline, skills: s.skills, projects: s.projects, links: s.links });
            setDirty(false);
          }, 'Saved. Companies see it from now on');
        }}
      >
        <Field label="One line about you" hint="What you build, not which adjectives you are">
          <input value={s.headline} maxLength={160} onChange={(e) => put({ headline: e.target.value })} />
        </Field>
        <div className="pair">
          <Field label="City">
            <input value={s.city} onChange={(e) => put({ city: e.target.value })} />
          </Field>
          <Field label="Phone">
            <input value={s.phone} inputMode="tel" onChange={(e) => put({ phone: e.target.value })} />
          </Field>
        </div>
        <div className="field">
          <span>Skills</span>
          <Words on={s.skills} set={(skills) => put({ skills })} placeholder="Write one and press Enter" />
        </div>
        <h2>Projects</h2>
        {s.projects.map((p: any, i: number) => (
          <fieldset key={i} className="paper">
            <Field label="Name">
              <input value={p.name} required onChange={(e) => project(i, { name: e.target.value })} />
            </Field>
            <Field label="What it does, and for whom">
              <textarea rows={3} value={p.what} onChange={(e) => project(i, { what: e.target.value })} />
            </Field>
            <Field label="Made with">
              <input value={p.with} onChange={(e) => project(i, { with: e.target.value })} />
            </Field>
            <button type="button" className="quiet" onClick={() => put({ projects: s.projects.filter((_: any, k: number) => k !== i) })}>
              Remove
            </button>
          </fieldset>
        ))}
        {s.projects.length < 8 && (
          <Button kind="plain" onClick={() => put({ projects: [...s.projects, { name: '', what: '', with: '' }] })}>
            Add a project
          </Button>
        )}
        <h2>Links</h2>
        {s.links.map((l: any, i: number) => (
          <div key={i} className="pair link-row">
            <Field label="Name">
              <input value={l.name} required onChange={(e) => link(i, { name: e.target.value })} />
            </Field>
            <Field label="Address">
              <input value={l.url} type="url" required placeholder="https://" onChange={(e) => link(i, { url: e.target.value })} />
            </Field>
            <button type="button" className="quiet" onClick={() => put({ links: s.links.filter((_: any, k: number) => k !== i) })}>
              Remove
            </button>
          </div>
        ))}
        {s.links.length < 6 && (
          <Button kind="plain" onClick={() => put({ links: [...s.links, { name: '', url: '' }] })}>
            Add a link
          </Button>
        )}
        <p className="soft">Your marks come from the placement cell. If they’re wrong, tell them.</p>
        {dirty && (
          <div className="tray">
            <b>Not saved yet</b>
            <Button type="submit" busy={busy}>
              Save
            </Button>
          </div>
        )}
      </form>
      <Resume s={s} />
    </div>
  );
}
