# transfer-drills: Decision Log

_One entry per meaningful architectural or design choice._

_Order: newest first, including within a date. To add an entry, insert it and a `---` line after it
just above the first `## ` heading below._

_Entries are immutable once written, with one exception: when a later decision overturns an entry,
add one line under its heading, `**Superseded by:** <date> — <title>` (or `**Superseded in part
by:**`), and change nothing else. Refer to other entries by date and title._

---

## 2026-12-30 — Pause the project in favor of an existing Anki deck
**Decision:** Development stops for now. The repo and the preview stay up for reference, marked as paused.
**Rationale:** A deck shared by the community, "Language Transfer Spanish - Sentence Recall Deck", covers lessons
2 to 90: 2,451 words and sentences, in both directions, with audio. This app has 69 unreviewed sentences for tracks
2 to 14, and content is its largest cost. A pilot that drew an Anki deck from the course itself mostly recreated
the existing one, without audio, and was not merged.
**What the app still does differently:** it schedules by concept, never shows grammar from a later track, uses
original sentences, and explains how each answer is built. Those would be the reasons to resume.

---

## 2026-12-27 — Anki decks use Anki's older file format and their own note types
**Decision:** The `.apkg` holds a schema 11 database, the format before Anki 2.1.50, and is the default download.
Sentences and words each get a deck under `transfer-drills` and a note type of their own, whose ids are worked
out from fixed names.
**Rationale:** Every current Anki imports the older format, while the newer one is larger and changes more often.
Fixed ids let a newer deck update the same notes, which Anki's own library confirmed. A note type of its own
gives a card layout that shows the build steps, but it means a deck can't take over notes first imported from
TSV into another note type, so the screen asks learners to keep to one format.

---

## 2026-12-23 — Downloads start on the Custom practice screen, with ids Anki keeps
**Decision:** TSV and JSON downloads of sentences and words are offered on the Custom practice screen, for the
checked tracks, until the Examples and Words screens exist. Every id is written as `td:` plus the exercise or
lexicon id, and the TSV names it as Anki's GUID column. The `.apkg` will use the same ids.
**Rationale:** Custom practice already chooses tracks, and the screens the spec names wait for the design
review. Anki matches GUIDs across a whole collection, where a bare `ex-0001` could belong to another deck. With
one id shared by the TSV and the deck, a learner can switch between them without duplicate cards.

---

## 2026-12-21 — Tag each release of new features, and leave the launch's number open
**Decision:** Each set of new features gets a new minor version and tag, starting with `v0.3.0` for custom
practice, drill-downs and common mistakes. The public launch will be a later `0.x` version, not fixed in advance.
**Rationale:** The footer shows the version, and so do backups. While it stayed at `0.2.0`, a report couldn't
show which features someone had. Keeping `v0.3.0` free for the launch would have meant calling new features a
patch.

---

## 2026-12-21 — Common mistakes are annotated and checked like exercises
**Decision:** Each common mistake belongs to one concept, and its right version goes through the same checker as
every answer. The wrong version and the explanation are plain text, with a list of any extra concepts they need.
**Rationale:** A mistake must not show later material, and an author's judgement of the track isn't reliable
enough. The wrong version can't be annotated, because it may contain forms that don't exist. Matching a
learner's own wrong answer to a mistake was left out, because answers aren't typed yet.

---

## 2026-12-21 — Learners can practise any tracks, but the finished track stays theirs to set
**Decision:** Custom practice covers any chosen tracks, including ones not finished yet, and doesn't affect the
schedule except to bring back a scheduled concept that is missed. The app never raises the finished track by
itself.
**Rationale:** The finished track answers two questions, how far the learner has got and what to practise.
Checking old material, a final test and looking ahead need the second without the first. Raising it
automatically after good results was considered, but the app can't know what the learner has listened to, so
it could unlock material they haven't heard.

---

## 2026-12-21 — Export TSV, JSON and Anki decks in the first release
**Decision:** Sentences and words can be exported as TSV, JSON and `.apkg`. This replaces the Stage 4 plan of
a text file only. The approach follows the developer's earlier Anki projects: `sql.js` and `JSZip` in the
browser, and a note identifier worked out from a permanent id.
**Rationale:** Many learners already use Anki, and an `.apkg` needs no setup there. Two things differ from
the earlier code: the libraries are kept in the repo, because this app makes no requests to other sites, and
the checksum is Anki's own (from SHA-1 of the first field) without a uniqueness rule, so that two notes can't
collide and stop an export.

