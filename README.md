<img src="logo.svg" alt="" width="72" height="72">

# Crust

A friendlier way to practise on Codeforces. Open source.

Codeforces is the best place to practise competitive programming, but its interface
assumes you already know how it works. Crust answers the three questions every
newcomer has:

- **Where am I?** Your rank on the rating ladder, how many points to the next one, and your rating graph, plus your daily streak and a weekly goal for new problems. Compare yourself with a friend, head to head, and upsolve what's left from your rounds.
- **In your language.** English, हिन्दी, Русский, Español and 中文, picked from the header (it follows your browser's language the first time).
- **What should I solve next?** Popular problems just above your level, with each topic explained in plain words. Or follow a path: ten problems on one topic, from easy to a bit harder.
- **How do I solve it?** Open any problem in Crust's editor: C++, Python, Java and more, with your draft saved as you type. Run it on the examples and see which pass. With the [Crust extension](extension/), read the statement right there and submit in one click.
- **Which contest can I join?** Upcoming rounds with countdowns in your time zone, and whether each one counts for your rating. Add rounds to your calendar with a reminder a day and half an hour before. Contest mode puts a round's problems, its clock and what you've solved on one screen, live or as a timed run of a past round.

It comes in a day and a night theme, works on phones, and is useful even before you
enter a handle: the landing page shows the next round for newcomers and three easy
problems to start with.

A "Learn the ropes" guide covers how a contest goes, what every verdict means, and
how rating and divisions work.

Crust is not affiliated with Codeforces. It only reads the public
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
  main.tsx            entry point: routes and start-up
  app/                the app shell, state store, theme, saved settings
  pages/              one React component per tab
  components/         the ladder, the rating chart, problem and contest rows
  editor/             the Monaco code editor, trimmed to the languages Crust supports
  ext/                talking to the Crust browser extension
  run/                running code on examples: browser workers for Python and JavaScript, Compiler Explorer for C++
  hooks/              small React hooks (async data, a shared clock)
  api/codeforces.ts   API client: types, rate limiting, retries, caching
  data/               ranks, topic explanations, verdict explanations
  lib/                pure logic (contest fit, problem picking, stats); fully unit-tested
extension/            the Crust browser extension (plain JavaScript, no build step)
tests/                Vitest tests for everything in lib/ and data/, and the extension's checks
```

It's React and TypeScript, built with Vite. Logic that isn't about the screen lives in
`lib/` as plain functions, so it's easy to read and test.

## Deploying

Pushing to `main` builds the site and publishes it to GitHub Pages
(`.github/workflows/pages.yml`). Turn on Pages in the repository settings with
"GitHub Actions" as the source.

## Roadmap

Crust is growing into a full place to solve Codeforces problems: read the problem,
write and run your code, and submit, all from one screen. Your account, submissions
and verdicts stay on Codeforces.

- [x] Problem workspace: a Monaco code editor beside the problem and its examples, with drafts saved per problem
- [x] Run your code on the examples: Python and JavaScript in the browser, C++ through Compiler Explorer
- [x] Crust browser extension: statements inside Crust, and Submit through your own Codeforces login with live verdicts
- [ ] Publish the extension on the Chrome Web Store and Firefox Add-ons
- [x] Contest mode: problem list, timer and solved status in one screen, plus timed runs of past contests
- [x] Problem paths: ten problems per topic from easy to harder (first ten greedy problems, and so on), with your progress
- [x] Streaks and a weekly goal, with 16 weeks of solving at a glance (the goal is stored in your browser)
- [x] Contest reminders as a calendar file download, one round or all of them
- [x] Compare two handles: ratings, head to head, topics, and what they solved that you haven't
- [x] Translations (Hindi, Russian, Spanish, Chinese)
- [x] Upsolve list: unsolved problems from rounds you took part in
- [x] Weak-topic finder: topics where your first try fails more than usual, with what to practise
- [x] Rating change estimate during and right after a round, with Codeforces' own formula
- [x] Virtual race: run a past round against a friend, with their solves appearing when they happened
- [x] Spaced review: problems you got after wrong tries come back to solve again
- [x] Post-round review: your place, rating change, how people at your rating did, and each problem
- [x] Hint ladder: one topic, then all topics, then the editorial, one step at a time
- [x] Speed drills: five easy problems against the clock, with your best time per level
- [x] Training plans: a week-by-week plan to your next rank, tracked from your submissions
- [x] Friends list: up to ten handles and who solved the most this week
- [x] Milestones: badges on Your climb worked out from your own history
- [x] Stress testing in the editor: a generator and a brute force check your solution on random tests
- [x] Code templates: save your own starter code per language
- [x] Offline mode: Crust opens and shows what it last loaded without a connection

## Contributing

Contributions are welcome, especially from people who remember being new to
Codeforces. Read [CONTRIBUTING.md](CONTRIBUTING.md) to get started and
[DESIGN.md](DESIGN.md) for the visual rules.

## License

[MIT](LICENSE)
