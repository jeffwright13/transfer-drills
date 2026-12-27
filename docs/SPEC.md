# transfer-drills: Feature Spec

_Living document. These exist: the checker (§3.4), the concepts and words for tracks 2–14, 69 exercises,
scheduling and practice (§5.1 to §5.4), backup and storage (§8, §9), and the screens marked in §10. The rest is
the intended design. Reasons are in `DECISIONS.md`. Features marked **[Stage n]** arrive after the first release; see `PLAN.md`._

## 1. Terms

| Term | Meaning |
|---|---|
| **Track** | A numbered audio lesson, 1–90 |
| **Concept** | One thing the course teaches: a word, a set expression or a rule |
| **Lexicon** | The Spanish word forms the app knows, each with the concepts it needs |
| **Exercise** | An English prompt, its Spanish answers and its build steps |
| **Focus** | The one concept an exercise is mainly practising |
| **Finished track** | The highest-numbered track the learner has completed, set by the learner. Listening again to an earlier one doesn't change it |

## 2. The rule

> An exercise is available only if its track is at or below the learner's finished track. Its track
> is the highest one among all the concepts its main answer uses.

The one exception is custom practice (§5.3), where the learner may choose to look ahead.

Each alternative answer has its own track, and is shown only once the learner has reached it.

Code computes the track. Authors never type it in.

**When something counts as taught:** at the track where the teacher first asks the student to produce
it. Hearing it in passing doesn't count. A rule counts from the track where the student first applies it
to a new word, not where an example of it first appears.

## 3. Content

Content is static JSON in `data/`, the same for every profile. Static hosting can't list a folder, so
`data/version.json` holds the content version and the exercise files to load:

```json
{ "contentVersion": 1, "exerciseFiles": ["tracks-02-14.json"] }
```

`scripts/check-content.js` fails if that list doesn't match the files in `data/exercises/`.

### 3.1 Concept

```json
{
  "id": "stem-o-ue",
  "kind": "rule",
  "title": "o splits to ue under stress",
  "track": 16,
  "unit": "present",
  "build": "Stress falls on the o, so it splits: dormir → duermo. Not in nosotros: dormimos.",
  "evidence": { "source": "transcript-2019", "confirmedByEar": false, "note": "" }
}
```

| Kind | Unlocks | Example |
|---|---|---|
| `word` | That word | `pero` |
| `expression` | That form only | `quiere` at 8, before the `-e` ending is taught |
| `rule` | Every form it can make from known words | `-e/-en` at 12 |

- `note` records anything that qualifies the track number, in our own words, never as a transcript
  excerpt.
- Ids never change meaning. If a concept is renamed, split or merged, `data/aliases.json` maps the old
  id to a list of new ones, such as `{ "old-id": ["new-a", "new-b"] }`. After a split, every new concept
  inherits the old step and due date. After a merge, the lowest step and earliest due date win. Old
  answers keep the old id and are translated when read. **Not built yet.** A test keeps `aliases.json` empty
  until it is.
- `unit` only groups concepts on screen.

### 3.2 Lexicon entry

```json
{ "id": "poder:pres.1s", "form": "puedo", "lemma": "poder", "type": "verb",
  "gloss": "I can", "needs": [["expr-puedo"]] }
```

- One entry per meaning. `como` has `comer:pres.1s` (I eat) and `como:conj` (like).
- `needs` is always a list of routes, and each route is a list of concepts. A route's track is the
  highest among its concepts, and the form's track is that of its earliest route. Most forms have one
  route. `quiere` has two, because it is taught as an expression before the rules that explain it:
  `"needs": [["expr-quiere"], ["word-querer", "pres-e-en", "stem-e-ie"]]`.
- A set expression of several words, such as `por qué` or `más tarde`, is one entry with spaces in
  `form`. Knowing `por qué` (track 8) therefore doesn't unlock `por` (track 50).
- A word the course never says is allowed if a taught rule produces it, such as `legalmente`. Each is
  still an entry approved by a person, because the rules have exceptions and false friends.

### 3.3 Exercise