---

## 2026-12-21 — A miss can be "Something else / not sure", which counts against the focus
**Decision:** The parts offered after a miss also name the rule they use, and there is one more choice for
mistakes that match none of them. It is logged as an ordinary miss of the focus. There is no box to type a reason.
**Rationale:** In the first trial, a learner built a different but correct Spanish sentence with another
meaning, and couldn't match that to a piece of the expected answer. The learner still didn't produce what the
sentence practises, so the focus is the fairest guess. The app couldn't use a typed reason.

---

## 2026-12-21 — The answer log records when a part other than the focus was blamed
**Decision:** A fourth flag, 8, marks a miss charged to a part of the sentence that isn't its focus. A missed
retry isn't repeated, and free practice never starts a concept.
**Rationale:** A missed focus starts a schedule, but a missed part that isn't scheduled doesn't. The log alone
couldn't tell them apart, so rebuilding from it could give a different schedule. It was added before anyone
had saved data, so nothing needs upgrading.

---

## 2026-12-21 — Publish a preview before review, and tag at the preview and the launch
**Superseded in part by:** 2026-12-21 — Tag each release of new features, and leave the launch's number open
**Decision:** Once the Practice screen works, the app goes on GitHub Pages as an unannounced preview with a
banner saying its sentences aren't reviewed. That is `v0.2.0`. The public launch, with only approved
sentences, is `v0.3.0`.
**Rationale:** The developer wants to use the app before asking anyone to review it, and reviewers need a
working site too. The risk is that someone finds the preview and learns from a wrong sentence, which the
banner makes clear.

---

## 2026-12-21 — Content trial: continue as planned
**Decision:** Keep the exercise format and annotations, and go on to build the app.
**Rationale:** All 30 trial exercises passed the checker, the developer found them OK, and Devin's review
changed two. **Not known:** minutes per exercise, which weren't recorded, and how many a fluent reviewer
would change. If that review is slow or finds many errors, revisit this before writing more.

---

## 2026-12-21 — Learners report mistakes through a Google Form
**Decision:** Each answer links to a prefilled form that needs no account. Email is optional, for people
who want a reply. A GitHub issue form is offered as well. Reports are no longer saved in the profile.
**Rationale:** Most learners don't use GitHub, and reports kept in a browser would rarely reach us. An
email link would publish an address, and our own form would need a server. The cost is relying on Google
and holding some email addresses, so the form states what they're used for, and each response is deleted
once its report is closed.

---

## 2026-12-21 — Publish on GitHub Pages with the first release
**Superseded in part by:** 2026-12-21 — Publish a preview before review, and tag at the preview and the launch
**Decision:** The first release is hosted on GitHub Pages, with its sentences included and no API key
needed. Only approved sentences are published.
**Rationale:** It is free, and a link is the easiest way for learners to try it. Learners often can't tell
when a sentence is wrong, so reports from them don't replace review by a fluent speaker before launch.

---

## 2026-12-21 — Accept the transcript without checking it against the audio
**Decision:** Listening to tracks 2–14 is no longer required to finish Stage 1. `confirmedByEar` stays
`false` on every concept, and is set only if a person does check one.
**Rationale:** It would take the maintainer over two hours. Tracks 1–14 of the transcript have been read
in full, and an error only makes a sentence appear a little early or late, which is easy to correct
later. The FAQ warns of transcript mistakes, so some should be expected.

---

## 2026-12-21 — A rule starts where the student first applies it to a new word
**Decision:** If an example comes earlier, it is a separate `expression`. `intento` is one at 6, and the
`-o` rule starts at 10. The lexicon has only words the course says, plus forms made by taught rules.
**Rationale:** Dating a rule from its first example unlocked dozens of verb forms that learners had no way
to build yet. Limiting the words gives up some variety, but every sentence stays within what was heard.
More can be added later without changing anything saved.

---

## 2026-12-21 — Constructions are compared in both directions
**Decision:** The checker fails an answer that lists a recognized construction its words don't show, as
well as one that leaves a construction out. It also refuses an infinitive after a complete expression.
**Rationale:** A construction listed by mistake gives an answer too late a track, and lets a focus pass
that the sentence never practises. The expression rule closes a way to hide later grammar inside an
early set phrase. The cost is that each entry's type now matters, so `validateLexicon` checks it.

