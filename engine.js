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

    var seenPair = {};
    // A pair rule (avoid, buddy) is one rule even when both students list it, so count it once.
    function firstTime(kind, a, b) {
      var k = kind + ':' + (a < b ? a + '|' + b : b + '|' + a);
      if (seenPair[k]) return false;
      seenPair[k] = true;
      return true;
    }

    layout.forEach(function (s) {
      var st = s.student;
      if (!st) return;
      if (st.front && s.row >= R.frontRows) {
        total += R.frontWeight; detail.push({ type: 'front', student: st.id, cost: R.frontWeight });
      }
      if (st.aisle && !s.aisle) {
        total += R.aisleWeight; detail.push({ type: 'aisle', student: st.id, cost: R.aisleWeight });
      }
      (st.avoid || []).forEach(function (other) {
        var o = byId[other];
        if (!o || !firstTime('avoid', st.id, other)) return;
        if (manhattan(s, o.seat) <= 1) { total += R.avoidWeight; detail.push({ type: 'avoid', student: st.id, other: other, cost: R.avoidWeight }); }
      });
      if (st.buddy) {
        var b = byId[st.buddy];
        if (b && firstTime('buddy', st.id, st.buddy)) {
          var pen = Math.max(0, manhattan(s, b.seat) - 1) * R.buddyWeight;
          if (pen) { total += pen; detail.push({ type: 'buddy', student: st.id, other: st.buddy, cost: pen }); }
        }
      }
    });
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

  var TEXT = {
    ko: {
      front: function (n, row) { return n + ' — 앞자리 필요(현재 ' + row + '행)'; },
      aisle: function (n) { return n + ' — 통로 쪽 자리 필요'; },
      avoid: function (a, b) { return a + ' ↔ ' + b + ' — 떨어뜨려야 함'; },
      buddy: function (a, b, d) { return a + ' ↔ ' + b + ' — 붙여야 함(' + d + '칸)'; }
    },
    en: {
      front: function (n, row) { return n + ' — needs the front (now row ' + row + ')'; },
      aisle: function (n) { return n + ' — needs an aisle seat'; },
      avoid: function (a, b) { return a + ' ↔ ' + b + ' — must be apart'; },
      buddy: function (a, b, d) { return a + ' ↔ ' + b + ' — should sit together (' + d + ' seats apart)'; }
    }
  };

  /** Every rule the layout breaks, in plain words, each pair listed once. */
  function violations(layout, rules, lang) {
    var R = Object.assign({}, DEFAULT_RULES, rules || {});
    var T = TEXT[lang] || TEXT.ko;
    var res = [];
    var byId = {};
    var seenPair = {};
    function firstTime(kind, a, b) {
      var k = kind + ':' + (a < b ? a + '|' + b : b + '|' + a);
      if (seenPair[k]) return false;
      seenPair[k] = true;
      return true;
    }
    layout.forEach(function (s) { if (s.student) byId[s.student.id] = s; });
    layout.forEach(function (s) {
      var st = s.student;
      if (!st) return;
      if (st.front && s.row >= R.frontRows) res.push({ student: st, kind: 'front', text: T.front(st.name, s.row + 1) });
      if (st.aisle && !s.aisle) res.push({ student: st, kind: 'aisle', text: T.aisle(st.name) });
      (st.avoid || []).forEach(function (o) {
        var t = byId[o];
        if (t && firstTime('avoid', st.id, o) && manhattan(s, t) <= 1) res.push({ student: st, other: t.student, kind: 'avoid', text: T.avoid(st.name, t.student.name) });
      });
      if (st.buddy) {
        var b = byId[st.buddy];
        if (b && firstTime('buddy', st.id, st.buddy) && manhattan(s, b) > 1) res.push({ student: st, other: b.student, kind: 'buddy', text: T.buddy(st.name, b.student.name, manhattan(s, b)) });
      }
    });
    return res;
  }

  /** A roster from a pasted list of names (one per line, or separated by commas or tabs). */
  function studentsFromText(text, max) {
    var limit = max || 48;
    var seen = {};
    var out = [];
    String(text || '').split(/[\n,\t]+/).forEach(function (raw) {
      var name = raw.replace(/^\s*\d+[.)]?\s*/, '').trim().slice(0, 12);
      if (!name || seen[name] || out.length >= limit) return;
      seen[name] = true;
      out.push({ id: 's' + (out.length + 1), name: name, front: false, aisle: false, buddy: null, avoid: [] });
    });
    return out;
  }

  /** Set or clear a two-way rule so both students always agree. kind: 'buddy' or 'avoid'. */
  function setPair(students, aId, bId, kind) {
    var byId = {};
    students.forEach(function (s) { byId[s.id] = s; });
    var a = byId[aId];
    if (!a) return students;
    if (kind === 'buddy') {
      if (a.buddy && byId[a.buddy] && byId[a.buddy].buddy === aId) byId[a.buddy].buddy = null;
      a.buddy = bId || null;
      var b = byId[bId];
      if (b) {
        if (b.buddy && byId[b.buddy] && b.buddy !== aId) byId[b.buddy].buddy = null;
        b.buddy = aId;
      }
    } else {
      (a.avoid || []).forEach(function (o) {
        if (byId[o]) byId[o].avoid = (byId[o].avoid || []).filter(function (x) { return x !== aId; });
      });
      a.avoid = bId ? [bId] : [];
      if (byId[bId] && byId[bId].avoid.indexOf(aId) < 0) byId[bId].avoid.push(aId);
    }
    return students;
  }

  /** Rows × columns that fit n students, keeping the room close to its current width. */
  function fitGrid(n, cols) {
    var c = Math.max(2, Math.min(8, cols || 6));
    var r = Math.max(2, Math.ceil(n / c));
    while (r > 8) { c = Math.min(8, c + 1); r = Math.ceil(n / c); }
    return { rows: r, cols: c };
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
    manhattan: manhattan,
    studentsFromText: studentsFromText,
    setPair: setPair,
    fitGrid: fitGrid
  };
});