```json
{
  "id": "ex-0413",
  "size": "sentence",
  "prompt": "I can't sell it tomorrow.",
  "cues": ["it = a masculine thing"],
  "answers": [
    { "es": "No puedo venderlo mañana.",
      "words": ["no:adv", "poder:pres.1s", "vender:inf+lo:obj", "mañana:adv"],
      "concepts": ["inf-after-verb", "pron-on-infinitive"] },
    { "es": "No lo puedo vender mañana.",
      "words": ["no:adv", "lo:obj", "poder:pres.1s", "vender:inf", "mañana:adv"],
      "concepts": ["inf-after-verb", "pron-before-verb"] }
  ],
  "focus": "expr-puedo",
  "steps": [
    { "es": "No puedo", "en": "I can't", "concept": "expr-puedo" },
    { "es": "venderlo", "en": "sell it", "concept": "pron-on-infinitive" },
    { "es": "mañana", "en": "tomorrow", "concept": "word-manana" }
  ],
  "review": { "status": "approved", "by": "reviewer-1", "date": "2027-01-15" }
}
```

- `size` is `word`, `phrase` or `sentence`.
- The first answer is the main one. `focus` and `steps` describe it.
- `words` holds lexicon ids. `+` joins an attached pronoun, also by id, so `+se:refl` and the `se` that
  replaces `le` stay distinct.
- Each answer's `concepts` lists what its single words don't show, such as where a pronoun goes.
- `answers` lists the natural ways to say it, not every correct one. Left out: `yo`, `él` or `ella` where
  they add no emphasis, and mixed pronoun placement across two clauses. Typing (§5.5) will need to accept
  these by rule.
- `cues` settle what English leaves open: formal or informal "you", the gender of "it", which past.
- On the draft map this example is track 13: `mañana` 10, `vender` 12, `puedo` 13.

### 3.4 The checker

`js/core/checker.js` is a pure function. Given an exercise, the lexicon and the concepts, it returns the
track of each answer and a list of problems. It fails an exercise when:

1. in any answer, a word or attached pronoun isn't in the lexicon;
2. in any answer, **the sentence rebuilt from `words` doesn't match `es`**. Capitals and punctuation are
   ignored, but accents are not, so `hablo` can't pass as `habló`;
3. a concept id is unknown;
4. in any answer, a recognized construction is present but that answer doesn't list it, or is listed but
   not present;
5. a step's Spanish isn't in the main answer;
6. the focus or a step's concept isn't used by the main answer. For a word with several routes, a
   concept from any of its routes counts as used;
7. no step has the focus as its concept, since the learner needs that button after a miss;
8. separate object pronouns aren't right before a conjugated verb, pronouns are attached to something
   other than an infinitive, or there are more than two together;
9. an infinitive follows an entry of type `expression`. Those are complete as they stand, so `te quiero`
   plus `ver` can't pass as track 4 when it is really a pronoun before a verb. Phrases that do take an
   infinitive, such as `voy a` and `tengo que`, are entered as type `verb`, and question words such as
   `por qué` as type `question`.

If any word or concept is unknown, there is no track, so the exercise can't be shown.

A word whose spelling has another meaning in the lexicon (`como`) isn't a mistake, but the checker lists
it so the reviewer can confirm the meaning.

**An answer's track** is the highest among its words (each by its earliest route) and its listed
concepts. The main answer also counts the focus and the steps' concepts. So an exercise that uses
`quiere` (track 8) to practise `stem-e-ie` belongs to track 15.

**Attached pronouns and accents.** One pronoun on an infinitive adds no accent (`venderlo`). Two add one
to the infinitive's last vowel (`vendérmelo`). Two attached pronouns are a separate concept, first used
at track 25, so knowing how to attach one and how to order two doesn't unlock it. Gerunds and commands
get their own accent rules when their content block is prepared. Until then the checker rejects
pronouns attached to them.

Constructions recognized for tracks 2–14: an infinitive after another verb, a pronoun before a verb, a
pronoun attached to an infinitive, two pronouns together, and a question (any answer containing `?`). Two attached pronouns are recognized too,
so they can be refused. Each later content block adds its own before any sentences are written.

The checker looks for these by concept id, so the ids are fixed: `inf-after-verb`, `pron-before-verb`,
`two-prons-before-verb`, `pron-on-infinitive`, `two-prons-on-infinitive` and `question`. An infinitive counts as
following a verb if only adverbs or subject pronouns stand between them. After a verb of movement the
linking `a` (`a:link`) stands between them instead, and brings its own concept, `motion-a`.

