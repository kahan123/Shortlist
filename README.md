# Shortlist

Campus placements, from the first drive to the signed offer.

**Live:** https://shortlist-campus.vercel.app (press “Look inside”: you get a college of your own, no account needed)

Three kinds of people use it:

- **Students** see every drive with the reason they can or can't apply, take the test, pick an interview time, answer offers and keep their résumé.
- **Companies** plan a drive, write the test, go through the applicants with a highlighter, add interview times and make offers.
- **The placement cell** approves companies and drives, checks marks, writes notices and sees the year in numbers.

## What it is made of

| Part | With |
| --- | --- |
| `web/` | Next.js 15, React 19, TypeScript, GSAP, plain CSS |
| `api/` | NestJS 11, TypeScript, Zod, plain SQL on PostgreSQL |

No UI kit and no ORM, on purpose: both are small enough here to read in full.

## Start it

You need Node 22. No database to set up: without `DATABASE_URL` the server runs Postgres inside itself (PGlite) and forgets everything when it stops.

```
cd api && npm install && npm run dev     # http://localhost:4000
cd web && npm install && npm run dev     # http://localhost:5189
```

`npm test` in `api/` starts the whole server on a real Postgres and asks it over HTTP, the way the pages do.

## Settings

| Name | Where | What |
| --- | --- | --- |
| `DATABASE_URL` | api | A Postgres server. The tables are made on the first start. |
| `API_URL` | web | Where the API lives. `http://localhost:4000` when left out. |

## Read on

[HOW-IT-WORKS.md](HOW-IT-WORKS.md) explains every part, the decisions behind it, and the questions an interviewer may ask.

Made by [Kahan Sanghani](https://kahan-sanghani.me). All students and companies in the demo are invented.
