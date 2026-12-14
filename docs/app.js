const $ = (s) => document.querySelector(s),
  modal = $("dialog"),
  body = $("article");
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const web = (s) => /^https?:\/\//i.test(s);
let recipes = [],
  filter = 0,
  db;
const openDB = indexedDB.open("RecipeBoard-v1", 1);
openDB.onupgradeneeded = () => openDB.result.createObjectStore("board");
openDB.onerror = () => alert("Local storage unavailable");
openDB.onsuccess = () => {
  db = openDB.result;
  const read = db.transaction("board").objectStore("board").get("recipes");
  read.onsuccess = () => {
    recipes = read.result || [];
    render();
    const link = new URLSearchParams(location.hash.slice(1)).get("import");
    if (web(link)) {
      editor();
      $("#url").value = link;
      history.replaceState(null, "", location.pathname + location.search);
    }
  };
};
function commit(list) {
  const tx = db.transaction("board", "readwrite");
  tx.objectStore("board").put(list, "recipes");
  tx.oncomplete = () => {
    recipes = list;
    modal.close();
    render();
  };
  tx.onabort = () => alert("Could not save. Check storage space.");
}
function render() {
  const grid = $("#grid");
  grid.replaceChildren();
  for (const r of recipes) {
    if (
      (filter === 1 && !r.favorite) ||
      (filter === 2 && r.rating) ||
      ![r.title, ...r.ingredients]
        .join(" ")
        .toLowerCase()
        .includes($("#search").value.toLowerCase())
    )
      continue;
    const card = document.createElement("button");
    card.className = "card";
    card.innerHTML =
      (r.photo
        ? '<img alt="" src="' + esc(r.photo) + '">'
        : "<i>" + esc(r.title[0]) + "</i>") +
      "<div><small>" +
      (r.favorite ? "♥ · " : "") +
      r.ingredients.filter((x) => !x.endsWith(":")).length +
      " INGREDIENTS</small><h3>" +
      esc(r.title) +
      '</h3><span class="stars">' +
      ("★".repeat(r.rating) || "To try") +
      "</span></div>";
    card.onclick = () => view(r);
    grid.append(card);
  }
  if (!grid.children.length) {
    grid.innerHTML = recipes.length
      ? "<p>No matches in this collection.</p>"
      : '<div class="empty"><h2>What’s cooking?</h2><p>Start your collection with a recipe link or a handwritten favorite.</p><button class="green">＋ Add your first recipe</button></div>';
    if (!recipes.length) $("#grid button").onclick = editor;
  }
}
$("#search").oninput = render;
document.querySelectorAll("nav button").forEach(
  (b, i) =>
    (b.onclick = () => {
      $("nav .on").className = "";
      b.className = "on";
      filter = i;
      render();
    }),
);
$("#close").onclick = () => modal.close();
function show(html) {
  body.innerHTML = html;
  modal.showModal();
  modal.scrollTop = 0;
}
function view(r) {
  show(
    "<h2>" +
      esc(r.title) +
      "</h2>" +
      `<img id="savedPhoto" alt="Recipe photo" ${r.photo ? 'src="' + esc(r.photo) + '"' : "hidden"}>
      <label><span id="photoLabel">${r.photo ? "Replace" : "Add"} photo</span><input id="newPhoto" type="file" accept="image/*"></label>
      <button id="clearPhoto" ${r.photo ? "" : "hidden"}>Remove photo</button>
      <p role="status" id="photoStatus"></p>` +
      (r.url
        ? '<a target="_blank" rel="noopener" href="' +
          esc(r.url) +
          '">Original recipe ↗</a>'
        : "") +
      "<h3>Ingredients</h3>" +
      r.ingredients
        .map((x) =>
          x.endsWith(":")
            ? "<h4>" + esc(x) + "</h4>"
            : '<label><input type="checkbox"> ' + esc(x) + "</label>",
        )
        .join("") +
      "<h3>Directions</h3><ol>" +
      r.steps.map((x) => "<li>" + esc(x) + "</li>").join("") +
      '</ol><h3>My rating</h3><div class="stars"></div><label><input id="fav" type="checkbox"> Favorite</label><label>My notes<textarea></textarea></label><button class="green" id="update">Save changes</button> <button id="remove">Delete</button>',
  );
  let rating = r.rating,
    currentPhoto = r.photo;
  const picker = $("#newPhoto"),
    image = $("#savedPhoto"),
    clear = $("#clearPhoto"),
    message = $("#photoStatus"),
    save = $("#update"),
    photoLabel = $("#photoLabel");
  function changePhoto(src) {
    currentPhoto = src;
    if (src) image.src = src;
    else image.removeAttribute("src");
    image.hidden = clear.hidden = !src;
    photoLabel.textContent = src ? "Replace photo" : "Add photo";
    message.textContent = "Select Save changes to keep this change.";
  }
  clear.onclick = () => changePhoto("");
  picker.onchange = async () => {
    if (!picker.files.length) return;
    picker.disabled = clear.disabled = save.disabled = true;
    message.textContent = "Preparing photo…";
    try {
      changePhoto(await photo(picker.files[0]));
    } catch {
      message.textContent = "Could not read this image. Try a JPEG or PNG.";
    } finally {
      picker.value = "";
      picker.disabled = clear.disabled = save.disabled = false;
    }
  };
  function stars() {
    $("article .stars").replaceChildren();
    for (let i = 1; i <= 5; i++) {
      const b = document.createElement("button");
      b.textContent = i <= rating ? "★" : "☆";
      b.ariaLabel = i + " stars";
      b.onclick = () => {
        rating = rating === i ? 0 : i;
        stars();
      };
      $("article .stars").append(b);
    }
  }
  stars();
  $("#fav").checked = r.favorite;
  $("textarea").value = r.notes;
  $("#update").onclick = () =>
    commit(
      recipes.map((x) =>
        x === r
          ? {
              ...r,
              photo: currentPhoto,
              rating,
              notes: $("textarea").value,
              favorite: $("#fav").checked,
            }
          : x,
      ),
    );
  $("#remove").onclick = () => {
    if (confirm("Delete this recipe and its notes?"))
      commit(recipes.filter((x) => x !== r));
  };
}
function clip() {
  const data = JSON.stringify({
    source: location.href,
    blocks: Array.from(
      document.querySelectorAll('script[type="application/ld+json"]'),
      (s) => s.textContent,
    ),
  });
  navigator.clipboard.writeText(data).then(
    () => alert("Copied. Paste into RecipeBoard."),
    () => prompt("Copy this recipe data", data),
  );
}
function instagram(link) {
  try {
    return /(^|\.)instagram\.com$/i.test(new URL(link).hostname);
  } catch {
    return false;
  }
}
function parseCaption(text, source) {
  const lines = text
    .replace(/^.*?\bcomments?\s*[-–].*?:\s*["“]?/i, "")
    .split(/[\r\n\u2028\u2029]+/)
    .map((x) => x.trim().replace(/^[-•▪*]\s*/, ""))
    .filter(Boolean);
  const start = lines.findIndex((x) =>
    /^(?:ingredients?|what you(?:’|')ll need)\s*:?$/i.test(x),
  );
  const end = lines.findIndex(
    (x, i) =>
      i > start &&
      /^(?:directions|method|instructions|steps|preparation|how to make it)\s*:?$/i.test(
        x,
      ),
  );
  if (start < 0 || end <= start + 1)
    throw Error(
      "Include separate Ingredients and Method headings, each on its own line.",
    );
  const ingredients = lines.slice(start + 1, end);
  const steps = [];
  for (const line of lines.slice(end + 1)) {
    if (/^(?:#|@|follow\b|save this\b)/i.test(line)) break;
    const step = line
      .replace(/^(?:step\s*)?\d+[.):]\s*/i, "")
      .replace(/["”]\.?$/, "")
      .trim();
    if (step) steps.push(step);
  }
  if (!steps.length)
    throw Error("Include the cooking directions below Method.");
  return {
    title: lines.slice(0, start).find((x) => !x.startsWith("@")) || "",
    ingredients,
    steps,
    source,
  };
}
function extract(raw) {
  const template = document.createElement("template");
  let blocks, source, page;
  try {
    const json = JSON.parse(raw);
    if (typeof json?.[0]?.content?.rendered === "string")
      return extract(json[0].content.rendered);
    blocks = json.blocks || [raw];
    source = json.source;
  } catch {
    template.innerHTML = raw;
    page = template.content.cloneNode(true);
    source = page.querySelector('link[rel="canonical"]')?.getAttribute("href");
    const caption = page
      .querySelector('meta[name="description"]')
      ?.getAttribute("content");
    if (caption && /ingredients/i.test(caption)) {
      try {
        return parseCaption(
          caption,
          source ||
            page
              .querySelector('meta[property="og:url"]')
              ?.getAttribute("content"),
        );
      } catch {}
    }
    blocks = Array.from(
      template.content.querySelectorAll('script[type="application/ld+json"]'),
      (s) => s.textContent,
    );
  }
  function find(o) {
    if (o && typeof o === "object") {
      if ([o["@type"]].flat().includes("Recipe")) return o;
      for (const v of Object.values(o)) {
        const match = find(v);
        if (match) return match;
      }
    }
  }
  for (const block of blocks) {
    let r;
    try {
      r = find(JSON.parse(block));
    } catch {
      continue;
    }
    if (!r?.name || !r.recipeIngredient?.length || !r.recipeInstructions)
      continue;
    const clean = (x) => {
      template.innerHTML = String(x);
      return template.content.textContent.trim();
    };
    const steps = (x) =>
      Array.isArray(x)
        ? x.flatMap(steps)
        : x?.itemListElement
          ? steps(x.itemListElement)
          : clean(x?.text || x?.name || x || "").split(/\n+/);
    const image = [r.image].flat()[0];
    const result = {
      title: clean(r.name || ""),
      ingredients: [r.recipeIngredient || []].flat().map(clean),
      steps: steps(r.recipeInstructions),
      image: image?.url || image,
      source,
    };
    if (result.ingredients.some(Boolean) && result.steps.some(Boolean))
      return result;
  }
  for (const card of page?.querySelectorAll(
    '.wprm-recipe-container, [itemtype$="/Recipe"]',
  ) || []) {
    const text = (node) => node?.textContent.replace(/\s+/g, " ").trim();
    const lines = (selector) =>
      Array.from(card.querySelectorAll(selector), text).filter(Boolean);
    const title = text(
      card.querySelector('.wprm-recipe-name,[itemprop="name"]'),
    );
    const ingredients = lines(
      '.wprm-recipe-ingredient,[itemprop="recipeIngredient"]',
    );
    const steps = lines(
      '.wprm-recipe-instruction-text,[itemprop="recipeInstructions"]',
    );
    const img = card.querySelector(
      '.wprm-recipe-image img,img[itemprop="image"]',
    );
    if (title && ingredients.length && steps.length)
      return {
        title,
        ingredients,
        steps,
        source,
        image: img?.getAttribute("data-src") || img?.getAttribute("src"),
      };
  }
  if (page) {
    const lines = (s) =>
      Array.from(page.querySelectorAll(s), (node) =>
        node.textContent.replace(/\s+/g, " ").trim(),
      ).filter(Boolean);
    const title = lines("h1")[0],
      ingredients = lines(".ingredient-lists li"),
      steps = lines(".directions .direction").map((line) =>
        line.replace(/^Step\s*\d+\s*/i, ""),
      );
    if (title && ingredients.length && steps.length)
      return {
        source,
        title,
        ingredients,
        steps,
        image: page
          .querySelector('meta[property="og:image"]')
          ?.getAttribute("content"),
      };
  }
  throw Error("No structured recipe found.");
}
async function importRecipe(input, status) {
  const url = new URL(input);
  url.hash = "";
  const slug = url.pathname.split("/").filter(Boolean).pop();
  const routes = [url];
  const fallback = $("#fallback");
  fallback.hidden = true;
  if (slug && !instagram(input) && !/(^|\.)delish\.com$/i.test(url.hostname)) {
    const key = encodeURIComponent(decodeURIComponent(slug));
    routes.push(
      new URL(
        "/wp-json/wp/v2/posts?slug=" + key + "&_fields=title,content",
        url,
      ),
      new URL(
        "/?rest_route=/wp/v2/posts&slug=" + key + "&_fields=content",
        url,
      ),
    );
    fallback.querySelector("a").href = routes[2].href;
  }
  const results = [];
  for (const [i, link] of routes.entries()) {
    if (!status.isConnected) throw Error();
    status.textContent = [
      "Reading recipe…",
      "Checking WordPress…",
      "Checking alternate WordPress route…",
    ][i];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(link.href, {
        credentials: "omit",
        signal: controller.signal,
      });
      if (!res.ok) {
        results.push("HTTP " + res.status);
        continue;
      }
      const raw = await res.text();
      try {
        return extract(raw);
      } catch {
        results.push("no recipe found");
      }
    } catch {
      results.push(
        controller.signal.aborted ? "timed out" : "request blocked or offline",
      );
    } finally {
      clearTimeout(timer);
    }
  }
  fallback.hidden = routes.length < 2;
  throw Error(
    results
      .map((v, i) => ["Page", "WordPress", "Alternate"][i] + ": " + v)
      .join(" · "),
  );
}
async function photo(blob) {
  const img = await createImageBitmap(blob),
    canvas = document.createElement("canvas");
  const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
  canvas.width = img.width * scale;
  canvas.height = img.height * scale;
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return canvas.toDataURL("image/jpeg", 0.83);
}
function editor() {
  show($("#editor").innerHTML);
  const status = $("#status"),
    preview = $("#preview"),
    url = $("#url"),
    file = $("#file");
  $("#clip").href = "javascript:(" + clip.toString() + ")()";
  function display(src) {
    preview.src = src;
    preview.hidden = false;
  }
  const social = $("#social"),
    caption = $("#caption");
  url.oninput = () => {
    if (instagram(url.value)) social.open = true;
  };
  $("#readCaption").onclick = () => load(false, null, true);
  const controls = [
    $("#readCaption"),
    $("#pull button"),
    $("#parse"),
    url,
    $("#recipeFile"),
  ];
  async function load(direct, localFile, fromCaption = false) {
    controls.forEach((el) => (el.disabled = true));
    status.textContent = "Reading recipe…";
    try {
      if (direct && !web(url.value)) throw Error();
      const r = fromCaption
        ? parseCaption(caption.value, url.value)
        : direct
          ? await importRecipe(url.value, status)
          : extract(localFile ? await localFile.text() : $("#raw").value);
      if (!status.isConnected) return;
      if (typeof r.source === "string" && web(r.source)) url.value = r.source;
      else if (localFile) url.value = "";
      $("#title").value = r.title;
      $("#ingredients").value = r.ingredients.join("\n");
      $("#steps").value = r.steps.join("\n");
      if (!file.files.length) preview.hidden = true;
      status.textContent = "Review the recipe before saving.";
      if (r.image && !file.files.length)
        try {
          const link = new URL(r.image, url.value || location.href);
          if (!web(link.href)) throw Error();
          const res = await fetch(link, {
            credentials: "omit",
            signal: AbortSignal.timeout(8000),
          });
          const src = await photo(await res.blob());
          if (!file.files.length) display(src);
        } catch {
          status.textContent +=
            " Photo unavailable. Choose a local photo if desired.";
        }
    } catch (err) {
      if (!status.isConnected) return;
      if (fromCaption || (direct && instagram(url.value))) {
        social.open = true;
        status.textContent = fromCaption
          ? err.message
          : "Instagram didn’t return a readable recipe. Copy the post caption and paste it above.";
        caption.focus();
        return;
      }
      status.textContent = direct
        ? "Try a saved HTML file below. " + (err.message || "Check the URL.")
        : "No recipe found. Choose a saved HTML page or try Clip recipe.";
      if (status.isConnected)
        $("#more").open = !direct || !$("#fallback").hidden;
    } finally {
      controls.forEach((el) => (el.disabled = false));
    }
  }
  $("#pull").onsubmit = (e) => {
    e.preventDefault();
    load(true);
  };
  $("#recipeFile").onchange = async (e) => {
    const input = e.target,
      selected = input.files[0];
    if (!selected) return;
    input.value = "";
    if (selected.size > 15000000) {
      status.textContent = "Choose an HTML or JSON file smaller than 15 MB.";
      return;
    }
    await load(false, selected);
  };
  $("#parse").onclick = () => load(false);
  file.onchange = async () => {
    try {
      display(await photo(file.files[0]));
    } catch {
      status.textContent = "Choose a readable photo.";
    }
  };
  $("#save").onsubmit = (e) => {
    e.preventDefault();
    const lines = (id) =>
      $(id)
        .value.split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
    const r = {
      id: crypto.randomUUID(),
      title: $("#title").value.trim(),
      url: web(url.value) ? url.value : "",
      ingredients: lines("#ingredients"),
      steps: lines("#steps"),
      notes: $("#notes").value,
      rating: 0,
      favorite: false,
      photo: preview.hidden ? "" : preview.src,
    };
    if (!r.title || !r.ingredients.length || !r.steps.length)
      return alert("Include a title, ingredients and directions.");
    commit([r, ...recipes]);
  };
}
$("#add").onclick = editor;
function valid(r) {
  return (
    r &&
    ["id", "title", "notes", "url", "photo"].every(
      (k) => typeof r[k] === "string",
    ) &&
    r.title.trim() &&
    (!r.url || web(r.url)) &&
    (!r.photo || /^data:image\/jpeg;base64,[a-z0-9+/]+=*$/i.test(r.photo)) &&
    [r.ingredients, r.steps].every(
      (a) =>
        Array.isArray(a) && a.length && a.every((s) => typeof s === "string"),
    ) &&
    typeof r.favorite === "boolean" &&
    Number.isInteger(r.rating) &&
    r.rating >= 0 &&
    r.rating <= 5
  );
}
$("#backup").onclick = () => {
  show(
    '<h2>Backups</h2><p>Includes photos and private notes. Keep this file somewhere safe or open it in the iOS viewer.</p><button id="export">Download JSON</button><label>Restore from backup (replaces this board)<input type="file" accept=".json"></label>',
  );
  $("#export").onclick = () => {
    const a = document.createElement("a");
    a.download = "RecipeBoard.json";
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ version: 1, recipes })], {
        type: "application/json",
      }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };
  $("article input").onchange = async (e) => {
    try {
      const data = JSON.parse(await e.target.files[0].text());
      if (
        data.version !== 1 ||
        !Array.isArray(data.recipes) ||
        !data.recipes.every(valid)
      )
        throw Error();
      if (
        confirm("Replace your board with " + data.recipes.length + " recipes?")
      )
        commit(data.recipes);
    } catch {
      alert("Invalid RecipeBoard backup. No changes made.");
    }
  };
};
