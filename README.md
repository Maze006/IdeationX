<img src="logo/logo.svg" alt="LifeGraph logo" width="120">

# LifeGraph demo

Answer a few multiple-choice questions and get a map of who depends on your income. Or open an example. A clickable map of who depends on one person's income, and a simulator that shows how a life event changes the protection gap.

**Try it: https://maze006.github.io/IdeationX/**

## Run it

Open `index.html` in a browser. There is nothing to install.

## The sum

- Need = loans still owed + monthly support x 12 x years + one-time goals - savings set aside for family
- An earning partner's monthly contribution is subtracted from the need, up to what is due each month
- Gap = need - life cover, never below zero

EMIs are not added to the need, because the loan balance already counts them. Inflation, interest on a payout and tax are left out.

## Files

- `model.js`: sample people, life events and all calculations
- `questions.js`: the questions, and how answers become a map
- `quiz.js`: the question screens
- `app.js`: the map, the ripple and the controls
- `test.js`: checks for the calculations (`node test.js`)
- `logo/`: `logo` (yellow tile), `mark` (butterfly only), `logo-with-name` and the browser tab icon

The first question decides the rest: students, employees, self-employed people, homemakers and job seekers each get their own path. Every question can be skipped. Skipped amounts count as zero and are marked on the map. Answers are saved only in the browser, and can be deleted there.

The example people and figures are fictional. The result is a learning estimate, not advice, a quote or an underwriting decision.
