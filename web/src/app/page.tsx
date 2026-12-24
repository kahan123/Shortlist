import { DemoButtons, Sides } from '@/parts/Demo';
import { Hero } from '@/parts/Hero';
import { Journey } from '@/parts/Journey';
import { Maker } from '@/parts/Maker';
import { Toasts } from '@/lib/ui';

const SURE = [
  ['One application per drive', 'The database refuses the second one, however fast somebody clicks.'],
  ['One person per interview time', 'Two requests in the same moment wait for each other, and the second finds it taken.'],
  ['One yes', 'Accepting an offer, closing the other applications and freeing the interview times happen together, or not at all.'],
  ['One clock', 'The end of a test is written down when it starts. Changing the time on a laptop changes nothing.'],
];
export default function Landing() {
  return (
    <main className="landing">
      <Hero>
        <DemoButtons />
      </Hero>
      <Journey />
      <section className="three">
        <h2>Three sides of the same college</h2>
        <p className="lead">Open one, then change sides inside. It is a college of your own: nobody else sees it, and it is gone after two days.</p>
        <Sides />
      </section>
      <section className="sure">
        <h2>What can’t happen twice</h2>
        <dl>
          {SURE.map(([a, b]) => (
            <div key={a}>
              <dt>
                <span className="marker on">{a}</span>
              </dt>
              <dd>{b}</dd>
            </div>
          ))}
        </dl>
      </section>
      <Maker />
      <Toasts />
    </main>
  );
}
