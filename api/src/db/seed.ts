import { randomUUID } from 'node:crypto';
import { mark } from '../rules';
import { type Db, insertMany } from './db';
import { PAPER } from './questions';

/*
 * A college to try things in: sixty students, nine companies, drives in every state. All people and
 * companies are invented. Dates are counted from now, so the demo always looks like today.
 */
const DAY = 86_400_000;
const at = (days: number, hour?: number) => {
  const d = new Date(Date.now() + days * DAY);
  if (hour !== undefined) d.setUTCHours(hour - 6, 30, 0, 0); // India is five and a half hours ahead
  return d.toISOString();
};
const FIRST = ['Aarohi', 'Vihaan', 'Diya', 'Kabir', 'Ishita', 'Reyansh', 'Anaya', 'Arjun', 'Saanvi', 'Dhruv', 'Myra', 'Yash', 'Kiara', 'Harsh', 'Riya', 'Parth', 'Tara', 'Nikhil', 'Pooja', 'Rohan', 'Sneha', 'Jay', 'Kavya', 'Manav', 'Nisha', 'Om', 'Priya', 'Rahul', 'Sara', 'Tejas', 'Urvi', 'Veer'];
const LAST = ['Shah', 'Patel', 'Joshi', 'Mehta', 'Trivedi', 'Rana', 'Desai', 'Nair', 'Iyer', 'Khan', 'Solanki', 'Vyas', 'Reddy', 'Gupta', 'Pandya', 'Bose'];
const SKILLS: Record<string, string[]> = {
  Computer: ['React', 'Node.js', 'SQL', 'Java', 'Python', 'Git'], IT: ['React', 'PHP', 'SQL', 'AWS', 'JavaScript'], 'AI and Data': ['Python', 'Pandas', 'SQL', 'PyTorch', 'Power BI'],
  Electronics: ['Verilog', 'C', 'Embedded C', 'MATLAB'], Electrical: ['MATLAB', 'PLC', 'AutoCAD'], Mechanical: ['SolidWorks', 'AutoCAD', 'ANSYS'], Civil: ['AutoCAD', 'Revit', 'STAAD'],
};
const TECH = ['Computer', 'IT', 'AI and Data'];
const COMPANIES: [string, string, boolean][] = [
  ['Nimbus Labs', 'Builds the software hospitals use to plan beds, staff and operating rooms. 140 people in Ahmedabad and Pune.', true],
  ['Tarang Pay', 'Moves money between small shops and their suppliers on the same day.', true],
  ['Quillstack', 'A writing tool for legal teams. Remote, with a small office in Bengaluru.', true],
  ['Kestrel Motors', 'Makes electric three-wheelers and the batteries inside them.', true],
  ['Orbit Chips', 'Designs low-power chips for meters and sensors.', true],
  ['Saffron Retail', 'Runs 220 grocery stores and everything behind them.', true],
  ['Meridian Build', 'Bridges, metro stations and the planning that comes before them.', true],
  ['Bluepine Energy', 'Rooftop solar for factories, from design to repair.', true],
  ['Haldi Health', 'Home visits by nurses, booked from a phone.', false],
];