**What it can't do:** recognize every construction, or judge whether the Spanish is natural, the English
matches, or `ser` or `estar` is right. Those depend on review.

### 3.5 Review

`draft` → `checked` (passed the checker) → `approved` (accepted by a fluent person). Published content
includes only `approved` exercises from the public launch, and each must say who approved it and when. In the preview, `checked` exercises may be included, labelled
"Not reviewed". Editing an approved exercise returns it to `draft`.

### 3.6 Which words are included

Only words the course says by the track in question, plus forms made from them by a taught rule. Left out
until their own block: forms with an untaught change (`continúo`, `muestro`, `quieren`), and `el` with
masculine nouns (track 27).

### 3.7 Reporting a mistake

Every shown answer has a **Report a problem** link. It opens a Google Form in a new tab, and says so.
Nobody needs an account.

| Field | Filled in by | Required |
|---|---|---|
| Exercise id, prompt, main answer, content version | The app | yes |
| What's wrong: the Spanish; the English; my answer should count too; not taught by this track; something else | Learner | yes |
| Details, or the answer they gave | Learner | no |
| Email, "only if you'd like to hear what happened to your report" | Learner | no |

- The app sends nothing itself. The prefilled values are in the link, and none come from the profile.
- The form never requires a sign-in or collects email addresses automatically.
- An email address is used only to reply about that report. Google Forms can't delete a single field, so
  the whole response is deleted, from the form and from any linked sheet, once the report is closed,
  whether or not a reply was sent. Anything worth keeping is first copied to an issue without the address.
  The form tells people this. Addresses never go into the repo, an issue or a pull request, and are left out when reports are
  passed on for checking.
- Beside it on each answer, a smaller **or on GitHub** link opens an issue form with the same questions,
  without the email.
- The form's address and the ids Google gives its fields (`entry.…`) are kept together in one settings
  object. If the address is empty, only the GitHub link is shown.
- A report is a prompt to check, not a correction. A confirmed one becomes a pull request, and the changed
  exercise needs approval again.

## 4. Profiles

- **Fields:** name, finished track, session length (default 15), new concepts per session (default 3),
  automatic word collection (default on).
- **Actions:** create, rename, switch, delete, export, import. Deleting offers an export first.
- **First run** asks for a name and finished track, then offers a session.
- Raising the finished track unlocks concepts at once. Lowering it hides later ones but keeps their
  progress.
- The header always shows the profile name, finished track and reviews due.
- Theme and text size belong to the device, not the profile.

## 5. Practice

### 5.1 Flow

1. Show the English prompt and its cues.
2. The learner says the Spanish aloud, then presses **Reveal** (`Space`).
3. Show the answer, any alternatives the learner has reached, and the build steps.
4. The learner chooses **Missed** (`1`), **Slow** (`2`) or **Got it** (`3`). Each button shows when the
   concept would come back, such as "3 days".
5. After Missed, the build steps become buttons: "Which part went wrong?" The focus is preselected, and
   `Enter` accepts it. If the concept is a rule, its button also names it, because a mistake often isn't visible in the
   correct words. **Something else / not sure** counts as missing the focus. **Back** or `Escape` returns to step 4. An answer with only one part skips this step.
6. **Undo** (`U`) reverses the last grade. The app keeps the profile as it was before that grade and puts
   it back, so the schedule, the log and the word counts all return together.

### 5.2 Schedule

One record per concept. Steps 1–6 are 1, 3, 7, 14, 30 and 60 days.

| Grade | Step | Next review |
|---|---|---|
| Got it, first time | 1 | Tomorrow |
| Got it | Up one, at most once a day | The new step's interval |
| Slow | Unchanged, at least 1 | The same interval again |
| Missed | Down two, at least 1 | Tomorrow |
| Marked "I know this" | 4 | 14 days |

- Only the focus moves up. After a miss, the part the learner picked moves down instead of the focus.
  If that part isn't scheduled yet, the miss is logged and nothing else changes.
- A missed concept returns 3–5 prompts later in the same session, in a different sentence if possible.
  That retry is logged but doesn't change the schedule, and isn't repeated if missed again. If the sentence
  was already coming up as extra practice, it is moved forward.
