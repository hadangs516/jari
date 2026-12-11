# 자리이음 (Jari)

A seating chart that keeps the rules a teacher actually cares about — and shows the ones it cannot.

Built for **BUILD 4 ALL** (CS4ALL), 2026.

- Live: https://hadangs516.github.io/jari/
- Demo (1:42): [demo/jari-demo.mp4](demo/jari-demo.mp4)

## Why

Every term the same ten minutes: who needs the front because they cannot see, which two students must
not sit together, who works well with whom, who needs the aisle. A teacher solves it by hand, and then
one absence breaks it. The hard part is not generating an arrangement — it is remembering every rule
while doing it, and knowing which rule you just broke.

## What it does

- Each student carries rules: **앞자리** (needs the front row), **통로** (aisle seat), **짝** (sit next
  to this person), **분리** (must not sit next to this person).
- A penalty score counts the rules the current layout breaks — lower is better — and the side panel
  names each broken rule in plain words ("사랑 — 앞자리 필요(현재 2행)").
- **Optimise** runs 6,000 swaps with simulated annealing, seeded so the same roster always produces
  the same plan.
- A **random** button shows what shuffling the same students gives, so the gain is visible rather
  than claimed.
- Click two seats to swap; lock a seat and the optimiser leaves it alone.

## How it works

| Piece | Detail |
| --- | --- |
| Penalty | front 10 · avoid (adjacent) 12 · buddy per extra seat 4 · aisle 3 |
| Search | simulated annealing, temperature from cost/3 down to 0.05 over 6,000 swaps |
| Determinism | xorshift seed (20100516), so a plan can be reviewed before class |
| Buddy pairs | counted once, not once per direction |

The tool never hides a compromise: if five students need one row of four desks, the fifth appears in
the violation list instead of quietly disappearing.

## Run

    python3 -m http.server 8080     # then open http://localhost:8080

No build step, no dependencies: `engine.js` is the optimiser, `index.html` the whole interface.

## Tests

    node tests/engine.test.js     # 12 model tests
    python3 tests/test_app.py     # 16 checks against the real page in Chromium

Model: permutation integrity, penalty weights, buddy double-counting, zero-cost satisfiable case,
determinism, optimiser never worsening a plan and beating a random one, locks, manual swap refusal,
plain-language violations. Page: seat count, swap by clicking, lock, optimise, random baseline,
resize, rename, 360 px layout, clean console.

## Credits

Design, model and code: 한지유 (Jiyu Han), 2026. AI assistants (Claude, GPT) helped with ideation,
review and the English script; the penalty model and the search were checked line by line and covered
by the tests above.
