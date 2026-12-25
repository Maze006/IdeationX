/* LifeGraph model: sample households, life events and the protection-gap sum.
   Every figure is plain arithmetic on the inputs. No inflation, interest on payouts, or tax. */
(function (root) {
  'use strict';
  const LAKH = 100000;

  // ---------- sample people (fictional) ----------
  const child = () => ({ id: 'child', kind: 'person', slot: 'child', name: 'Child', note: 'food, school, health', monthly: 10000, years: 21 });
  const college = () => ({ id: 'college', kind: 'goal', slot: 'goal', name: 'College fund', note: 'one-time goal', amount: 20 * LAKH, from: 'child' });
  const partner = (monthly) => ({ id: 'partner', kind: 'person', slot: 'partner', name: 'Partner', note: 'share of rent and bills', monthly, years: 10 });

  const PROFILES = [
    {
      id: 'arjun', name: 'Arjun', about: '27, product analyst in Pune',
      line: 'Arjun sends money home and is paying off the family flat.',
      income: 80000, own: 22000, emergency: 1.8 * LAKH, setAside: 0,
      people: [{ id: 'parents', kind: 'person', slot: 'p1', name: 'Parents', note: 'monthly support', monthly: 20000, years: 15 }],
      loans: [{ id: 'home', kind: 'loan', slot: 'loan1', name: 'Home loan', owed: 30 * LAKH, rate: 8.5, term: 20 }],
      goals: [],
      links: [{ id: 'flat', kind: 'link', slot: 'hop', name: 'Family flat', note: 'parents live here', from: 'home', to: 'parents',
        risk: 'If the EMIs stop, the family flat is at risk.',
        detail: 'The home loan is secured on this flat, and Arjun\u2019s parents live in it. A missed loan reaches them too.' }],
      cover: { amount: 10 * LAKH, work: false },
      adds: {
        marry: { people: [partner(8000)] },
        child: { people: [child()], goals: [college()] },
        loan: { loans: [{ id: 'car', kind: 'loan', slot: 'loan2', name: 'Car loan', owed: 8 * LAKH, rate: 9.5, term: 7 }] }
      }
    },
    {
      id: 'meera', name: 'Meera', about: '23, first job in Bengaluru',
      line: 'Meera would say nobody depends on her. The map says otherwise.',
      income: 42000, own: 14000, emergency: 40000, setAside: 0,
      people: [
        { id: 'mum', kind: 'person', slot: 'p1', name: 'Mum', note: 'medicines and groceries', monthly: 9000, years: 12 },
        { id: 'brother', kind: 'person', slot: 'p2', name: 'Brother', note: 'coaching, then college', monthly: 5000, years: 5 }
      ],
      loans: [{ id: 'study', kind: 'loan', slot: 'loan1', name: 'Education loan', owed: 6.5 * LAKH, rate: 10.5, term: 10 }],
      goals: [],
      links: [{ id: 'dad', kind: 'link', slot: 'hop', name: 'Dad', note: 'co-signed the loan', from: 'study', to: null,
        risk: 'Dad co-signed, so the bank can ask Dad to repay it.',
        detail: 'Dad gets no money from Meera, but he co-signed the education loan. If Meera cannot pay, the bank can turn to him.' }],
      cover: { amount: 4 * LAKH, work: true },
      adds: {
        marry: { people: [partner(4000)] },
        child: { people: [child()], goals: [college()] },
        loan: { loans: [{ id: 'newhome', kind: 'loan', slot: 'loan2', name: 'Home loan', owed: 25 * LAKH, rate: 8.5, term: 25 }] }
      }
    },
    {
      id: 'zoya', name: 'Zoya', about: '22, illustrator in Lucknow',
      line: 'Zoya lives with parents who both earn. Nobody relies on this income yet.',
      income: 32000, own: 12000, emergency: 60000, setAside: 0,
      people: [{ id: 'parents', kind: 'person', slot: 'p1', name: 'Parents', note: 'both earning', monthly: 0, years: 15 }],
      loans: [], goals: [], links: [],
      cover: { amount: 0, work: false },
      adds: {
        marry: { people: [partner(7000)] },
        child: { people: [child()], goals: [college()] },
        loan: { loans: [{ id: 'scooter', kind: 'loan', slot: 'loan2', name: 'Scooter loan', owed: 1.2 * LAKH, rate: 11, term: 3 }] }
      }
    }
  ];

  const EVENTS = [
    { id: 'earn', label: 'I get a job', type: 'grow' },
    { id: 'marry', label: 'I get married', type: 'grow' },
    { id: 'child', label: 'I have a child', type: 'grow' },
    { id: 'loan', label: 'I take a loan', type: 'grow' },
    { id: 'job', label: 'I lose my job', type: 'shock' },
    { id: 'death', label: 'I\u2019m not here', type: 'shock' }
  ];

  // ---------- money ----------
  const trim = (n, d) => String(Number(n.toFixed(d)));
  function rupees(n) {
    const sign = n < 0 ? '\u2212' : '', a = Math.abs(Math.round(n));
    if (a >= 100 * LAKH) return sign + '\u20B9' + trim(a / (100 * LAKH), 2) + ' crore';
    if (a >= LAKH) return sign + '\u20B9' + trim(a / LAKH, 2) + ' lakh';
    return sign + '\u20B9' + a.toLocaleString('en-IN');
  }
  // One unit for a column of figures, so the rows visibly add up.
  const inLakh = (n) => '\u20B9' + (n ? trim(n / LAKH, 2) + ' lakh' : '0');
  function short(n) {
    const a = Math.round(n);
    if (a >= 100 * LAKH) return '\u20B9' + trim(a / (100 * LAKH), 1) + 'Cr';
    if (a >= LAKH) return '\u20B9' + trim(a / LAKH, a >= 10 * LAKH ? 0 : 1) + 'L';
    return a >= 1000 ? '\u20B9' + trim(a / 1000, 0) + 'k' : '\u20B9' + a;
  }
  function span(months) {
    const y = Math.floor(months / 12), m = months % 12;
    const p = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    return y && m ? p(y, 'year') + ' ' + p(m, 'month') : y ? p(y, 'year') : p(m, 'month');
  }
  function emi(owed, rate, years) {
    if (!owed) return 0;
    const r = rate / 1200, n = years * 12;
    return Math.round(owed * r / (1 - Math.pow(1 + r, -n)));
  }

  // ---------- the household after some events ----------
  // A student or job seeker starts earning only once that what-if is on.
  const starts = (p, events) => events.includes('earn') && p.adds.earn || {};
  const wage = (p, events) => p.income + (starts(p, events).income || 0);
  const ownCosts = (p, events) => p.own + (starts(p, events).own || 0);

  // Only offer the what-ifs that make sense for this person.
  function eventsFor(p, events) {
    const notYet = p.work === 'study' && !wage(p, events); // marriage, a child or a home loan come after a first income
    return EVENTS.filter(e => !(notYet && ['marry', 'child', 'loan'].includes(e.id)) && !(p.work === 'care' && e.id === 'marry')).filter(e => e.id === 'earn' ? p.adds.earn : e.id === 'job' ? wage(p, events) > 0 : e.id !== 'marry' || !p.hasPartner && !p.people.some(x => x.role === 'partner'))
      .map(e => ({ ...e, label: e.id === 'earn' && p.work === 'study' ? 'I get my first job' : e.id === 'job' && p.work === 'self' ? 'My work stops' : e.label }));
  }

  function household(p, events) {
    const h = { people: [...p.people], loans: [...p.loans], goals: [...p.goals], links: [...p.links] };
    for (const e of events) {
      const add = p.adds[e];
      if (add) for (const k of ['people', 'loans', 'goals']) h[k].push(...(add[k] || []));
    }
    return h;
  }

  const needOf = (n) => n.kind === 'person' ? n.monthly * 12 * n.years : n.kind === 'loan' ? n.owed : n.kind === 'goal' ? n.amount : 0;
  // Cover that ends with the job, and all cover together.
  const workCover = (p) => (p.cover.work ? p.cover.amount : 0) + (p.cover.job || 0);
  const allCover = (p) => p.cover.amount + (p.cover.job || 0);
  const monthlyOf = (n) => n.kind === 'person' ? n.monthly : n.kind === 'loan' ? emi(n.owed, n.rate, n.term) : 0;
  const sum = (list, f) => list.reduce((t, x) => t + f(x), 0);

  /* need = loans still owed + monthly support x 12 x years + one-time goals - savings set aside
     gap  = max(0, need - life cover)
     EMIs are never added to the need: the loan balance already counts them. */
  // What an earning partner says they could take over each month if this income stopped.
  const takesOf = (h) => sum(h.people, x => x.earns ? x.takes || 0 : 0);
  /* Counted month by month against the family's support and loan balances, and never above what is due,
     so spare money in one month cannot hide a shortage in another. One-time goals are not reduced. */
  function partnerShare(h) {
    const takes = takesOf(h); if (!takes) return 0;
    const others = h.people.filter(x => !x.earns), end = Math.max(0, ...others.map(x => x.years), ...h.loans.map(l => l.term)) * 12;
    let total = 0;
    for (let m = 0; m < end; m++) total += Math.min(takes, sum(others, x => m < x.years * 12 ? x.monthly : 0) + sum(h.loans, l => m < l.term * 12 ? l.owed / (l.term * 12) : 0));
    return Math.round(total);
  }
  // A shape with no amount yet. An earning partner who relies on nothing is complete, not blank.
  const isBlank = (x) => !needOf(x) && !x.earns;

  function assess(p, events, extra) {
    const h = household(p, events), jobless = events.includes('job'), gone = events.includes('death');
    const items = [...h.loans, ...h.people, ...h.goals];
    const gross = sum(items, needOf);
    const shared = partnerShare(h), takes = takesOf(h);
    const need = Math.max(0, gross - shared - p.setAside);
    const kept = allCover(p) - (jobless ? workCover(p) : 0);
    const cover = kept + (extra || 0);
    const support = sum(h.people, monthlyOf), emis = sum(h.loans, monthlyOf);
    const income = jobless || gone ? 0 : wage(p, events), own = ownCosts(p, events);
    const bills = Math.max(0, own + support + emis - takes), pool = cover + p.setAside, last = runway(h, pool, takes);
    if (cover >= need) last.months = last.horizon;
    return {
      h, items, shared, takes, bills, gross, need, cover, kept, gap: Math.max(0, need - cover),
      share: gross ? Math.min(1, (cover + p.setAside + shared) / gross) : 1,
      support, emis, income, own, left: wage(p, events) - own - support - emis,
      jobMonths: bills ? Math.floor(p.emergency / bills) : 0,
      last
    };
  }

  /* How long a payout keeps monthly support and EMIs going. Tries both routes, paying EMIs as they
     fall due or clearing the loans first, and keeps the one that lasts longer. */
  function runway(h, pool, takes) {
    const horizon = h.people.some(x => x.monthly) ? Math.max(...h.people.filter(x => x.monthly).map(x => x.years)) * 12
      : h.loans.length ? Math.max(...h.loans.map(l => l.term)) * 12 : 0;
    const run = (money, withLoans) => {
      for (let m = 0; m < horizon; m++) {
        let due = sum(h.people, x => m < x.years * 12 ? x.monthly : 0);
        if (withLoans) due += sum(h.loans, l => m < l.term * 12 ? monthlyOf(l) : 0);
        due = Math.max(0, due - takes);
        if (money < due) return m;
        money -= due;
      }
      return horizon;
    };
    const owed = sum(h.loans, l => l.owed);
    return { horizon, months: Math.max(run(pool, true), pool >= owed ? run(pool - owed, false) : 0) };
  }

  // ---------- the ripple: what one event does, in order ----------
  function ripple(p, events, extra) {
    const e = events[events.length - 1];
    if (!e) return [];
    const was = assess(p, events.slice(0, -1), extra), now = assess(p, events, extra), out = [];
    const say = (node, text, bad) => out.push({ node, text, bad: !!bad });
    const month = () => now.left >= 0 ? say('you', rupees(now.left) + ' is left over each month.')
      : say('you', 'The month now ends ' + rupees(-now.left) + ' short.', true);
    const grew = () => now.gap > was.gap ? say('gap', 'The gap grows from ' + rupees(was.gap) + ' to ' + rupees(now.gap) + '.', true)
      : now.gap < was.gap ? say('gap', 'The gap shrinks from ' + rupees(was.gap) + ' to ' + (now.gap ? rupees(now.gap) : 'nothing') + '.')
      : say('gap', now.gap ? 'The gap stays at ' + rupees(now.gap) + '.' : now.need ? 'The cover still reaches everyone.' : 'There is still no gap.');
    const add = p.adds[e] || {};

    const pay = wage(p, events);
    if (e === 'earn') {
      say('you', add.income ? 'Your income starts: ' + rupees(add.income) + ' a month.' : 'Your income starts.');
      for (const x of add.people || []) if (needOf(x)) say(x.id, x.name + ' would rely on ' + rupees(x.monthly) + ' a month. Over ' + span(x.years * 12) + ', that is ' + rupees(needOf(x)) + '.');
      grew(); if (add.income) month();
    } else if (e === 'marry') {
      const x = add.people[0];
      if (x.earns) say('partner', x.takes ? 'Partner earns, and could take over ' + rupees(x.takes) + ' a month if this income stopped.' : 'Partner earns their own money.');
      if (x.monthly) say('partner', (x.earns ? 'They also rely on ' : 'Partner does not earn, and relies on ') + rupees(x.monthly) + ' a month. Over ' + span(x.years * 12) + ', that is ' + rupees(needOf(x)) + '.');
      grew(); if (pay) month();
    } else if (e === 'child') {
      const x = add.people[0], g = add.goals[0];
      say('child', 'A child needs ' + rupees(x.monthly) + ' a month for ' + span(x.years * 12) + ': ' + rupees(needOf(x)) + '.');
      say('college', 'College adds a goal of ' + rupees(g.amount) + '.');
      grew(); if (pay) month();
    } else if (e === 'loan') {
      const l = add.loans[0];
      say(l.id, 'The ' + l.name.toLowerCase() + ' adds ' + rupees(l.owed) + ' of debt, about ' + rupees(monthlyOf(l)) + ' a month.');
      grew(); if (pay) month();
    } else if (e === 'job') {
      say('you', (p.work === 'self' ? 'The work stops: ' : 'The salary stops: ') + rupees(pay) + ' a month.', true);
      const due = now.support + now.emis;
      if (due) say(now.items.filter(monthlyOf).map(n => n.id), rupees(due) + ' a month of support and EMIs is still due.', true);
      if (now.takes) say(now.h.people.filter(x => x.earns).map(x => x.id), 'Partner could take over ' + rupees(now.takes) + ' a month.');
      if (!now.bills) say('savings', 'That covers the monthly bills, so savings can stay untouched.');
      else say('savings', now.jobMonths ? 'Emergency savings last about ' + span(now.jobMonths) + '.' : 'Emergency savings do not cover one month.', now.jobMonths < 3);
      if (workCover(p)) {
        say('cover', 'Cover from work usually ends with the job. ' + (now.gap > was.gap ? 'The gap grows to ' + rupees(now.gap) + '.' : ''), true);
      } else say('cover', 'Life cover does not pay out for a lost job. Savings do this work.');
    } else if (e === 'death') {
      if (pay) say('you', rupees(pay) + ' a month stops for good.', true);
      if (!now.gross) { say('gap', 'Nobody loses money they rely on.'); return out; }
      for (const l of now.h.loans) if (l.owed) {
        say(l.id, 'The ' + l.name.toLowerCase() + ' does not stop. ' + rupees(l.owed) + ' is still owed.', true);
        for (const k of now.h.links) if (k.from === l.id) say(k.id, k.risk, true);
      }
      if (now.takes) say(now.h.people.filter(x => x.earns).map(x => x.id), 'Partner could take over ' + rupees(now.takes) + ' a month.');
      const bills = now.takes ? 'the rest of the monthly bills' : 'the monthly bills', r = now.last, full = r.months >= r.horizon;
      if (!now.cover && !p.setAside && full) say('cover', 'The monthly bills are still covered.');
      else say('cover', !now.cover && !p.setAside ? 'There is no life cover to pay ' + bills + '.'
        : rupees(now.cover + p.setAside) + ' pays ' + bills + ' for ' + (r.months ? span(r.months) : 'less than a month') + '.', !full);
      const rely = now.h.people.filter(x => x.monthly);
      if (rely.length && !full) say(rely.map(x => x.id), 'The family was counting on ' + span(r.horizon) + '.', true);
    }
    return out;
  }

  // ---------- next steps: general prompts, never a product recommendation ----------
  function nextSteps(p, a) {
    const out = [], blank = a.items.filter(isBlank).length;
    const due = a.own + a.support + a.emis, earning = a.left + due > 0, short = earning ? a.bills * 3 - p.emergency : 0;
    if (p.unsure && !a.items.length) out.push('Answer the questions you skipped.');
    if (p.custom && blank) out.push('Tap each shape marked \u20B90 and add its amount.');
    if (a.gap) out.push('Ask a licensed insurance advisor how to close a gap of about ' + rupees(a.gap) + '.');
    if (workCover(p)) out.push('Ask your employer what happens to your work cover if you leave.');
    if (p.work === 'seek' && !earning && a.bills) out.push(a.jobMonths ? 'Your savings cover about ' + span(a.jobMonths) + '. Look at which costs can wait.' : 'Your savings do not cover one month. Ask lenders about pausing EMIs.');
    if (p.slow != null && p.slow < a.bills) out.push('Plan for slow months, when you would be ' + rupees(a.bills - p.slow) + ' short.');
    if (p.work === 'study' && p.adds.earn && !earning) out.push('Try \u201CI get my first job\u201D to see what changes when you start earning.');
    if (a.h.links.some(k => !k.to)) out.push('Tell your co-signer what they would owe if the loan is not paid.');
    if (short > 0) out.push('Add ' + rupees(short) + ' to emergency savings to cover three months.');
    if (allCover(p)) out.push('Check that the nominee on your policy is still right.');
    if (out.length < 3) out.push('Come back when you take a loan, marry or have a child.');
    return out.slice(0, 3);
  }

  const api = { isBlank, eventsFor, wage, workCover, allCover, nextSteps, LAKH, PROFILES, EVENTS, rupees, inLakh, short, span, emi, household, assess, ripple, needOf, monthlyOf };
  if (typeof module !== 'undefined') module.exports = api; else root.Model = api;
})(this);