- Dates are local calendar dates. "At most once a day" compares with the last date recorded. If the
  clock moves backwards, that later date still counts, so travelling west can't add a second step.
- A concept is scheduled only if it has at least four available exercises with it as focus. Others
  appear in sentences and in Examples.

### 5.3 Building a session

1. Due concepts, most overdue first.
2. New concepts, earliest track first, up to the profile's limit.
3. If there is room, extra practice on the weakest recent concepts. These follow the free practice rule
   below.
4. For each concept, prefer an exercise never shown, then the one shown longest ago.
5. Avoid the same focus twice in a row, and never repeat an exercise except as a retry.

Reviews beyond the session length wait, with no penalty. With the small first release, sentences will
repeat; the app says when a concept has no new sentences left.

**Custom practice** is a session on any tracks the learner checks, chosen on its own screen from Home:

- Only tracks with sentences are listed, with how many, and a line below the list says so. Finished tracks start checked. Buttons choose the
  finished tracks, all, or none, and a limit can be set. A shorter session is shared among the tracks.
- Tracks past the finished track can be chosen. Their sentences are labelled "Looking ahead", and drill-downs
  explain them in full. This is the one exception to the rule in §2, and always the learner's choice.
- It follows the free practice rule below. The finished track doesn't change.
- It works as a test: the order is mixed, and a miss isn't repeated in the same session.
- The summary adds the score for each track, such as "Track 4: 3 of 4". Only **Got it** counts.

**Free practice** covers a chosen concept, unit or track range. Correct answers don't change the
schedule. A miss makes the concept due tomorrow, unless it is due sooner. Free practice never starts a new
concept.

### 5.4 Session summary

Answered, Got it, Slow and Missed counts, the concepts missed with a **Practice these** button, and when
the next reviews are due. No percentages or streaks. Custom practice also shows the score for each track.

### 5.5 Typing [Stage 4]

A setting adds a text box, with buttons for `á é í ó ú ü ñ ¿ ¡`.

| Result | Shown | Suggested grade |
|---|---|---|
| Matches any answer, including one from a later track | "Correct" | Got it |
| Only accents differ, and what was typed isn't another word | "Check the accents", differences marked | Slow |
| Only accents differ, but it makes another word (`hablo` / `habló`) | Both meanings | Missed |
| Anything else | "Doesn't match a listed answer", both shown | None; the learner grades |

- Capitals, spacing and punctuation are ignored. `ñ` and `n` are always different letters.
- The last row avoids saying "wrong", because the list of answers may be incomplete. **My answer should
  count** opens the report form (§3.7), with what they typed filled in. The learner can override any suggestion.

### 5.6 Drill-downs

After **Reveal**, the learner can open more detail in a panel, without leaving the prompt or changing the grade.

| Opened from | Shown |
|---|---|
| A word in any answer | First its meaning here, its form and its dictionary form. **More** adds the concepts it uses, with their build notes and tracks, and other unlocked sentences with the word, the same form first |
| A build step | The concept's title and build note, and other sentences the learner has unlocked that use it |
| **Common mistakes**, under a build step | At most three typical wrong versions of its concept, each with the right one and why it is wrong |

- Words and build steps use what `lexicon.json` and `concepts.json` already hold. Common mistakes are in
  `mistakes.json`, and are reviewed by a fluent person like the exercises.
- A mistake holds its concept, the English, the right version annotated like an answer, the wrong version and
  why. The checker (§3.4) checks the right version and works out the track. `alsoNeeds` lists concepts that only
  the wrong version or the explanation relies on, and they count too. A wrong version can't be an accepted
  answer of any exercise. Some are correct Spanish with another meaning, and then the explanation says so.
- Mistakes about the sentence on screen come first. One whose right version is the answer to a sentence still
  to come in the session is left out.
- Everything is written in advance. The app can't explain an arbitrary answer, which would need an AI service.
- Nothing shown may depend on a later track than the learner has finished.
- At most three other sentences are shown. This one and those still to come in the session are left out, so
  that no answer is given away.
- A word that can be explained as an expression or by a rule uses the rule, once the learner has reached it.
- It works by keyboard and at 360 px wide. `Escape`, **Close** or a click outside closes the panel, and the
  grading keys do nothing while it is open.

