// Run with: node test.js
const assert = require('assert');
const M = require('./model.js');
const L = M.LAKH, by = id => structuredClone(M.PROFILES.find(p => p.id === id));
let n = 0; const t = (name, f) => { f(); n++; console.log('ok  ' + name); };

t('Arjun today: 30 + 36 - 10 = 56 lakh', () => {
  const a = M.assess(by('arjun'), [], 0);
  assert.equal(a.need, 66 * L); assert.equal(a.gap, 56 * L);
});
t('EMI matches the standard formula', () => {
  assert.equal(M.emi(30 * L, 8.5, 20), 26035); assert.equal(M.emi(0, 8.5, 20), 0);
});
t('Meera today: 6.5 + 12.96 + 3 - 4 = 18.46 lakh', () => assert.equal(M.assess(by('meera'), [], 0).gap, 18.46 * L));
t('Zoya today: no need, no gap', () => { const a = M.assess(by('zoya'), [], 0); assert.equal(a.need, 0); assert.equal(a.gap, 0); assert.equal(a.share, 1); });
t('Events stack and order does not matter', () => {
  const p = by('arjun'), a = M.assess(p, ['marry', 'child', 'loan'], 0).gap, b = M.assess(p, ['loan', 'marry', 'child'], 0).gap;
  assert.equal(a, b); assert.equal(a, (56 + 9.6 + 25.2 + 20 + 8) * L);
});
t('Extra cover closes the gap and never goes below zero', () => {
  const p = by('arjun');
  assert.equal(M.assess(p, [], 56 * L).gap, 0); assert.equal(M.assess(p, [], 200 * L).gap, 0);
});
t('Savings set aside reduce the need once', () => { const p = by('arjun'); p.setAside = 6 * L; assert.equal(M.assess(p, [], 0).gap, 50 * L); });
t('Losing a job ends work cover only', () => {
  assert.equal(M.assess(by('meera'), ['job'], 0).gap, 22.46 * L); assert.equal(M.assess(by('arjun'), ['job'], 0).gap, 56 * L);
});
t('Payout runway: 10 lakh / 46,035 a month = 21 months', () => {
  const r = M.assess(by('arjun'), ['death'], 0).last; assert.equal(r.months, 21); assert.equal(r.horizon, 180);
});
t('Runway never shrinks with more cover, and is full once the gap is closed', () => {
  for (const id of ['arjun', 'meera', 'zoya']) for (const ev of [[], ['marry'], ['child', 'loan'], ['marry', 'child', 'loan']]) {
    const p = by(id); let last = -1;
    for (let x = 0; x <= 300 * L; x += 5 * L) {
      const a = M.assess(p, [...ev, 'death'], x);
      assert.ok(a.last.months >= last, id + ev + x); last = a.last.months;
      if (a.gap === 0) assert.equal(a.last.months, a.last.horizon, `${id} ${ev} ${x}`);
    }
  }
});
t('Every ripple step names nodes that exist', () => {
  for (const p of M.PROFILES) for (const e of M.EVENTS) for (const pre of [[], ['child']]) {
    if (pre.includes(e.id)) continue;
    const ev = [...pre, e.id], a = M.assess(p, ev, 0), ids = new Set(['you', 'gap', 'cover', 'savings', ...a.items.map(x => x.id), ...a.h.links.map(x => x.id)]);
    const steps = M.ripple(p, ev, 0); assert.ok(steps.length);
    for (const s of steps) { for (const id of [].concat(s.node)) assert.ok(ids.has(id), id); assert.ok(!/NaN|undefined|Infinity/.test(s.text), s.text); }
  }
});
t('The figures in the sum add up as shown', () => {
  const p = by('arjun'), a = M.assess(p, ['marry', 'child', 'loan'], 0), n = s => Number(s.replace(/[^\d.]/g, ''));
  const shown = a.items.reduce((s, x) => s + n(M.inLakh(M.needOf(x))), 0);
  assert.equal(shown.toFixed(2), n(M.inLakh(a.need)).toFixed(2)); assert.equal((shown - 10).toFixed(2), n(M.inLakh(a.gap)).toFixed(2));
});
t('Rupee wording', () => {
  assert.equal(M.rupees(20000), '₹20,000'); assert.equal(M.rupees(56 * L), '₹56 lakh'); assert.equal(M.rupees(118.8 * L), '₹1.19 crore');
  assert.equal(M.span(21), '1 year 9 months'); assert.equal(M.span(12), '1 year');
});
const Q = require('./questions.js');
const FULL = { work: 'job', income: 50000, own: 20000, people: ['parents', 'kids'], 'give-parents': 10000, 'years-parents': 10, 'give-kids': 5000, 'years-kids': 20,
  loans: ['study'], 'owe-study': 5 * L, 'term-study': 5, signer: 'Parent', goals: ['event'], 'cost-event': 5 * L, cover: 10 * L, jobcover: 5 * L, emergency: L, aside: L };
