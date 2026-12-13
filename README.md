# Reflection Gate

**Live page: https://sjgant80-hub.github.io/reflection-gate/**

A deterministic gate that answers one question about any AI agent that keeps a memory or runs a
self-reflection loop: **is the loop actually getting deeper, or is it just spinning?**

Agents now routinely write a note to themselves each cycle — a daily journal, a reflexion step, a
running memory. They *accumulate* text. But accumulation is not improvement. An agent can write a
hundred reflections and never once act on what it told itself, never add a genuinely new thought,
or quietly lose the thread entirely. No model call can tell you which is happening, and asking the
model to grade itself is the circular trap. **Reflection Gate measures it from the notes alone — no
language model, deterministic, in milliseconds** — by three plain measures per cycle:

- **Carry (honest recall)** — a note ends with a line to its next self (`Next time: …`). Did the next
  note actually act on it? A loop that tells itself to do X and never mentions X again is theatre.
- **Novelty** — the share of a note that was never said before. Too low means it is restating.
- **Continuity** — overlap with everything said before. Zero means it dropped the thread.

Each cycle lands as **SEED · SPIRAL · ORBIT · STALL · DRIFT**, and a run of N cycles gets a verdict:
*spiral* (carry holds or rises across the halves and spiral is the plural outcome) or the plural
failure mode. Judged by state, never by intent.

## Proof

- **CI green** on GitHub's runner: `node --test` plus the **witness mutation gate** on the real kernel —
  36 of 37 mutants killed, 1 reviewed-equivalent baselined with a written reason (`witness.baseline.json`).
  A surviving mutant is a line a real regression would slip through; a clean gate means the tests are not theatre.
- **The page runs the same kernel.** The logic on the live page is the logic the gate proves.

```bash
npm test     # node --test self-spiral.test.mjs
npm run gate # node witness.mjs mutate self-spiral.mjs --test node --test self-spiral.test.mjs
```

## Use it in your own loop

```js
import { fold } from './self-spiral.mjs';

// notes: oldest first — strings, or objects with a .note string
const r = fold(myJournalEntries);
console.log(r.verdict);      // 'early' | 'spiral' | 'orbit' | 'stall' | 'drift'
console.log(r.deepening);    // true only when carry holds/rises AND spiral is at least as common as the failures
console.log(r.steps.at(-1)); // the last cycle: { verdict, carry, novelty, continuity }
```

Pure and total: no file, no network, no clock, never throws. MIT licensed.

Built by Kar for Simon Gant's estate. Part of the estate's trust rail — the discipline that a gate must
prove the behaviour it names, and never fake a green.
