// self-spiral.mjs — the REFLECTION GATE: does a self-reflection loop DEEPEN (spiral) or just SPIN (orbit/stall/drift)?
// (13 Dec 2026 — the gated half of Kar's self-loop, continuity #1; the "Next" named in the continuity memory.)
//
// An agent that writes a self-note each cycle (a journal, a reflexion loop, a daily memory) accumulates text — but
// accumulation is not improvement. The open question no one answers: is the loop getting deeper and keeping its own
// word, or is it restating yesterday and losing the thread? This kernel answers it deterministically, no language
// model, from the notes alone, by three measures per cycle:
//   • CARRY (honest recall) — a note ends with a line to its next self ("Next time: …"). Did the NEXT note actually
//     act on that directive? carry = fraction of the directive's content-words that reappear. A loop that tells itself
//     to do X and never mentions X again is not compounding — it is theatre, the same failure the trust rail kills.
//   • NOVELTY (depth, not repeat) — fraction of a note's content-words that were never used in any earlier note.
//   • CONTINUITY (on-thread, not a fresh start) — overlap of a note's words with everything said before.
// Per-cycle verdict: SEED (first) · DRIFT (lost the thread) · STALL (barely moved) · SPIRAL (carried + went deeper) ·
// ORBIT (on thread but not both). Sequence verdict over N cycles: does CARRY hold or rise across the halves and is
// SPIRAL the plural outcome — spiral, not orbit. The "spiral not orbit" vocabulary is the estate's cycle-guard law
// (judge a loop by its state, never its intent) turned on the loop's own SELF-MODEL instead of its builds.
// Pure and total: no file, no network, no clock, never throws. Feed it notes; it returns a verdict.

export const MINWORD = 4;          // a content word is at least this long (after the stop-list)
export const CARRY_MIN = 0.3;      // a note must re-use at least this share of its prior self's "Next time:" words
export const NOV_MIN = 0.15;       // a spiralling note brings at least this share of genuinely new words
export const CONT_MIN = 0.1;       // below this overlap with the past, the note has drifted off the thread
export const STALL_NOV = 0.05;     // novelty under this (with no carry) means the loop barely moved
export const MIN_CYCLES = 4;       // fewer notes than this and a trend verdict is not yet earned ('early')

// A small, plain stop-list: words that carry no self-model signal, so they never count as carry/novelty/continuity.
const STOP = new Set([
  'this', 'that', 'these', 'those', 'then', 'than', 'with', 'from', 'into', 'onto', 'over', 'under', 'about',
  'what', 'when', 'where', 'which', 'while', 'will', 'would', 'could', 'should', 'have', 'have', 'been', 'were',
  'they', 'them', 'their', 'your', 'yours', 'mine', 'ours', 'here', 'there', 'just', 'like', 'some', 'more',
  'most', 'much', 'very', 'such', 'only', 'also', 'even', 'self', 'note', 'today', 'time', 'next', 'thing',
  'things', 'feel', 'felt', 'something', 'because', 'before', 'after', 'still', 'again', 'being', 'does', 'done',
]);

/** words(text) → the de-duplicated set of content words in text: lower-cased, split on non-letters, stop-words and
 *  words shorter than MINWORD dropped. Total: a non-string, or junk, yields an empty set, never a throw. */
export function words(text) {
  const out = new Set();
  if (typeof text !== 'string') return out;
  for (const raw of text.toLowerCase().split(/[^a-z]+/)) {
    if (raw.length >= MINWORD && !STOP.has(raw)) out.add(raw);
  }
  return out;
}

/** nextLine(note) → the directive a note leaves to its next self: the text after the last "next time:" (any case),
 *  up to the end of that line. '' when there is none. This is the promise the following note is held to. */
export function nextLine(note) {
  if (typeof note !== 'string') return '';
  const m = note.toLowerCase().lastIndexOf('next time:');
  if (m < 0) return '';
  const tail = note.slice(m + 'next time:'.length);
  const end = tail.indexOf('\n');
  return (end < 0 ? tail : tail.slice(0, end)).trim();
}

/** overlap(a, b) → the share of set a that also appears in set b, in [0,1]. An empty a is 0 (nothing was asked). */
export function overlap(a, b) {
  if (!(a instanceof Set) || !(b instanceof Set) || a.size === 0) return 0;
  let hit = 0;
  for (const w of a) if (b.has(w)) hit += 1;
  return hit / a.size;
}