---

## 2026-12-21 — The commit hook tests the staged files
**Decision:** The hook copies the staged files to a temporary folder and runs the tests there.
**Rationale:** Devin's review of PR #1 showed that testing the working folder lets a broken commit
through when the fix is on disk but not staged. The project's workflow stages changes in pieces, so
that is likely to happen. Refusing to commit with unstaged changes would be simpler, but would block
that workflow.

---

## 2026-12-21 — Each answer has its own concepts and track
**Decision:** Concepts that single words don't show are listed per answer, not per exercise. The main
answer sets the exercise's track. An alternative may belong to a later track, and is hidden until the
learner gets there.
**Rationale:** Devin's review of PR #1 showed that the spec's own example failed the checker, because its
two answers place the pronoun differently. The earlier design also rejected any alternative from a later
track. That would lose good answers: `voy a venderlo` and `lo voy a vender` are both right, but rely on
different rules. In typing practice, a hidden alternative still counts as correct.

---

## 2026-12-21 — Saves check which tab owns the profile
**Decision:** Besides the browser lock, each open profile has an owner token that is checked before every
save. Where locks aren't available, the token and the `storage` event are used alone.
**Rationale:** The review said that a tab isn't told when its lock is stolen. A test in Chrome showed
that it is (`RESEARCH.md` §5), so no extra messaging was added. The review was right that a sleeping tab
could still save first, and that locks are missing outside HTTPS and localhost. A small gap remains, and
is accepted because it needs one person to grade in two tabs at the same moment.

---

## 2026-12-21 — Public repo from the start, under the MIT license
**Superseded in part by:** 2026-12-21 — Publish on GitHub Pages with the first release
**Decision:** The source is public before the app works, with the MIT license the maintainer's other
projects use. Hosting the app is a separate, later decision.
**Rationale:** The maintainer plans to share it with the Spanish-learning community, which may also
supply the fluent reviewers the project needs. No course text or audio is in the repo, and
`.gitignore` blocks the likely file types. The remaining risk is that Language Transfer objects, so
they should be contacted before it is announced.

---

## 2026-12-21 — The commit hook installs itself
**Decision:** `hooks/pre-commit` is tracked, and the `prepare` script in `package.json` points git at it
on every `npm install`.
**Rationale:** Git doesn't copy hooks to a new clone, so a hook that needs a manual step gets
forgotten. husky does the same job but would add a dependency for one line.

---

## 2026-12-21 — Build the smaller version of design A, with features from design B
**Decision:** Two independent designs were compared by a third model with the authors hidden. This
design is A, reduced to a first release of 50–75 exercises on tracks 2–14. It takes from B: automatic
word collection with encounter counts, search and related exercises; the next review interval beside
each grade; a session summary and an always-visible profile label; shareable drill packs; and a
release checklist.
**Rationale:** The review preferred A for computing each exercise's track, which B left to the author
to declare. It found B cheaper to get running and better at collecting words. Each factual correction
was checked against the transcript before being adopted (`RESEARCH.md` §3). **Bias to note:** A's
author also wrote this final version.

---

## 2026-12-21 — Limit content by track, and separate set expressions from rules
**Decision:** Each concept has the track that introduces it and a kind: `word`, `expression` or
`rule`. It counts as taught when the teacher first asks the student to produce it. An expression
unlocks only itself; a rule unlocks everything it can form.
**Rationale:** The original spec unlocks 11 groups, several placed wrongly. A track per concept is
finer and easier to correct. The kinds are needed because the course often uses a form before
explaining it: `quiere` at track 8, but the `-e` ending in general at 12. Without them, the app would
either withhold `quiere` or allow `vende` too early.

---

## 2026-12-21 — Code computes each exercise's track; review covers what code can't
**Superseded in part by:** 2026-12-21 — Each answer has its own concepts and track
**Decision:** Every word of every answer is annotated and matched to a lexicon entry that names the
concepts it needs. The checker rebuilds the sentence from the annotations, so they can't disagree
with the text. Recognized constructions add concepts. The highest track wins. One JavaScript checker
serves the command line, CI and the app.
**Rationale:** Both the original spec and design B gave `¿Es constantemente legal para mí?` track 3,
though `para mí` comes at 39. A declared number can't catch that. The checker does not prove a
sentence is suitable: an unrecognized construction or unnatural Spanish can pass, so a person approves
each exercise. The cost is maintaining the lexicon, which the content trial measures first.

