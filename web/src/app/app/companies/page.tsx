'use client';

import React from 'react';
import { api, useLoad } from '@/lib/api';
import { Button, Ready, useBusy } from '@/lib/ui';

export default function Companies() {
  const list = useLoad<any[]>('/companies');
  const { busy, run } = useBusy();
  return (
    <>
      <h1 className="title">Companies</h1>
      <Ready of={list}>
        {(l) => (
          <ul className="firms">
            {l.map((c) => (
              <li key={c.id} className={c.approved ? 'paper' : 'paper wait-one'}>
                <h2>{c.name}</h2>
                <p>{c.about || 'Nothing written yet.'}</p>
                <p className="soft">{c.contact}</p>
                {c.approved ? (
                  <p className="tnum">
                    {c.drives} {c.drives === 1 ? 'drive' : 'drives'}, {c.hired} hired
                  </p>
                ) : (
                  <Button busy={busy} onClick={() => run(async () => (await api(`/companies/${c.id}/approve`, 'POST'), await list.reload()), `${c.name} can send drives now`)}>
                    Approve
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Ready>
    </>
  );
}
