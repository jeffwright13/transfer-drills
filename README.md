# transfer-drills

Extra practice for learners of Language Transfer's *Complete Spanish* audio course.

You say which track you've finished. The app gives you English sentences to build in Spanish, using
what the course has taught up to that point, and shows how each one is put together. Practice is
spaced out over days, and a concept comes back in different sentences where possible.

**Some words appear before the course says them.** The course teaches you to build words from rules, so a word
becomes available with the rule that makes it. For example, *exagerar* unlocks at track 4, where you learn to
turn "-ation" words into verbs (exaggeration → *exageración* → *exagerar*), although the course first says it in
track 11.

> **Status: paused since 2026-12-30, and kept for reference.** Learners in the community already share an Anki
> deck, "Language Transfer Spanish - Sentence Recall Deck", that covers lessons 2 to 90 with audio. If you want to
> practise the course's sentences, start there. This project isn't connected with that deck.
>
> The unfinished preview is still at <https://jeffwright13.github.io/transfer-drills/>. It covers tracks 2 to 14.
> Its 69 sentences and 27 explanations of common mistakes haven't been reviewed by a fluent speaker, so some may
> be wrong. [`docs/PLAN.md`](docs/PLAN.md) says where the work stopped.

**This is an unofficial project.** It isn't affiliated with or endorsed by Language Transfer, and it
contains none of the course's audio or transcript. You need the course itself, which is free at
[languagetransfer.org](https://www.languagetransfer.org/complete-spanish).

## How you can help

Nobody is working on this at the moment. If it starts again, these would help most:

- **Fluent Spanish speakers:** the practice sentences will need reviewing.
- **Learners who know the course:** the [track map](docs/SPEC.md#appendix-a-concept-map-for-the-first-release-tracks-214)
  says what is taught where. Corrections are welcome as issues.

Please don't paste course transcripts into issues or pull requests.

## Development

Needs Node.js 22.12 or later, and Python 3 for the local server.

```bash
npm install             # also turns on the commit hook
npm test                # run the tests once
npm run test:coverage   # what CI runs
npm run check:content   # check the concepts, words and exercises in data/
npm run serve           # http://localhost:8000, this computer only
```

There is no build step: the browser runs the files as they are. The commit hook runs the tests on
the staged files and blocks the commit if they fail.

| Document | Contents |
|---|---|
| [`BRIEF.md`](docs/BRIEF.md) | What this is, and its limits |
| [`SPEC.md`](docs/SPEC.md) | How it works |
| [`DECISIONS.md`](docs/DECISIONS.md) | Why it works that way |
| [`PLAN.md`](docs/PLAN.md) | Build order and open questions |
| [`RESEARCH.md`](docs/RESEARCH.md) | Evidence, and what isn't verified |

## License

[MIT](LICENSE)