## 6. Examples

Lists material without a session. Choose a concept or track range, a size (words, phrases, sentences)
and a number, then **Show examples**. The Spanish starts hidden. The list can be practised or
exported (§8). When fewer exist than requested, it says so.

## 7. Words

One list with two sources:

- **Course words** are collected as they appear in practice, if automatic collection is on. Each shows
  its meaning, track, times seen, and up to three sentences it appeared in.
- **Your words** are added by hand: Spanish, English, type, gender for nouns, optional note.

Search ignores accents, so `manana` finds `mañana`. Filters are course, yours, starred and hidden.
**Practise sentences with this word** appears only when such sentences exist.

Starred words get English-to-Spanish word cards on the same ladder, at most 5 per session. Your own
words start starred; course words don't. A word that already exists in the course is flagged when added.

Times seen is a count, not a score. Misses are recorded against concepts, not against every word in the
sentence.

## 8. Import and export

| Format | Direction | Contents | Stage |
|---|---|---|---|
| Profile backup (`.json`) | Both | Everything for one profile | First release |
| Sentences or words (`.tsv`) | Out | Tab-separated, ready for Anki's text import | First release |
| Sentences or words (`.json`) | Out | The same rows, for other programs | First release |
| Anki deck (`.apkg`) | Out | The same rows, as cards that need no setup in Anki | First release |
| Word list (`.csv`, `.tsv`) | In | `spanish, english, type, gender, note` | 4 |
| Listening (`.txt`) | Out | apg-web's `phrase; seconds` lines | 4 |
| Drill pack (`.json`) | Both | A set of exercises | 5 |

**Backup**

```json
{ "schema": "transfer-drills-profile-v1", "exportedAt": "2027-01-15T18:00:00Z",
  "appVersion": "0.1.0", "contentVersion": 1, "profile": {} }
```

- `profile` is the stored record (§9) without its `id`. Import assigns a new one.

- The whole file is validated before anything is saved. An unknown schema or newer version is refused
  with a reason.
- Import always creates a new profile with a new id, adding a number if the name is taken. Saving is
  one write, so a failed import leaves nothing behind.
- A backup also copies a profile to another device or browser. The Profiles screen says how, and that the copies
  don't stay in sync.
- After 14 days of use without an export, the home screen shows one dismissible reminder. Clearing site
  data erases everything, and some browsers clear it after long disuse.

**Sentences and words** (built). For now the learner downloads them from the Custom
practice screen, for the tracks checked there; they move to the Examples and Words screens when those exist.
Tracks past the finished one can be included only by checking them, the exception custom practice makes.
Words are those the checked tracks unlock, each at its earliest route.

- Sentence columns: id, English, cues, Spanish, alternatives, build steps, track, tags. Word columns: id,
  Spanish, English, type, track, tags. All three formats have the same content.
- The id comes first, and is the note's permanent identifier in Anki (TSV's `#guid column`, and later the
  `.apkg`), so that importing a newer export updates cards and keeps their review history instead of adding
  duplicates. It is the exercise or lexicon id with `td:` in front (`td:ex-0026`, `td:vender:inf`), because Anki
  compares it across the whole collection.
- Sentences no fluent person has approved are tagged `not-reviewed`, because a deck outlives later corrections.
- TSV is UTF-8. Tabs and line breaks inside a field become spaces, and a field with `"` is quoted with the quote
  doubled. It starts with Anki's header lines: `#separator:tab`, `#html:false`, `#guid column:1`, `#tags column`
  and `#columns`. Lists inside a field are joined: cues with `; `, alternatives with ` / `, build steps as
  `es = en; …`, tags with spaces. The JSON keeps them as lists, with the schema, export time and versions.
- Checked 2026-12-23 with Anki's own library (26.11): every column and tag is read, and a second import of a
  newer file updates the changed note only and keeps the reviewed card's schedule.
- The `.apkg` is the default format. It has one card per row, English to Spanish, in the deck
  `transfer-drills::Sentences` or `transfer-drills::Words`, with its own note type (`transfer-drills sentence`,
  `transfer-drills word`). The front shows the English and cues; the back the Spanish, alternatives, build steps
  and track. Text is escaped, because Anki treats fields as HTML.
