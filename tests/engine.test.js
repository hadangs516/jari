const assert = require('node:assert');
const J = require('../engine.js');
let n = 0;
function test(name, fn) {
  try { fn(); n++; console.log('PASS ' + name); }
  catch (e) { console.error('FAIL ' + name + ' — ' + e.message); process.exitCode = 1; }
}

const layoutOf = (rows, cols) => J.placeStudents(rows, cols, J.SAMPLE_STUDENTS.slice(0, rows * cols));

test('a fresh layout has one seat per desk and every student placed', () => {
  const l = layoutOf(3, 4);
  assert.equal(l.length, 12);
  assert.equal(l.filter(s => s.student).length, 12);
  assert.equal(new Set(l.map(s => s.student.id)).size, 12);
});

test('cost is zero when every rule is satisfiable', () => {
  // One student, front, seated in the front row on an aisle.
  const l = J.placeStudents(2, 3, [{ id: 'a', name: 'A', front: true, aisle: true, buddy: null, avoid: [] }]);
  const i = l.findIndex(s => s.row === 0 && s.aisle);
  l[0].student = null; l[i].student = { id: 'a', name: 'A', front: true, aisle: true, buddy: null, avoid: [] };
  assert.equal(J.cost(l).total, 0);
});

test('front-row, aisle and avoid rules each add their own penalty', () => {
  const st = (extra) => Object.assign({ id: 'a', name: 'A', front: false, aisle: false, buddy: null, avoid: [] }, extra);
    const only = J.emptyLayout(3, 3);
  only[8].student = st({ front: true });
  assert.equal(J.cost(only).total, J.DEFAULT_RULES.frontWeight);

  const aisle = J.emptyLayout(3, 3);
  aisle[4].student = st({ aisle: true });
  assert.equal(J.cost(aisle).total, J.DEFAULT_RULES.aisleWeight);
});

test('an avoid pair sitting side by side is penalised once, however many sides list it', () => {
  const pair = [
    { id: 'x', name: 'X', front: false, aisle: false, buddy: null, avoid: ['y'] },
    { id: 'y', name: 'Y', front: false, aisle: false, buddy: null, avoid: ['x'] }
  ];
  const l = J.placeStudents(1, 2, pair);
  assert.equal(J.cost(l).total, J.DEFAULT_RULES.avoidWeight);
  assert.equal(J.violations(l).length, 1, 'one line in the list, not two');
  const far = J.placeStudents(1, 4, pair); // seats 0 and 1 are still adjacent
  assert.equal(J.cost(far).total, J.DEFAULT_RULES.avoidWeight);
  const oneSided = [Object.assign({}, pair[0]), Object.assign({}, pair[1], { avoid: [] })];
  assert.equal(J.cost(J.placeStudents(1, 2, oneSided)).total, J.DEFAULT_RULES.avoidWeight);
});

test('buddy distance costs are not double counted', () => {
  const pair = [
    { id: 'x', name: 'X', front: false, aisle: false, buddy: 'y', avoid: [] },
    { id: 'y', name: 'Y', front: false, aisle: false, buddy: 'x', avoid: [] }
  ];
  // Place them 3 apart: each direction costs (3-1)*weight, halved to one pair's worth.
  const l = J.emptyLayout(1, 5);
  l[0].student = pair[0];
  l[3].student = pair[1];
  assert.equal(J.cost(l).total, 2 * J.DEFAULT_RULES.buddyWeight);
});

test('optimising never makes the layout worse and is deterministic', () => {
  const l = layoutOf(3, 4);
  const start = J.cost(l).total;
  const a = J.optimise(l, J.SAMPLE_STUDENTS, { iterations: 4000, seed: 42 });
  const b = J.optimise(l, J.SAMPLE_STUDENTS, { iterations: 4000, seed: 42 });
  assert.ok(a.cost <= start, `${a.cost} should not exceed ${start}`);
  assert.equal(JSON.stringify(a.layout.map(s => s.student && s.student.id)),
               JSON.stringify(b.layout.map(s => s.student && s.student.id)));
});

test('the optimiser beats a random layout on the sample roster', () => {
  const l = layoutOf(3, 4);
  const random = J.shuffleLayout(l, 99);
  const opt = J.optimise(l, J.SAMPLE_STUDENTS, { iterations: 8000, seed: 2026 });
  assert.ok(opt.cost < J.cost(random).total, `optimised ${opt.cost} vs random ${J.cost(random).total}`);
});

test('optimiser keeps the same students (a permutation, nothing lost)', () => {
  const l = layoutOf(3, 4);
  const opt = J.optimise(l, J.SAMPLE_STUDENTS, { iterations: 3000, seed: 5 });
  const ids = opt.layout.filter(s => s.student).map(s => s.student.id).sort();
  assert.deepEqual(ids, J.SAMPLE_STUDENTS.map(s => s.id).sort());
});

