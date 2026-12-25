/* The questions, and how the answers become a household. Every question can be skipped. */
(function (root) {
  'use strict';
  const M = typeof module !== 'undefined' ? require('./model.js') : root.Model, L = M.LAKH;
  const money = (...v) => v.map(n => [n, n ? M.rupees(n) : 'None']);
  const years = (...v) => v.map(n => [n, M.span(n * 12)]);

  const PEOPLE = [['parents', 'Parents'], ['partner', 'Partner'], ['kids', 'Children'], ['sibling', 'Brother or sister'], ['grand', 'Grandparents'], ['staff', 'Someone who works for you'], ['other', 'Someone else']];
  // id, name, yearly rate used for the EMI, amounts offered
  const LOANS = [
    ['home', 'Home loan', 8.5, [10 * L, 20 * L, 30 * L, 50 * L, 80 * L]], ['study', 'Education loan', 10.5, [2 * L, 5 * L, 10 * L, 20 * L, 40 * L]],
    ['business', 'Business loan', 12, [L, 3 * L, 5 * L, 10 * L, 25 * L]], ['vehicle', 'Vehicle loan', 9.5, [50000, L, 3 * L, 6 * L, 10 * L]],
    ['gold', 'Gold loan', 10, [25000, 50000, L, 2 * L, 5 * L]], ['gadget', 'Phone or laptop EMI', 16, [10000, 25000, 50000, L]],
    ['personal', 'Personal loan', 14, [50000, L, 3 * L, 5 * L, 10 * L]]
  ];
  const GOALS = [['study', 'A child\u2019s education'], ['event', 'A family wedding'], ['house', 'A home for the family']];
  const WORK = [['study', 'Student'], ['job', 'I have a job'], ['self', 'I work for myself'], ['care', 'I take care of home'], ['seek', 'I am between jobs']];

  const only = (list, ids) => list.filter(x => ids.includes(x[0]));
  const pairs = (list) => list.map(x => [x[0], x[1]]);
  const relyOn = (a, ids) => only(PEOPLE, ids.filter(x => x !== 'partner' || a.partner !== 'none'));
  const RELY = ['parents', 'partner', 'kids', 'sibling', 'grand', 'other'];
  const loansFor = (w) => only(LOANS, w === 'study' ? ['vehicle', 'gadget'] : w === 'self' ? ['business', 'home', 'vehicle', 'personal'] : w === 'care' ? ['home', 'gold', 'personal'] : ['home', 'study', 'vehicle', 'personal']);
  // A student says how studies are paid for, so the education loan comes from that answer.
  const loansOf = (a) => [...(a.work === 'study' && (a.fund || []).includes('loan') ? only(LOANS, ['study']) : []), ...loansFor(a.work).filter(l => (a.loans || []).includes(l[0]))];

  const ask = {
    income: (title, help, options) => ({ title, help, groups: [{ key: 'income', options }] }),
    own: (title, help) => ({ title, help, groups: [{ key: 'own', options: money(5000, 10000, 20000, 35000, 60000, 100000) }] }),
    many: (key, title, help, options, none) => ({ title, help, groups: [{ key, many: true, options: [...options, ['none', none]] }] }),
    each: (a, key, list, title, label, amounts) => list.filter(x => (a[key] || []).includes(x[0])).map(([id, name]) => ({ title: title(name), groups: [
      { key: (key === 'plan' ? 'plan-' : '') + 'give-' + id, label, options: money(...amounts) },
      { key: (key === 'plan' ? 'plan-' : '') + 'years-' + id, label: 'For how many years?', options: years(3, 5, 10, 15, 20, 25) }] })),
    owed: (a) => {
      const list = loansOf(a);
      return [...list.map(([id, name, , amounts]) => ({ title: name, groups: [
        { key: 'owe-' + id, label: a.work === 'study' && id === 'study' ? 'How much will you owe?' : 'How much is left to pay?', options: money(...amounts) },
        { key: 'term-' + id, label: a.work === 'study' && id === 'study' ? 'How long will you take to repay it?' : 'For how many more years?', options: id === 'gadget' ? years(1, 2, 3) : years(1, 3, 5, 10, 20) }] })),
      ...(list.length ? [{ title: a.work === 'study' ? 'Who co-signed your loan?' : 'Did anyone co-sign a loan with you?', help: 'The bank can ask a co-signer to repay it.', groups: [
        { key: 'signer', again: true, options: a.work === 'study' ? [['none', 'Nobody'], ['Parent', 'A parent'], ['Relative', 'Another relative'], ['Co-signer', 'Someone else']] : [['none', 'No'], ['Parent', 'A parent'], ...(a.partner === 'none' ? [] : [['Partner', 'My partner']]), ['Co-signer', 'Someone else']] },
        ...(list.length > 1 && a.signer && a.signer !== 'none' ? [{ key: 'signed', label: 'Which loan?', options: pairs(list) }] : [])] }] : [])];
    },
    partner: (a) => ({ title: 'Do you have a partner?', groups: [{ key: 'partner', again: true, options: [['none', 'No'], ['earns', 'Yes, and they earn'], ['home', 'Yes, but they do not earn']] },
      ...(a.partner === 'earns' ? [{ key: 'takes', label: a.work === 'care' ? 'If you were not here, how much extra could they pay each month?' : 'If your income stopped, how much of what you pay could they take over each month?', options: money(0, 5000, 10000, 20000, 35000, 50000) }] : [])] }),
    goals: (a) => [ask.many('goals', 'Is there a big family goal you are paying for?', '', GOALS, 'Not right now'),
      ...GOALS.filter(g => (a.goals || []).includes(g[0])).map(([id, name]) => ({ title: name, groups: [{ key: 'cost-' + id, label: 'About how much will it cost?', options: money(2 * L, 5 * L, 10 * L, 20 * L, 40 * L) }] }))],
    cover: (title, help, job) => ({ title, help, groups: [{ key: 'cover', label: job ? 'Your own policies' : '', options: money(0, 5 * L, 10 * L, 25 * L, 50 * L, 100 * L) },
      ...(job ? [{ key: 'jobcover', label: 'Through your job', options: money(0, 3 * L, 5 * L, 10 * L, 20 * L) }] : [])] }),
    saved: (title, amounts, aside) => ({ title, groups: [{ key: 'emergency', label: aside ? 'For emergencies' : '', options: money(...amounts) },
      ...(aside ? [{ key: 'aside', label: 'Kept aside for your family', options: money(0, L, 5 * L, 10 * L, 25 * L) }] : [])] })
  };
  const PAYS = 'This is what a policy pays your family, not the premium.';
  const GIVE = [2000, 5000, 10000, 20000, 35000, 50000], SAVE = [0, 25000, L, 3 * L, 5 * L, 10 * L];

  // One path for each kind of person. Only questions that fit that person are asked.
  const PATHS = {
    study: (a) => {
      const fund = a.fund || [], earns = fund.includes('work'), planned = only(PEOPLE, ['parents', 'sibling', 'grand', 'other']);
      return [
        { title: 'How are your studies paid for?', help: 'Pick all that fit.', groups: [{ key: 'fund', many: true, options: [['family', 'My family pays'], ['loan', 'Education loan'], ['grant', 'Scholarship'], ['work', 'I work part time']] }] },
        ...(earns ? [ask.income('What do you earn from part-time work each month?', 'Pick the closest.', money(2000, 5000, 10000, 15000, 25000)),
          ask.many('people', 'Does anyone already rely on that money?', '', pairs(planned), 'Nobody'), ...ask.each(a, 'people', planned, n => n, 'How much do you give each month?', [1000, 2000, 5000, 10000])] : []),
        ask.many('loans', 'Are you paying anything off in instalments?', '', [['vehicle', 'A bike or scooter'], ['gadget', 'A phone or laptop']], 'No'),
        ...ask.owed(a),
        { title: 'Think about your first job', groups: [{ key: 'plan-income', label: 'What monthly pay do you expect?', options: money(15000, 25000, 40000, 60000, 100000) },
          { key: 'plan-own', label: 'What will you spend on yourself each month?', options: money(5000, 10000, 15000, 25000, 40000) }] },
        ask.many('plan', 'Who will you help with money once you earn?', 'This stays off your map until you try \u201CI get my first job\u201D.', pairs(planned), 'Nobody'),
        ...ask.each(a, 'plan', planned, n => 'Helping later: ' + n, 'How much would you give each month?', GIVE.slice(0, 5)),
        ask.cover('Is there any life cover in your name?', PAYS + ' A parent may have bought one.'),
        ask.saved('What have you saved yourself?', [0, 2000, 10000, 25000, 50000, L])
      ];
    },
    job: (a) => { const who = relyOn(a, RELY); return [
      ask.income('What is your take-home salary each month?', 'Pick the closest.', money(15000, 30000, 50000, 80000, 120000, 200000)),
      ask.own('What do you spend on yourself each month?', 'Leave out EMIs and money you give family.'),
      ask.partner(a),
      ask.many('people', 'Who relies on money from you?', 'Pick everyone, even if it is only a little.', pairs(who), 'Nobody'), ...ask.each(a, 'people', who, n => n, 'How much do you give each month?', GIVE),
      ask.many('loans', 'Which loans are you paying off?', '', pairs(loansFor('job')), 'No loans'), ...ask.owed(a), ...ask.goals(a),
      ask.cover('How much life cover do you have?', PAYS, true), ask.saved('What have you saved?', SAVE, true)
    ]; },
    self: (a) => { const who = relyOn(a, [...RELY, 'staff']); return [
      { title: 'What do you take home from your work?', help: 'After business costs.', groups: [{ key: 'income', label: 'In a normal month', options: money(15000, 30000, 50000, 80000, 120000, 200000) },
        { key: 'slow', label: 'In a slow month', options: money(0, 5000, 15000, 30000, 50000, 80000) }] },
      ask.own('What do you spend on yourself each month?', 'Leave out EMIs, business costs and money you give family.'),
      ask.partner(a),
      ask.many('people', 'Who relies on what you earn?', 'Count people who work for you too.', pairs(who), 'Nobody'), ...ask.each(a, 'people', who, n => n, 'How much do you give each month?', GIVE),
      ask.many('loans', 'Which loans are in your name?', 'Include any you took for the business.', pairs(loansFor('self')), 'No loans'), ...ask.owed(a), ...ask.goals(a),
      ask.cover('How much life cover do you have?', PAYS), ask.saved('What have you saved outside the business?', SAVE, true)
    ]; },
    care: (a) => { const who = relyOn(a, ['kids', 'parents', 'partner', 'grand', 'other']); return [
      ask.partner(a),
      ask.many('people', 'Who do you look after at home?', 'Your work has a value, even without a salary.', pairs(who), 'Nobody'),
      ...ask.each(a, 'people', who, n => 'Looking after: ' + n, 'What would paid help cost each month?', [3000, 5000, 10000, 15000, 25000, 40000]),
      ask.many('loans', 'Are any loans in your name?', '', pairs(loansFor('care')), 'No loans'), ...ask.owed(a), ...ask.goals(a),
      ask.cover('Is there life cover in your name?', PAYS + ' Leave out your partner\u2019s policy.'), ask.saved('What have you saved in your name?', SAVE, true)
    ]; },
    seek: (a) => { const who = relyOn(a, RELY); return [
      { title: 'What pay are you looking for?', help: 'Each month, after tax.', groups: [{ key: 'plan-income', options: money(15000, 30000, 50000, 80000, 120000, 200000) }] },
      ask.own('What do you need for yourself each month right now?', 'Leave out EMIs and money you give family.'),
      ask.partner(a),
      ask.many('people', 'Who do you still support?', 'Even if it comes from savings for now.', pairs(who), 'Nobody'), ...ask.each(a, 'people', who, n => n, 'How much do you give each month?', GIVE),
      ask.many('loans', 'Which loans still need paying?', '', pairs(loansFor('seek')), 'No loans'), ...ask.owed(a),
      ask.cover('How much life cover do you have now?', PAYS + ' Cover from an old job has usually ended.'), ask.saved('What savings can you use?', SAVE, true)
    ]; }
  };

  /* A step has one or more groups. A "many" group allows several choices; its "none" choice clears the rest. */
  function steps(a) {
    return [{ title: 'What fits you best?', help: 'This decides which questions come next.', groups: [{ key: 'work', options: WORK }] }, ...(PATHS[a.work] || PATHS.job)(a)];
  }

  // Someone who switches paths keeps old answers in the form, but only questions on their path count.
  function clean(a) {
    const out = {};
    for (const s of steps(a)) for (const g of s.groups) {
      const v = a[g.key], offered = g.options.map(o => o[0]);
      if (g.many ? Array.isArray(v) : offered.includes(v)) out[g.key] = g.many ? v.filter(x => offered.includes(x)) : v;
    }
    return out;
  }

  let made = 0;
  const uid = () => 'x' + Date.now().toString(36) + (made++);
  const person = (name, monthly, yrs) => ({ id: uid(), kind: 'person', name, note: 'add an amount', monthly, years: yrs });
  const loan = (name, owed, rate, term) => ({ id: uid(), kind: 'loan', name, note: 'add an amount', owed, rate, term });
  const goal = (name, amount) => ({ id: uid(), kind: 'goal', name, note: amount ? 'one-time goal' : 'add an amount', amount });

  // Skipped amounts stay at zero and are flagged on the map. Nothing is guessed for them.
  function build(raw, name) {
    const a = clean(raw), w = a.work || 'job';
    const has = (key, id) => (a[key] || []).includes(id), n = (key) => +a[key] || 0;
    const loans = loansOf(a), owedBy = {};
    const people = (key, pre) => PEOPLE.filter(x => has(key, x[0])).map(([id, label]) => Object.assign(person(label, n(pre + 'give-' + id), n(pre + 'years-' + id) || 10), { role: id }));
    const p = {
      id: 'mine', custom: true, work: w, unsure: w === 'study' ? !a.fund : !a.people || !a.loans, name: (name || '').trim().slice(0, 14) || 'You', about: '', line: '',
      income: n('income'), own: n('own'), emergency: n('emergency'), setAside: n('aside'),
      slow: a.slow === undefined ? null : a.slow,
      people: people('people', ''),
      loans: loans.map(([id, label, rate]) => (owedBy[id] = loan(label, n('owe-' + id), rate, n('term-' + id) || 5))),
      goals: GOALS.filter(x => has('goals', x[0])).map(([id, label]) => goal(label, n('cost-' + id))),
      links: [], cover: { amount: n('cover'), work: false, job: n('jobcover') },
      adds: {
        ...(w === 'study' || w === 'seek' ? { earn: { income: n('plan-income'), own: n('plan-own'), people: people('plan', 'plan-') } } : {}),
        marry: { people: [{ id: 'partner', kind: 'person', name: 'New partner', note: 'share of rent and bills', monthly: 0, years: 10, earns: true, takes: 0 }] },
        child: { people: [{ id: 'child', kind: 'person', name: 'New child', note: 'food, school, health', monthly: 10000, years: 21 }],
          goals: [{ id: 'college', kind: 'goal', name: 'College fund', note: 'one-time goal', amount: 20 * L, from: 'child' }] },
        loan: { loans: [{ id: 'newloan', kind: 'loan', name: 'New home loan', owed: 30 * L, rate: 8.5, term: 20 }] }
      }
    };
    p.hasPartner = a.partner === 'earns' || a.partner === 'home';
    if (a.partner === 'earns') {
      let x = p.people.find(q => q.role === 'partner');
      if (!x) p.people.unshift(x = Object.assign(person('Partner', 0, 10), { role: 'partner' }));
      Object.assign(x, { earns: true, takes: n('takes') });
    }
    if (loans.length && a.signer && a.signer !== 'none') {
      const on = owedBy[a.signed] || p.loans[0];
      p.links.push({ id: uid(), kind: 'link', name: a.signer, note: 'co-signed the loan', from: on.id, to: null,
        risk: 'The co-signer can be asked to repay it.', detail: 'If this loan is not paid, the bank can turn to the person who co-signed it.' });
    }
    return p;
  }

  const api = { WORK, steps, clean, build, person, loan, goal };
  if (typeof module !== 'undefined') module.exports = api; else root.Questions = api;
})(this);
