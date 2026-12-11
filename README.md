# 자리이음 (Jari)

A seating chart that keeps the rules a teacher actually cares about — and shows the ones it cannot.

Built for **BUILD 4 ALL** (CS4ALL), 2026.

- Live: https://hadangs516.github.io/jari/ · English: https://hadangs516.github.io/jari/?lang=en
- Demo (1:42): [demo/jari-demo.mp4](demo/jari-demo.mp4)

## Why

Every term the same ten minutes: who needs the front because they cannot see, which two students must
not sit together, who works well with whom, who needs the aisle. A teacher solves it by hand, and then
one absence breaks it. The hard part is not generating an arrangement — it is remembering every rule
while doing it, and knowing which rule you just broke.

## What it does

- Each student carries rules: **front** (needs one of the first rows, 1 or 2 rows as you choose),
  **aisle** (an outer-column seat by the side aisle), **sit with** (next to one classmate) and
  **keep apart** (not next to one classmate). Pair rules are two-way: setting one side sets the other.
- Paste a class list (one name per line; numbers are removed), add or remove students, and tick their
  rules in the table. Names and rules are saved in this browser only, with a button to delete them.
- A penalty score counts the rules the current layout breaks, and the side panel names each one in
  plain words — in Korean or in English (the **English** button, or `?lang=en`).
- **Optimise** runs 6,000 swaps with simulated annealing, seeded so the same roster always produces
  the same plan.
- A **shuffle** button shows what random seating scores on the same class, so the gain is visible
  rather than claimed.
- Seats can be picked with the mouse or with Tab and Enter; score and violations are announced to
  screen readers. Lock a seat and the optimiser leaves it alone; print the chart.

## How it works

| Piece | Detail |
| --- | --- |
| Penalty | front 10 · keep apart (adjacent) 12 per pair · sit with 4 per extra seat per pair · aisle 3 |
| Search | simulated annealing, temperature from cost/3 down to 0.05 over 6,000 swaps |
| Determinism | xorshift seed (20100516), so a plan can be reviewed before class |
| Pair rules | counted once per pair, however many students list it, in the score and in the list |

The tool never hides a compromise: if five students need one row of four desks, the fifth appears in
the violation list instead of quietly disappearing.

## Run

    python3 -m http.server 8080     # then open http://localhost:8080

No build step, no dependencies: `engine.js` is the optimiser, `index.html` the whole interface.

## Tests

    node tests/engine.test.js     # 17 model tests
    python3 tests/test_app.py     # page checks against the real page in Chromium

Model: permutation integrity, penalty weights, pair rules counted once, buddy distance charged at full
value when written on one side only, zero-cost satisfiable case, determinism, optimiser never worsening
a plan and beating a random one, locks, manual swap refusal, plain-language violations, pasted roster,
a 30-student class meeting every rule, English violation text. Page: seat count, swap by clicking,
lock, optimise, random baseline, resize, rename, 360 px layout, clean console.

## Credits

Design, model and code: 한지유 (Jiyu Han), 2026. AI assistants (Claude, GPT) helped with ideation,
review and the English script; the penalty model and the search were checked line by line and covered
by the tests above.
