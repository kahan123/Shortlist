// The whole server on a real Postgres inside Node, asked over HTTP the way the pages ask it.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import app from '../dist/app.js';
import rules from '../dist/rules.js';

let nest, url;
before(async () => {
  nest = await app.createApp();
  await nest.listen(0);
  url = await nest.getUrl().then((u) => u.replace('[::1]', 'localhost') + '/api');
});
after(() => nest.close());

/** Someone with a browser: keeps the cookie. */
const person = () => {
  let cookie = '';
  const ask = async (method, path, body) => {
    const r = await fetch(url + path, { method, headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body) });
    const set = r.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const text = await r.text();
    return { status: r.status, body: text.startsWith('{') || text.startsWith('[') ? JSON.parse(text) : text };
  };
  return { get: (p) => ask('GET', p), post: (p, b = {}) => ask('POST', p, b), put: (p, b) => ask('PUT', p, b), patch: (p, b) => ask('PATCH', p, b), del: (p) => ask('DELETE', p) };
};
/** The three sides of one demo college. */
const college = async () => {
  const student = person(), office = person(), company = person();
  const cookieOf = async (p, as) => p.post('/auth/demo', { as });
  await cookieOf(student, 'student');
  const swap = async (as, into) => { // the same college, seen by someone else
    const s = await student.post('/auth/demo', { as });
    assert.equal(s.body.me.role, as);
    into.get = student.get; into.post = student.post; into.put = student.put; into.patch = student.patch; into.del = student.del;
  };
  return { student, as: (role) => student.post('/auth/demo', { as: role }), swap };
};
const drive = async (p, name) => (await p.get('/drives')).body.find((d) => d.company === name && d.status !== 'pending');

