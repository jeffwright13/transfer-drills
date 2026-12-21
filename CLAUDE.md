# CLAUDE.md

Project rules, on top of the maintainer's global ones.

## Start here

Read the status and "Needed from the developer" at the top of `docs/PLAN.md`, then the part of
`docs/SPEC.md` you're about to change.

## Rules specific to this project

- **Never commit course material**: no transcript text, audio, or excerpts, including in tests,
  comments, issues and commit messages. Describe what a track teaches in your own words.
- **Never type in an exercise's track.** The checker computes it.
- **Only a person sets `confirmedByEar` or marks an exercise `approved`.** Don't set either yourself.
- **There is one checker**, in `js/core/`. Python in `tools/` may search and draft, but never decides
  whether an exercise is allowed.
- `js/core/` uses no browser features. Pass in the date, random numbers, storage and `fetch`.
- Insert content and imported text with `textContent`, never `innerHTML`.
- Don't build from `docs/reference/original-spec.md`; its track map is wrong.

## Docs

| File | Rule |
|---|---|
| `docs/BRIEF.md` | Change only when the fundamentals change |
| `docs/SPEC.md` | Edit in place, in the same commit as the code |
| `docs/DECISIONS.md` | Newest first; entries are immutable except for "Superseded by" lines |
| `docs/PLAN.md` | Open work first |
| `docs/RESEARCH.md` | Date and source every fact; say what isn't verified |

## Commands

`npm test`, `npm run test:coverage` (what CI runs), `npm run serve`.

Coverage minimums in `vitest.config.js` only go up.
