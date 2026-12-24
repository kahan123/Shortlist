import React from 'react';
import { both, lpa } from '@/lib/api';

export function DriveHead({ d, children }: { d: any; children?: React.ReactNode }) {
  return (
    <header className="drive-head">
      <div>
        <p className="soft">
          {d.company}
          {d.place && `, ${d.place}`}
        </p>
        <h1 className="title">{d.title}</h1>
      </div>
      <p className="pay big">
        <b>{Number(d.ctc)}</b> LPA{d.kind === 'internship' && ', internship'}
      </p>
      {children}
    </header>
  );
}
export function DriveText({ d }: { d: any }) {
  return (
    <div className="about">
      {d.about.split('\n\n').filter(Boolean).map((p: string, i: number) => <p key={i}>{p}</p>)}
      {d.company_about && (
        <p className="soft">
          {d.company}: {d.company_about}
        </p>
      )}
      <dl>
        <dt>Branches</dt>
        <dd>{d.branches.join(', ')}</dd>
        <dt>CGPA</dt>
        <dd>{Number(d.min_cgpa) ? `${Number(d.min_cgpa)} or more` : 'Any'}</dd>
        <dt>Backlogs</dt>
        <dd>{d.max_backlogs ? `At most ${d.max_backlogs}` : 'None'}</dd>
        <dt>Batch</dt>
        <dd>{d.grad_year}</dd>
        {d.skills.length > 0 && (
          <>
            <dt>Skills</dt>
            <dd>{d.skills.join(', ')}</dd>
          </>
        )}
        <dt>Pay</dt>
        <dd>{lpa(d.ctc)}</dd>
        <dt>Last day to apply</dt>
        <dd>{both(d.apply_by)}</dd>
      </dl>
    </div>
  );
}
