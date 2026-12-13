// self-spiral.test.mjs — pins every edge of the reflection gate so a flipped operator dies. node --test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  words, nextLine, overlap, novelty, verdictOf, fold,
  MINWORD, CARRY_MIN, NOV_MIN, CONT_MIN, STALL_NOV, MIN_CYCLES,
} from './self-spiral.mjs';

test('constants are the agreed thresholds', () => {
  assert.equal(MINWORD, 4);
  assert.equal(CARRY_MIN, 0.3);
  assert.equal(NOV_MIN, 0.15);
  assert.equal(CONT_MIN, 0.1);
  assert.equal(STALL_NOV, 0.05);
  assert.equal(MIN_CYCLES, 4);
});

test('words: length floor, stop-list, dedup, totality', () => {
  // 4-letter word kept, 3-letter dropped (pins >= MINWORD)
  const w = words('word cat zzz');
  assert.ok(w.has('word'));
  assert.ok(!w.has('cat'));
  // stop-word dropped even though long enough
  assert.ok(!words('today alpha').has('today'));
  assert.ok(words('today alpha').has('alpha'));
  // dedup → a set
  assert.equal(words('alpha alpha alpha').size, 1);
  // boundary: exactly MINWORD letters is kept
  assert.ok(words('abcd').has('abcd'));
  assert.ok(!words('abc').has('abc'));
  // totality: junk gives an empty set, never a throw
  assert.equal(words(null).size, 0);
  assert.equal(words(42).size, 0);
  assert.equal(words(undefined).size, 0);
});

test('nextLine: takes the LAST directive, up to end of line', () => {
  assert.equal(nextLine('blah\nNext time: build the gate\nmore'), 'build the gate');
  // last occurrence wins (pins lastIndexOf, not indexOf)
  assert.equal(nextLine('Next time: alpha\nNext time: bravo'), 'bravo');
  // case-insensitive match, original case returned
  assert.equal(nextLine('NEXT TIME: Ship It'), 'Ship It');
  // no newline after the marker → to end of string
  assert.equal(nextLine('x Next time: do it'), 'do it');
  // none present / junk → ''
  assert.equal(nextLine('no directive here'), '');
  assert.equal(nextLine(null), '');
  // the marker at the very end of a line (directive on the NEXT line) → '' (nothing on THIS line; pins end < 0)
  assert.equal(nextLine('Next time:\nbuild the gate'), '');
});

test('overlap: share of a found in b, in [0,1]', () => {
  assert.equal(overlap(new Set(['a', 'b']), new Set(['b', 'c'])), 0.5);
  assert.equal(overlap(new Set(['a']), new Set(['a', 'b'])), 1);
  assert.equal(overlap(new Set(['a', 'b']), new Set(['x'])), 0);
  // empty a → 0 (nothing was asked)
  assert.equal(overlap(new Set(), new Set(['a'])), 0);
  // non-set args → 0, never a throw
  assert.equal(overlap(null, new Set(['a'])), 0);
  assert.equal(overlap(new Set(['a']), null), 0);
});

test('novelty: share of cur unseen in the prior union', () => {
  assert.equal(novelty(new Set(['a', 'b']), new Set(['a'])), 0.5);
  assert.equal(novelty(new Set(['a', 'b']), new Set(['a', 'b'])), 0);
  // nothing seen yet → all new
  assert.equal(novelty(new Set(['a']), null), 1);
  assert.equal(novelty(new Set(['a', 'b', 'c', 'd']), new Set()), 1);
  // empty cur → 0
  assert.equal(novelty(new Set(), new Set(['a'])), 0);
});

test('verdictOf: decision order and every boundary', () => {
  assert.equal(verdictOf({ first: true }), 'seed');
  // drift beats everything else when off-thread
  assert.equal(verdictOf({ carry: 1, novelty: 1, continuity: 0.05 }), 'drift');
  // continuity exactly CONT_MIN is NOT drift (pins <, not <=)
  assert.notEqual(verdictOf({ carry: 0.5, novelty: 0.5, continuity: 0.1 }), 'drift');
  // stall: almost no novelty and no carry
  assert.equal(verdictOf({ carry: 0, novelty: 0, continuity: 0.5 }), 'stall');
  // novelty exactly STALL_NOV is NOT stall (pins <)
  assert.equal(verdictOf({ carry: 0, novelty: 0.05, continuity: 0.5 }), 'orbit');
  // spiral: carried AND deeper, both at the boundary (pins both >=)
  assert.equal(verdictOf({ carry: 0.3, novelty: 0.15, continuity: 0.1 }), 'spiral');
  // just under either boundary → orbit, not spiral
  assert.equal(verdictOf({ carry: 0.29, novelty: 0.5, continuity: 0.5 }), 'orbit');
  assert.equal(verdictOf({ carry: 0.5, novelty: 0.14, continuity: 0.5 }), 'orbit');
  // carry exactly CARRY_MIN with no novelty is NOT stall (pins carry < CARRY_MIN, not <=) → orbit
  assert.equal(verdictOf({ carry: 0.3, novelty: 0, continuity: 0.5 }), 'orbit');
  // junk → treated as all-zero → off-thread → drift, never a throw
  assert.equal(verdictOf(null), 'drift');
});

