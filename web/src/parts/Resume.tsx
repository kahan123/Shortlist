import React from 'react';

/** The résumé every company sees. Made to be printed: black on white, one page. */
export function Resume({ s }: { s: any }) {
  return (
    <article className="resume">
      <header>
        <h2>{s.name}</h2>
        {s.headline && <p>{s.headline}</p>}
        <p className="soft">{[s.city, s.phone, s.email].filter(Boolean).join(', ')}</p>
        {s.links.length > 0 && (
          <p className="links">
            {s.links.map((l: any) => (
              <a key={l.url} href={l.url} rel="noopener noreferrer" target="_blank">
                {l.name}
              </a>
            ))}
          </p>
        )}
      </header>
      <section>
        <h3>Studies</h3>
        <p>
          B.Tech, {s.branch}, batch of {s.grad_year}
        </p>
        <p className="soft">
          Roll number {s.roll}. CGPA {Number(s.cgpa).toFixed(2)}
          {s.backlogs > 0 && `, ${s.backlogs} ${s.backlogs === 1 ? 'backlog' : 'backlogs'}`}
          {s.verified ? '. Checked by the placement cell.' : '. Not checked yet.'}
        </p>
      </section>
      {s.skills.length > 0 && (
        <section>
          <h3>Skills</h3>
          <p>{s.skills.join(', ')}</p>
        </section>
      )}
      {s.projects.length > 0 && (
        <section>
          <h3>Projects</h3>
          {s.projects.map((p: any, i: number) => (
            <div key={i} className="project">
              <b>{p.name}</b>
              <p>{p.what}</p>
              {p.with && <p className="soft">{p.with}</p>}
            </div>
          ))}
        </section>
      )}
    </article>
  );
}
