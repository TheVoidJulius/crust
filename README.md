# Rungs

A friendly, open-source companion for people new to Codeforces.

Codeforces is the best place to practise competitive programming, but its interface
assumes you already know how it works. Rungs answers the three questions every
newcomer has:

- **Where am I?** Your rank on the rating ladder, how many points to the next one, and your rating graph.
- **What should I solve next?** Popular problems just above your level, with each topic explained in plain words.
- **Which contest can I join?** Upcoming rounds with countdowns in your time zone, and whether each one counts for your rating.

It comes in a day and a night theme, works on phones, and is useful even before you
enter a handle: the landing page shows the next round for newcomers and three easy
problems to start with.

A "Learn the ropes" guide covers how a contest goes, what every verdict means, and
how rating and divisions work.

Rungs is not affiliated with Codeforces. It only reads the public
[Codeforces API](https://codeforces.com/apiHelp): no login, no server, no tracking.
Your handle is saved in your own browser.

## Run it locally

You need Node.js 22 or newer.

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests
npm run build    # production build in dist/
```

## How the code is laid out

```
src/
  api/codeforces.ts   API client: types, rate limiting, retries, caching
  data/               ranks, topic explanations, verdict explanations
  lib/                pure logic (contest fit, problem picking, stats); fully unit-tested
  views/              one file per tab, plus the ladder and the rating chart
  state.ts            the app state and a tiny subscribe/update store
  router.ts           tabs and URL hash
tests/                Vitest tests for everything in lib/ and data/
```

There's no UI framework on purpose: plain TypeScript keeps the project easy to read
for people who are new to open source too.

## Deploying

Pushing to `main` builds the site and publishes it to GitHub Pages
(`.github/workflows/pages.yml`). Turn on Pages in the repository settings with
"GitHub Actions" as the source.

## Roadmap

- [ ] Problem paths: short curated sequences per topic (first ten greedy problems, and so on)
- [ ] Streaks and a weekly goal, stored locally
- [ ] Contest reminders as a calendar file download
- [ ] Compare two handles
- [ ] Translations (Hindi, Russian, Spanish, Chinese)
- [ ] Browser extension that adds hints on top of codeforces.com

## Contributing

Contributions are welcome, especially from people who remember being new to
Codeforces. Read [CONTRIBUTING.md](CONTRIBUTING.md) to get started and
[DESIGN.md](DESIGN.md) for the visual rules.

## License

[MIT](LICENSE)