- Note types, decks, notes and cards get ids worked out from their names, so every export uses the same ones,
  and each note's GUID is the row id. Each note's checksum is Anki's own, from SHA-1 of its first field.
- An `.apkg` is a zip file holding an SQLite database in Anki's older format (schema 11), which current Anki still
  imports. `sql.js` and `JSZip` create it in the browser. Both are kept in `js/vendor/` with their licenses, and
  loaded only when a deck is made, since `sql.js` is about 700 KB. A test checks that they match the versions the
  tests use.
- Checked 2026-12-27 with Anki's library (26.11), including a deck made in the browser: a newer deck updates the
  notes and keeps the schedule, the same deck again changes nothing, and nothing is duplicated.
- **TSV and the deck don't mix.** A deck imported after the TSV skips the notes the TSV made, because they share
  ids but not a note type. It adds no duplicates, but doesn't replace them. The screen says to use one format.
- An export holds no profile name, answers or schedule. The profile backup is separate.

**Listening** writes the English with a pause to answer, then the Spanish:

```text
I can't sell it tomorrow.; 6
No puedo venderlo mañana.; 3
```

The pause grows with sentence length. Semicolons in the text are replaced, because they separate fields.
apg-web has no per-line voice, so both languages get the same one; a Spanish-only option avoids that.

**Drill packs** can use only words already in the lexicon. Every exercise goes through the checker, and
the import reports what was rejected and why. Imported exercises are labelled "Not reviewed" whatever
the file claims.

## 9. Storage

| Key | Contents |
|---|---|
| `td_device` | Theme, text size, active profile id |
| `td_profile_{id}` | Everything for one profile |
| `td_owner_{id}` | Which tab may save the profile. Removed with the profile, never exported |

```json
{ "schemaVersion": 1, "id": "…", "name": "…", "createdAt": "…", "lastExportAt": null,
  "settings": { "sessionLength": 15, "newPerSession": 3, "collectWords": true }, "finishedTrack": 14,
  "concepts": { "expr-puedo": { "step": 2, "due": "2027-01-18", "lastUp": "2027-01-15" } },
  "words": {
    "course": { "mañana:adv": { "seen": 4, "lastSeen": "2027-01-15", "recent": ["ex-0413"],
                                "starred": false, "hidden": false } },
    "own": { "own-1": { "spanish": "la mochila", "english": "backpack", "type": "noun",
                        "gender": "f", "note": "", "createdAt": "2027-01-15",
                        "starred": true, "hidden": false } },
    "cards": { "own-1": { "step": 1, "due": "2027-01-16", "lastUp": "2027-01-15" } }
  },
  "answers": [["2027-01-15", "ex-0413", "expr-puedo", 3, 1],
              ["2027-01-15", null, "word:own-1", 3, 1]],
  "base": { "through": null, "concepts": {}, "cards": {}, "totals": {} } }
```

**Words.** `course` is keyed by lemma and type. `cards` holds the schedule of every starred word, from
either list. Unstarring a word keeps its card, so starring it again resumes.

**Answers.** Each row is date, exercise, what was charged, grade and flags.

- What was charged is a concept id, or `word:` and a key for a word card, which has no exercise.
- Grades are 1 Missed, 2 Slow, 3 Got it, and 4 for "I know this", which has no exercise either.
- Flags are added together: 1 first showing, 2 same-session retry, 4 free practice, 8 the learner blamed a
  part other than the focus. These numbers never change meaning. Without the last one, a replay couldn't
  tell a new concept that was missed from a part that isn't scheduled.

**Rebuilding.** Schedules are always the result of replaying `answers` on top of `base`. Until rows are
condensed, `base` is empty. Condensing replays the oldest rows into `base`, sets `through` to the last
date covered, and adds their grade counts to `totals`, per concept or word: `[missed, slow, got it, known]`.

Renamed, split and merged concept ids (`data/aliases.json`) are translated in `base` as well as in
`answers`. Otherwise progress that has been condensed would be lost.

- **Size.** A row is about 45 characters, so 20 answers a day is roughly 330,000 characters a year.
  Browsers usually allow about five million per site, and GitHub Pages projects under one account share
  it. At 20,000 rows the app suggests an export and offers to condense the oldest rows into totals.
