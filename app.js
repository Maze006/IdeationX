(function () {
  'use strict';
  const Q = window.Questions, M = window.Model, $ = (id) => document.getElementById(id), L = M.LAKH;
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const esc = (s) => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const KEY = 'lifegraph-mine', store = { get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, set(v) { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch { /* private window: keep it in memory */ } } };
  let mine = store.get(); // { answers, name, profile }

  let p, events = [], extra = 0, open = null, timers = [];

  // ---------- where nodes sit, as fractions of the stage ----------
  const WIDE = {
    you: [.47, .50], loan1: [.17, .27, 1], hop: [.45, .17, 1], p1: [.75, .25, 1], p2: [.88, .50], partner: [.77, .74],
    child: [.56, .80], goal: [.38, .80], loan2: [.10, .57], cover: [.26, .58], savings: [.17, .84]
  };
  const NARROW = {
    you: [.50, .42], loan1: [.18, .19, 1], hop: [.50, .155, 1], p1: [.82, .19, 1], p2: [.85, .40], partner: [.85, .615],
    child: [.63, .84], goal: [.385, .84], loan2: [.14, .42], cover: [.34, .60], savings: [.15, .73]
  };
  const small = () => $('stage').clientWidth < 560;
  // The samples have hand-placed slots. Any map with the viewer's own people is laid out in rows around the centre.
  function layout(list) {
    const s = $('stage'), out = {}, w = s.clientWidth;
    if (!p.custom && list.every(n => n.slot)) {
      s.style.height = s.style.maxHeight = '';
      for (const n of list) { const [x, y, up] = (small() ? NARROW : WIDE)[n.slot]; out[n.id] = { x: x * w, y: y * s.clientHeight, up: !!up, cap: 999 }; }
      return out;
    }
    // Keep a co-signer beside their loan and a college fund beside the child.
    const others = list.filter(n => n.id !== 'you'), tiedTo = (n) => n.from && n.from !== 'you' && others.some(o => o.id === n.from);
    const rest = others.filter(n => !tiedTo(n)).flatMap(n => [n, ...others.filter(o => o.from === n.id)]);
    const stack = small() || w < 800 && rest.length > 10; // several short rows instead of two long ones
    const sides = stack ? 2 : rest.length > 12 ? 4 : 2;
    const top = Math.ceil((rest.length - sides) / 2), rows = [], per = small() ? 3 : stack ? 5 : 99;
    const split = (items) => { const k = Math.ceil(items.length / per), o = []; for (let i = 0, j = 0; i < k; i++) { const m = Math.ceil((items.length - j) / (k - i)); o.push(items.slice(j, j += m)); } return o; };
    rows.push(...split(rest.slice(0, top)), null, ...split(rest.slice(top + sides)));
    s.style.maxHeight = stack ? 'none' : '';
    s.style.height = stack ? Math.max(500, rows.length * (small() ? 122 : 200)) + 'px' : '';
    const h = s.clientHeight, mid = rows.indexOf(null);
    rows.forEach((row, r) => {
      const y = stack ? (r + (small() ? .42 : .34)) / rows.length * h : [.21, .50, rest.length > 12 ? .775 : .80][r - mid + 1] * h;
      if (row) row.forEach((n, i) => { out[n.id] = { x: (i + .5) / row.length * w, y, up: !stack && r < mid, cap: stack ? 32 : Math.min(62 * scale(), w / row.length / 2 - 10) }; });
      else {
        out.you = { x: w / 2, y, up: false, cap: 999 };
        const xs = stack ? [.15, .85] : sides === 4 ? [.09, .91, .27, .73] : [.14, .86];
        rest.slice(top, top + sides).forEach((n, i) => { out[n.id] = { x: xs[i] * w, y, up: false, cap: stack ? 32 : 58 * scale() }; });
      }
    });
    return out;
  }
  // Shapes shrink with the stage, so a short laptop screen still has room for every label.
  const scale = () => Math.max(.62, Math.min(1, $('stage').clientWidth / 900, $('stage').clientHeight / 560));
  const size = (wide, narrow) => small() ? narrow : wide * scale();
  const radius = (need) => { const k = Math.sqrt(need / L); return size(Math.min(74, 28 + k * 5.4), Math.min(42, 21 + k * 2.6)); };

  // ---------- what is on the map right now ----------
  function nodes(a) {
    const jobless = events.includes('job'), gone = events.includes('death'), off = jobless || gone, care = p.work === 'care' && !p.income;
    const fill = Math.round(a.share * 100) + '%', out = [];
    out.push({ id: 'you', slot: 'you', cls: 'you' + (off ? ' off' : ''), r: size(66, 42), disc: off ? '\u20B90' : M.short(care ? a.support : M.wage(p, events)),
      name: p.name, note: gone ? (M.wage(p, events) ? 'no income' : 'not here') : jobless ? 'no pay' : care ? 'care a month' : 'a month' });
    for (const x of a.items) {
      const need = M.needOf(x), m = M.monthlyOf(x);
      out.push({ id: x.id, slot: x.slot, r: need ? radius(need) : size(34, 24), fill, from: x.from || 'you', monthly: m,
        cls: (x.kind === 'person' ? 'ci' : 'sq') + (need ? '' : ' none'), disc: need ? M.short(need) : x.earns ? 'Earns' : '\u20B90',
        name: x.name, note: x.kind === 'goal' ? x.note : x.earns && x.takes ? 'could take over ' + M.short(x.takes) : m ? M.rupees(m) + ' a month' : x.earns ? 'own income' : x.note, tie: !m });
    }
    for (const k of a.h.links) {
      const risk = gone && a.last.months < a.last.horizon;
      out.push({ id: k.id, slot: k.slot, r: size(34, 25), cls: 'link ' + (k.to ? 'sq' : 'ci') + (risk ? ' risk' : ''), disc: risk ? 'At risk' : k.to ? 'Home' : 'Signed',
        name: k.name, note: k.note, from: k.from, to: k.to, tie: true });
    }
    out.push({ id: 'cover', slot: 'cover', r: size(34, 25), cls: 'net sq' + (a.cover || !a.need ? '' : ' low'), disc: a.cover ? M.short(a.cover) : 'None', name: 'Life cover',
      note: M.workCover(p) ? (jobless ? 'work cover ended' : p.cover.amount && p.cover.job ? 'own and work' : 'through work') : a.cover ? 'own policy' : 'not yet', from: 'you', tie: true });
    out.push({ id: 'savings', slot: 'savings', r: size(34, 25), cls: 'net sq' + (jobless && a.jobMonths < 3 ? ' low' : ''), disc: M.short(p.emergency), name: 'Savings',
      note: jobless ? 'about ' + M.span(a.jobMonths) : 'for emergencies', from: 'you', tie: true });
    return out;
  }

  const live = new Map();
  function draw(a) {
    const list = nodes(a), box = $('nodes'), at = {}, spots = layout(list), crowded = Object.values(spots).some(q => q.cap < 70), off = events.includes('job') || events.includes('death');
    $('stage').classList.toggle('tight', small() || scale() < .85 || crowded && list.length > 12);
    for (const n of list) {
      const pos = spots[n.id]; n.r = Math.min(n.r, pos.cap); at[n.id] = { ...pos, r: n.r };
      let el = live.get(n.id);
      if (!el) {
        el = document.createElement('div');
        el.innerHTML = '<button type="button" class="disc"><i></i><b></b></button><div class="tag"><strong></strong><span></span></div>';
        el.firstChild.addEventListener('click', () => toggleCard(n.id));
        el.style.transform = `translate(${pos.x}px, ${pos.y}px)`; el.style.setProperty('--r', n.r + 'px');
        live.set(n.id, el); box.append(el); el.dataset.fresh = '1';
      }
      el.className = 'node ' + n.cls + (pos.up ? ' up' : '') + (el.dataset.fresh ? ' new' : '') + (el.classList.contains('hit') ? ' hit' : '');
      delete el.dataset.fresh;
      el.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
      el.style.setProperty('--r', n.r + 'px'); el.style.setProperty('--fill', n.fill || '0%');
      el.querySelector('b').innerHTML = n.id === 'you' ? `${esc(n.name)}<br><span>${n.disc}</span><br><small>${n.note}</small>` : n.disc;
      el.querySelector('strong').textContent = n.name; el.querySelector('.tag span').textContent = n.note;
      el.firstChild.setAttribute('aria-label', `${n.name}, ${n.disc}, ${n.note}. Open details`);
      el.toggleAttribute('data-open', open === n.id);
    }
    for (const [id, el] of live) if (!list.some(n => n.id === id)) { el.remove(); live.delete(id); }

    const path = (f, t, bend) => {
      const A = at[f], B = at[t], mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, dx = B.x - A.x, dy = B.y - A.y;
      return `M${A.x} ${A.y}Q${mx - dy * bend} ${my + dx * bend} ${B.x} ${B.y}`;
    };
    let svg = '';
    for (const n of list) {
      if (!n.from) continue;
      const d = path(n.from, n.id, n.from === 'you' ? .10 : 0), w = Math.min(18, 3 + n.monthly / 2200) * (small() ? .6 : 1);
      if (n.monthly) {
        svg += `<path class="thread${off ? ' cut' : ''}" d="${d}" ${off ? '' : `stroke-width="${w}"`}/>`;
        if (!off) svg += `<path class="flow" d="${d}" ${small() ? 'stroke-width="2"' : ''}/>`;
      } else svg += `<path class="thread ${n.cls.includes('none') ? 'none' : 'tie'}" d="${d}"/>`;
      if (n.to && at[n.to]) svg += `<path class="thread tie" d="${path(n.id, n.to, 0)}"/>`;
    }
    $('threads').innerHTML = svg;
  }

  // ---------- the figures ----------
  let shown = 0, raf = 0, settle = 0;
  function count(to, unknown) {
    const el = $('gap'), from = shown, set = (v) => { el.textContent = v < 1 ? (unknown ? 'Not known yet' : 'No gap') : M.rupees(v); el.classList.toggle('none', v < 1); };
    cancelAnimationFrame(raf); clearTimeout(settle); shown = to;
    if (calm.matches || from === to) return set(to);
    const t0 = performance.now(), step = (t) => {
      const k = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - k, 3), v = from + (to - from) * e;
      set(k < 1 ? Math.max(1, Math.round(v / 10000) * 10000) : to); if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step); settle = setTimeout(() => { cancelAnimationFrame(raf); set(to); }, 900);
  }

  function figures(a) {
    const base = M.assess(p, [], 0), moved = a.gap - base.gap;
    const blank = p.custom ? a.items.filter(M.isBlank).length : 0;
    const skipped = p.unsure && !a.items.length; // no answers is not the same as no gap
    count(a.gap, blank > 0 || skipped);
    let said;
    if (skipped) said = 'You skipped the questions that measure this, so there is nothing to show yet.';
    else if (blank && !a.gap) said = 'Add the missing amounts on the map to see your gap.';
    else if (!a.need) said = p.adds.earn && !events.includes('earn') ? 'Nothing depends on you yet. Try getting a job under the map.' : 'Nobody relies on this income yet, so there is nothing for life cover to replace.';
    else if (!a.gap) said = 'The cover reaches everyone on the map.';
    else if (moved) said = `${moved > 0 ? 'Up' : 'Down'} ${M.rupees(Math.abs(moved))} from ${M.rupees(base.gap)} today.`;
    else said = M.wage(p, events) ? `If ${p.custom ? 'your' : p.name + '\u2019s'} income stopped for good, this much would have nothing behind it.` : 'If you were not here, this much would have nothing behind it.';
    if (blank && a.gap) said += ` ${blank} amount${blank > 1 ? 's are' : ' is'} missing, so the real gap may be bigger.`;
    $('gap-said').textContent = said;
    $('gap-mini').textContent = a.gap ? 'Gap ' + M.rupees(a.gap) : blank || skipped ? 'Gap not known' : 'No gap';
    $('next').innerHTML = M.nextSteps(p, a).map(t => `<li>${esc(t)}</li>`).join('');
    $('live').textContent = `Protection gap ${a.gap ? M.rupees(a.gap) : 'none'}. ${said}`;
    $('bar').classList.toggle('empty', !a.need);
    $('bar-cover').style.width = (a.need ? Math.min(1, a.cover / a.need) * 100 : 0) + '%';
    $('end-cover').textContent = a.need ? 'Cover ' + M.rupees(a.cover) : '';
    $('end-gap').textContent = a.need ? 'Need ' + M.rupees(a.need) : ''; $('end-gap').className = a.gap ? '' : 'ok';
    $('extra-out').textContent = extra ? '+' + M.rupees(extra) : 'None added';
    $('extra').style.setProperty('--at', extra / L / 2 + '%');

    const row = (name, how, val, cls) => `<tr class="${cls || ''}"><th scope="row">${name}${how ? `<small>${how}</small>` : ''}</th><td>${val}</td></tr>`;
    $('sum').innerHTML = a.items.filter(x => !x.earns || M.needOf(x)).map(x => row(esc(x.name), x.kind === 'person' ? `${M.rupees(x.monthly)} \u00D7 12 \u00D7 ${x.years} years` : x.kind === 'loan' ? 'still owed' : x.note, M.inLakh(M.needOf(x)))).join('')
      + (a.shared ? row('Partner could take over', `up to ${M.rupees(a.takes)} a month`, '\u2212' + M.inLakh(a.shared)) : '')
      + row('Savings set aside for family', '', p.setAside ? '\u2212' + M.inLakh(p.setAside) : '\u20B90')
      + row('Need', '', M.inLakh(a.need), 'total')
      + row('Life cover', extra ? 'including what you are trying' : '', a.cover ? '\u2212' + M.inLakh(a.cover) : '\u20B90')
      + row('Gap', '', M.inLakh(a.gap), 'total' + (a.gap ? ' gapline' : ''));
  }

  function lasts(a) {
    const on = events.includes('death') && a.last.horizon > 0;
    $('lasts').hidden = !on; if (!on) return;
    $('lasts-bar').style.width = a.last.months / a.last.horizon * 100 + '%';
    $('lasts-paid').textContent = 'Paid for ' + (a.last.months ? M.span(a.last.months) : '0 months');
    $('lasts-needed').textContent = 'Needed for ' + M.span(a.last.horizon); $('lasts-needed').className = a.last.months < a.last.horizon ? '' : 'ok';
  }

  // ---------- the ripple ----------
  function story(play) {
    timers.forEach(clearTimeout); timers = [];
    for (const el of live.values()) el.classList.remove('hit');
    const steps = M.ripple(p, events, extra), last = M.eventsFor(p, events).find(e => e.id === events[events.length - 1]);
    $('changes-empty').hidden = !!steps.length;
    $('changes-title').textContent = last ? 'What if ' + last.label + '?' : 'What changes';
    $('steps').innerHTML = steps.map(s => `<li class="${s.bad ? 'bad' : ''}${play && !calm.matches ? ' wait' : ''}">${esc(s.text)}</li>`).join('');
    if (!play || calm.matches) return;
    [...$('steps').children].forEach((li, i) => timers.push(setTimeout(() => {
      li.classList.remove('wait');
      for (const id of [].concat(steps[i].node)) {
        const el = live.get(id === 'gap' ? 'cover' : id); if (!el) continue;
        el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
        timers.push(setTimeout(() => el.classList.remove('hit'), 900));
      }
    }, 150 + i * 520)));
  }

  function render(play) {
    events = events.filter(e => M.eventsFor(p, events).some(x => x.id === e));
    const a = M.assess(p, events, extra);
    $('title').textContent = `Who depends on ${p.custom ? 'you' : p.name}?`;
    const many = (n, w, ws) => n ? [n + ' ' + (n === 1 ? w : ws)] : [];
    const tied = [...many(a.h.people.length, 'person or group', 'people or groups'), ...many(a.h.loans.length, 'loan', 'loans'), ...many(a.h.goals.length, 'goal', 'goals')].join(', ');
    $('line').textContent = p.custom ? (tied ? `${{ care: 'They count on your care', study: 'On your map today' }[p.work] || 'Tied to your income'}: ${tied}. Tap any shape to change it.` : (p.unsure ? 'Nothing on the map yet. Add someone, or change your answers.' : 'Nobody yet, from your answers. Add someone, or try a what-if.')) : `${p.about}. ${p.line}`;
    $('make').textContent = p.custom ? 'Change my answers' : mine ? 'Open my LifeGraph' : 'Make my own';
    $('forget').hidden = !p.custom; $('forget').textContent = 'Delete my answers'; delete $('forget').dataset.sure;
    if (p.custom) { mine.profile = p; store.set(mine); }
    for (const b of $('people').children) b.setAttribute('aria-pressed', b.dataset.id === p.id);
    const offer = M.eventsFor(p, events);
    for (const b of $('events').children) {
      const e = offer.find(x => x.id === b.dataset.id);
      b.hidden = !e; if (e) b.textContent = e.label; b.setAttribute('aria-pressed', events.includes(b.dataset.id));
    }
    $('reset').disabled = !events.length && !extra && (p.custom || JSON.stringify(p) === JSON.stringify(M.PROFILES.find(x => x.id === p.id)));
    if (open && !['+', 'you', 'cover', 'savings'].includes(open) && !a.items.concat(a.h.links).some(x => x.id === open)) closeCard();
    draw(a); figures(a); lasts(a); story(play);
  }

  // ---------- node editor ----------
  const field = (id, label, min, max, step, value) => ({ id, label, min, max, step, value });
  function cardFor(id) {
    const a = M.assess(p, events, extra), x = a.items.find(n => n.id === id), k = a.h.links.find(n => n.id === id), money = M.rupees, yrs = (v) => M.span(v * 12);
    const name = (x) => x.slot ? null : x; // only the viewer's own shapes can be renamed
    if (id === 'you') return { title: p.name, text: () => { const l = M.assess(p, events, extra).left; return !M.wage(p, events) ? 'No income of your own right now.' : l >= 0 ? `${money(l)} is left each month after costs, support and EMIs.` : `The month ends ${money(-l)} short after costs, support and EMIs.`; },
      rows: [[field('income', 'Take-home pay', 0, 300000, 1000, p.income), money, v => p.income = v], [field('own', 'Own monthly costs', 0, 150000, 1000, p.own), money, v => p.own = v]] };
    if (id === 'cover') return { title: 'Life cover', text: () => p.cover.job ? 'Work cover usually ends when the job does.' : p.cover.work ? 'This comes with the job, so it usually ends when the job does.' : 'Cover already in place. The dark part of each shape is the share it reaches, spread evenly.',
      rows: [[field('cover', p.custom ? 'Own policies' : 'Cover today', 0, 200 * L, L, p.cover.amount), money, v => p.cover.amount = v],
        ...(p.custom ? [[field('jobcover', 'Through your job', 0, 100 * L, L, p.cover.job), money, v => p.cover.job = v]] : [])] };
    if (id === 'savings') return { title: 'Savings', text: () => 'Emergency savings are tested only against a lost job. Money set aside for family lowers the gap.',
      rows: [[field('emergency', 'For emergencies', 0, 20 * L, 10000, p.emergency), money, v => p.emergency = v], [field('aside', 'Set aside for family', 0, 100 * L, 50000, p.setAside), money, v => p.setAside = v]] };
    if (k) return { title: k.name, text: () => k.detail, rows: [] };
    if (x.kind === 'person') return { title: x.name, name: name(x), partner: x.role === 'partner' || x.id === 'partner' ? x : null,
      text: () => x.earns ? 'Earns their own money. What they could take over lowers the gap.' : `Adds ${money(M.needOf(x))} to the need.`,
      rows: [[field('monthly', p.work === 'care' ? 'Cost of paid help each month' : 'Support each month', 0, 60000, 500, x.monthly), money, v => x.monthly = v], [field('years', 'For how long', 1, 30, 1, x.years), yrs, v => x.years = v],
        ...(x.earns ? [[field('takes', 'Could take over each month', 0, 100000, 1000, x.takes || 0), money, v => x.takes = v]] : [])] };
    if (x.kind === 'loan') return { title: x.name, name: name(x), text: () => `The EMI is about ${money(M.monthlyOf(x))} a month at ${x.rate}% over ${x.term} years.`,
      rows: [[field('owed', 'Still owed', 0, 100 * L, 10000, x.owed), money, v => x.owed = v], [field('term', 'Years left', 1, 30, 1, x.term), yrs, v => x.term = v]] };
    return { title: x.name, name: name(x), text: () => 'A one-time amount the family is planning for.', rows: [[field('amount', 'Amount', 0, 100 * L, L, x.amount), money, v => x.amount = v]] };
  }

  const lists = ['people', 'loans', 'goals'];
  const baseList = (id) => lists.find(k => p[k].some(x => x.id === id));
  function removeItem(id) {
    const k = baseList(id); p[k] = p[k].filter(x => x.id !== id); p.links = p.links.filter(l => l.from !== id);
    closeCard(); render(false); $('add').focus();
  }
  const KINDS = [['Parent', 'person'], ['Partner', 'person'], ['Child', 'person'], ['Brother or sister', 'person'], ['Grandparent', 'person'], ['Someone else', 'person'], ['Loan', 'loan'], ['Goal', 'goal']];
  function openAdd() {
    const box = $('card'), full = p.people.length + p.loans.length + p.goals.length >= 14; closeCard(); open = '+';
    box.innerHTML = `<header><h3 id="card-title">What do you want to add?</h3><button type="button" class="close" aria-label="Close">\u00D7</button></header>`
      + (full ? '<p>The map is full. Remove a shape first.</p>' : `<div class="kinds">${KINDS.map(([n], i) => `<button type="button" data-k="${i}">${n}</button>`).join('')}</div>`);
    box.querySelector('.close').onclick = () => { closeCard(); $('add').focus(); };
    for (const b of box.querySelectorAll('[data-k]')) b.onclick = () => {
      const [n, kind] = KINDS[b.dataset.k], x = kind === 'person' ? Q.person(n, 5000, 10) : kind === 'loan' ? Q.loan(n, 2 * L, 10, 5) : Q.goal(n, 5 * L);
      if (n === 'Partner') x.role = 'partner';
      if (x.role) events = events.filter(e => e !== 'marry');
      p[kind === 'person' ? 'people' : kind + 's'].push(x); closeCard(); render(false); openCard(x.id);
    };
    box.hidden = false; seat(); (box.querySelector('[data-k]') || box.querySelector('.close')).focus({ preventScroll: true });
  }

  function toggleCard(id) { if (open === id) closeCard(true); else openCard(id); }
  function closeCard(back) {
    const el = open && live.get(open); open = null; $('card').hidden = true;
    for (const n of live.values()) n.removeAttribute('data-open');
    if (back && el) el.firstChild.focus();
  }
  function openCard(id) {
    const c = cardFor(id), box = $('card'); open = id;
    for (const [k, n] of live) n.toggleAttribute('data-open', k === id);
    box.innerHTML = `<header><h3 id="card-title">${esc(c.title)}</h3><button type="button" class="close" aria-label="Close">\u00D7</button></header><p id="card-text"></p>`
      + (c.partner ? `<label class="check"><input type="checkbox" id="f-earns"${c.partner.earns ? ' checked' : ''}> Earns their own money</label>` : '')
      + (c.name ? '<div class="row"><label for="f-name">Name</label><input type="text" id="f-name" maxlength="20"></div>' : '')
      + c.rows.map(([f]) => `<div class="row"><label for="f-${f.id}">${f.label}</label><output for="f-${f.id}"></output><input type="range" id="f-${f.id}" min="${f.min}" max="${f.max}" step="${f.step}" value="${f.value}"></div>`).join('')
      + (baseList(id) ? '<button type="button" class="remove">Remove from map</button>' : '');
    if (c.partner) $('f-earns').onchange = (e) => {
      const x = c.partner; x.earns = e.target.checked;
      if (x.earns) { x.before = x.monthly; x.monthly = 0; x.takes = x.takes || 0; } else x.monthly = x.before || 8000;
      render(false); openCard(id); $('f-earns').focus();
    };
    if (c.name) { const f = $('f-name'); f.value = c.name.name; f.oninput = () => { c.name.name = f.value.trim() || c.title; $('card-title').textContent = c.name.name; render(false); }; }
    if (baseList(id)) box.querySelector('.remove').onclick = () => removeItem(id);
    box.querySelector('.close').onclick = () => closeCard(true);
    const say = () => { $('card-text').textContent = c.text(); };
    c.rows.forEach(([f, fmt, set]) => {
      const input = $('f-' + f.id), out = input.previousElementSibling;
      const paint = () => { out.textContent = fmt(+input.value); input.style.setProperty('--at', (input.value - f.min) / (f.max - f.min) * 100 + '%'); };
      input.addEventListener('input', () => { set(+input.value); paint(); say(); render(false); }); paint();
    });
    say(); box.hidden = false; seat();
    (box.querySelector('input[type=range]') || box.querySelector('.close')).focus({ preventScroll: true });
  }
  function seat() {
    const s = $('stage'), box = $('card');
    if (open === '+') { box.style.left = Math.max(12, s.clientWidth - box.offsetWidth - 28) + 'px'; box.style.top = '4px'; return; }
    if (!open || !live.has(open)) return;
    const list = nodes(M.assess(p, events, extra)), slot = list.find(n => n.id === open), at = layout(list)[open]; slot.r = Math.min(slot.r, at.cap);
    const w = box.offsetWidth, h = box.offsetHeight, right = at.x + slot.r + 18;
    const x = right + w < s.clientWidth - 12 ? right : at.x - slot.r - 18 - w;
    box.style.left = Math.max(12, Math.min(x, s.clientWidth - w - 12)) + 'px';
    box.style.top = Math.max(4, Math.min(at.y - h / 2, s.clientHeight - h - 12)) + 'px';
  }

  // ---------- controls ----------
  function load(id) {
    p = id === 'mine' ? copy(mine.profile) : copy(M.PROFILES.find(x => x.id === id)); events = []; extra = 0; $('extra').value = 0; closeCard();
    for (const el of live.values()) el.remove(); live.clear(); render(false);
  }
  function toggleEvent(id) {
    const type = (x) => M.EVENTS.find(e => e.id === x).type;
    if (events.includes(id)) { events = events.filter(x => x !== id); return render(false); }
    // Life events stack. A shock is tested on top of them, one at a time, and clears when life moves on.
    events = [...events.filter(x => type(x) === 'grow'), id];
    closeCard(); render(true);
    if (id === 'marry' && p.custom) openCard('partner'); // ask, rather than assume, whether they earn
  }

  function make() {
    Quiz.open(mine && mine.answers, mine && mine.name, (answers, name) => { mine = { answers, name, profile: Q.build(answers, name) }; load('mine'); });
  }
  $('make').addEventListener('click', () => mine && !p.custom ? load('mine') : make());
  $('forget').addEventListener('click', (e) => {
    if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Tap again to delete'; return; }
    mine = null; store.set(null); load('arjun'); });
  $('add').addEventListener('click', openAdd);
  $('people').innerHTML = M.PROFILES.map(x => `<button type="button" data-id="${x.id}">${x.name}</button>`).join('');
  $('events').innerHTML = M.EVENTS.map(e => `<button type="button" class="${e.type}" data-id="${e.id}">${e.label}</button>`).join('');
  $('people').addEventListener('click', e => e.target.dataset.id && load(e.target.dataset.id));
  $('events').addEventListener('click', e => e.target.dataset.id && toggleEvent(e.target.dataset.id));
  $('reset').addEventListener('click', () => load(p.id));
  $('extra').addEventListener('input', e => { extra = +e.target.value * L; render(false); });
  $('card').addEventListener('submit', e => e.preventDefault());
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && open) closeCard(true); });
  $('stage').addEventListener('click', e => { if (open && !e.target.closest('.card, .disc')) closeCard(); });
  const watch = new ResizeObserver(() => { if (p) { draw(M.assess(p, events, extra)); seat(); } });
  load(mine ? 'mine' : 'arjun'); watch.observe($('stage'));
  if (!mine) make();
})();
