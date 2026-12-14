const { JSDOM } = require("jsdom"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const { indexedDB } = require("fake-indexeddb");
const wait = () => new Promise((r) => setTimeout(r, 50));
async function boot(hash = "") {
  const w = new JSDOM(fs.readFileSync("docs/index.html", "utf8"), {
    url: "https://example.org/" + hash,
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
  const win = $("#newPhoto").ownerDocument.defaultView;
  win.createImageBitmap = async (file) => ({
    width: 10,
    height: 10,
    close() {},
  });
  win.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {} });
  let data = "AAAA";
  win.HTMLCanvasElement.prototype.toDataURL = () =>
    "data:image/jpeg;base64," + data;
  for (const value of ["AAAA", "BBBB", ""]) {
    data = value;
    if (value) await $("#newPhoto").onchange.call(null); // no selection
    if (value) {
      Object.defineProperty($("#newPhoto"), "files", { value: [{}] });
      await $("#newPhoto").onchange();
    } else $("#clearPhoto").click();
    $("#update").click();
    await wait();
    $(".card").click();
    assert.equal($("#savedPhoto").hidden, !value);
    if (value) assert.ok($("#savedPhoto").src.endsWith(value));
    assert.equal($("textarea").value, "Great");
    assert.match($(".card").textContent, /★★★★★/);
  }
  $("#close").click();
  $("#add").click();
  const calls = [];
  win.fetch = async (url) => {
    calls.push(url);
    if (calls.length === 1) throw TypeError("CORS");
    if (calls.length === 2)
      return {
        ok: true,
        text: async () =>
          process.env.RB_FIXTURE
            ? fs.readFileSync(process.env.RB_FIXTURE, "utf8")
            : JSON.stringify([
                {
                  content: {
                    rendered:
                      '<div class="wprm-recipe-container"><h2 class="wprm-recipe-name">Mexican Picadillo</h2><li class="wprm-recipe-ingredient">1 onion</li><div class="wprm-recipe-instruction-text">Chop</div></div>',
                  },
                },
              ]),
      };
    return { ok: true, blob: async () => ({}) };
  };
  $("#url").value =
    "https://www.deliciouslyseasoned.com/mexican-picadillo/#recipe";
  $("#pull button").click();
  await wait();
  assert.equal(
    calls[1],
    "https://www.deliciouslyseasoned.com/wp-json/wp/v2/posts?slug=mexican-picadillo&_fields=title,content",
  );
  assert.equal($("#title").value, "Mexican Picadillo");
  if (process.env.RB_FIXTURE) {
    assert.equal($("#ingredients").value.split("\n").length, 11);
    assert.equal($("#steps").value.split("\n").length, 8);
    assert.equal($("#preview").hidden, false);
    console.log("Picadillo: 11 ingredients, 8 steps, photo URL", calls[2]);
  }
  $("#close").click();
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
  $ = await boot(
    "#import=https%3A%2F%2Fwww.deliciouslyseasoned.com%2Fmexican-picadillo%2F%23recipe",
  );
  assert.equal(
    $("#url").value,
    "https://www.deliciouslyseasoned.com/mexican-picadillo/#recipe",
  );
  const browser = $("#url").ownerDocument.defaultView;
  const alt = process.env.RB_ALT
    ? fs.readFileSync(process.env.RB_ALT, "utf8")
    : JSON.stringify([
        {
          content: {
            rendered:
              '<script type="application/ld+json">{"@type":"Recipe","name":"Mexican Picadillo","recipeIngredient":["salt"],"recipeInstructions":["Mix"]}</script>',
          },
        },
      ]);
  browser.fetch = async (url) => {
    if (String(url).includes("?rest_route="))
      return { ok: true, text: async () => alt };
    throw TypeError("blocked");
  };
  $("#pull button").click();
  await wait();
  assert.equal($("#title").value, "Mexican Picadillo");
  if (process.env.RB_ALT) {
    assert.equal($("#ingredients").value.split("\n").length, 11);
    assert.equal($("#steps").value.split("\n").length, 8);
  }
  browser.fetch = async () => {
    throw TypeError("blocked");
  };
  $("#pull button").click();
  await wait();
  assert.equal($("#fallback").hidden, false);
  assert.match($("#status").textContent, /Alternate/);
  $("#title").value = "";
  $("#raw").value = alt;
  $("#parse").click();
  await wait();
  assert.equal($("#title").value, "Mexican Picadillo");
  const sample =
    '<link rel="canonical" href="https://www.delish.com/example/"><h1>Spanish Rice</h1><ul class="ingredient-lists"><li>Rice</li></ul><ol class="directions"><li class="direction">Step 1Toast</li></ol>';
  const samples = [
    sample,
    ...process.argv.slice(2).map((path) => fs.readFileSync(path, "utf8")),
  ];
  for (const raw of samples) {
    $("#title").value = "";
    await $("#recipeFile").onchange({
      target: { files: [{ text: async () => raw }] },
    });
    assert.equal($("#title").value, "Spanish Rice");
    assert.match($("#url").value, /www.delish.com/);
    if (raw === sample) assert.equal($("#steps").value, "Toast");
    else {
      assert.equal($("#ingredients").value.split("\n").length, 13);
      assert.equal($("#steps").value.split("\n").length, 4);
    }
    assert.match($(".card").textContent, /Soup/);
  }
  $("#url").value = "https://www.instagram.com/share/example";
  let attempts = 0;
  browser.fetch = async () => {
    attempts++;
    throw Error();
  };
  $("#pull button").click();
  await wait();
  assert.equal(attempts, 1);
  assert.equal($("#social").open, true);
  $("#caption").value =
    "Rice\nIngredients:\nFor rice:\n• 1 cup rice\u2028Water\nMethod:\n1. Cook\n2. Rest\n#food";
  $("#readCaption").click();
  assert.equal($("#title").value, "Rice");
  assert.equal($("#steps").value, "Cook\nRest");
  assert.equal($("#ingredients").value, "For rice:\n1 cup rice\nWater");
  assert.equal($("#url").value, "https://www.instagram.com/share/example");
  $("#caption").value = "Missing steps";
  $("#readCaption").click();
  assert.equal($("#title").value, "Rice");
  if (process.env.REEL) {
    const raw = fs.readFileSync(process.env.REEL, "utf8");
    await $("#recipeFile").onchange({
      target: { files: [{ text: async () => raw }] },
    });
    assert.equal($("#title").value, "Buttermilk chicken tenders");
    assert.equal($("#ingredients").value.split("\n").length, 33);
    assert.equal($("#steps").value.split("\n").length, 6);
    console.log("Reel passed");
  }
  console.log("Import, rating, notes, reload and restore passed");
})();