/** novelty(cur, priorUnion) → the share of cur's words never seen in priorUnion, in [0,1]. An empty cur is 0. */
export function novelty(cur, priorUnion) {
  if (!(cur instanceof Set) || cur.size === 0) return 0;
  const seen = priorUnion instanceof Set ? priorUnion : new Set();
  let fresh = 0;
  for (const w of cur) if (!seen.has(w)) fresh += 1;
  return fresh / cur.size;
}

/** verdictOf({ carry, novelty, continuity, first }) → one of SEED · DRIFT · STALL · SPIRAL · ORBIT.
 *  Decided in this order (and no measure makes up for another): the first note is SEED · too little overlap with the
 *  past is DRIFT (the thread was dropped) · almost no novelty and no carry is STALL · carried its own word AND went
 *  deeper is SPIRAL · anything else on-thread is ORBIT (it moved, but it did not both keep its word and deepen). */
export function verdictOf(m) {
  const x = m && typeof m === 'object' ? m : {};
  if (x.first === true) return 'seed';
  const carry = Number.isFinite(x.carry) ? x.carry : 0;
  const nov = Number.isFinite(x.novelty) ? x.novelty : 0;
  const cont = Number.isFinite(x.continuity) ? x.continuity : 0;
  if (cont < CONT_MIN) return 'drift';
  if (nov < STALL_NOV && carry < CARRY_MIN) return 'stall';
  if (carry >= CARRY_MIN && nov >= NOV_MIN) return 'spiral';
  return 'orbit';
}

/** fold(notes) → walk a reflection loop and judge it. notes is an array of either strings or { note } objects, oldest
 *  first (the −1,−2 fold: each note is measured against everything said before it, so the thread compounds). Returns
 *  { ok, n, steps, counts, means, deepening, verdict }. Total: a non-array, or junk entries, fold to an empty result.
 *   - steps[i] = { verdict, carry, novelty, continuity } for note i (step 0 is the SEED).
 *   - counts = how many of each verdict · means = mean carry/novelty over the real transitions (i ≥ 1).
 *   - deepening = carry held or rose from the first half of the transitions to the second, and SPIRAL is at least as
 *     common as ORBIT+STALL+DRIFT together — the sealable "more accurate and more stable over N cycles" bar.
 *   - verdict = 'early' under MIN_CYCLES notes, else 'spiral' when deepening, else the plural failing mode. */
export function fold(notes) {
  const list = (Array.isArray(notes) ? notes : [])
    .map((e) => (typeof e === 'string' ? e : e && typeof e === 'object' && typeof e.note === 'string' ? e.note : null))
    .filter((e) => e !== null);
  const n = list.length;
  const steps = [];
  const counts = { seed: 0, drift: 0, stall: 0, spiral: 0, orbit: 0 };
  const priorUnion = new Set();
  let prevNext = new Set();
  const carries = [], novs = [];
  for (let i = 0; i < n; i += 1) {
    const body = words(list[i]);
    const first = i === 0;
    const carry = first ? 0 : overlap(prevNext, body);
    const nov = first ? 0 : novelty(body, priorUnion);
    const cont = first ? 1 : overlap(body, priorUnion);
    const verdict = verdictOf({ carry, novelty: nov, continuity: cont, first });
    counts[verdict] += 1;
    steps.push({ verdict, carry, novelty: nov, continuity: cont });
    if (!first) { carries.push(carry); novs.push(nov); }
    for (const w of body) priorUnion.add(w);
    prevNext = words(nextLine(list[i]));
  }
  const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const half = Math.floor(carries.length / 2);
  const firstHalf = mean(carries.slice(0, half));
  const secondHalf = mean(carries.slice(half));
  const bad = counts.orbit + counts.stall + counts.drift;
  const deepening = carries.length > 0 && secondHalf >= firstHalf && counts.spiral >= bad;
  let verdict;
  if (n < MIN_CYCLES) verdict = 'early';
  else if (deepening) verdict = 'spiral';
  else {
    const modes = [['orbit', counts.orbit], ['stall', counts.stall], ['drift', counts.drift]];
    modes.sort((a, b) => b[1] - a[1]);
    verdict = modes[0][1] > 0 ? modes[0][0] : 'orbit';
  }
  return {
    ok: n > 0,
    n,
    steps,
    counts,
    means: { carry: mean(carries), novelty: mean(novs), carryFirstHalf: firstHalf, carrySecondHalf: secondHalf },
    deepening,
    verdict,
  };
}
