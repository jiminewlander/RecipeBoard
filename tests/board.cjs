const { JSDOM } = require("jsdom"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const { indexedDB } = require("fake-indexeddb");
const wait = () => new Promise((r) => setTimeout(r, 50));
async function boot() {
  const w = new JSDOM(fs.readFileSync("docs/index.html", "utf8"), {
    url: "https://example.org/",
    runScripts: "outside-only",
  }).window;
  Object.assign(w, {
    indexedDB,
    confirm: () => true,
    AbortSignal,
    fetch: async () => ({
      ok: true,
      text: async () =>
        '<script type="application/ld+json">{"@graph":[{"@type":"Recipe","name":"Pasta","recipeIngredient":["salt"],"recipeInstructions":[{"text":"Boil"}]}]}</script>',
    }),
  });
  w.HTMLDialogElement.prototype.showModal = function () {};
  w.HTMLDialogElement.prototype.close = function () {};
  w.eval(fs.readFileSync("docs/app.js", "utf8"));
  await wait();
  return (s) => w.document.querySelector(s);
}
(async () => {
  let $ = await boot();
  $("#add").click();
  $("#url").value = "https://example.org/pasta";
  $("#pull button").click();
  await wait();
  assert.equal($("#steps").value, "Boil");
  $("#save button").click();
  await wait();
  $(".card").click();
  $("article .stars button:last-child").click();
  $("textarea").value = "Great";
  $("#update").click();
  await wait();
  $ = await boot();
  assert.match($(".card").textContent, /★★★★★/);
  $(".card").click();
  assert.equal($("textarea").value, "Great");
  $("#backup").click();
  const input = $("article input");
  await input.onchange({
    target: {
      files: [
        {
          text: async () =>
            JSON.stringify({
              version: 1,
              recipes: [
                {
                  id: "abc",
                  title: "Soup",
                  steps: ["Boil"],
                  ingredients: ["water"],
                  rating: 3,
                  notes: "",
                  url: "",
                  photo: "",
                  favorite: false,
                },
              ],
            }),
        },
      ],
    },
  });
  await wait();
  assert.match($(".card").textContent, /Soup/);
  console.log("Import, rating, notes, reload and restore passed");
})();
