# All work, redesigned

Live link: https://all-work-redesign-black.vercel.app/

## My 3 questions
When someone opens this screen at 10 am, they want to know:
1. What is late?
2. What is blocked?
3. What is due today or tomorrow?

Three counters at the top answer these (10 late, 4 blocked, 7 due soon). Tap a counter and the page shows only those jobs. "Late" is counted from the `today` date in the data file, not the real date.

## What I moved, grouped and removed (and why)
**Moved.** Late, blocked and urgent jobs are at the top under "Needs attention". The most overdue come first, with a colour tag. These are the jobs someone must act on.

**Grouped.** Jobs due today or tomorrow have their own section. All other jobs are grouped by client, because the studio talks about its work client by client. Each group shows how many jobs it has and the next due date.

**Hidden behind a click.** The 9 done jobs. They need no attention, but "Show done" brings them back.

**Removed.** The old sidebar, because none of its links went anywhere. The repeated client, brand and type columns are now one short line per job. No information is lost. Every row still shows ID, client, brand, type, status, priority, owners and due date.

## Changes I made after testing
- **Due soon is 1 day, not 3.** Three days flagged 15 of 50 jobs. One day flags 7.
- **Urgent is a tag, not a fourth question.** Late, blocked and due soon describe where a job stands. Urgent is a label the studio gives it. Urgent jobs get a red tag and appear in "Needs attention".
- **Blocked jobs were hidden.** Late jobs filled the first rows, so blocked and urgent jobs sat behind "Show all". I raised the limit.
- **Empty sections.** When a counter is tapped, sections with nothing in them are now hidden.

## The three states
- **Empty:** a clear "No work yet" message.
- **5x data:** counters stay on top. Each top section shows 5 rows with a "Show all" button. Client groups start closed. Tapping a counter shows its full list.

Search and the client, owner and priority filters work on the real data. It works on phone and laptop, in light and dark themes.

## One limit
With 5x data, blocked jobs that are not late sit behind "Show all", or one tap on the Blocked counter.

## How I used AI
I used Claude to explain the brief, write the first code and explain it to me. I chose the 3 questions and the 1-day window. I noticed that urgent jobs had no special treatment, that the due-soon label was out of date, and that the two top sections behaved differently with 5x data. My question about sorting showed that blocked jobs were hidden. I made most of these edits myself, and Claude gave me a finished file for the last round.
