/* The question screens. Calls done(answers, name) when finished. */
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id), Q = root.Questions;
  let again = false, answers = {}, name = '', at = -1, done = null, back = null;

  const show = (html) => { $('quiz-body').innerHTML = html; $('quiz').scrollTop = 0; $('quiz-title').focus({ preventScroll: true }); };

  function intro() {
    at = -1; $('quiz-bar').style.width = '0';
    show(`<h2 id="quiz-title" tabindex="-1">Who depends on you?</h2>
      <p class="lead">Answer a few quick questions and get a map of who and what depends on you. The questions change to fit your life.</p>
      <label class="name" for="quiz-name">What should we call you? (optional)</label>
      <input type="text" id="quiz-name" maxlength="14" autocomplete="given-name">
      <div class="go"><button type="submit" class="main">Start</button><button type="button" data-act="close">See an example first</button></div>
      <p class="small">Skip any question you like. Answers stay in this browser.${again ? ' Finishing again rebuilds your map, so shapes you added or edited by hand are replaced.' : ''}</p>`);
    $('quiz-name').value = name;
  }

  function step() {
    const list = Q.steps(answers), s = list[at];
    $('quiz-bar').style.width = (at + 1) / list.length * 100 + '%';
    show(`<h2 id="quiz-title" tabindex="-1">${s.title}</h2>${s.help ? `<p class="lead">${s.help}</p>` : ''}`
      + s.groups.map((g, i) => `<fieldset><legend class="${g.label ? '' : 'sr'}">${g.label || s.title}</legend><div class="options">`
        + g.options.map(([v, label], j) => {
          const on = g.many ? (answers[g.key] || []).includes(v) : answers[g.key] === v;
          return `<label><input type="${g.many ? 'checkbox' : 'radio'}" name="${g.key}" id="q-${i}-${j}" data-g="${i}" data-o="${j}"${on ? ' checked' : ''}><span>${label}</span></label>`;
        }).join('') + '</div></fieldset>').join('')
      + `<div class="go"><button type="submit" class="main">${at === list.length - 1 ? 'Make my LifeGraph' : 'Next'}</button><button type="button" data-act="skip">Skip</button><button type="button" data-act="back">Back</button></div>`);
  }

  function next() {
    if (at >= Q.steps(answers).length - 1) { const f = done; close(); return f(answers, name); }
    at++; step();
  }

  function open(saved, savedName, onDone) {
    again = !!saved; answers = JSON.parse(JSON.stringify(saved || {})); name = savedName || ''; done = onDone; back = document.activeElement;
    $('quiz').hidden = false; $('app').inert = true; intro();
  }
  function close() { $('quiz').hidden = true; $('app').inert = false; if (back && back.isConnected) back.focus({ preventScroll: true }); }

  $('quiz-body').addEventListener('change', (e) => {
    const t = e.target; if (!t.dataset.g) return;
    const g = Q.steps(answers)[at].groups[t.dataset.g], v = g.options[t.dataset.o][0];
    if (!g.many) {
      answers[g.key] = v;
      if (g.again) { const id = t.id; step(); $(id).focus(); }
      return;
    }
    let set = (answers[g.key] || []).filter(x => x !== v);
    if (t.checked) set = v === 'none' ? ['none'] : [...set.filter(x => x !== 'none'), v];
    answers[g.key] = set;
    for (const box of $('quiz-body').querySelectorAll(`[data-g="${t.dataset.g}"]`)) box.checked = set.includes(g.options[box.dataset.o][0]);
  });
  $('quiz-body').addEventListener('submit', (e) => { e.preventDefault(); if (at < 0) name = $('quiz-name').value; next(); });
  $('quiz-body').addEventListener('click', (e) => {
    const act = e.target.dataset.act;
    if (act === 'close') close();
    if (act === 'back') { at--; at < 0 ? intro() : step(); }
    if (act === 'skip') { for (const g of Q.steps(answers)[at].groups) delete answers[g.key]; next(); }
  });
  $('quiz-close').addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('quiz').hidden) close(); });
  root.Quiz = { open };
})(this);