test('rules: every reason a student can’t apply is said in words', () => {
  const s = { branch: 'Civil', cgpa: 6, backlogs: 1, grad_year: 2027, verified: true, accepted_ctc: 10 };
  const d = { status: 'open', apply_by: new Date(Date.now() + 1e6), branches: ['Computer', 'IT'], grad_year: 2027, min_cgpa: 7, max_backlogs: 0, ctc: 12 };
  const no = rules.whyNot(s, d);
  assert.equal(no.length, 4);
  assert.match(no[0], /Computer and IT/);
  assert.match(no[3], /18 LPA or more/);
  assert.deepEqual(rules.whyNot({ ...s, branch: 'IT', cgpa: 7, backlogs: 0, accepted_ctc: null }, d), []);
  assert.deepEqual(rules.whyNot({ ...s, branch: 'IT', cgpa: 7, backlogs: 0 }, { ...d, ctc: 18 }), [], 'a dream offer stays open');
});
test('rules: marks, with a part taken off for wrong answers and never below zero', () => {
  const q = [1, 2, 3, 4].map((n) => ({ id: `q${n}`, answer: 0, marks: 2, topic: n < 3 ? 'A' : 'B' }));
  const r = rules.mark(q, { q1: 0, q2: 1, q3: 0 }, 0.25);
  assert.equal(r.score, 3.5);
  assert.deepEqual([r.right, r.wrong, r.empty, r.of], [2, 1, 1, 8]);
  assert.deepEqual(r.topics, { A: { got: 2, of: 4 }, B: { got: 2, of: 4 } });
  assert.equal(rules.mark(q, { q1: 1, q2: 1 }, 1).score, 0);
  assert.equal(rules.median([3, 9, 5, 7]), 6);
});
test('nobody gets in without signing in, and roles stay in their lane', async () => {
  const p = person();
  assert.equal((await p.get('/drives')).status, 401);
  await p.post('/auth/demo', { as: 'student' });
  assert.equal((await p.get('/students')).status, 403);
  assert.equal((await p.post('/notices', { title: 'Hello', body: 'Hello there' })).status, 403);
  const d = await drive(p, 'Nimbus Labs');
  assert.equal((await p.get(`/drives/${d.id}/paper`)).status, 403, 'a student never gets the paper with its answers');
  const other = person();
  await other.post('/auth/demo', { as: 'office' });
  assert.equal((await other.get(`/drives/${d.id}`)).status, 404, 'another college sees nothing');
});
test('a real account: college, student and company with one code', async () => {
  const office = person(), student = person(), company = person();
  const stamp = Date.now();
  const o = await office.post('/auth/register', { as: 'office', name: 'Asha Rao', email: `o${stamp}@x.test`, password: 'long-enough', campus: 'Test College', grad_year: 2027 });
  assert.equal(o.body.me.role, 'office');
  const code = (await office.get('/home')).body.campus.join_code;
  assert.equal((await student.post('/auth/register', { as: 'student', name: 'Neel', email: `s${stamp}@x.test`, password: 'short', code, roll: '1A', branch: 'IT', cgpa: 8, backlogs: 0 })).status, 400);
  await student.post('/auth/register', { as: 'student', name: 'Neel', email: `s${stamp}@x.test`, password: 'long-enough', code, roll: '1A', branch: 'IT', cgpa: 8, backlogs: 0 });
  await company.post('/auth/register', { as: 'company', name: 'Uma', email: `c${stamp}@x.test`, password: 'long-enough', code, company: 'Acme' });
  const want = { title: 'Developer', kind: 'job', ctc: 7, branches: ['IT'], min_cgpa: 7, max_backlogs: 0, grad_year: 2027, apply_by: new Date(Date.now() + 9e8).toISOString() };
  assert.equal((await company.post('/drives', want)).status, 403, 'not before the placement cell approves the company');
  await office.post(`/companies/${(await office.get('/companies')).body[0].id}/approve`);
  const { id } = (await company.post('/drives', want)).body;
  assert.equal((await student.get(`/drives/${id}`)).status, 404, 'a drive that waits for approval is not shown');
  await office.patch(`/drives/${id}/status`, { status: 'open' });
  assert.match((await student.post(`/drives/${id}/apply`)).body.message, /check your marks/);
  await office.patch(`/students/${(await office.get('/students')).body[0].id}`, { cgpa: 8, backlogs: 0, branch: 'IT', verified: true });
  assert.equal((await student.post(`/drives/${id}/apply`)).status, 201);
  assert.equal((await student.post(`/drives/${id}/apply`)).status, 400, 'once is enough');
  assert.equal((await person().post('/auth/login', { email: `s${stamp}@x.test`, password: 'wrong-one' })).status, 401);
  assert.equal((await person().post('/auth/login', { email: `s${stamp}@x.test`, password: 'long-enough' })).status, 201);
});
test('the test: no answers in the paper, saved clicks, marked by the server, once', async () => {
  const { student, as } = await college();
  const d = await drive(student, 'Nimbus Labs');
  const { id } = (await student.post(`/drives/${d.id}/start`)).body;
  assert.equal((await student.post(`/drives/${d.id}/start`)).body.id, id, 'starting again opens the same one');
  const paper = (await student.get(`/attempts/${id}`)).body;
  assert.equal(paper.questions.length, 15);
  assert.ok(paper.left_ms > 19 * 60_000 && paper.left_ms <= 20 * 60_000);
  assert.ok(paper.questions.every((q) => !('answer' in q)), 'the right answer never travels');
  await student.put(`/attempts/${id}/answer`, { question: paper.questions[0].id, choice: 1 });
  await student.put(`/attempts/${id}/answer`, { question: paper.questions[1].id, choice: 2 });
  await student.put(`/attempts/${id}/answer`, { question: paper.questions[1].id, choice: null });
  assert.deepEqual((await student.get(`/attempts/${id}`)).body.answers, { [paper.questions[0].id]: 1 });
  assert.equal((await student.post(`/attempts/${id}/away`)).body.away, 1);
  await student.post(`/attempts/${id}/submit`);
  assert.equal((await student.put(`/attempts/${id}/answer`, { question: paper.questions[2].id, choice: 1 })).status, 403, 'nothing after handing in');
  assert.equal((await student.get(`/attempts/${id}/result`)).body.ready, false, 'marks come when the test is over for everyone');
  await as('company');
  const r = (await student.get(`/drives/${d.id}/results`)).body;
  assert.equal(r.people.length, 13);
  assert.ok(r.people[0].score >= r.people[12].score);
});
test('moving a shortlist: everyone or nobody', async () => {
  const { student: p, as } = await college();
  await as('company');
  const d = await drive(p, 'Nimbus Labs');
  const all = (await p.get(`/drives/${d.id}/applicants`)).body;
  const ids = all.filter((a) => a.stage === 'test').slice(0, 4).map((a) => a.id);
  assert.equal((await p.post(`/drives/${d.id}/move`, { ids, to: 'interview' })).body.moved, 4);
  await p.post(`/drives/${d.id}/slots`, { from: new Date(Date.now() + 9e7).toISOString(), count: 3, minutes: 20, place: 'Lab 1' });
  assert.equal((await p.get(`/drives/${d.id}/slots`)).body.length, 3);
  await p.post(`/applications/${ids[0]}/offer`, { ctc: 8.5, joining: '2027-07-01', respond_by: new Date(Date.now() + 9e8).toISOString() });
  const mixed = await p.post(`/drives/${d.id}/move`, { ids, to: 'rejected' });
  assert.equal(mixed.status, 400, 'one of them has an offer, so nobody moves');
  assert.equal((await p.get(`/drives/${d.id}/applicants`)).body.filter((a) => a.stage === 'interview').length, 3);
});
test('interview times: many press the same one, one gets it', async () => {
  const { student: p } = await college();
  const d = await drive(p, 'Tarang Pay');
  const slots = (await p.get(`/drives/${d.id}`)).body.mine.slots;
  assert.equal(slots.length, 5, 'only the free ones are shown');
  const tries = await Promise.all(slots.map((s) => p.post(`/slots/${s.id}/book`)));
  assert.ok(tries.every((t) => t.status === 201), 'changing your mind frees the last one');
  const now = (await p.get(`/drives/${d.id}`)).body.mine.slots;
  assert.equal(now.filter((s) => s.mine).length, 1);
  assert.equal(now.length, 5);
});
test('one yes: the offer is taken, smaller applications end, and only once', async () => {
  const { student: p, as } = await college();
  const [o] = (await p.get('/offers')).body;
  assert.deepEqual(o.ends, ['Nimbus Labs']);
  assert.deepEqual(o.stays, ['Tarang Pay'], 'almost twice the pay stays open');
  const two = await Promise.all([p.post(`/offers/${o.id}/answer`, { accept: true }), p.post(`/offers/${o.id}/answer`, { accept: false })]);
  assert.deepEqual(two.map((t) => t.status).sort(), [201, 400], 'two answers at once: the first one counts');
  const mine = (await p.get('/applications')).body;
  const stage = Object.fromEntries(mine.map((a) => [a.company, a.stage]));
  if (stage.Quillstack === 'hired') {
    assert.equal(stage['Nimbus Labs'], 'withdrawn');
    assert.equal(stage['Tarang Pay'], 'interview');
    const blue = (await p.get('/drives')).body.find((d) => d.company === 'Bluepine Energy');
    assert.match(blue.no.join(' '), /accepted an offer/);
  }
  await as('office');
  const s = (await p.get('/stats')).body;
  assert.ok(s.placed >= 15 && s.placed <= s.students && s.median > 0);
  const csv = await p.get('/report.csv');
  assert.match(csv.body, /Roll number/);
});
test('a profile is the student’s, the marks are not', async () => {
  const { student: p } = await college();
  await p.patch('/profile', { phone: '', city: 'Surat', headline: 'Hi', skills: ['Go'], projects: [{ name: 'A', what: 'B' }], links: [], cgpa: 10 });
  const me = (await p.get('/profile')).body;
  assert.equal(me.city, 'Surat');
  assert.equal(me.cgpa, 8.42, 'sending a CGPA along changes nothing');
  assert.equal((await p.patch('/profile', { phone: '', city: '', headline: '', skills: [], projects: [], links: [{ name: 'x', url: 'javascript:alert(1)' }] })).status, 400);
});
