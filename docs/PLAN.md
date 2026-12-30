# transfer-drills: Plan

_Living document. Open work comes first; finished stages move to the end with their dates._

> **Status, 2026-12-30: paused.** A community Anki deck already covers most of the need (`DECISIONS.md`,
> 2026-12-30). Nothing below is scheduled. Stages 0 to 2 are done. Stage 3 stopped with steps 1 to 5, 7 and 8 done,
> and `v0.4.0` online as a preview. **To resume:** first decide what this app would add to that deck, then start
> with the outside design review for step 9, which comes before the screens in step 6.

## Needed from the developer

| Item | Blocks | Default if undecided |
|---|---|---|
| Try the preview, then find a fluent reviewer | The public launch | Stay on the preview, with its banner |
| Create the report form (`SPEC.md` §3.7), owned by the developer | Nothing; best before the launch | Offer only the GitHub issue form |
| `carro`, `coche` or `auto` | Tracks 27 and later | General Latin American, accepting the others |
| Contact Language Transfer | Announcing the app | Share only the repo link, described as unofficial |

The repo is public. The app goes on GitHub Pages first as a preview, so that the developer and then
reviewers can use it, and shows only approved sentences from the public launch. It needs no API key. Fluent speakers among community members are the best chance of finding a
reviewer.

## Biggest risks

1. **Content costs more than code.** Every exercise needs annotation and review. Stage 2 measures this
   before the interface is built.
2. **The checker gives false confidence.** It can miss a construction. Tests with deliberate mistakes,
   and human review, are the protection.
3. **The track map rests on a volunteer transcript.** It hasn't been checked against the audio, so some
   sentences may unlock a little early or late. Correct entries as learners report them.
4. **Scheduling by concept is unproven.** The answer log allows it to be judged and replaced.

## Stages

Each stage is one or more pull requests.

### Stage 3: First release
One pull request or more per step:

1. ~~Profiles, saving, backup and import, in that order, so nothing is saved that can't be backed up.~~ Done.
2. ~~The scheduler and session builder.~~ Done.
3. ~~The Practice screen, with profile setup and the GitHub report link.~~ Done.
4. ~~**Preview, `v0.2.0`:** publish to GitHub Pages from a workflow that runs after the tests pass on `main`,
   and copies only the files the app needs. It shows a "sentences not yet reviewed" banner, asks search
   engines not to list it, and isn't announced.~~ Done.
5. ~~**Custom practice** on chosen tracks (`SPEC.md` §5.3).~~ Done. ~~**Drill-downs** (§5.6): words, parts and common
   mistakes.~~ Done. A fluent person still has to approve the 27 mistakes.
6. The Home, Concepts, Examples and Words screens.
7. ~~**Exports** (`SPEC.md` §8): sentences and words as TSV, JSON and an Anki deck (`.apkg`).~~ Done, from the
   Custom practice screen. Both TSV and the deck pass the check with Anki's own library: importing a second time
   updates the cards without duplicates or lost history. Not yet tried in the Anki desktop app's own screens.
8. ~~50–75 exercises, at least four per scheduled concept.~~ Written: 69, with at least five for each of the 12
   focus concepts. A fluent person still has to approve them.
9. **The layout reworked** for phones and computers alike, after an outside design review (issue #19;
   the brief is `reference/ui-review-brief.md`).
10. **Public launch,** in a later `0.x` version: the report form, only approved exercises, and no banner.

The developer uses the preview before anyone is asked to review.

**Done when:** the developer has used it for two weeks and it has launched. Then review intervals, session
length and first-showing results, and decide whether to extend the content.

### Stage 4: Typing and more files
Typing with answer checking; importing word lists; listening files.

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
5. `npm version` on a `chore/bump-vX.Y.Z` branch, then a pull request. Use
   `--no-git-tag-version`, and tag `main` after the merge: a squash merge leaves a tag made on the branch
   pointing at a commit that isn't in `main`.
6. Watch the deploy run, and check the version shown on the live page.
7. Send a test report from the live page, and check that it arrives with the right sentence.

## Process

Feature branches, tests before code, reviewed pull requests, and no merge without the maintainer's
approval. Docs change in the same commit as the code. Content gets its
own pull requests, since it needs a different reviewer. GitHub issues are for released bugs that users
could hit; everything else stays in this file.

## Finished stages

### Stage 2: Content trial (done 2026-12-21)
- Write 30 exercises across 5 focus concepts, in all three sizes. Record minutes per exercise for
  writing, annotating and reviewing, and the reasons for rejection.

**Decision point.** Under about 10 minutes each, continue as planned. Well above that, simplify the
annotations or settle for fewer tracks before building more. Write the result in `DECISIONS.md`.

**Result:** go ahead. See `DECISIONS.md`. Review time was not measured.

### Stage 1: Checker and track map (done 2026-12-21)
- Concepts and lexicon for tracks 2–14, the curriculum and checker modules, and
  `scripts/check-content.js`.

**Done when:** the original spec's sample ("¿Es constantemente legal para mí?") is refused before track
39, the `SPEC.md` §3.3 example computes to 13, and every deliberate-mistake test passes.

### Stage 0: Repository (done 2026-12-21)
- Public repo. `.gitignore` goes in first, excluding any course material.
- README, short project `CLAUDE.md`, these docs, and the original spec in `docs/reference/`.
- Vitest with coverage minimums, a tracked `hooks/pre-commit` enabled with
  `git config core.hooksPath hooks`, a PR template, and CI on every pull request.
- A page showing the app name and version.

**Done when:** a failing test blocks both a commit and a pull request.
