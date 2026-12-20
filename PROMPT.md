# Run it in your own bedroom

Fill in the top part, then paste the whole thing into an AI agent that can run code on your computer, such as Codex with GPT-6.3 Astra, Claude Code, Cursor or Gemini CLI. You can also drop a photo of a sketch instead of typing the sizes, or build the room in [the game](https://hoodiefade.github.io/dutch-oven/) and copy this prompt from there with the room already in it.

```text
MY BEDROOM
Room, in metres                  3.6 wide, 4.2 long
Bed                              1.6 wide, headboard at the top wall, its middle is 1.8 m from the left wall
Who sleeps where                 she is on the right, seen from above with the headboard at the top
Windows, how many and where      1, right wall, 2.4 m from the top wall
Doors, how many and where        1, bottom wall, 0.8 m from the left wall
How big is the fart              usual
What else I want to test         nothing

WHAT TO DO
1. Get the repo https://github.com/HoodieFade/dutch-oven and read README.md, try.ts and src/. It simulates a "Dutch oven", he farts and pulls the blanket over her head. It finds out which of 6 ways out gets her away without one breath of it.
2. Write my bedroom into my-room.json. The format is the same as in room.json, and the README explains every field. If a size is missing, ask me and do not make it up.
3. Run it with   deno run --allow-read --allow-write try.ts my-room.json   and open my-room.svg. If Deno is not installed, ask me before you install it.
4. Show me the map, how vulnerable the room is from 0 to 100, the best way out for a loud one and for a silent one, and how far it is to the nearest window or door.
5. Find a better bedroom. Move the bed, turn it and swap sides, one change at a time, and run it again after each. Windows and doors stay where they are. Give me before and after, and only suggest a change if the number got better.
6. If I wrote something in the last line that room.json cannot hold, like a thicker blanket or a dog in the way, build it in a new file and leave src/ as it is. Say which numbers you had to guess.
7. Explain it in simple words, like to a friend. Work only inside this folder.
```

The numbers above are the example from `room.json`, change them to yours.

No agent at hand? Open `room.json`, type your sizes and run `try.ts` yourself, the [README](README.md#your-own-bedroom) shows how.