test('fold: empty and sub-threshold', () => {
  const e = fold([]);
  assert.equal(e.ok, false);
  assert.equal(e.n, 0);
  // a non-array is also safe
  assert.equal(fold(null).n, 0);
  // junk entries are filtered out entirely
  assert.equal(fold([null, 42, { foo: 1 }]).n, 0);
  // one real note → seed, and a trend verdict is not yet earned
  const one = fold(['alpha bravo charlie delta']);
  assert.equal(one.n, 1);
  assert.equal(one.steps[0].verdict, 'seed');
  assert.equal(one.verdict, 'early');
  assert.equal(one.ok, true);
  // with no transitions at all, there is nothing to deepen (pins carries.length > 0)
  assert.equal(one.deepening, false);
});

test('fold: deepening hinges on spiral being AT LEAST as common as the failures', () => {
  // 4 transitions: orbit, orbit, spiral, spiral → spiral (2) === bad (2), carry rises across the halves.
  const notes = [
    'alpha bravo charlie',
    'alpha bravo delta',
    'alpha bravo echo. Next time: foxtrot golf',
    'foxtrot golf hotel india. Next time: juliet kilo',
    'juliet kilo lima mike november oscar',
  ];
  const r = fold(notes);
  assert.equal(r.counts.spiral, 2);
  assert.equal(r.counts.orbit, 2);
  assert.equal(r.means.carryFirstHalf, 0);
  assert.equal(r.means.carrySecondHalf, 1);
  assert.equal(r.deepening, true);  // spiral (2) >= bad (2); pins >= not >
  assert.equal(r.verdict, 'spiral');
});

test('fold: accepts both strings and { note } objects', () => {
  const r = fold([{ note: 'alpha bravo charlie' }, 'delta echo foxtrot']);
  assert.equal(r.n, 2);
  assert.equal(r.verdict, 'early'); // n < MIN_CYCLES
});

test('fold: a clean spiral — carries its word and deepens every cycle', () => {
  const notes = [
    'alpha bravo charlie. Next time: delta',
    'delta echo foxtrot. Next time: golf',
    'golf hotel india. Next time: juliet',
    'juliet kilo lima. Next time: mike',
    'mike november oscar. Next time: papa',
  ];
  const r = fold(notes);
  assert.equal(r.n, 5);
  assert.equal(r.counts.seed, 1);
  assert.equal(r.counts.spiral, 4);
  assert.equal(r.counts.orbit, 0);
  // every transition honored its prior directive fully
  assert.equal(r.steps[1].carry, 1);
  assert.equal(r.means.carry, 1);
  assert.equal(r.deepening, true);
  assert.equal(r.verdict, 'spiral');
});

test('fold: an orbit — on thread, but no carry and no deepening', () => {
  const notes = [
    'alpha bravo charlie delta',
    'alpha bravo charlie echo',
    'alpha bravo charlie foxtrot',
    'alpha bravo charlie golf',
  ];
  const r = fold(notes);
  assert.equal(r.n, 4);
  assert.equal(r.counts.spiral, 0);
  assert.equal(r.counts.orbit, 3);
  assert.equal(r.steps[1].carry, 0); // no directive was left, so none could be honored
  assert.equal(r.deepening, false);  // spiral (0) is NOT >= bad (3)
  assert.equal(r.verdict, 'orbit');
});

test('fold: declining carry is NOT deepening even when every step spirals', () => {
  // carries run [1, 1, 0.5, 0.5] — second half lower than first, so the trend fails
  const notes = [
    'alpha bravo. Next time: delta echo',
    'delta echo foxtrot golf. Next time: hotel india',
    'hotel india juliet kilo. Next time: lima mike',
    'lima november oscar papa. Next time: quebec romeo',
    'quebec sierra tango uniform victor whiskey',
  ];
  const r = fold(notes);
  assert.equal(r.counts.spiral, 4);
  assert.equal(r.means.carryFirstHalf, 1);
  assert.equal(r.means.carrySecondHalf, 0.5);
  assert.equal(r.deepening, false); // pins secondHalf >= firstHalf
  assert.equal(r.verdict, 'orbit');
});

test('fold: drift — a note that drops the thread', () => {
  const r = fold(['alpha bravo charlie', 'xray yankee zulu wolf']);
  assert.equal(r.steps[1].verdict, 'drift');
  assert.equal(r.counts.drift, 1);
  assert.equal(r.steps[1].continuity, 0);
});

test('fold: stall — a note that barely moves', () => {
  const same = 'alpha bravo charlie delta echo foxtrot golf hotel';
  const r = fold([same, same]);
  assert.equal(r.steps[1].verdict, 'stall');
  assert.equal(r.steps[1].novelty, 0);
  assert.equal(r.counts.stall, 1);
});

test('fold: a note that ignores its own directive scores zero carry', () => {
  const r = fold(['work build gate. Next time: harvest crops', 'wholly unrelated vocabulary appears instead']);
  assert.equal(r.steps[1].carry, 0);
});
