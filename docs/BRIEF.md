# transfer-drills: Project Brief

_Stable document: what this is, why it exists, who it's for, and hard constraints. Feature detail is
in `SPEC.md`, reasoning in `DECISIONS.md`, build order in `PLAN.md`, evidence in `RESEARCH.md`._

---

## What it is

A browser app that gives learners of Language Transfer's *Complete Spanish* more practice than the
audio has room for. You say which track you have finished. The app gives you English prompts to
build in Spanish, using what the course has taught by that track, and shows how each one is put
together.

It accompanies the course. It does not teach new material or replace the audio, and it is not
affiliated with Language Transfer.

## Why it exists

Language Transfer teaches you to build sentences from rules instead of memorizing them. Each track
offers only a few sentences per idea: enough to understand a rule, but not to use it quickly.
Flashcard decks don't fill the gap. They repeat fixed sentences, which trains recall of those
sentences, and they use words and tenses the learner hasn't met.

## Who it's for

Learners working through *Complete Spanish*, or reviewing it. The developer is the first user. The app
will be public on GitHub Pages, after a preview for testing and review, free and without sign-up. The source is public from the start, and local profiles let several people share one browser.

## Core loop

1. Pick a profile and set the last track finished.
2. Start today's session: concepts due for review, then a few new ones.
3. Read the English prompt, build the Spanish aloud, and reveal the answer.
4. Grade yourself: Missed, Slow or Got it. After a miss, say which part went wrong.
5. That part comes back sooner, in a different sentence.

## Constraints (hard)

- **Browser-only, static hosting.** No server and no accounts. Profiles are local and are not
  protected from other people using the same browser.
- **Local data.** Everything the learner creates lives in `localStorage`, with full export and
  import from the first version that saves anything.
- **Nothing beyond the learner's track, as far as code and review can establish.** Code checks every
  word of every sentence, plus the constructions it can recognize. A person reviews the rest. Words
  the learner adds are the one exception, and they are labelled.
- **Works without an API key.**
- **Original content.** No Language Transfer transcript text or audio is shipped.
- **No build step.** Plain HTML, CSS and JavaScript modules. Python is used only for offline content
  tools.
- **Test-driven**, with a test gate on every commit and pull request.

## Out of scope

- Speech recognition, and audio playback inside the app
- Other courses or languages
- Sync between devices (export and import cover moving data)
- Mastery percentages, points and streaks

## How we'll know it works

- The developer uses it most days for two weeks without being asked to produce something untaught.
- "Got it" on the first showing of a sentence becomes more common for each concept over time. That
  measures building new sentences, not remembering old ones.
