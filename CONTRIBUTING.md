# Contributing to Rungs

Thanks for helping. Rungs exists to make Codeforces less confusing for new people,
so the best contributions come from noticing where newcomers get stuck.

## Getting set up

```sh
git clone <your fork>
cd rungs
npm install
npm run dev
```

Before opening a pull request, run:

```sh
npm run typecheck
npm test
npm run build
```

CI runs the same three commands.

## Where to start

- Issues labelled **good first issue** are small and well described.
- Issues labelled **idea** are open for discussion; comment before building a big one.
- New topic explanations in `src/data/tags.ts` and verdict explanations in
  `src/data/verdicts.ts` are a great first pull request.

## Guidelines

- **Plain words.** Write for someone in their first month of competitive programming.
  Sentence case, active voice, no jargon without an explanation.
- **Logic goes in `src/lib/`, with tests.** Views in `src/views/` should only turn
  data into HTML.
- **Escape API data.** Anything that came from Codeforces goes through `esc()` before
  it's put into HTML.
- **Be kind to the API.** Go through `api` in `src/api/codeforces.ts`, which spaces out
  calls and caches big responses. Don't add calls that run on every keystroke.
- **Accessibility.** Keep keyboard focus visible, use real buttons and links, and
  respect `prefers-reduced-motion`.
- **No Codeforces branding.** Don't copy their logo or make Rungs look like an
  official Codeforces page.

## Pull requests

Keep each pull request to one change. Describe what it changes and how you checked
it, and add before/after screenshots for anything visual.

## Be nice

Everyone here was a beginner once. Be patient and respectful in issues and reviews.
