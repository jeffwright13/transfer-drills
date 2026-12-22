# Design review: transfer-drills user interface

_The brief given to outside models for a design review (issue #19), written 2026-12-21 for `v0.3.0`. When it
was sent, it was followed by excerpts from `SPEC.md` (§1, §2, §4, §5.1, §5.4 to §7, §10, §11), the text of
issue #19, the source of `index.html`, `css/main.css`, `js/app.js` and `js/ui/`, and screenshots of every
screen. Those were taken from the repo at `v0.3.0` and aren't kept here, because they are copies._

---

You are reviewing the user interface of a small web app and advising on a redesign. Please give concrete,
opinionated advice that a developer can act on. Don't write the whole new app. Where code makes a point
clearer, short snippets are welcome.

## The app

transfer-drills is a free, unofficial practice app for learners of Language Transfer's *Complete Spanish*,
a 90-track audio course. Learners set the highest track they've finished. The app then shows English
sentences built only from what the course has taught so far. The learner says the Spanish aloud, reveals
the answer, and grades themselves. Grades feed a spaced-repetition schedule kept per concept.

- Live preview: https://jeffwright13.github.io/transfer-drills/ (unannounced; sentences not yet reviewed)
- Source: https://github.com/jeffwright13/transfer-drills at tag `v0.3.0`. The files that matter for this
  review are included with this brief, so you don't need to fetch anything.
- Users: adult self-learners, mostly on phones and tablets, some on laptops and desktops. Many practise in
  short sessions, sometimes one-handed.

## The core loop, which matters most

1. An English prompt appears, sometimes with a cue such as "(you = informal)".
2. The learner says the Spanish aloud, then presses **Reveal** (`Space`).
3. The Spanish appears with its build steps. Each word and step can be tapped to open a detail panel
   (meaning, form, the rule behind it, common mistakes, other sentences).
4. The learner grades it: **Missed** (`1`), **Slow** (`2`), **Got it** (`3`), and sometimes **I know this**
   (`4`). Each button shows when the item comes back. `U` undoes the last grade.
5. After **Missed**, the learner may be asked which part went wrong (one button per part, plus
   "Something else / not sure"); `Enter` accepts the suggested one.
6. A summary ends the session.

A session is usually 15 prompts, so this loop runs hundreds of times a week. Every extra movement of the
eye, thumb or mouse counts.

## What the maintainer wants

In their words: lay out the UI "so it can be used both by laptops/desktops and mobiles running browsers,
with natural buttons/keys/clicks for Reveal, and Missed/Slow/Got-It", and a general revamp, because it
"is a bit clunky (although it works)".

Problems already noticed (see the GitHub issue text that follows):

- One narrow 40rem column at every size, so a laptop shows mostly empty space.
- Phones show key labels such as `Space` and `1`, which mean nothing on a touchscreen. On a computer,
  nothing points out that the keys exist.
- **Reveal** and the grade buttons move up and down with the length of the prompt and answer.
- The look is mostly Pico CSS defaults.

## Fixed constraints

These are decided. Point out a real cost if you see one, but design within them:

- Plain HTML, CSS and JavaScript ES modules. No framework, no build step, no bundler. The site is static,
  on GitHub Pages.
- No requests to other sites: no web fonts, CDNs or analytics. Pico CSS 2 is kept in the repo, and may be
  replaced if you make the case.
- Works from 360 px wide and entirely by keyboard. Results are never shown by color alone. Spanish text is
  marked `lang="es"`.
- Content is inserted with `textContent` or elements, never `innerHTML`.
- `js/core/` holds all logic and uses no browser features. `js/ui/` holds no rules about scheduling or
  tracks. The UI is rebuilt from state on each change (see `js/ui/app.js`).
- Light and dark follow the device's setting (`<meta name="color-scheme" content="light dark">`).
- Each change ships as a small, test-first pull request, so a redesign must be possible in steps.

## What to give back

1. **Diagnosis:** the main usability problems you see, most important first, with the screen and the cause.
2. **The core loop on phone and on computer:** a concrete layout for each (where Reveal and the grades sit,
   sizes, what the keys show and when), including how detail panels and the "which part went wrong" step
   fit. Say how you'd detect touch versus keyboard and mouse, and what happens on a tablet with a keyboard.
3. **The other screens:** Home, Custom practice, Summary, Profiles and first-run setup. What to merge,
   remove or move. Screens planned but not built are listed in the spec excerpt (Concepts, Examples, Words,
   Settings), so leave room for them in navigation.
4. **Visual design:** type scale, spacing, color and states, in light and dark, within the constraints.
5. **Code structure:** whether `js/ui/` should be organized differently to support this (for example how
   screens, keyboard handling and focus are managed), and whether to keep Pico.
6. **A sequence of small PRs** that gets there, each useful by itself, most valuable first.
7. **What you'd leave alone.**

Flag anything in the constraints you think is a mistake, with the reason, but don't design around it
silently.

## Screenshots

Attached separately, named `<set>-<screen>.png`. Sets: `phone` (390×844, light), `laptop` (1280×800,
light), `dark` (390×844, dark). Screens: `1-setup`, `2-home`, `3-prompt`, `4-answer`, `5-blame` (if
present), `6-summary`, `7-profiles`, `8-busy` (the profile is open in another tab), `9-word` and `10-more`
(a word's detail panel), `11-part` (a part's detail panel), `12-custom`, `13-ahead` (a later-track
sentence in custom practice), `14-results` (custom practice results).

The sentences in the screenshots and code are the app's own, written for it; none come from the course.
