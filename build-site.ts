// Puts the game together, web/ and src/ go into docs/
// deno run --allow-read --allow-write --allow-run=deno build-site.ts
const { success, stderr } = await new Deno.Command("deno", {
  args: [
    "bundle",
    "--platform=browser",
    "--external=three",
    "--external=three/addons/*",
    "--minify",
    "-o",
    "docs/game.js",
    "web/main.js",
  ],
  stderr: "piped",
}).output();
if (!success) {
  console.error(new TextDecoder().decode(stderr));
  Deno.exit(1);
}
await Deno.copyFile("web/index.html", "docs/index.html");
console.log(`docs/game.js, ${Math.round((await Deno.stat("docs/game.js")).size / 1024)} KB`);