---

## 2026-12-21 — Schedule concepts, not sentences
**Decision:** Spaced repetition keeps one record per concept, and each review uses a different
sentence where one is available. A concept is scheduled only once it has at least four exercises.
Words the learner stars are scheduled separately as word cards.
**Rationale:** Repeating a sentence trains memory of that sentence. krashen and hablabot removed
spaced repetition for reasons that don't apply here (`RESEARCH.md` §4). The trade-off is a noisier
measure, because each review differs in difficulty. This is a reasoned bet, not a proven method.

---

## 2026-12-21 — A cautious fixed ladder: 1, 3, 7, 14, 30, 60 days
**Decision:** The first success schedules a review for the next day. "Got it" moves up a step, "Slow"
repeats the step and "Missed" drops two. The learner can mark a concept as already known, which places
it at 14 days.
**Rationale:** The draft jumped to seven days after one success, which the review called optimistic;
one correct answer is weak evidence. "Already known" covers learners who start late in the course.
SM-2 and FSRS model memory of one fixed card, which this is not.

---

## 2026-12-21 — Keep every graded answer
**Decision:** The profile keeps a compact log of every graded answer, including whether the sentence
was new to the learner. Schedules are stored too, and can be rebuilt from the log.
**Rationale:** The draft claimed the scheduler could be changed later without losing history, but it
kept only ten grades per concept. The log makes the claim true, and it gives the measure in
`BRIEF.md`: success on first showing. The review suggested reserving sentences just for testing. With
so few sentences, logging first showings gives similar evidence without holding any back.

---

## 2026-12-21 — One saved record per profile, open in one tab at a time
**Superseded in part by:** 2026-12-21 — Saves check which tab owns the profile
**Decision:** A profile is a single `localStorage` value containing everything. A browser lock lets one
tab at a time use it. Unreadable data is left where it is, and the app refuses to write to it.
**Rationale:** Separate keys can be left half-updated, and re-reading before a save doesn't prevent two
tabs overwriting each other, because `localStorage` has no locking. One value is saved completely or
not at all, and deleting a profile is one operation. Leaving damaged data in place is safer than
copying it, since the copy can fail when storage is full. The cost is rewriting the whole record on
each answer, which is acceptable at the expected size.

---

## 2026-12-21 — Say it aloud and self-grade; typing comes later and is optional
**Decision:** The first release is think, say, reveal, grade. Typing is added in Stage 4 as a setting.
**Rationale:** This is how the course works, and it practises speaking. Typing catches endings and
accents that self-grading misses, but needs careful checking so that valid answers aren't marked wrong.

---

## 2026-12-21 — Personal words may exceed the course; grammar may not
**Decision:** Learners can add any word, labelled "yours", and practise it on word cards. Added words
never unlock grammar. Putting them into sentences is deferred with no design committed.
**Rationale:** Useful words are personal, but grammar order is what the course is built on. The draft
would have filled gaps in sentences by word type and gender. The review pointed out that this can still
produce nonsense, and it is right.

---

## 2026-12-21 — AI generation is deferred
**Decision:** The app ships reviewed sentences only. AI generation with the learner's own key is not
planned in detail. If it is built, output must pass the checker and be labelled "Not reviewed".
**Rationale:** It isn't needed to find out whether the core idea works. A learner can't be asked to
spot grammar they haven't met. Model details would also be out of date by then.

---

## 2026-12-21 — Vanilla JavaScript for the app, Python for offline content tools
**Decision:** The app uses plain modules with JSDoc types, Pico CSS kept in the repo, Vitest and GitHub
Pages. Python tools search the transcript, draft lexicon entries and report coverage. Python never
decides whether an exercise is allowed.
**Rationale:** The original spec asks for React and TypeScript. The app has one interactive screen and
a few lists, so a toolchain would cost more than it saves, and this matches krashen and apg-web. Python
is the developer's stronger language and suits text work. Keeping one checker avoids two versions of
the rules drifting apart.
