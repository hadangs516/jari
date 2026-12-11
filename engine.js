/* 자리이음 (Jari) — a classroom seating optimiser you can argue with.
 *
 * Students bring constraints (needs the front, sits near a buddy, must not sit next to
 * someone, needs an aisle seat). The optimiser searches layouts with simulated annealing
 * and reports every rule it could not satisfy, so the teacher sees the trade-off instead
 * of a black box.
 *
 * Pure functions; used by the page and the tests.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Jari = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DEFAULT_RULES = {
    frontRows: 1,          // rows counted as "the front"
    frontWeight: 10,       // per student who needs the front and is not in it
    avoidWeight: 12,       // per pair sitting next to each other who must not
    buddyWeight: 4,        // per unit of distance beyond 1 for a buddy pair
    aisleWeight: 3         // per student needing an aisle who is not on one
  };

  /** Small deterministic PRNG so the same roster yields the same plan. */
  function rng(seed) {
    var s = seed >>> 0 || 1;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  function seatCount(rows, cols) { return rows * cols; }

  function makeSeats(rows, cols) {
    var seats = [];
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        seats.push({ row: r, col: c, aisle: (c === 0 || c === cols - 1) });
      }
    }
    return seats;
  }

  function manhattan(a, b) { return Math.abs(a.row - b.row) + Math.abs(a.col - b.col); }

  /** Total penalty of one layout. Lower is better; 0 means every rule is met. */
  function cost(layout, rules) {
    var R = Object.assign({}, DEFAULT_RULES, rules || {});
    var byId = {};
    layout.forEach(function (s) { if (s.student) byId[s.student.id] = { student: s.student, seat: s }; });
    var total = 0;
    var detail = [];

    layout.forEach(function (s) {
      var st = s.student;
      if (!st) return;
      if (st.front && s.row >= R.frontRows) {
        total += R.frontWeight; detail.push({ type: 'front', student: st.id, cost: R.frontWeight });
      }
      if (st.aisle && !s.aisle) {
        total += R.aisleWeight; detail.push({ type: 'aisle', student: st.id, cost: R.aisleWeight });
      }
      if (st.avoid) {
        st.avoid.forEach(function (other) {
          var o = byId[other];
          if (!o) return;
          var d = manhattan(s, o.seat);
          if (d <= 1) { total += R.avoidWeight; detail.push({ type: 'avoid', student: st.id, other: other, cost: R.avoidWeight }); }
        });
      }
      if (st.buddy) {
        var b = byId[st.buddy];
        if (b) {
          var dist = manhattan(s, b.seat);
          var pen = Math.max(0, dist - 1) * R.buddyWeight;
          if (pen) { total += pen; detail.push({ type: 'buddy', student: st.id, other: st.buddy, cost: pen }); }
        }
      }
    });
    // Buddy pairs are counted from both sides; halve that part so one pair costs once.
    var buddyCost = detail.filter(function (d) { return d.type === 'buddy'; }).reduce(function (a, d) { return a + d.cost; }, 0);
    total -= buddyCost / 2;
    return { total: Math.round(total * 100) / 100, detail: detail };
  }

  function emptyLayout(rows, cols) { return makeSeats(rows, cols).map(function (s) { return { row: s.row, col: s.col, aisle: s.aisle, student: null, locked: false }; }); }

  function placeStudents(rows, cols, students) {
    var layout = emptyLayout(rows, cols);
    if (students.length > layout.length) throw new Error('학생 수가 자리보다 많습니다');
    students.forEach(function (st, i) {
      layout[i].student = st;
    });
    return layout;
  }

  function cloneLayout(layout) {
    return layout.map(function (s) { return Object.assign({}, s); });
  }

  /** Simulated annealing over swaps of two unlocked seats. */
  function optimise(layout, students, opts) {
    var o = opts || {};
    var rules = Object.assign({}, DEFAULT_RULES, o.rules || {});
    var iterations = o.iterations || 6000;
    var seed = o.seed === undefined ? 20100516 : o.seed;
    var rand = rng(seed);

    var cur = cloneLayout(layout);
    var curCost = cost(cur, rules).total;
    var best = cloneLayout(cur);
    var bestCost = curCost;
    var history = [curCost];

    var movable = [];
    cur.forEach(function (s, i) { if (!s.locked) movable.push(i); });
    if (movable.length < 2) return { layout: best, cost: bestCost, history: history, iterations: 0 };

    var t0 = Math.max(1, curCost / 3);
    for (var it = 0; it < iterations; it++) {
      var temp = t0 * (1 - it / iterations) + 0.05;
      var a = movable[Math.floor(rand() * movable.length)];
      var b = movable[Math.floor(rand() * movable.length)];
      if (a === b) continue;
      var sa = cur[a].student, sb = cur[b].student;
      cur[a].student = sb; cur[b].student = sa;
      var c = cost(cur, rules).total;
      if (c <= curCost || rand() < Math.exp((curCost - c) / temp)) {
        curCost = c;
        if (c < bestCost) { bestCost = c; best = cloneLayout(cur); }
      } else {
        cur[a].student = sa; cur[b].student = sb;
      }
      if (it % 500 === 0) history.push(Math.round(curCost * 100) / 100);
    }
    return { layout: best, cost: bestCost, history: history, iterations: iterations };
  }

  /** Swap two seats by index, keeping locks. */
  function swap(layout, i, j) {
    if (layout[i].locked || layout[j].locked) return { ok: false, reason: '잠긴 자리는 바꿀 수 없습니다' };
    var t = layout[i].student;
    layout[i].student = layout[j].student;
    layout[j].student = t;
    return { ok: true };
  }

  function violations(layout, rules) {
    var R = Object.assign({}, DEFAULT_RULES, rules || {});
    var res = [];
    var byId = {};
    layout.forEach(function (s) { if (s.student) byId[s.student.id] = s; });
    layout.forEach(function (s) {
      var st = s.student;
      if (!st) return;
      if (st.front && s.row >= R.frontRows) res.push({ student: st, kind: 'front', text: st.name + ' — 앞자리 필요(현재 ' + (s.row + 1) + '행)' });
      if (st.aisle && !s.aisle) res.push({ student: st, kind: 'aisle', text: st.name + ' — 통로 자리 필요' });
      (st.avoid || []).forEach(function (o) {
        var t = byId[o];
        if (t && manhattan(s, t) <= 1) res.push({ student: st, kind: 'avoid', text: st.name + ' ↔ ' + t.student.name + ' — 떨어뜨려야 함' });
      });
      if (st.buddy) {
        var b = byId[st.buddy];
        if (b && manhattan(s, b) > 1) res.push({ student: st, kind: 'buddy', text: st.name + ' ↔ ' + b.student.name + ' — 붙여야 함(' + manhattan(s, b) + '칸)' });
      }
    });
    return res;
  }

  /** Random layout, used as the baseline the optimiser has to beat. */
  function shuffleLayout(layout, seed) {
    var rand = rng(seed === undefined ? 7 : seed);
    var out = cloneLayout(layout);
    var idx = [];
    out.forEach(function (s, i) { if (!s.locked) idx.push(i); });
    for (var i = idx.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = out[idx[i]].student;
      out[idx[i]].student = out[idx[j]].student;
      out[idx[j]].student = t;
    }
    return out;
  }

  var SAMPLE_STUDENTS = [
    { id: 's1', name: '가온', front: true, aisle: false, buddy: null, avoid: [] },
    { id: 's2', name: '나래', front: false, aisle: true, buddy: 's3', avoid: [] },
    { id: 's3', name: '다온', front: false, aisle: false, buddy: 's2', avoid: [] },
    { id: 's4', name: '라온', front: true, aisle: true, buddy: null, avoid: [] },
    { id: 's5', name: '마루', front: false, aisle: false, buddy: null, avoid: ['s6'] },
    { id: 's6', name: '바다', front: false, aisle: false, buddy: null, avoid: ['s5'] },
    { id: 's7', name: '사랑', front: true, aisle: false, buddy: null, avoid: [] },
    { id: 's8', name: '아린', front: false, aisle: true, buddy: null, avoid: [] },
    { id: 's9', name: '자람', front: true, aisle: false, buddy: null, avoid: [] },
    { id: 's10', name: '차오름', front: true, aisle: false, buddy: null, avoid: [] },
    { id: 's11', name: '카람', front: false, aisle: false, buddy: null, avoid: [] },
    { id: 's12', name: '타래', front: false, aisle: false, buddy: null, avoid: [] }
  ];

  return {
    DEFAULT_RULES: DEFAULT_RULES,
    SAMPLE_STUDENTS: SAMPLE_STUDENTS,
    seatCount: seatCount,
    makeSeats: makeSeats,
    emptyLayout: emptyLayout,
    placeStudents: placeStudents,
    cloneLayout: cloneLayout,
    cost: cost,
    optimise: optimise,
    swap: swap,
    violations: violations,
    shuffleLayout: shuffleLayout,
    manhattan: manhattan
  };
});
