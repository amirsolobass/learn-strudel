# Learn Strudel

A free, hands-on course in [Strudel](https://strudel.cc), the live-coding music language from the TidalCycles family. You learn by playing: every example on every page is an editor you can run, change, and hear.

**Take the course: [amirsolobass.github.io/learn-strudel](https://amirsolobass.github.io/learn-strudel/)**

No account and no install. It runs in the browser, and your progress stays in your browser.

---

## What is in it

- **22 lessons in 10 modules.** Each one takes a single idea and goes deep: edge cases, argument forms, and how it combines with what came before.
- **Playable examples everywhere.** Edit the code, press <kbd>Ctrl</kbd>+<kbd>Enter</kbd>, and the sound changes on the beat. Every example also has an *Open in Strudel* button that takes your edited code to strudel.cc.
- **Timing diagrams drawn by Strudel's own parser.** The colored blocks show exactly which events a pattern makes, cycle by cycle. They are not hand-drawn approximations.
- **Practice on every page.** Diagram quizzes ("which diagram does this code make?"), coding tasks with hidden solutions, and explain-back questions.
- **Practice**: a free editor with starter snippets, live pattern scopes, and a one-page reference.
- **Training Grounds**: random exercises that grade themselves. The checker compares the events your code makes with the target's, so any correct answer passes, not just one spelling of it. It has five exercise types, an ear mode, hints, and difficulty that follows the lessons you finished.
- **Real drums**: a public-domain drum kit ships with the site, so nothing depends on outside sample servers.

## Course outline

| Module | Lessons |
|---|---|
| 1. Time | Cycles and Tempo · Subdivision and Polyrhythm |
| 2. Mini-notation | Steps, Rests, and Groups · Speed and Alternation · Stacks, Polymeter, and Euclid · Randomness in Mini-notation |
| 3. Code | How Strudel Reads Your Code · Layers and Blocks |
| 4. Sound sources | Samples and Banks · Slicing Breakbeats · Synth Voices |
| 5. Pitch and harmony | Notes and Scales · Chords and Voicings · Melodic Devices |
| 6. Synthesis and effects | Filters and Envelopes · Effects and Mixing |
| 7. Modulation | Structure and Arithmetic · Signals and Chance |
| 8. Transformations | Time Transformations · Conditional and Stereo Transformations |
| 9. Composition | Song Form |
| 10. Performance | Live Performance |

New to Strudel? Start with the one-page primer, [Strudel Fundamentals](https://amirsolobass.github.io/learn-strudel/strudel-fundamentals.html), then take the lessons in order. Each lesson lists the lessons it builds on.

**Who it is for:** musicians who know rhythm and synthesis (filters, envelopes, LFOs) and can read a little JavaScript. You do not need to know TidalCycles.

## How the lessons are written

- **Plain, exact English.** Lesson prose follows [ASD-STE100 Simplified Technical English](https://www.asd-ste100.org/): short sentences, one idea per sentence, one term per concept. Strudel already has enough new vocabulary.
- **Verified, not remembered.** Every claim about Strudel's behavior was tested against Strudel 1.2.6/1.3.0 before it went into a lesson. The full list of surprising facts and silent traps found along the way is in [`AUTHORING.md`](sources/strudel-course/AUTHORING.md). It is a useful read on its own: for example, why `n("0 2").add("<0 7>")` silently does nothing, and why a block named `Synth:` mutes every other block.
- **Checked as a whole.** A review pass made sure that no lesson uses an idea before the lesson that teaches it, and that terms mean the same thing in every lesson.

## Run it locally

The built site is plain static files in [`docs/`](docs/). Serve that folder with any static server:

```sh
cd docs
python3 -m http.server 8000
# open http://localhost:8000
```

Open it over HTTP, not as a `file://` page. Browsers block the audio worklets and the sample loading on `file://`.

## Build it yourself

The lessons are HTML fragments with a few custom tags (`<x-play>`, `<x-strip>`, `<x-quiz>`, …). A Node generator turns them into the site. It also uses Strudel's own parser to compute every diagram at build time.

```sh
cd sources/strudel-course
npm install                      # Strudel core, mini, tonal (build time only)
node gen.mjs --check             # evaluate every example; report errors, warnings, unknown sounds
node gen.mjs --site ../../docs   # build the public site
```

`--check` should report only the deliberate errors: the "wrong way" examples that some lessons show on purpose (5 errors in lesson 7, 3 warnings in lessons 12, 13, and 17).

| Path | What it is |
|---|---|
| `sources/strudel-course/course.json` | modules, lessons, and their order |
| `sources/strudel-course/lessons/` | one HTML fragment per lesson |
| `sources/strudel-course/extras/` | the Practice and Training Grounds pages |
| `sources/strudel-course/shared/` | the player, the Training Grounds engine, the diagram renderer, styles, and the extracted Strudel worklets |
| `sources/strudel-course/AUTHORING.md` | the lesson format, the style rules, and every verified Strudel fact |
| `sources/strudel-course/tools/` | worklet extraction and a headless-Chrome test for strict Content Security Policies |
| `assets/uzu-drumkit/` | the bundled drum samples |
| `docs/` | the built site, served by GitHub Pages |

### A note on audio worklets

Strudel loads some of its sounds and effects (`supersaw`, `pulse`, `distort`, `crush`, `coarse`) as AudioWorklets from `data:` URLs. Hosts with a strict Content Security Policy block those, and the sounds go silent with no error. The pages include a small shim that retries each worklet as a same-origin file, and then as a `blob:` URL. `tools/csp-test.mjs` reproduces such a policy in headless Chrome and checks that the worklets load. On GitHub Pages none of this is needed, but it lets the course run inside stricter hosts too.

## Licenses

- **Code** (generator, player, Training Grounds, tools): [GNU AGPL-3.0-or-later](LICENSE), the same license as Strudel, whose worklet code the site includes.
- **Lesson content** (lesson text, quizzes, diagrams, exercises): [CC BY-SA 4.0](LICENSE-CONTENT).
- **Drum samples**: the [Unlicense](assets/uzu-drumkit/LICENSE) (public domain), from [tidalcycles/uzu-drumkit](https://github.com/tidalcycles/uzu-drumkit).

Third-party details are in [`NOTICE.md`](NOTICE.md).

## Credits

Built on [Strudel](https://strudel.cc) by Felix Roos, Alex McLean, and the Strudel contributors, and on the ideas of [TidalCycles](https://tidalcycles.org). Drum kit by the TidalCycles community. This course is an independent learning project, not affiliated with the Strudel or TidalCycles projects.

Found a mistake or a silent example? [Open an issue](https://github.com/amirsolobass/learn-strudel/issues).
