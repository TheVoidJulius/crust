# Crust design notes

Subject: a friendly companion for people new to Codeforces.
Audience: students who just made an account and feel lost in the original UI.
Primary job: answer "where am I, what should I solve next, which contest can I join?"

## Big idea
The Codeforces rating ladder (Newbie grey, Pupil green, Specialist cyan, Expert blue...)
is the one thing every competitive programmer recognises. Crust draws it as a real ladder:
two rails, a coloured rung where each rank starts, and a marker at your exact rating
that climbs into place. On phones the ladder lies down as a strip under the header.
The interface takes on the colour of your rank.

## Themes
Two themes, Day and Night, chosen from the system setting until someone picks one.
Every colour is a CSS variable in `src/styles.css`, including one per rank
(`--r-newbie` ... `--r-lgm`), so ranks stay readable on both backgrounds.

| Token | Day | Night |
| --- | --- | --- |
| paper | #F3F5F8 | #121A2B |
| surface | #FFFFFF | #1A2338 |
| ink | #172033 | #E8ECF4 |
| muted | #5A6478 | #9AA6BC |
| rule | #D9DEE7 | #2C3753 |

Type: Bricolage Grotesque for headings, Instrument Sans for body,
JetBrains Mono only for real data (problem codes like 1900A, ratings, judge verdicts).

## Rules
- Borrow the vernacular of competitive programming: problemset-style rows, verdicts
  printed the way the judge prints them, rank colours on every rating.
- Surfaces are rare. The rating chart and the next contest sit on a surface; everything
  else is separated by rules and spacing, not boxed into identical cards.
- Numbers only where content is a real sequence (the "first contest" steps).
- Plain words: every verdict and topic is explained.
- One moment of motion: the marker climbing the ladder when a handle loads.
- Phones get a bottom tab bar, and the ladder stays visible as a strip.