const STUDENT = { work: 'study', fund: ['loan'], 'owe-study': 5 * L, 'term-study': 5, signer: 'Parent', loans: ['none'], 'plan-income': 40000, 'plan-own': 15000, plan: ['parents'], 'plan-give-parents': 10000, 'plan-years-parents': 10 };
const titles = (a) => Q.steps(a).map(s => s.title), offers = (p, ev) => M.eventsFor(p, ev).map(e => e.id);
t('Answers become the right gap', () => {
  const p = Q.build(FULL, 'Test'), a = M.assess(p, [], 0);
  assert.equal(a.need, (12 + 12 + 5 + 5 - 1) * L); assert.equal(a.gap, 18 * L); assert.equal(M.assess(p, ['job'], 0).gap, 23 * L);
  assert.equal(p.links[0].from, p.loans[0].id);
});
t('Skipping everything guesses nothing', () => { for (const [w] of [[undefined], ...Q.WORK]) { const p = Q.build({ work: w }, ''); assert.equal(M.assess(p, [], 0).items.length, 0); assert.ok(p.unsure); } });
t('Skipped amounts stay at zero', () => { const p = Q.build({ people: ['parents'], loans: ['home'] }, ''); assert.equal(M.assess(p, [], 0).gap, 0); assert.match(M.nextSteps(p, M.assess(p, [], 0))[0], /add its amount/); });
t('Each kind of person gets different questions', () => {
  const all = Q.WORK.map(([w]) => titles({ work: w }).join('|')); assert.equal(new Set(all).size, 5);
  const st = titles({ work: 'study' }).join('|'); assert.ok(!/salary|family goal|relies|part-time/.test(st)); assert.match(st, /first job/);
  assert.ok(!/salary|take home/.test(titles({ work: 'care' }).join('|')));
  for (const w of ['study', 'self', 'care', 'seek']) assert.ok(!Q.steps({ work: w }).some(s => s.groups.some(g => g.key === 'jobcover')), w);
});
t('Student: only the loan counts today, support counts after the first job', () => {
  const p = Q.build(STUDENT, ''); assert.equal(M.assess(p, [], 0).gap, 5 * L);
  const a = M.assess(p, ['earn'], 0); assert.equal(a.gap, 17 * L); assert.equal(a.income, 40000); assert.equal(a.left, 40000 - 15000 - 10000 - M.emi(5 * L, 10.5, 5));
  assert.deepEqual(offers(p, []), ['earn', 'death']); assert.ok(offers(p, ['earn']).includes('job'));
});
t('Homemaker: care has a value without a salary', () => {
  const p = Q.build({ work: 'care', people: ['kids'], 'give-kids': 15000, 'years-kids': 10, loans: ['none'] }, '');
  assert.equal(M.assess(p, [], 0).gap, 18 * L); assert.ok(!offers(p, []).includes('job'));
});
t('Self-employed: slow months are flagged', () => {
  const p = Q.build({ work: 'self', income: 80000, slow: 15000, own: 20000, people: ['staff'], 'give-staff': 10000, 'years-staff': 3, loans: ['business'], 'owe-business': 5 * L }, '');
  assert.ok(M.nextSteps(p, M.assess(p, [], 0)).some(x => /slow months/.test(x))); assert.equal(M.eventsFor(p, []).find(e => e.id === 'job').label, 'My work stops');
});
t('Answers from another path are ignored after switching', () => {
  const p = Q.build({ ...FULL, work: 'study' }, ''); assert.equal(p.income, 0); assert.equal(p.people.length + p.goals.length + p.loans.length, 0); assert.equal(p.cover.job, 0);
});
t('An earning partner is not treated as a dependant, and can lower the gap', () => {
  const base = { ...FULL, goals: ['none'] }, gap = a => M.assess(Q.build(a, ''), [], 0).gap;
  assert.equal(gap({ ...base, partner: 'earns', takes: 0 }), gap(base));
  // 10,000 a month: years 1-5 dues are above it, years 6-20 are 15,000 then 5,000 a month
  assert.equal(M.assess(Q.build({ ...base, partner: 'earns', takes: 10000 }, ''), [], 0).shared, (10000 * 120 + 5000 * 120));
  const p = Q.build({ ...base, partner: 'earns', takes: 50000 }, ''), a = M.assess(p, ['death'], 0);
  assert.equal(a.need, 0); assert.equal(a.last.months, a.last.horizon); assert.ok(!M.isBlank(p.people[0])); assert.ok(!offers(p, []).includes('marry'));
});
t('Marriage on your own map assumes nothing until you say', () => { const p = Q.build(FULL, ''); assert.equal(M.assess(p, ['marry'], 0).gap, M.assess(p, [], 0).gap); });
t('More help from a partner never raises the gap', () => { let last = 1e12; for (let k = 0; k <= 60000; k += 5000) { const p = Q.build({ ...FULL, partner: 'earns' }, ''); p.people[0].takes = k; const g = M.assess(p, [], 0).gap; assert.ok(g <= last); last = g; } });
t('Every path survives every what-if', () => {
  for (const [w] of Q.WORK) for (const full of [0, 1]) {
    const a = { work: w };
    if (full) for (let k = 0; k < 4; k++) for (const s of Q.steps(a)) for (const g of s.groups) if (!(g.key in a)) a[g.key] = g.many ? g.options.filter(o => o[0] !== 'none').map(o => o[0]) : g.options[1][0];
    const p = Q.build(a, '');
    for (const pre of [[], ['earn'], ['child']]) for (const e of M.eventsFor(p, pre)) { if (pre.includes(e.id)) continue; const ev = [...pre, e.id].filter(x => x !== 'earn' || p.adds.earn);
      const A = M.assess(p, ev, 0); for (const s of [...M.ripple(p, ev, 0).map(x => x.text), ...M.nextSteps(p, A)]) assert.ok(!/NaN|undefined|null|Infinity/.test(s), w + ': ' + s); }
  }
});
console.log(`\n${n} checks passed`);
if (process.argv[2] === '-v') for (const p of M.PROFILES) for (const e of M.EVENTS) { console.log('\n' + p.name + ' / ' + e.label); M.ripple(p, [e.id], 0).forEach(s => console.log('  -', s.text)); }
