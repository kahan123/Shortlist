'use client';

import React, { useRef, useState } from 'react';
import { gsap } from 'gsap';
import { api, both, day, lpa, near, useLoad } from '@/lib/api';
import { Button, Empty, Ready, Sheet, still, useBusy, useMe } from '@/lib/ui';

const join = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);

export default function Offers() {
  const offers = useLoad<any[]>('/offers');
  return (
    <>
      <h1 className="title">Offers</h1>
      <Ready of={offers}>
        {(l) =>
          l.length ? (
            l.map((o) => <Letter key={o.id} o={o} reload={offers.reload} />)
          ) : (
            <Empty title="No offers yet">
              <p>They come after the interview, as a letter on this page.</p>
              <Button href="/app/applications">See where you stand</Button>
            </Empty>
          )
        }
      </Ready>
    </>
  );
}

function Letter({ o, reload }: { o: any; reload: () => Promise<void> }) {
  const { me } = useMe();
  const [ask, setAsk] = useState<'yes' | 'no' | null>(null);
  const { busy, run } = useBusy();
  const box = useRef<HTMLElement>(null);
  const answer = (accept: boolean) =>
    run(async () => {
      await api(`/offers/${o.id}/answer`, 'POST', { accept });
      setAsk(null);
      await reload();
      if (!still())
        requestAnimationFrame(() => {
          gsap.fromTo(box.current!.querySelector('.stamp'), { scale: 3.4, opacity: 0, rotation: 10 }, { scale: 1, opacity: 1, rotation: -11, duration: 0.36, ease: 'power4.in' });
          gsap.fromTo(box.current, { y: 0 }, { keyframes: { y: [0, 9, -3, 0] }, duration: 0.4, delay: 0.34 });
        });
    }, accept ? `Welcome to ${o.company}` : 'You said no. They have been told');
  return (
    <article className="paper letter big-letter" ref={box}>
      <p className="soft">
        {o.company}, {day(o.created_at)}
      </p>
      <h2>
        Dear {me.name.split(' ')[0]}, we would like you to join us as {/^[aeiou]/i.test(o.title) ? 'an' : 'a'} {o.title.toLowerCase()}.
      </h2>
      <p className="big-num">{lpa(o.ctc)}</p>
      {o.note && <p className="said">{o.note}</p>}
      <dl>
        <dt>You start</dt>
        <dd>{day(o.joining)}, {new Date(o.joining).getFullYear()}</dd>
        {o.place && (
          <>
            <dt>In</dt>
            <dd>{o.place}</dd>
          </>
        )}
        {o.status === 'sent' && (
          <>
            <dt>Answer before</dt>
            <dd>
              {both(o.respond_by)}, {near(o.respond_by)}
            </dd>
          </>
        )}
      </dl>
      {o.status === 'sent' && !o.late && (
        <div className="acts">
          <Button className="big" onClick={() => setAsk('yes')}>
            Say yes
          </Button>
          <Button kind="plain" className="big" onClick={() => setAsk('no')}>
            Say no
          </Button>
        </div>
      )}
      {o.late && <p className="note">The last day to answer has passed. Talk to your placement cell.</p>}
      {o.status !== 'sent' && <span className={`stamp ${o.status}`}>{o.status === 'accepted' ? 'Accepted' : 'Declined'}</span>}
      <Sheet open={!!ask} onClose={() => setAsk(null)} title={ask === 'yes' ? `Say yes to ${o.company}?` : `Say no to ${o.company}?`}>
        {ask === 'yes' ? (
          <>
            {o.ends.length > 0 && (
              <p>
                This closes your applications at <b>{join(o.ends)}</b>. Interview times you hold go back to others.
              </p>
            )}
            {o.stays.length > 0 && (
              <p>
                <b>{join(o.stays)}</b> {o.stays.length === 1 ? 'pays' : 'pay'} so much more that you stay in the running there.
              </p>
            )}
            <p>A yes can’t be taken back here.</p>
          </>
        ) : (
          <p>The offer is gone after this, and someone else may get it. Your other applications go on.</p>
        )}
        <Button kind={ask === 'yes' ? 'pen' : 'no'} busy={busy} onClick={() => answer(ask === 'yes')}>
          {ask === 'yes' ? 'Yes, I’m joining' : 'No, thank you'}
        </Button>
      </Sheet>
    </article>
  );
}
