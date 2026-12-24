export const LINKS = [['Portfolio', 'https://kahan-sanghani.me'], ['GitHub', 'https://github.com/kahan123'], ['LinkedIn', 'https://www.linkedin.com/in/kahan-sanghani-974388363/'], ['Email', 'mailto:krishsangghani@gmail.com']];

/** Who made this, at the foot of the public pages. */
export function Maker() {
  return (
    <footer className="maker">
      <img src="/maker.webp" alt="Kahan Sanghani" width={120} height={120} loading="lazy" />
      <div>
        <h2>Made by Kahan Sanghani</h2>
        <p>
          Full stack developer in Rajkot, India. Next.js in front, NestJS behind it, plain SQL on Postgres. <a href="https://github.com/kahan123/Shortlist/blob/main/HOW-IT-WORKS.md">How it works</a> explains every part.
        </p>
        <p className="links">
          {LINKS.map(([n, u]) => (
            <a key={n} href={u}>
              {n}
            </a>
          ))}
        </p>
      </div>
      <p className="soft">All students and companies here are invented.</p>
    </footer>
  );
}
