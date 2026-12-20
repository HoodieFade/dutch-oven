# The Dutch Oven

He farts, pulls the blanket over her head and laughs. Every couple knows it.

Here two people went to bed 10,000 times, and every night she tried 6 ways to get out. If she hears it, she rolls onto the floor and gets away **100% of the time**. If it's a silent one, she gets away **10% of the time**.

![Six ways out of the same fart, with the gas in infrared](media/six-ways-out.gif)

**[Play it in your own bedroom](https://hoodiefade.github.io/dutch-oven/)** · [Watch the full video](media/dutch-oven.mp4) · [How it works](#how-it-works)

## Which way out is the best

![Bar chart of six ways out, loud and silent](images/ways-out.svg)

Rolling off the bed and climbing over him both work every time she hears it. Crawling out at the feet is the worst idea, because the way out goes right past the source.

With a silent one all six are equally bad. Nothing wakes her up until the first bad breath, and by then it's too late. The 10% are the nights when the cloud never got to her nose at all.

## What happens under the blanket

![The same fart seen from above at 0.5, 1.5, 3 and 8 seconds](images/under-the-blanket.svg)

On a typical night it takes 3 seconds to get to her nose. Her ears need less than one, and that is the whole trick.

Then he lifts the edge of the blanket to check if it worked. He smells it himself on 9,921 nights out of 10,000.

## Your own bedroom

![A bedroom from above with every way out and the numbers for each](images/your-bedroom.svg)

**In the browser.** [Open the game](https://hoodiefade.github.io/dutch-oven/), drag the bed, the windows and the doors where you have them and press the button. One night plays in 3D, and your room gets a vulnerability score from 0 to 100.

**With an AI agent.** [PROMPT.md](PROMPT.md) has a form to fill in, how big the room is, where the bed is, how many windows there are and where. The game writes the same prompt for you with your room already in it. Paste it into Codex, Claude Code, Cursor or any agent that can run code. It runs your room, shows you the map and tells you what to move.

**By hand.** You need [Deno](https://deno.com), nothing else to install. Put your sizes into `room.json` and run

```sh
deno run --allow-read --allow-write try.ts
```

It runs 10,000 nights in your room in under a minute and draws the map into `room.svg`.

Look at the room from above and pick any wall as the top one. All sizes are in metres.

| In `room.json` | What to write |
| --- | --- |
| `room` | `width_m` is from the left wall to the right one, `length_m` is from the top wall to the bottom one |
| `bed` | `width_m`, and `center_m`, how far the middle of the bed is from the left wall and from the top wall |
| `turn_deg` | where the headboard is, `0` at the top, `90` on the right, `180` at the bottom, `270` on the left. Anything in between works too |
| `she_sleeps` | `"left"` or `"right"`, seen with the headboard at the top |
| `windows`, `doors` | as many as you have, each with a `wall` and `center_m` |
| `wall` | `"top"`, `"right"`, `"bottom"` or `"left"` |
| `center_m` of a window or a door | from the left wall for the top and bottom ones, from the top wall for the left and right ones |
| `fart_ml` | `"usual"`, or your own number. People measured 33 to 125 ml |

What your room changes

- **The bed.** On a wider one you lie further apart, so the cloud takes longer to get to her.
- **The walls.** If the bed stands against a wall on her side, she can't roll off. She has to find another way.
- **Windows and doors.** They don't change the first seconds under the blanket. They decide where she runs next, and between two equally good ways out the map picks the one closer to fresh air.

What the vulnerability score is made of

| Part | Points | What it counts |
| --- | --- | --- |
| Under the blanket | 40 | how often she breathes it in on the best way out that is still open, loud and silent together. Half of the nights is already all 40 |
| Walls in the way | 35 | how many of the 4 ways off the bed are shut by a wall |
| The walk to fresh air | 25 | metres to the nearest window or door she can get to, and 6 metres or more is all 25 |

The weights are ours. The bed from the video gets 41.

## How it works

1. **The fart.** Its size comes from a study that measured real ones, around 90 ml. Only one gas in it matters here, hydrogen sulfide, the one that smells like rotten eggs.
2. **The blanket.** The air under it is cut into small squares, 5 by 5 cm. A hundred times a second every square passes some gas to its neighbours. The pulled blanket pushes the air towards her head, and a little leaks out at the edges.
3. **Her.** If it's loud, her ears wake her up and she moves in under a second. If it's silent, she sleeps until she breathes it in.
4. **The way out.** Every way out is a path for her nose, through the air under the blanket and then through the room. The program knows how strong the smell is at every point of that path.
5. **The score.** She smells it from 8 parts per billion. One breath above that and the night is lost.

Every night is different. How big it is, how he pulls the blanket, how fast she is and where she is in her breath are picked at random from a range.

## What if we guessed wrong

Some of those ranges are our guesses, so we broke them on purpose.

![Clean escapes with every guess changed](images/what-if.svg)

The worst loud result is 89%, when she wakes up 4 times as slowly. Silent depends a lot on how good her nose is and how big the fart is, and it never gets above 55%. The first line says 7% and not 10%, because this test has fewer nights and fewer farts.

## Run everything again

```sh
deno run --allow-read verify.ts                  # count every night again and compare with the post
deno run --allow-read --allow-write study.ts     # run the whole study, about a minute
deno run --allow-read --allow-write charts.ts    # draw the pictures
deno run --allow-write=data rooms.ts             # 10,000 nights in all 16 beds of the game, a few minutes
deno run --allow-read --allow-write --allow-run=deno build-site.ts    # put the game together
```

The random seeds are fixed, so you get exactly the same numbers. The study is plain math on a home PC and uses no AI while it runs.

## What is inside

| Where | What |
| --- | --- |
| `data/0-farts.csv` | 400 farts and when each one gets to her nose |
| `data/1-nights.csv` | 10,000 nights, one row is one night, and the number is how many breaths of it she took on each way out |
| `data/2-his-nose.csv` | 10,000 nights when he checks if it worked |
| `data/3-what-if.csv` | clean escapes for every changed guess |
| `data/3-what-if-nights.csv` | every night behind that table |
| `data/4-rooms.json` | 4 beds and 4 sizes of a fart, 10,000 nights in each, the game takes its numbers from here |
| `src/air.ts` | the gas under the blanket and in the room |
| `src/escape.ts` | her ears, her nose, her breath and the 6 ways out |
| `src/room.ts`, `src/map.ts` | your bedroom, the way around the bed and the map |
| `src/score.ts` | the vulnerability score |
| `src/live.ts` | one night for the game, it runs in your browser |
| `web/` | the game, the 3D room and the two people |
| `docs/` | the game put together, this is what the site shows |

## What it does not know

- Nobody farted for this repo. It's math, not an experiment.
- The air under the blanket is flat, seen from above, and the blanket itself doesn't fold.
- How fast she wakes up, how tight he holds the blanket and how he pulls it are guesses.
- People smell this gas very differently. 8 ppb is the middle of 26 published measurements.
- He smells it himself only because he puts his nose under the edge. If he just lifts the blanket and sniffs the room, he smells nothing on all 10,000 nights.
- The video has a seventh way, she stays asleep and never finds out. That one isn't simulated. It comes from a sleep study where a stinky smell woke nobody in deep sleep, and it had 6 people.
- The game doesn't run 10,000 nights in your browser. It takes them from `data/4-rooms.json`, adds your walls, windows and doors, and plays one new night live.
- The 3D scenes in the video and in the game are an illustration.

## Sources

- How big it is, [Tomlin et al., Gut, 1991](https://pubmed.ncbi.nlm.nih.gov/1648028/)
- What is in it, [Suarez et al., Gut, 1998](https://pmc.ncbi.nlm.nih.gov/articles/PMC1727181)
- When people start to smell it, [Amoore, 1985](https://hero.epa.gov/hero/index.cfm/reference/details/reference_id/192034)
- Smells don't wake people in deep sleep, sounds do, [Carskadon and Herz, Sleep, 2004](https://pubmed.ncbi.nlm.nih.gov/15164891/)
- The two people in the video and in the game, [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) by Quaternius, CC0

Made by [@HoodieFade_](https://x.com/HoodieFade_). No girlfriends were harmed.
