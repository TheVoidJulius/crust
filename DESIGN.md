# Rungs design notes

Subject: a friendly companion for people new to Codeforces.
Audience: students who just made an account and feel lost in the original UI.
Primary job: answer "where am I, what should I solve next, which contest can I join?"

## Big idea
The Codeforces rating ladder (Newbie gray, Pupil green, Specialist cyan, Expert blue...)
is the one thing every competitive programmer recognises. Rungs turns it into the
spine of the app: a tall ladder on the left shows exactly where you stand and how
many points to the next rung, and the whole UI takes on the colour of your rank.

## Tokens
- Paper  #EEF1F5 (cool, graph-paper grey, not cream)
- Ink    #17202E
- Card   #FFFFFF
- Rule   #D5DBE4
- Muted  #5B6577
- Accent = your rank colour (defaults to Expert blue #2F5BE0)

Type: Bricolage Grotesque for headings, Instrument Sans for body,
JetBrains Mono only for real data (problem codes like 1900A, ratings).

## Rules
- Numbers only where content is a real sequence (the "first contest" steps).
- Plain words: "Wrong answer on test 3" is explained, tags are explained.
- One moment of motion: the "you are here" marker climbing the ladder on load.