- **One tab.** The app holds a browser lock (`navigator.locks`) for the open profile. A second tab says
  the profile is open elsewhere and offers to take over. Taking over steals the lock, which ends the first
  tab's lock request with an `AbortError`, and that tab becomes read-only.
- **Ownership check.** A tab that was asleep may try to save before it handles that error. So opening a
  profile also writes a random token to `td_owner_{id}`, and every save first checks that the token is
  still its own. This narrows the gap but can't close it completely, because `localStorage` has no
  locking.
- **Without locks.** Browsers offer `navigator.locks` only on HTTPS and localhost, so a phone opening the
  app over a home network address won't have it. There the token and the browser's `storage` event do the
  job alone. Random ids use `crypto.getRandomValues`, which works everywhere.
- **Unreadable or newer data** is never changed. The app says which, and offers to download it as is or
  use another profile.
- **Names** are at most 60 characters.
- **A failed save** shows an error that stays until resolved. The current state stays in memory and can
  be exported.
- **Upgrades** are ordered, tested functions that run on a copy. The result is saved only if it passes
  validation.

## 10. Screens

| Screen | Contents |
|---|---|
| **Home** | Reviews due, Start, last 7 days, finished track |
| **Practice** | One prompt at a time (§5) |
| **Concepts** | By unit: title, track, next review, recent results, **Practise**, **I know this**. Later ones are listed as locked |
| **Examples** | §6 |
| **Words** | §7 |
| **Settings** | Profile, device, backup and import, about |

**Built so far:** Practice with its summary; Custom practice, with downloads of sentences and words; a short Home (reviews due, Start, finished track); and a
Profiles screen with the name, session settings, backup, import, switching and deleting. The rest follow the
preview, and Profiles becomes part of Settings.

- The first visit asks for a name and the highest finished track, or offers to restore a backup.
- Home says so when no sentence is available for the learner's track, and which track the first one needs.
- A banner says the sentences aren't reviewed, until every published exercise is `approved`.
- If saving fails, a message stays until a save works, and offers a backup of what is on screen.
- A profile open in another tab shows **Use it here**, or lets the learner switch to or create another.
- Saved data that can't be read can be downloaded as it is.
- Works from 360 px wide and entirely by keyboard. Results are never shown by color alone.
- Spanish text is marked `lang="es"`.
- The header shows the version, read from `package.json`.
- About says the app is unofficial and links to Language Transfer.

## 11. Structure

```text
index.html
css/            pico.min.css (kept in the repo, with its license), main.css
data/           concepts, lexicon, mistakes, aliases, version, exercises/
js/core/        text, dates, curriculum, lexicon, checker, scheduler, session, drilldown, mistakes, export, anki, answer
js/storage/     profile, store, lock, backup
js/vendor/      sql.js and JSZip, with their licenses; loaded only to make an Anki deck
js/ui/          app.js (navigation and actions), one module per screen, report links, DOM helpers
js/content.js   loads data/
js/app.js       startup: connects the browser's features to js/ui/app.js
js/deck.js      loads the libraries in js/vendor/ and makes an Anki deck with js/core/anki.js
scripts/        check-content.js (runs the checker over data/), build-site.sh (the files to publish)
tools/          Python: transcript search, lexicon drafts, coverage report
tests/          <module>.test.js; tests/python/ for tools
hooks/          pre-commit
docs/
```

- `js/core/` uses no browser features. The date, random numbers and storage are passed in, so tests give
  the same result every time.
- `js/ui/` holds no rules about scheduling or tracks.
- Content and imported text are inserted as text, never as HTML.
- The app makes no requests to other sites. Links, such as the report form, open only when clicked.

## Appendix A: Concept map for the first release, tracks 2–14

A summary of `data/concepts.json`, which is what the app uses and also holds the build notes. It comes
from reading tracks 1–14 of the transcript in full, and hasn't been checked against the audio. **Focus** marks the 12
concepts proposed for scheduling first; the rest support them.

