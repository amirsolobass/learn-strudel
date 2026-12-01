# Authoring a Strudel course lesson

You write ONE file per lesson: `lessons/NN-slug.html` (NN and slug from `course.json`).
Do not edit `course.json`, `gen.mjs`, `shared/*`, or another module's lessons. If you need a
change there, say so in your final report.

## File format

The file starts with a meta comment, then the lesson body (sections only; the page shell,
sidebar, header, objectives, and prev/next footer are generated).

```html
<!--lesson
{
  "lede": "One or two STE sentences. Plain text or inline <code>.",
  "objectives": ["Write ... (one skill per item, imperative verb)", "..."],
  "builds_on": [3, 4],
  "recall": "STE paragraph (60–110 words) for the library graph hover. The reader must be able to recall the idea cold from it."
}
-->
<section id="kebab-id">
  <span class="eyebrow">1 · Short label</span>
  <h2>Heading that states the idea</h2>
  ...
</section>
```

## Placeholders (expanded by gen.mjs)

| Placeholder | Renders |
|---|---|
| `<x-play name="id" label="shown label" strip="2">CODE</x-play>` | Editable, playable example. `strip="N"` adds a parser-drawn diagram for N cycles (only for single-expression code, no `$:`). Add `banks="1"` when the code uses `.bank(...)`. |
| `<x-strip cycles="2">CODE</x-strip>` | Static timing diagram of one pattern expression. Wrap in `<div class="diagram scroll">`. |
| `<x-scope fn="s" cycles="2">bd [~ sd]</x-scope>` | Live pattern scope. `fn` = s / note / n. Optional `scale="C3:minor"` (with fn="n"). |
| `<x-quiz answer="1" fb="Why." cycles="2"><q>CODE</q><o>CODE A</o><o>CODE B</o><o>CODE C</o></x-quiz>` | "Which diagram matches" quiz. Options must draw visibly DIFFERENT diagrams (labels show note or sound name only; pan shows L·/R·). |
| `<x-mcq answer="0" fb="Why the right answer is right."><q>Question HTML</q><o why="Why wrong">Answer HTML</o>…</x-mcq>` | Text multiple choice, 2–4 options. |
| `<x-scale>n("0 1 2 3").scale("C3:minor")</x-scale>` | Degree → note map. |
| `<x-vlane cycles="4" key="cutoff" min="200" max="3000" unit="Hz">CODE</x-vlane>` | Bar chart of one control's value per event. Value keys: lpf → `cutoff`, gain → `gain`, pan → `pan`, speed → `speed`. |

Inside placeholders write code raw (`<`, `>`, `=>` are fine). Elsewhere escape `<` as `&lt;`.

Reusable HTML (classes in shared/style.css): `.col` (reading width), `.stack`, `.pair` (two
columns that stack on phones) with `.panel`, `.verdict.bad` / `.verdict.ok` (wrong/right labels;
copy the inline SVG icons from an existing lesson, e.g. lesson 07), `.tablebox > table`, `.cheat` table, `.rule`
(one-line rule of thumb), `.warn` (gotcha box with the triangle SVG from an existing lesson), `.ops` /
`.op` rows (sym | what | diagram), `.diagram`, `.flow`, `details.sol` (hidden solution),
`.recall` (explain-back box), `.muted`, `ol.steps`. Mark concept links with
`<a data-topic="slug">` (no href); use slugs from course.json `links` or lesson slugs such as
`strudel-05-stacks-polymeter-euclid`.

## Required lesson shape

1. 3–6 concept sections. Each concept: a visual (strip, scope, table, flow) that carries the
   idea, a short STE caption that says what is easy to miss, and at least one `<x-play>`.
