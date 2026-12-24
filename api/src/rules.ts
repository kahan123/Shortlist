/*
 * The decisions that matter, as plain functions: no database, no web. The server uses them to say yes or
 * no, the pages show their reasons, and the tests check them one by one.
 */
export const BRANCHES = ['Computer', 'IT', 'AI and Data', 'Electronics', 'Electrical', 'Mechanical', 'Civil'] as const;

export interface Facts {
  branch: string;
  cgpa: number;
  backlogs: number;
  grad_year: number;
  verified: boolean;
  /** The best offer this student has said yes to, in lakhs a year. */
  accepted_ctc: number | null;
}
export interface Wants {
  branches: string[];
  min_cgpa: number;
  max_backlogs: number;
  grad_year: number;
  apply_by: Date | string;
  status: string;
  ctc: number;
}

/** After saying yes to an offer you may still try for one that pays at least this much more. */
export const DREAM = 1.8;
export const isDream = (accepted: number, ctc: number) => ctc >= accepted * DREAM;

/** Why this student can't apply, in words. An empty list means they can. */
export function whyNot(s: Facts, d: Wants, now = new Date()): string[] {
  const no: string[] = [];
  if (d.status !== 'open') no.push('Applications are not open.');
  else if (new Date(d.apply_by) < now) no.push('The last date to apply has passed.');
  if (!s.verified) no.push('The placement cell still has to check your marks.');
  if (!d.branches.includes(s.branch)) no.push(`Only for ${list(d.branches)}.`);
  if (s.grad_year !== d.grad_year) no.push(`Only for the batch of ${d.grad_year}.`);
  if (s.cgpa < d.min_cgpa) no.push(`Needs a CGPA of ${d.min_cgpa}, yours is ${s.cgpa}.`);
  if (s.backlogs > d.max_backlogs) no.push(d.max_backlogs ? `At most ${d.max_backlogs} backlogs, you have ${s.backlogs}.` : 'Only without backlogs.');
  if (s.accepted_ctc !== null && !isDream(s.accepted_ctc, d.ctc)) no.push(`You accepted an offer of ${s.accepted_ctc} LPA. Only offers of ${round(s.accepted_ctc * DREAM)} LPA or more stay open to you.`);
  return no;
}

export interface Question {
  id: string;
  answer: number;
  marks: number;
  topic: string;
}
/** Marks for right answers, a part taken off for wrong ones, nothing for those left empty. Never below zero. */
export function mark(questions: Question[], answers: Record<string, number>, minus: number) {
  let score = 0;
  let right = 0;
  let wrong = 0;
  const topics: Record<string, { got: number; of: number }> = {};
  for (const q of questions) {
    const t = (topics[q.topic] ??= { got: 0, of: 0 });
    t.of += q.marks;
    const a = answers[q.id];
    if (a === undefined || a === null) continue;
    if (a === q.answer) {
      right++;
      score += q.marks;
      t.got += q.marks;
    } else {
      wrong++;
      score -= q.marks * minus;
    }
  }
  return { score: Math.max(0, round(score)), of: questions.reduce((n, q) => n + q.marks, 0), right, wrong, empty: questions.length - right - wrong, topics };
}

/** Where someone may go from here. Moving backwards is allowed up to the offer; after that only the student decides. */
const NEXT: Record<string, string[]> = {
  applied: ['test', 'interview', 'rejected'],
  test: ['applied', 'interview', 'rejected'],
  interview: ['test', 'rejected'],
  rejected: ['applied', 'test', 'interview'],
};
export const canMove = (from: string, to: string) => (NEXT[from] || []).includes(to);

export function median(list: number[]): number {
  if (!list.length) return 0;
  const s = [...list].sort((a, b) => a - b);
  const m = s.length >> 1;
  return round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2);
}
export const round = (n: number) => Math.round(n * 100) / 100;
export const list = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

/** Every student gets the questions in an order of their own. The order is saved with the attempt. */
export function shuffled<T>(items: T[], random = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
