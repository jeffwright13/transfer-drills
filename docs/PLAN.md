# transfer-drills: Plan

_Living document. Open work comes first; finished stages move to the end with their dates._

> **Status, 2026-12-21:** design final, Stage 0 done. Stage 1 is built: the checker, and the
> concepts and words for tracks 2–14. **Next:** the developer confirms the map by ear, then Stage 2.

## Needed from the developer

| Item | Blocks | Default if undecided |
|---|---|---|
| Listen to tracks 2–14 and confirm the map (`SPEC.md` Appendix A) | End of Stage 1 | None; this can't be skipped |
| A fluent reviewer | Calling content "approved" | Label it "Not reviewed", and don't publish a hosted app with it |
| `carro`, `coche` or `auto` | Tracks 27 and later | General Latin American, accepting the others |
| Contact Language Transfer | Announcing the project | Share only the repo link, described as unofficial |

The repo is public. The app is run locally until it has approved content; hosting it on GitHub Pages is
decided with the first release. Fluent speakers among community members are the best chance of finding a
reviewer.

## Biggest risks

1. **Content costs more than code.** Every exercise needs annotation and review. Stage 2 measures this
   before the interface is built.
2. **The checker gives false confidence.** It can miss a construction. Tests with deliberate mistakes,
   and human review, are the protection.
3. **The track map is still a draft.** Every round of checking has found errors.
4. **Scheduling by concept is unproven.** The answer log allows it to be judged and replaced.

## Stages

Each stage is one or more pull requests.

### Stage 1: Checker and track map
- Concepts and lexicon for tracks 2–14, the curriculum and checker modules, and
  `scripts/check-content.js`.
- The developer confirms the map by ear.

**Done when:** the original spec's sample ("¿Es constantemente legal para mí?") is refused before track
39, the `SPEC.md` §3.3 example computes to 13, every deliberate-mistake test passes, and tracks 2–14
are marked `confirmedByEar`.

### Stage 2: Content trial
- Write 30 exercises across 5 focus concepts, in all three sizes. Record minutes per exercise for
  writing, annotating and reviewing, and the reasons for rejection.

**Decision point.** Under about 10 minutes each, continue as planned. Well above that, simplify the
annotations or settle for fewer tracks before building more. Write the result in `DECISIONS.md`.

### Stage 3: First release (0.2.0)
- Storage, profiles, backup and import, in that order, so nothing is saved that can't be backed up.
- Scheduler, session builder, and the Practice, Home, Concepts, Examples and Words screens.
- 50–75 exercises, at least four per scheduled concept. All three sizes are represented.

**Done when:** the developer has used it for two weeks. Then review intervals, session length and
first-showing results, and decide whether to extend the content.

### Stage 4: Typing and exports
Typing with answer checking; word list, Anki and listening files.

### Stage 5: More of the course
- Tracks 15–28, then 29–45, 46–68 and 69–90. Each block follows the same order: confirm the map,
  teach the checker its constructions, write, review.
- Drill packs.
- All 90 tracks with approved content is the candidate for 1.0.0. The full target, about 12 sentences
  per main concept, is set after Stage 2.

### Not scheduled
AI generation, personal words inside sentences, offline installation.

## Testing

Tests come first. Vitest covers `js/core/` and `js/storage/` without a
browser, and jsdom covers the screens. pytest covers `tools/`. Playwright isn't planned: the rules live
in plain modules.

| Area | Tests that matter most |
|---|---|
| Track rule | For every finished track from 1 to 90, no session or example list contains a later exercise, or shows a later alternative |
| Checker, deliberate mistakes | Later grammar in a second answer that isn't reflected in that answer's track; two attached pronouns before 25; an unknown word; an annotation that doesn't match the text; an ambiguous form given the wrong meaning; a construction left off the list; an expression used as if it were a rule (`vende` before 12) |
| Content | Every published exercise passes the checker and is `approved` |
| Scheduler | Every grade at every step; two answers in one day; daylight saving, year end, clock moved back; rebuilding from the log gives the same result, before and after condensing, including when a concept id has changed; undo restores everything |
| Storage | Full storage, unreadable data, newer data, each upgrade, an interrupted import, a second tab, a stale tab trying to save, no `navigator.locks` |
| Backup | Export then import gives equal data, apart from the id |
| Answers (Stage 4) | `hablo`/`habló`, `n`/`ñ`, composed and decomposed characters |

An ambiguous form with a wrong but valid meaning can't always be caught by code. The test records which
cases are, and the review checklist covers the others.

## Release checklist

1. CI passes: tests, coverage, content check, runtime dependency audit.
2. By hand: a session by keyboard and on a phone; Chrome, Firefox and Safari; backup and restore; a
   second tab; from Stage 4, one Anki and one apg-web import.
3. Docs match the change.
4. Review comments addressed, and the developer has approved the merge.
5. `npm version` on a `chore/bump-vX.Y.Z` branch, then a pull request. Push the tag after the merge.
6. If deployed, watch the run and check the version shown on the live page.

## Process

Feature branches, tests before code, reviewed pull requests, and no merge without the maintainer's
approval. Docs change in the same commit as the code. Content gets its
own pull requests, since it needs a different reviewer. GitHub issues are for released bugs that users
could hit; everything else stays in this file.

## Finished stages

### Stage 0: Repository (done 2026-12-21)
- Public repo. `.gitignore` goes in first, excluding any course material.
- README, short project `CLAUDE.md`, these docs, and the original spec in `docs/reference/`.
- Vitest with coverage minimums, a tracked `hooks/pre-commit` enabled with
  `git config core.hooksPath hooks`, a PR template, and CI on every pull request.
- A page showing the app name and version.

**Done when:** a failing test blocks both a commit and a pull request.
