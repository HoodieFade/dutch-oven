// Counts every night again from the CSV files and compares them with the numbers in the post.
// deno run --allow-read verify.ts
const table = async (name: string) =>
  (await Deno.readTextFile(`data/${name}.csv`)).trim().split("\n").map((line) => line.split(","));
const show = (n: number) => n.toLocaleString("en-US");
const percent = (a: number, b: number) => (a / b * 100).toFixed(1) + "%";
let bad = 0;
const check = (what: string, found: string | number, said: string | number) => {
  const same = String(found) === String(said);
  if (!same) bad++;
  console.log(`  ${same ? "ok   " : "WRONG"} ${what}, ${found}${same ? "" : `, the post says ${said}`}`);
};

const [head, ...nights] = await table("1-nights");
const ways = head.filter((h) => h.startsWith("breaths_") && h !== "breaths_asleep");
const loud = nights.filter((n) => n[1] === "loud"), silent = nights.filter((n) => n[1] === "silent");
const clean = (list: string[][], way: string) => list.filter((n) => n[head.indexOf(way)] === "0").length;

console.log(`${show(nights.length)} nights, ${show(loud.length)} loud, ${show(silent.length)} silent\n`);
console.log("nights without one breath of it");
for (const w of ways) {
  const a = clean(loud, w), b = clean(silent, w);
  console.log(
    `  ${w.slice(8).padEnd(6)} loud ${show(a).padStart(5)} ${percent(a, loud.length).padStart(6)}   silent ${
      show(b).padStart(5)
    } ${percent(b, silent.length).padStart(6)}`,
  );
}

const nose = (await table("2-his-nose")).slice(1);
const farts = (await table("0-farts")).slice(1);
console.log("\nthe post and the video");
check("nights", nights.length, 10000);
check("ways to escape", ways.length, 6);
check("she hears it and rolls, % clean", (clean(loud, "breaths_roll") / loud.length * 100).toFixed(0), 100);
check("it is silent, % clean", (clean(silent, "breaths_roll") / silent.length * 100).toFixed(0), 10);
check("nights he smells it himself", nose.filter((n) => Number(n[2]) > 8).length, 9921);

const all = (await table("3-what-if-nights")).slice(1), guesses = (await table("3-what-if")).slice(1);
const off = guesses.filter(([id, , loudOf, loudClean, silentOf, silentClean]) => {
  const mine = all.filter((n) => n[0] === id);
  const count = (sound: string) => {
    const these = mine.filter((n) => n[2] === sound);
    return [these.length, these.filter((n) => n[3] === "0").length].join();
  };
  return count("loud") !== [loudOf, loudClean].join() || count("silent") !== [silentOf, silentClean].join();
});
console.log("\nthe rest of the data");
check("farts under the blanket", farts.length, 400);
check(
  "nights point to a fart that exists",
  nights.every((n) => +n[2] >= 1 && +n[2] <= farts.length) ? "yes" : "no",
  "yes",
);
check("changed guesses that do not match their nights", off.length, 0);
console.log(bad ? `\n${bad} numbers do not match` : "\neverything matches");
if (bad) Deno.exit(1);