// The same numbers every time, so the demo doesn't change between two tests of it.
const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export async function makeDemo(db: Db) {
  await db.rows(`delete from campuses where demo and created_at < now() - interval '2 days'`);
  const roll = dice(20270 + 7);
  const pick = <T>(a: T[]) => a[Math.floor(roll() * a.length)];
  const campus = randomUUID();
  const tag = campus.slice(0, 8);
  const year = new Date().getFullYear() + (new Date().getMonth() > 5 ? 1 : 0);
  const companies = COMPANIES.map(([name, about, approved]) => ({ id: randomUUID(), campus_id: campus, name, about, approved, site: `https://example.com/${name.toLowerCase().replace(/ /g, '-')}` }));
  const co = (name: string) => companies.find((c) => c.name === name)!;
  const me = { student: randomUUID(), company: randomUUID(), office: randomUUID() };

  const users: any[] = [
    { id: me.office, campus_id: campus, role: 'office', company_id: null, name: 'Prof. Leena Kothari', email: `demo.office.${tag}@shortlist.demo` },
    { id: me.company, campus_id: campus, role: 'company', company_id: co('Nimbus Labs').id, name: 'Farhan Qureshi', email: `demo.company.${tag}@shortlist.demo` },
    ...companies.filter((c) => c.name !== 'Nimbus Labs').map((c) => ({ id: randomUUID(), campus_id: campus, role: 'company', company_id: c.id, name: `${pick(FIRST)} ${pick(LAST)}`, email: `hr.${c.name.toLowerCase().replace(/ /g, '')}.${tag}@shortlist.demo` })),
    { id: me.student, campus_id: campus, role: 'student', company_id: null, name: 'Aarav Mehta', email: `demo.student.${tag}@shortlist.demo` },
  ];
  const project = (name: string, what: string, tools: string) => ({ name, what, with: tools });
  const students: any[] = [
    {
      user_id: me.student, roll: '21CE014', branch: 'Computer', grad_year: year, cgpa: 8.42, backlogs: 0, verified: true, phone: '', city: 'Rajkot', headline: 'Builds web apps that people in his hostel really use',
      skills: ['React', 'Node.js', 'PostgreSQL', 'TypeScript', 'Git'],
      projects: [project('Mess Menu', 'Shows what the hostel kitchen cooks this week and counts who is coming, so less food is thrown away. 300 students use it.', 'React, Express, PostgreSQL'), project('Bus Now', 'Live places of the college buses from the drivers’ phones.', 'Next.js, WebSocket')],
      links: [{ name: 'GitHub', url: 'https://github.com' }],
    },
  ];
  const seen = new Set(['Aarav Mehta']);
  for (let i = 0; i < 60; i++) {
    let name = '';
    while (!name || seen.has(name)) name = `${pick(FIRST)} ${pick(LAST)}`;
    seen.add(name);
    const branch = pick(['Computer', 'Computer', 'Computer', 'IT', 'IT', 'AI and Data', 'Electronics', 'Electrical', 'Mechanical', 'Civil']);
    const id = randomUUID();
    users.push({ id, campus_id: campus, role: 'student', company_id: null, name, email: `s${i}.${tag}@shortlist.demo` });
    students.push({ user_id: id, roll: `21${branch.slice(0, 2).toUpperCase()}${String(20 + i).padStart(3, '0')}`, branch, grad_year: year, cgpa: Math.round((5.8 + roll() * 3.9) * 100) / 100, backlogs: roll() > 0.82 ? 1 + Math.floor(roll() * 3) : 0, verified: i > 3, phone: '', city: pick(['Rajkot', 'Surat', 'Ahmedabad', 'Vadodara', 'Jamnagar', 'Bhavnagar']), headline: '', skills: SKILLS[branch].filter(() => roll() > 0.35), projects: [], links: [] });
  }

  const drive = (company: string, title: string, ctc: number, o: any = {}) => ({
    id: randomUUID(), campus_id: campus, company_id: co(company).id, title, ctc, kind: 'job', place: 'Ahmedabad', about: '', skills: [], branches: TECH, min_cgpa: 6.5, max_backlogs: 0, grad_year: year, apply_by: at(6, 18), status: 'open', ...o,
  });
  const drives = [
    drive('Nimbus Labs', 'Full stack developer', 8.5, { apply_by: at(4, 18), min_cgpa: 7, skills: ['React', 'Node.js', 'PostgreSQL'], about: 'You join the team that shows a hospital which bed is free right now. You work on both sides: screens the nurses look at all night, and the server that must never be wrong.\n\nIn the first three months you fix real bugs with someone next to you. After that you own a part.' }),
    drive('Tarang Pay', 'Backend engineer', 18, { apply_by: at(-3, 18), min_cgpa: 7.5, place: 'Mumbai', skills: ['Node.js', 'PostgreSQL', 'Redis'], about: 'Payments that are right the first time. You write the services that move money and the tests that prove it.' }),
    drive('Quillstack', 'Product engineer', 9.5, { apply_by: at(-6, 18), min_cgpa: 7, place: 'Remote', skills: ['TypeScript', 'React'], about: 'A small team, so you talk to customers, design the thing and build it.' }),
    drive('Saffron Retail', 'Data analyst', 6.5, { apply_by: at(-9, 18), min_cgpa: 6, branches: [...TECH, 'Electronics'], skills: ['SQL', 'Power BI'], about: 'Find out why mangoes sell on Tuesdays.' }),
    drive('Orbit Chips', 'VLSI trainee', 9, { branches: ['Electronics', 'Electrical'], skills: ['Verilog'], place: 'Bengaluru', apply_by: at(9, 18), about: 'Six months of training, then your first block on real silicon.' }),
    drive('Kestrel Motors', 'Design engineer', 5.8, { branches: ['Mechanical', 'Electrical'], min_cgpa: 6, max_backlogs: 1, place: 'Rajkot', apply_by: at(8, 18), skills: ['SolidWorks'], about: 'Battery trays, brackets and everything that has to survive Indian roads.' }),
    drive('Meridian Build', 'Site planner', 5.2, { branches: ['Civil'], min_cgpa: 6, place: 'Vadodara', apply_by: at(11, 18), skills: ['AutoCAD', 'Revit'], about: 'You plan the week so that concrete, people and cranes arrive in the right order.' }),
    drive('Bluepine Energy', 'Summer internship, monitoring', 3, { kind: 'internship', branches: [...TECH, 'Electrical'], min_cgpa: 6, max_backlogs: 2, apply_by: at(13, 18), skills: ['Python'], about: 'Eight weeks on the screens that tell a factory when a panel is dirty.' }),
    drive('Nimbus Labs', 'QA engineer', 6, { status: 'pending', apply_by: at(12, 18), min_cgpa: 6.5, skills: ['JavaScript'], about: 'Break it before a hospital does.' }),
    drive('Nimbus Labs', 'Support engineer', 5.5, { status: 'closed', apply_by: at(-32, 18), min_cgpa: 6, skills: ['SQL'], about: 'The first person a hospital talks to when something looks wrong.' }),
  ];
  const [nimbus, tarang, quill, saffron] = drives;

  const facts = new Map(students.map((s) => [s.user_id, s]));
  const fits = (d: any) => students.filter((s) => s.user_id !== me.student && s.verified && d.branches.includes(s.branch) && s.cgpa >= d.min_cgpa && s.backlogs <= d.max_backlogs);
  const applications: any[] = [];
  const steps: any[] = [];
  const add = (d: any, student: string, path: string[], daysAgo: number) => {
    const a = { id: randomUUID(), drive_id: d.id, student_id: student, stage: path[path.length - 1], created_at: at(-daysAgo) };
    applications.push(a);
    path.forEach((stage, i) => steps.push({ application_id: a.id, stage, note: '', by_name: i ? COMPANIES.find((c) => co(c[0]).id === d.company_id)![0] : '', at: at(-daysAgo + (daysAgo * i) / Math.max(1, path.length)) }));
    return a;
  };

  // Nimbus: the test is running today. Tarang: interviews. Quillstack: an offer. Saffron: finished.
  const mineNimbus = add(nimbus, me.student, ['applied', 'test'], 3);
  const nimbusPeople = fits(nimbus).map((s, i) => add(nimbus, s.user_id, i < 14 ? ['applied', 'test'] : ['applied'], 4));
  const mineTarang = add(tarang, me.student, ['applied', 'test', 'interview'], 8);
  const tarangPeople = fits(tarang).slice(0, 14).map((s, i) => add(tarang, s.user_id, i < 5 ? ['applied', 'test', 'interview'] : ['applied', 'test', 'rejected'], 9));
  const mineQuill = add(quill, me.student, ['applied', 'interview', 'offer'], 14);
  fits(quill).slice(0, 9).forEach((s) => add(quill, s.user_id, ['applied', 'rejected'], 14));
  const hired: any[] = [];
  // Somebody who is placed doesn't apply for a little more, so the hired ones are people Nimbus doesn't look for.
  const others = fits(saffron).filter((s) => !fits(nimbus).includes(s));
  const support = drives[9];
  others.slice(0, 6).forEach((s) => hired.push([add(saffron, s.user_id, ['applied', 'interview', 'offer', 'hired'], 20), saffron, 6.5]));
  others.slice(6, 8).forEach((s) => hired.push([add(support, s.user_id, ['applied', 'interview', 'offer', 'hired'], 36), support, 5.5]));
  fits(saffron).filter((s) => !others.slice(0, 8).includes(s)).slice(0, 11).forEach((s, i) => add(i < 7 ? saffron : support, s.user_id, i % 3 ? ['applied', 'rejected'] : ['applied', 'interview', 'rejected'], 28));
  for (const [d, n] of [[drives[4], 3], [drives[5], 4], [drives[6], 3]] as const) fits(d).slice(0, n).forEach((s) => hired.push([add(d, s.user_id, ['applied', 'interview', 'offer', 'hired'], 24), d, d.ctc]));
  fits(drives[7]).filter((s) => !hired.some(([a]) => a.student_id === s.user_id)).slice(10, 24).forEach((s) => add(drives[7], s.user_id, ['applied'], 2));

  const test = randomUUID();
  const tarangTest = randomUUID();
  const tests = [
    { id: test, drive_id: nimbus.id, title: 'First round: thinking and code', minutes: 20, minus: 0.25, pass_mark: 8, opens_at: at(-0.2), closes_at: at(2, 21) },
    { id: tarangTest, drive_id: tarang.id, title: 'Online round', minutes: 25, minus: 0.25, pass_mark: 9, opens_at: at(-7), closes_at: at(-5) },
  ];
  const paper = (test_id: string) => PAPER.map(([topic, text, options, answer, marks], position) => ({ id: randomUUID(), test_id, position, topic, text, options, answer, marks }));
  const questions = [...paper(test), ...paper(tarangTest)];
  const sat = (test_id: string, student_id: string, skill: number, daysAgo: number) => {
    const own = questions.filter((q) => q.test_id === test_id);
    const answers: Record<string, number> = {};
    for (const q of own) if (roll() < 0.93) answers[q.id] = roll() < skill ? q.answer : (q.answer + 1 + Math.floor(roll() * 3)) % 4;
    const took = 9 + roll() * 10;
    const start = Date.now() - daysAgo * DAY - roll() * 0.1 * DAY;
    return { id: randomUUID(), test_id, student_id, question_order: own.map((q) => q.id), answers, away: roll() > 0.8 ? 1 + Math.floor(roll() * 5) : 0, started_at: new Date(start).toISOString(), ends_at: new Date(start + 20 * 60_000).toISOString(), submitted_at: new Date(start + took * 60_000).toISOString(), score: mark(own, answers, 0.25).score };
  };
  const skillOf = (id: string) => Math.min(0.96, 0.3 + (facts.get(id)!.cgpa - 5.8) * 0.17);
  const attempts = [
    ...nimbusPeople.filter((a) => a.stage === 'test').slice(0, 12).map((a) => sat(test, a.student_id, skillOf(a.student_id), 0.1)),
    ...tarangPeople.map((a) => sat(tarangTest, a.student_id, a.stage === 'interview' ? 0.88 : 0.45, 6)),
    sat(tarangTest, me.student, 0.86, 6),
  ];
  const slots = Array.from({ length: 8 }, (_, i) => ({ id: randomUUID(), drive_id: tarang.id, starts_at: new Date(Date.parse(at(3, 11)) + i * 30 * 60_000).toISOString(), minutes: 30, place: 'Seminar hall 2, or online', application_id: i < 3 ? tarangPeople[i].id : null }));
  const offers = [
    { id: randomUUID(), application_id: mineQuill.id, ctc: 9.5, joining: at(190).slice(0, 10), respond_by: at(3, 18), note: 'We liked how you explained the bus project. Come and build with us.', status: 'sent', answered_at: null },
    ...hired.map(([a, , ctc], i) => ({ id: randomUUID(), application_id: a.id, ctc, joining: at(190).slice(0, 10), respond_by: at(-8), note: '', status: 'accepted', answered_at: at(-9 - (i % 4) * 6) })),
  ];

  await db.tx(async (db) => {
    await db.rows(`insert into campuses (id, name, join_code, grad_year, demo) values ($1, $2, $3, $4, true)`, [campus, 'Saurashtra Institute of Technology', tag.slice(0, 6).toUpperCase(), year]);
    await insertMany(db, 'companies', { id: 'uuid', campus_id: 'uuid', name: 'text', about: 'text', approved: 'boolean', site: 'text' }, companies);
    await insertMany(db, 'users', { id: 'uuid', campus_id: 'uuid', role: 'text', company_id: 'uuid', name: 'text', email: 'text' }, users);
    await insertMany(db, 'students', { user_id: 'uuid', roll: 'text', branch: 'text', grad_year: 'int', cgpa: 'numeric', backlogs: 'int', verified: 'boolean', phone: 'text', city: 'text', headline: 'text', skills: 'text[]', projects: 'jsonb', links: 'jsonb' }, students);
    await insertMany(db, 'drives', { id: 'uuid', campus_id: 'uuid', company_id: 'uuid', title: 'text', kind: 'text', place: 'text', ctc: 'numeric', about: 'text', skills: 'text[]', branches: 'text[]', min_cgpa: 'numeric', max_backlogs: 'int', grad_year: 'int', apply_by: 'timestamptz', status: 'text' }, drives);
    await insertMany(db, 'applications', { id: 'uuid', drive_id: 'uuid', student_id: 'uuid', stage: 'text', created_at: 'timestamptz' }, applications);
    await insertMany(db, 'steps', { application_id: 'uuid', stage: 'text', note: 'text', by_name: 'text', at: 'timestamptz' }, steps);
    await insertMany(db, 'tests', { id: 'uuid', drive_id: 'uuid', title: 'text', minutes: 'int', minus: 'numeric', pass_mark: 'int', opens_at: 'timestamptz', closes_at: 'timestamptz' }, tests);
    await insertMany(db, 'questions', { id: 'uuid', test_id: 'uuid', position: 'int', topic: 'text', text: 'text', options: 'jsonb', answer: 'int', marks: 'int' }, questions);
    await insertMany(db, 'attempts', { id: 'uuid', test_id: 'uuid', student_id: 'uuid', question_order: 'uuid[]', answers: 'jsonb', away: 'int', started_at: 'timestamptz', ends_at: 'timestamptz', submitted_at: 'timestamptz', score: 'numeric' }, attempts);
    await insertMany(db, 'slots', { id: 'uuid', drive_id: 'uuid', starts_at: 'timestamptz', minutes: 'int', place: 'text', application_id: 'uuid' }, slots);
    await insertMany(db, 'offers', { id: 'uuid', application_id: 'uuid', ctc: 'numeric', joining: 'date', respond_by: 'timestamptz', note: 'text', status: 'text', answered_at: 'timestamptz' }, offers);
    await insertMany(db, 'notices', { id: 'uuid', campus_id: 'uuid', title: 'text', body: 'text', by_name: 'text', at: 'timestamptz' }, [
      { id: randomUUID(), campus_id: campus, title: 'Tarang Pay interviews', body: 'Bring your college ID. Online slots get their link one hour before.', by_name: 'Prof. Leena Kothari', at: at(-0.4) },
      { id: randomUUID(), campus_id: campus, title: 'Mock interviews on Saturday', body: 'Seniors who joined last year ask, you answer, and then they tell you what they thought. Room 204, from 10.', by_name: 'Prof. Leena Kothari', at: at(-2) },
    ]);
    await insertMany(db, 'news', { user_id: 'uuid', text: 'text', link: 'text' }, [
      { user_id: me.student, text: 'Quillstack made you an offer: 9.5 LPA. Answer it in time.', link: '/app/offers' },
      { user_id: me.student, text: 'Tarang Pay: pick a time for your interview.', link: `/app/drives/${tarang.id}` },
      { user_id: me.student, text: 'Nimbus Labs, Full stack developer: you are through to the test.', link: `/app/drives/${nimbus.id}` },
      { user_id: me.office, text: 'Nimbus Labs sent a drive to approve: QA engineer.', link: `/app/drives/${drives[8].id}` },
      { user_id: me.office, text: 'Haldi Health wants to recruit here.', link: '/app/companies' },
      { user_id: me.company, text: `${nimbusPeople.length + 1} people applied for Full stack developer.`, link: `/app/drives/${nimbus.id}` },
    ]);
  });
  void mineNimbus;
  void mineTarang;
  return me;
}