test('locked seats stay put', () => {
  const l = layoutOf(3, 4);
  l[0].locked = true;
  const kept = l[0].student.id;
  const opt = J.optimise(l, J.SAMPLE_STUDENTS, { iterations: 3000, seed: 11 });
  assert.equal(opt.layout[0].student.id, kept);
});

test('manual swap is refused on a locked seat', () => {
  const l = layoutOf(2, 2);
  l[1].locked = true;
  assert.equal(J.swap(l, 0, 1).ok, false);
  const before = l[0].student.id;
  assert.equal(J.swap(l, 0, 2).ok, true);
  assert.notEqual(l[0].student.id, before);
});

test('violations explain what is still wrong, in plain words', () => {
  const l = J.emptyLayout(3, 3);
  l[7].student = { id: 'a', name: '가온', front: true, aisle: true, buddy: null, avoid: [] }; // row 3, middle column
  const v = J.violations(l);
  assert.ok(v.some(x => x.kind === 'front' && x.text.includes('가온')), JSON.stringify(v));
  assert.ok(v.some(x => x.kind === 'aisle'));
});

test('too many students is an error, not a silent drop', () => {
  assert.throws(() => J.placeStudents(1, 1, J.SAMPLE_STUDENTS.slice(0, 2)));
});

test('a buddy rule written on one side only still costs the full distance', () => {
  const l = J.emptyLayout(3, 4);
  l[0].student = { id: 'a', name: 'A', buddy: 'b', avoid: [] };
  l[11].student = { id: 'b', name: 'B', buddy: null, avoid: [] };
  assert.equal(J.cost(l).total, (J.manhattan(l[0], l[11]) - 1) * J.DEFAULT_RULES.buddyWeight);
});

test('a pasted class list becomes a roster: numbers stripped, duplicates dropped', () => {
  const s = J.studentsFromText('1. 김하늘\n2) 이도윤\n박서준, 김하늘\t최지우\n\n');
  assert.deepEqual(s.map(x => x.name), ['김하늘', '이도윤', '박서준', '최지우']);
  assert.ok(s.every(x => !x.front && !x.aisle && x.buddy === null && x.avoid.length === 0));
  assert.equal(J.studentsFromText(Array.from({ length: 60 }, (_, i) => 'S' + i).join('\n')).length, 48);
});

test('pair rules stay two-way when set and cleared', () => {
  const s = J.studentsFromText('A\nB\nC');
  J.setPair(s, 's1', 's2', 'buddy');
  assert.equal(s[0].buddy, 's2'); assert.equal(s[1].buddy, 's1');
  J.setPair(s, 's1', 's3', 'buddy');
  assert.equal(s[1].buddy, null, 'old partner released'); assert.equal(s[2].buddy, 's1');
  J.setPair(s, 's2', 's3', 'avoid');
  assert.deepEqual(s[1].avoid, ['s3']); assert.deepEqual(s[2].avoid, ['s2']);
  J.setPair(s, 's2', null, 'avoid');
  assert.deepEqual(s[1].avoid, []); assert.deepEqual(s[2].avoid, []);
});

test('a class of 30 fits a grid and the optimiser meets every rule', () => {
  const s = J.studentsFromText(Array.from({ length: 30 }, (_, i) => '학생' + (i + 1)).join('\n'));
  [0, 5, 11, 17, 23].forEach(i => { s[i].front = true; });
  [2, 9].forEach(i => { s[i].aisle = true; });
  J.setPair(s, 's4', 's20', 'buddy'); J.setPair(s, 's7', 's8', 'avoid'); J.setPair(s, 's13', 's14', 'avoid');
  const g = J.fitGrid(30, 6);
  assert.ok(g.rows * g.cols >= 30 && g.cols <= 8, JSON.stringify(g));
  const start = J.placeStudents(g.rows, g.cols, s);
  const rand = J.cost(J.shuffleLayout(start, 7)).total;
  const opt = J.optimise(start, s, { iterations: 6000, seed: 1 }).cost;
  assert.ok(opt === 0, 'satisfiable class should reach 0, got ' + opt + ' vs random ' + rand);
});

test('English violation text', () => {
  const v = J.violations(J.placeStudents(2, 2, [{ id: 'z', name: 'Z' }, { id: 'y', name: 'Y' }, { id: 'a', name: 'Ann', front: true, avoid: [] }]), null, 'en');
  assert.equal(v[0].text, 'Ann — needs the front (now row 2)');
});

console.log('\n' + n + ' tests passed');
