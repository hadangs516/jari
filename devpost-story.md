## Inspiration

In Korean middle and high schools a homeroom teacher reseats 30 or more students every term.

Each time they juggle four or five unwritten rules: who cannot see from the back, which two must not sit together, who works well with whom, who needs to get in and out easily.

Producing an arrangement is easy; remembering every rule while doing it, and knowing which one you just broke, is the hard part.

One absence and the whole chart starts again.

## What it does

- Paste your class list (one name per line) or add students one by one.
- Tick each student's rules: front (one or two front rows, your choice), aisle (an outer-column seat by the side aisle), sit with a classmate, keep apart from a classmate. Pair rules are always two-way.
- Press Optimise: Jari searches for the seating that breaks the fewest rules.
- Every rule it could not keep is listed by name, for example "Ann — needs the front (now row 2)", so the teacher sees the trade-off instead of a black box.
- Shuffle shows what random seating scores on the same class, so the improvement is visible rather than claimed.
- Swap any two seats by click or keyboard, lock a seat so the optimiser leaves it alone, and print the chart.

## How it works

- Penalty model: front 10, keep apart (adjacent) 12, sit with 4 per extra seat, aisle 3. Each pair rule counts once, however many students list it.
- Search: simulated annealing over swaps of two unlocked seats, 6,000 steps, temperature falling from cost/3 to 0.05.
- Determinism: a fixed xorshift seed, so the same class always gets the same plan and a teacher can check it before class.
- In tests, a 30-student class with five front-row needs, two aisle needs, one pair to keep together and two pairs to keep apart goes from 42 points of broken rules (random seating) to 0.

## Accessibility and inclusion

- Korean and English interface, switched with one button; judges can open the English version directly at https://hadangs516.github.io/jari/?lang=en
- Seats can be chosen with Tab and Enter; the score and the list of broken rules are announced to screen readers.
- Free, no account, no install, works on a phone browser.
- Student names never leave the device: they are saved only in the browser, with a button to delete them.

## Challenges

My first version refused any layout that broke a rule, so when rules conflicted (five students who need a front row of four desks) it returned nothing at all.

Turning rules into weighted penalties fixed that, and taught me that showing the compromise matters more than the score.

I also found that I was counting each keep-apart pair twice, once from each student; the tests now check that a pair costs once and appears once in the list.

## What's next

- Weight sliders, so a teacher can say which rules matter most in their class; today the weights are my judgement, not measured values.
- An absence button that removes a student and re-seats the rest without moving locked seats.
- A layout editor for rooms that are not a simple grid.

## Built with

Plain HTML, CSS and JavaScript, no framework, no build step, no server.

17 model tests and browser checks cover the penalty rules, the optimiser and the page.

AI assistants (Claude, GPT) helped with ideation, code review and English wording; I checked the penalty model and the search line by line.

## Team

Jiyu Han (한지유), solo, Pohang, Korea.