| Track | Kind | Concepts | Focus |
|---|---|---|---|
| 2 | rule | -al words | yes |
| 2 | expression | es | |
| 2 | word | no | |
| 3 | rule | -ly → -mente | yes |
| 3 | rule | -ant, -ent → -ante, -ente; -ible, -able; The English j sound | |
| 4 | rule | Verbs from -ation words; A pronoun on the end of a "to" form | yes |
| 4 | rule | -ion → -ión; -tion → -ción; Two verbs together | |
| 4 | expression | quiero | |
| 4 | word | firmar; me | |
| 5 | rule | -ence, -ance → -encia, -ancia | |
| 5 | word | yo; te; lo; pero | |
| 6 | rule | Silent h | |
| 6 | expression | intento; voy | |
| 6 | word | ahora; visitar | |
| 7 | rule | voy a + "to" form | yes |
| 7 | rule | a after a verb of movement | |
| 7 | expression | te quiero | |
| 7 | word | mostrar; intentar; pasar; ver; algo; los | |
| 8 | rule | Questions | |
| 8 | expression | quiere; por qué; debo | |
| 8 | word | la, las; venir; la casa; a | |
| 9 | word | saber; sí, si; explicar | |
| 10 | rule | -o for "I" | yes |
| 10 | rule | The present for the future; -tain → -tener | |
| 10 | expression | tengo, vengo | yes |
| 10 | expression | más tarde | |
| 10 | word | comer; tarde; mañana; con; tener | |
| 11 | rule | -ar verbs: -a, -an, -as; A pronoun before a changed verb | yes |
| 11 | word | hablar; mucho | |
| 12 | rule | -er and -ir verbs: -e, -en | yes |
| 12 | rule | Two pronouns before a verb; -ity → -idad | |
| 12 | word | vender; nos; las casas; persona; claro | |
| 13 | rule | -er and -ir verbs: -es; -ary → -ario | |
| 13 | expression | puedo, puede, puedes | yes |
| 13 | word | hacer; qué; comprar; llegar; esperar | |
| 14 | rule | tengo que + "to" form | yes |
| 14 | rule | -pose → -poner | |
| 14 | expression | sé; salgo, pongo; tiene, viene | |
| 14 | word | él, ella; salir; cuándo; poner | |

## Appendix B: Draft map for later tracks

For planning only. Kinds and individual words are settled when each block is prepared.

| Track | Concept |
|---|---|
| 15, 16 | `e` → `ie`; `o` → `ue` |
| 17, 18 | "We": `-amos`; `-emos`, `-imos` |
| 20 | Present tense for the future; `nos vemos` |
| 21 | `he hablado` |
| 22 | `nosotros`, `tú`, `usted` |
| 24 | `doy`; `me/te` as "to me/to you" |
| 25 | Two pronouns attached to an infinitive (`vendérmelo`) |
| 27, 28 | `el/la`, `un/una`, adjectives; plural agreement, `son` |
| 29, 31, 33 | `estar`; `ser`; adjectives that change meaning |
| 34 | `estoy hablando` |
| 36 | Future: `hablaré` |
| 37, 38 | `le/les`; infinitives with `-se` |
| 39, 40 | `para`, `para mí`; `conmigo`, `enamorarse de` |
| 41–42 | Conditional; `me gusta`, `me gustaría` |
| 43 | `habría hablado`; `debería` |
| 46, 48, 49 | Imperfect: `-aba`; `-ía`; `era`, `iba` |
| 50, 52 | `por` and `para`; `para` for "in order to" |
| 53, 55 | `había hablado`, `buscar`; irregular participles |
| 56, 57 | `con quien`; `lo interesante`, `lo de` |
| 58–60, 64 | Preterite "I" and "he/she"; "we"; "you" and "they" |
| 61 | Imperfect and preterite together |
| 62 | `di`; `le lo` → `se lo` |
| 65, 68 | `su`, `nuestro`; `este`, `ese` |
| 69, 70 | Present subjunctive; `lo que` |
| 72, 73 | Commands: formal, plural and negative; informal positive |
| 74–76 | `para que`; `haz`, `sigo`; `hay` |
| 78–80 | `sigo hablando`; `ojalá`; `se cierra`, `se me cierra` |
| 81–83 | Past subjunctive; `es relevante que`; `si pudiera…` |
| 84–86 | `-go` verbs; `-ga` subjunctive, `cuando` + subjunctive; irregular futures |
| 87, 88 | `tuve`, `estuve`, `dije`; `hice`, `puse`, `fui` |
| 90 | Regional `vos`, `vosotros` and `le`: information only |