2. At least one wrong-vs-right `.pair` where a tempting mistake exists, with the real consequence.
3. A complete, realistic example near the end (a short groove that uses the lesson's ideas).
4. Practice section `id="practice"`: 2+ `x-quiz` or `x-mcq`, 2+ write-it tasks (an `x-play` with a
   starter that PARSES and plays, plus `details.sol` with a solution `x-play`).
5. A `.recall` box with 2–3 explain-back questions ("Send your answers in the chat.").
6. A cheat table (`.cheat`) summarizing every function/operator the lesson taught.

Depth: go clearly beyond an introduction. Teach edge cases, argument forms (numbers, mini-notation
strings, patterns), and how the feature combines with earlier lessons. 25–45 KB of source per
lesson is a normal size.

## Language: ASD-STE100 (mandatory for all prose)

One idea per sentence. Short sentences. Active voice; imperative for instructions. Present or
simple past. No "should/would/might"; use "can" or "must". No contractions. No idioms. One term
per concept: cycle, event, pattern, mini-notation, control (s, note, lpf…), transformation (fast,
rev…), signal (sine, rand…), block ($:). No "-ing" nouns where avoidable.

## Facts already verified (Strudel 1.2.6 core, @strudel/web 1.3.0)

- Default tempo 0.5 cps = setcpm(120/4). `setcpm`, `setcps`, `samples`, `all`, `hush` are editor functions.
- Arithmetic on a control pattern fails silently with a console warning:
  `n("0 2").add("<0 7>")` does nothing. Correct: `n("0 2".add("<0 7>"))` or `.add(n(7))`.
- `.swingBy(1/3, 4)` has no audible effect on "bd sd"; demo it on `hh*8`.
- Mini-notation verified: `{a b c, d e}` polymeter (steps of the first part), `{a b c}%4`, `a|b|c`
  (random per cycle), `.` group separator, `_` elongation, `@1.5`, `bd!` bare replicate,
  `(3,8,2)` rotation, `(<3 5>,8)` patterned Euclid, `?0.2`, `<a b>*2`, `<a b c>/2`, `bd*1.5`, `0 .. 3`, `bd:3`.
- Functions verified to exist: fast slow hurry early late nudge rev palindrome iter iterBack ply
  linger zoom compress swingBy swing inside outside firstOf lastOf every when chunk chunkBack
  someCyclesBy sometimesBy sometimes often rarely almostNever almostAlways degradeBy undegradeBy
  jux juxBy off superimpose layer struct mask euclid euclidRot euclidLegato invert segment range
  rangex add sub mul div set keep chop slice splice striate loopAt fit speed begin end cut clip
  legato loop shuffle scramble transpose scale scaleTranspose voicing arp arpWith pick inhabit
  squeeze velocity postgain lpf hpf bpf lpq hpq bpq lpenv lpattack lpdecay lpsustain lprelease
  attack decay sustain release adsr delay delaytime delayfeedback room roomsize shape distort crush
  coarse vowel orbit fm fmh fmenv fmdecay vib vibmod penv pattack pdecay unison detune spread
  anchor dict mode ribbon rib press pressBy bank beat seg echo echoWith; globals sine cosine saw
  isaw tri square rand irand perlin choose chooseCycles randcat wchoose wchooseCycles stack cat
  seq arrange polymeter fastcat slowcat silence run binary pick stepcat chord.
- NOT available on this site (strudel.cc only): pianoroll, punchcard, scope visuals, midi, osc.
  Mention them as strudel.cc features with an "Open in Strudel" note; do not put them in a player.
- `chord("<Cm7 Fm7>").voicing()` works; `n("0 1 2").chord("Cm7").voicing()` gives MIDI numbers.
- Sounds on this site: the bundled kit has bd brk cb cp cr hh ht lt misc mt oh rd rim sd sh tb
  (hh has 5 variants: hh:0–hh:4; brk is one amen break). Synths: triangle square sawtooth sine
  supersaw pulse sbd white pink brown crackle. `.bank("RolandTR909")` needs online banks: mark
  those players with banks="1". Do not use other sample names (piano, gm_*, etc.).

## Verify before you report

```
node gen.mjs --check NN     # every player evaluates; fix every ERROR, WARN, UNKNOWN SOUND
node gen.mjs --only NN      # builds; fix any expand error
```
Only intentional-error examples (wrong side of a wrong/right pair) may stay in the check output;
list them in your report. Diagram quizzes: confirm the options render different strips.

## Facts found during authoring

- A `.` sequence cannot sit directly beside a top-level comma: `"bd . bd, rim*5"` is a parse
  error. Wrap it: `"[bd sd . hh hh hh], cp"`. (Lesson 02 teaches this.)
- A block label longer than one character that starts with `S` SOLOS that block (`S$:`, `Sdrums:`,
  and also `Synth:`!). Never name a block with a capital S unless you mean solo. (core/repl.mjs)
- Default `.delay` time follows the tempo (delaysync = 3/16 cycle). Only an explicit
  `.delaytime(seconds)` stays fixed when the tempo changes.
- `linger` with a negative value throws in 1.2.6. Workaround: `.rev().linger(x).rev()`.
- In a string, `"1/8"` is mini-notation ("1, slowed by 8"), so `off("1/8", f)` gives offset 0.
  Pass fractions as numbers (`1/8`) or decimal strings (`"0.125"`).
- Method forms `mini("<a b>").pick({...})` / `.inhabit({...})` return silence; use the function
  forms `pick(obj, names)` and `inhabit(obj, names)`.
- `nudge` is a control in seconds; it does not move events in the diagram.
- `every(n, f)` equals `firstOf(n, f)`.
- `.add(note(12))` after `.scale()` gives inconsistent values; add degrees with n() before .scale().
- `.hpf` values appear under the key `hcutoff` (for x-vlane).
- `arrange` restarts each section's own cycle count; `pick` uses the global cycle number.
- Multi-line object literals in players are fine now (the checker tracks bracket depth).
- Arithmetic after `.scale` (`n(...).scale(...).add(n(7))`) does nothing, with no warning.
- The variants .in/.out/.mix/.squeeze exist on arithmetic, set, keep — not on controls (`.s.out` errors).
- `struct("true false")` treats "false" as on. Use 1/0 or x/~.
- `rand` depends on time only: 0 at time 0, and two reads at the same time are equal
  (`pan(rand).gain(rand)` correlate; `rand.late(.5)` decorrelates). `sine` starts at 0.5.
- RESOLVED (QA, browser): after `.scale()`, `.add(note(12))` WORKS and turns names into MIDI
  numbers (C3 → 60); `.transpose(12)` works and keeps names; `.add(n(7))` silently does nothing.
- On a waveform synth, `n` without `.scale` sets the number of partials, not the pitch.
- Two blocks with the same name: the second replaces the first.
- A `~` inside a control pattern DROPS those events: `.vowel("<~ ~ ~ o>")` silences cycles 0–2.
  Never use a rest to switch an effect off; use a neutral value.
- `room(".8:4")` stores the second value under `size`; use `.roomsize()` explicitly.
- `fanchor` has no core default (superdough: 0, or 0.5 with version defaults 1.0). Set it
  explicitly when a filter-envelope range matters.
- Envelope defaults: nothing set → a .001 d .05 s .6 r .01; only decay set → sustain ≈ 0;
  only attack set → sustain 1.
- `(k,n,r)` moves hits r steps LATER: `(3,8,2)` gives steps 0, 2, 5.
- `?<0 .5>` does not parse; use `.degradeBy("<…>")`.
- `|` binds more loosely than a space: `bd sd|hh cp` chooses between two whole sequences.
- `degradeBy(0)` still dropped the event at time 0 in a test; avoid examples that depend on 0.
- The `polymeter()` function aligns parts differently from `{ }`; the course teaches `{ }` only.
- `gain` uses a linear curve in this engine; velocity multiplies gain.
- `fmenv` only selects the curve (exp|lin); the FM envelope is active only when fmattack, fmdecay,
  fmsustain, or fmrelease is set.
- On `supersaw`, a bare `n` becomes the detune amount. Oscillator with no note plays C2 (MIDI 36);
  `sbd` defaults to MIDI 29 (F1).
- An existing `speed` replaces the speed that `splice` computes (fit/speed before splice cancels it).
- In Node, --check computes splice/fit/loopAt speeds at 1 cps, so absolute speeds in diagrams differ
  from the browser; relative heights are correct.
