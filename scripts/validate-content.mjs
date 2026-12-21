import { createHash } from "node:crypto";
import Ajv2020 from "ajv/dist/2020.js";
import { readFileSync } from "node:fs";
const content = JSON.parse(readFileSync("content/onboarding.json", "utf8"));
const schema = JSON.parse(
  readFileSync("content/onboarding.schema.json", "utf8"),
);
const validate = new Ajv2020({ allErrors: true }).compile(schema);
if (!validate(content))
  throw new Error(JSON.stringify(validate.errors, null, 2));
if (new Set(content.origins.map((x) => x.id)).size !== 4)
  throw new Error("Duplicate origin IDs");
if (new Set(content.origins.map((o) => o.lens)).size !== 4)
  throw Error("Expected distinct prologues");
for (const { lens } of content.origins) {
  const world = content.worlds[lens];
  for (const offer of world.vendor.stock) {
    if (
      !Object.hasOwn(content.goods, offer.item) ||
      (offer.currency !== "copper" &&
        !Object.hasOwn(content.goods, offer.currency)) ||
      offer.item === offer.currency ||
      (offer.sell ?? 0) >= offer.buy
    )
      throw Error("Invalid shop offer in " + lens);
  }
  validateRoutes(lens, world, world.spawn, [
    world.spawn,
    world.warden,
    { x: world.warden.x - 48, y: world.warden.y + 44 },
    world.contact,
    world.clue,
    world.cart,
    { x: 2200, y: 788 },
    { x: 2890, y: 705 },
    { x: 3305, y: 824 },
    world.vendor,
    ...world.targets,
    { x: 933, y: 966 },
    { x: 885, y: 1010 },
  ]);
}
const regions = JSON.parse(readFileSync("content/regions.json", "utf8"));
for (const [id, world] of Object.entries(regions)) {
  if (
    world.peaceful
      ? world.posts.length !== { thamlang: 11, sanmon: 6, dongphu: 1 }[id] ||
        world.spawns.length !== 0 ||
        !!world.boss
      : world.posts.length !== 5 ||
        world.spawns.length !== 33 ||
        !Number.isInteger(world.art) ||
        world.art < 0 ||
        world.art >= 5 ||
        !world.boss ||
        !world.beast
  )
    throw Error("Invalid region " + id);
  const arrivals = world.posts.map((p) => ({ x: p.x - 48, y: p.y + 44 }));
  validateRoutes(id, world, arrivals[0], [
    ...world.posts,
    ...arrivals,
    ...world.spawns,
  ]);
}
function validateRoutes(lens, world, spawn, points) {
  const blocked = (x, y) =>
    world.obstacles.some(
      (r) =>
        x > r.x - 18 &&
        x < r.x + r.width + 18 &&
        y > r.y - 18 &&
        y < r.y + r.height + 18,
    );

  for (const p of points) {
    if (
      blocked(p.x, p.y) ||
      p.x < 40 ||
      p.y < 40 ||
      p.x > world.width - 40 ||
      p.y > world.height - 40
    )
      throw new Error(`Invalid interaction point: ${JSON.stringify(p)}`);
  }
  // Flood-fill the actual movement footprint, then confirm an in-range cell for every objective.
  const step = 20,
    start = [Math.round(spawn.x / step), Math.round(spawn.y / step)];
  const seen = new Set([start.join(",")]),
    queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx,
        ny = y + dy,
        key = `${nx},${ny}`;
      if (
        seen.has(key) ||
        nx * step < 40 ||
        ny * step < 40 ||
        nx * step > world.width - 40 ||
        ny * step > world.height - 40 ||
        blocked(nx * step, ny * step)
      )
        continue;
      seen.add(key);
      queue.push([nx, ny]);
    }
  }
  for (const p of points)
    if (
      !queue.some(([x, y]) => Math.hypot(x * step - p.x, y * step - p.y) <= 80)
    )
      throw new Error(`Unreachable point: ${JSON.stringify(p)}`);
  console.log(
    `${lens}: ${seen.size} reachable cells, all objectives accessible`,
  );
}

const alchemy = JSON.parse(readFileSync("content/alchemy.json", "utf8"));
const herbs = new Set(alchemy.names.map((_, i) => "herb" + i));
if (
  herbs.size !== 248 ||
  new Set(alchemy.names).size !== 248 ||
  alchemy.groups.length !== 31
)
  throw Error("Invalid herbal catalog");
const used = new Set();
for (const { product, ingredients } of alchemy.recipes) {
  if (
    !Object.hasOwn(alchemy.potions, product) ||
    ingredients.length !== (product === "blood" ? 3 : 4) ||
    new Set(ingredients).size !== ingredients.length ||
    ingredients.some((id) => !herbs.has(id))
  )
    throw Error("Invalid formula");
  ingredients.forEach((id) => used.add(id));
}
if (used.size !== herbs.size) throw Error("Unused ingredients");
const formulas = new Set(
  alchemy.recipes.map((r) => r.ingredients.slice().sort().join(":")),
);
if (
  formulas.size !== 72 ||
  ["blood", "vigor"].some(
    (id) => alchemy.recipes.filter((r) => r.product === id).length !== 36,
  )
)
  throw Error("Incomplete or duplicate formulas");
const manifest = JSON.parse(readFileSync("art/manifest.json", "utf8"));
// The wooden bases use measured pivots. A resized sheet would put their
// feet and the collision flashes in different places.
for (const [name, width, height, cols, rows, folder = "practice"] of [
  ["cavern", 1536, 1024, 1, 1, "atlas14"],
  ["claw", 1619, 971, 5, 3, "atlas14"],
  ["folio", 1536, 1024, 1, 1, "atlas14"],
  ["halls0", 1536, 1024, 2, 2, "atlas14"],
  ["halls1", 1536, 1024, 2, 2, "atlas14"],
  ["halls2", 1536, 1024, 2, 2, "atlas14"],
  ["lacquer", 1254, 1254, 2, 4, "atlas14"],
  ["mesa", 1536, 1024, 1, 1, "atlas14"],
  ["outskirts", 1536, 1024, 1, 1, "atlas14"],
  ["pounce", 1774, 887, 5, 3, "atlas14"],
  ["quarter0", 1536, 1024, 1, 1, "atlas14"],
  ["quarter1", 1536, 1024, 1, 1, "atlas14"],
  ["quarter2", 1536, 1024, 1, 1, "atlas14"],
  ["quarter3", 1536, 1024, 1, 1, "atlas14"],
  ["sanctum", 1536, 1024, 1, 1, "atlas14"],
  ["terraces", 1536, 1024, 1, 1, "atlas14"],
  ["sect", 1536, 1024, 1, 1, "society"],
  ["cave", 1536, 1024, 1, 1, "society"],
  ["people", 1448, 1086, 4, 3, "society"],
  ["ore", 1254, 1254, 3, 3, "society"],
  ["court", 1672, 941, 1, 1],
  ["dummy", 2172, 724, 4, 1],
  ["brushes", 1254, 1254, 4, 4],
]) {
  const source = "art/generated/" + folder + "/" + name + ".png";
  const asset = manifest.assets.find((a) => a.source === source);
  const image = readFileSync(source);
  if (
    !asset ||
    asset.width !== width ||
    asset.height !== height ||
    image.readUInt32BE(16) !== width ||
    image.readUInt32BE(20) !== height ||
    (asset.grid?.columns ?? 1) !== cols ||
    (asset.grid?.rows ?? 1) !== rows ||
    asset.sha256 !== createHash("sha256").update(image).digest("hex") ||
    asset.generation.promptSha256 !==
      createHash("sha256")
        .update(readFileSync(asset.generation.prompt))
        .digest("hex")
  )
    throw Error("Invalid game art " + name);
}
const hashes = new Set();
const cells = JSON.parse(
  readFileSync("apps/web-game/src/actors/costume-cells.json", "utf8"),
);
for (const name of [
  "arms-male",
  "arms-female",
  ...Array.from({ length: 16 }, (_, n) => "pair" + n),
]) {
  const source = "art/generated/costumes/" + name + ".png";
  const asset = manifest.assets.find((a) => a.source === source);
  const png = readFileSync(source);
  const hash = createHash("sha256").update(png).digest("hex");
  const width = png.readUInt32BE(16),
    height = png.readUInt32BE(20);
  const columns = name.startsWith("arms") ? 6 : 8;
  const n = Number(name.slice(4)) * 2;
  const refs =
    columns === 8
      ? ["robe" + n, "robe" + (n + 1)]
      : content.origins.map((o) => o.id);
  if (
    !asset ||
    asset.sha256 !== hash ||
    hashes.has(hash) ||
    asset.width !== width ||
    asset.height !== height ||
    asset.grid.columns !== columns ||
    asset.grid.rows !== 4 ||
    refs.join() !== asset.contentRefs.join() ||
    asset.generation.promptSha256 !==
      createHash("sha256")
        .update(readFileSync(asset.generation.prompt))
        .digest("hex") ||
    cells[name]?.length !== 4 ||
    cells[name].some(
      (row) =>
        row.length !== columns ||
        row.some(
          ([l, t, r, b, p]) =>
            !(
              0 <= l &&
              l < p &&
              p < r &&
              r < width &&
              0 <= t &&
              t < b &&
              b < height
            ),
        ),
    )
  )
    throw Error("Invalid costume poses " + source);
  hashes.add(hash);
}
for (const name of ["heroes", "origins", "tales"]) {
  const source = "art/generated/intro/" + name + ".png";
  const asset = manifest.assets.find((a) => a.source === source);
  const png = readFileSync(source);
  const hero = name === "heroes";
  const hash = createHash("sha256").update(png).digest("hex");
  if (
    !asset ||
    hashes.has(hash) ||
    hash !== asset.sha256 ||
    asset.grid.columns !== (hero ? 4 : 2) ||
    asset.grid.rows !== 2 ||
    png.readUInt32BE(16) !== (hero ? 1254 : 1536) ||
    png.readUInt32BE(20) !== (hero ? 1254 : 1024) ||
    asset.generation.promptSha256 !==
      createHash("sha256")
        .update(readFileSync(asset.generation.prompt))
        .digest("hex")
  )
    throw Error("Invalid prologue sheet " + source);
  hashes.add(hash);
}
for (const { id } of content.origins) {
  for (const body of ["male", "female"]) {
    const matches = manifest.assets.filter(
      (asset) =>
        asset.usage === "animation" &&
        asset.contentRefs.includes(id) &&
        asset.variantTags.includes(body),
    );
    if (matches.length !== 1)
      throw Error("Missing or duplicate motion for " + id + " " + body);
    const [asset] = matches;
    const png = readFileSync(asset.source);
    const hash = createHash("sha256").update(png).digest("hex");
    if (
      hashes.has(hash) ||
      hash !== asset.sha256 ||
      asset.grid.columns !== 6 ||
      asset.grid.rows !== 4 ||
      png.readUInt32BE(16) !== 1536 ||
      png.readUInt32BE(20) !== 1024 ||
      !asset.generation.references.includes("art/generated/intro/heroes.png") ||
      asset.generation.promptSha256 !==
        createHash("sha256")
          .update(readFileSync(asset.generation.prompt))
          .digest("hex")
    )
      throw Error("Invalid character motion " + asset.source);
    hashes.add(hash);
  }
}
for (const name of [
  "lang0",
  "lang1",
  "lang2",
  "lang3",
  "lotus1",
  "lotus2",
  "lotus3",
  "lotus4",
]) {
  const source = "art/generated/gallery/" + name + ".png";
  const meta = manifest.assets.find((entry) => entry.source === source);
  const image = readFileSync(source);
  const hash = createHash("sha256").update(image).digest("hex");
  const city = name.startsWith("lang");
  if (
    !meta ||
    hashes.has(hash) ||
    meta.sha256 !== hash ||
    image.readUInt32BE(16) < (city ? 1536 : 1200) ||
    image.readUInt32BE(20) < (city ? 1024 : 1200) ||
    (!city && (meta.grid?.columns !== 8 || meta.grid?.rows !== 8))
  )
    throw Error("Invalid city or ingredient artwork " + source);
  hashes.add(hash);
}
console.log("Alchemy: 248 ingredients, 72 formulas, 4 districts");
for (const name of [
  "fitting0",
  "fitting1",
  "fitting2",
  "fitting3",
  "landing",
]) {
  const source = "art/generated/gallery/" + name + ".png";
  const meta = manifest.assets.find((entry) => entry.source === source);
  const png = readFileSync(source);
  const hash = createHash("sha256").update(png).digest("hex");
  const outfit = name.startsWith("fitting");
  if (
    !meta ||
    hashes.has(hash) ||
    meta.sha256 !== hash ||
    (outfit &&
      (png.readUInt32BE(16) !== 1254 ||
        png.readUInt32BE(20) !== 1254 ||
        meta.grid?.columns !== 4 ||
        meta.grid?.rows !== 2 ||
        meta.contentRefs.length !== 8))
  )
    throw Error("Invalid character preview " + source);
  hashes.add(hash);
}
const gallery = JSON.parse(readFileSync("content/gallery.json", "utf8"));
const rows = gallery.catalog,
  arts = rows.filter((x) => x.slot === "art"),
  relics = rows.filter((x) => x.id.startsWith("relic")),
  robes = rows.filter((x) => x.slot === "robe");
const count = (list, tiers, each) =>
  Array.from(
    { length: tiers },
    (_, tier) => list.filter((x) => x.tier === tier && !x.seal).length,
  ).every((n) => n === each);
if (
  gallery.realms.length !== 6 ||
  gallery.gates.length !== 5 ||
  !count(arts, 6, 16) ||
  !count(relics, 5, 24) ||
  arts.length !== 100 ||
  relics.length !== 123 ||
  robes.length !== 32 ||
  rows.filter((x) => x.seal).length !== 7
)
  throw Error("Invalid catalogue distribution");
for (const field of ["name", "id"])
  if (new Set(rows.map((x) => x[field])).size !== 255)
    throw Error("Duplicate " + field);
if (new Set([...arts, ...relics].map((x) => x.lore)).size !== 223)
  throw Error("Repeated provenance");
if (new Set(rows.map((x) => x.sheet + ":" + x.cell)).size !== 255)
  throw Error("Reused icon");
for (const row of rows) {
  if (
    !row.name ||
    !row.lore ||
    !row.summary ||
    row.lore.includes("undefined") ||
    row.cell >=
      { robes: 32, cosmos: 36, sigils: 64, charms: 64, armory: 64 }[
        row.sheet
      ] ||
    row.cell < 0
  )
    throw Error("Invalid gallery item " + row.id);
}
// Do not count tier, name, art, cooldown, damage or a conditional bonus as
// evidence of a different core action. Check accessible entries separately.
const active = rows.filter((i) => i.damage > 0);
const playable = active.filter((i) => !i.seal);
const passives = rows.filter((i) => i.pattern === "passive");
const footprint = (i) => i.pattern + ":" + i.effect;
const variety = new Set(playable.map(footprint)).size;
if (
  active.length !== 200 ||
  playable.length !== 195 ||
  new Set(arts.map((i) => i.mana)).size !== arts.length ||
  variety < 0.8 * playable.length ||
  new Set(active.map((i) => footprint(i) + ":" + i.trigger)).size !==
    active.length ||
  new Set(passives.map((i) => i.effect)).size !== 23 ||
  new Set(active.map((i) => i.motion)).size < 65
)
  throw Error("Repeated or missing combat profiles");
for (const i of active) {
  if (
    !Number.isInteger(i.mana) ||
    i.mana <= 0 ||
    i.mana > 200 + 60 * i.tier ||
    !i.motion ||
    !i.condition ||
    !i.style ||
    !i.effect ||
    !i.trigger ||
    !i.reach ||
    !i.limit ||
    (i.trigger === "far" && i.reach < 220) ||
    (i.trigger === "pack" && i.limit === 1)
  )
    throw Error("Incomplete or unreachable technique " + i.id);
}
console.log(
  "Playable forms: " +
    variety +
    " pattern/effect pairs for " +
    playable.length +
    " actions",
);
for (const body of ["male", "female"]) {
  const wardrobe = robes.filter((x) => x.body === body);
  if (wardrobe.length !== 16) throw Error("Incomplete wardrobe");
  for (let tier = 1; tier <= 2; tier++) {
    if (
      Math.max(
        ...wardrobe.filter((x) => x.tier === tier - 1).map((x) => x.price),
      ) >=
      Math.min(...wardrobe.filter((x) => x.tier === tier).map((x) => x.price))
    )
      throw Error("Wardrobe price inversion");
  }
}
console.log(
  "Gallery: 255 distinct icons, 223 stories, 32 outfits, 7 sealed entries",
);

const craft = JSON.parse(readFileSync("content/craft.json", "utf8"));
const ores = new Map(craft.materials.map((m) => [m.id, m]));
if (
  ores.size !== 6 ||
  new Set(craft.recipes.map((r) => r.id)).size !== 10 ||
  craft.materials.some(
    (m, i) => m.icon !== 400 + i || m.price < 0 || (i >= 3 && m.price !== 0),
  )
)
  throw Error("Invalid forge catalogue");
for (const recipe of craft.recipes) {
  const e = gallery.catalog.find((e) => e.id === recipe.id);
  if (
    !e ||
    e.seal ||
    !["relic", "weapon"].includes(e.slot) ||
    !recipe.story ||
    !Object.keys(recipe.cost).length ||
    Object.entries(recipe.cost).some(
      ([id, n]) => !ores.has(id) || !Number.isInteger(n) || n <= 0,
    ) ||
    (e.tier >= 3 && !(recipe.cost.ore_thunder > 0))
  )
    throw Error("Invalid forge recipe " + recipe.id);
}
console.log("Forge: 6 materials, 10 recipes and rare boss drops");

const mounts = JSON.parse(readFileSync("content/mounts.json", "utf8"));
const poses = JSON.parse(
  readFileSync("apps/web-game/src/actors/mounts.json", "utf8"),
);
if (
  mounts.length !== 40 ||
  new Set(mounts.map((m) => m.name)).size !== 40 ||
  mounts.some(
    (m, i) =>
      m.id !== "mount" + i ||
      m.tier !== Math.floor(i / 8) ||
      (m.tier === 4
        ? m.price !== null
        : !Number.isInteger(m.price) || (i ? m.price <= 0 : m.price !== 0)) ||
      !m.lore ||
      !m.role ||
      Object.values(m.bonus).some((v) => !Number.isInteger(v) || v < 0) ||
      !Number.isInteger(m.level) ||
      m.level < 1 ||
      m.level > 60 ||
      !Number.isInteger(m.speed) ||
      m.speed < 1 ||
      m.speed > 100,
  )
)
  throw Error("Invalid mount catalog");
for (const id of [
  "riders",
  ...Array.from({ length: 4 }, (_, i) => "attire" + i),
  ...Array.from({ length: 20 }, (_, i) => "ride" + i),
]) {
  const source = "art/generated/mounts/" + id + ".png";
  const asset = manifest.assets.find((a) => a.source === source);
  if (
    !asset ||
    !asset.generation.transparent ||
    createHash("sha256").update(readFileSync(source)).digest("hex") !==
      asset.sha256 ||
    createHash("sha256")
      .update(readFileSync(asset.generation.prompt))
      .digest("hex") !== asset.generation.promptSha256 ||
    poses[id]?.frames.length !== (/^ride\d/.test(id) ? 16 : 8) ||
    poses[id].frames.some(
      ([x, y, w, h, s, t]) =>
        x < 0 ||
        y < 0 ||
        w < 120 ||
        h < 100 ||
        x + w > asset.width ||
        y + h > asset.height ||
        s < 0 ||
        s >= w ||
        t < 0 ||
        t >= h,
    )
  )
    throw Error("Invalid riding artwork " + id);
}
console.log("Mounts: 40 animals, 320 poses, 8 origin riders and 32 outfits");
for (let i = 0; i < 5; i++)
  for (const kind of ["march", "south", "props", "soil"]) {
    const base = "art/generated/realm16/",
      id = kind + i;
    const asset = manifest.assets.find((a) => a.source === base + id + ".png");
    const digest = (file) =>
      createHash("sha256").update(readFileSync(file)).digest("hex");
    if (
      !asset ||
      asset.sha256 !== digest(asset.source) ||
      asset.generation.promptSha256 !== digest(asset.generation.prompt) ||
      asset.width !== 1536 ||
      asset.height !== 1024 ||
      asset.runtimeSha256 !== digest(base + "web/" + id + ".webp")
    )
      throw Error("Invalid regional artwork " + id);
  }
console.log("Five frontiers, 20 original sheets and matching game textures");
const pairs = content.origins.map((o) => o.starters);
if (
  new Set(pairs.flat()).size !== 4 ||
  new Set(pairs.map((p) => [...p].sort().join())).size !== 4
)
  throw Error("Expected four distinct starter pairs from four arts");
for (const [id, r] of Object.entries(regions)) {
  if (!r.peaceful && !craft.materials.some((m) => m.id === r.bossOre))
    throw Error("Invalid drop " + id);
}
for (const id of [
  ...Object.keys(regions).filter((id) => !regions[id].peaceful),
  "reactions",
]) {
  const base = "art/generated/realm17/" + id;
  const asset = manifest.assets.find((a) => a.source === base + ".png");
  const digest = (file) =>
    createHash("sha256").update(readFileSync(file)).digest("hex");
  if (
    !asset ||
    asset.sha256 !== digest(asset.source) ||
    asset.runtimeSha256 !== digest(base + ".webp") ||
    asset.generation.promptSha256 !== digest(base + ".txt") ||
    (id === "reactions"
      ? asset.width !== asset.height
      : asset.width * regions[id].height !== asset.height * regions[id].width)
  )
    throw Error("Invalid game illustration " + id);
}
const shopGear = gallery.catalog.filter(
  (e) =>
    e.slot !== "art" &&
    !e.seal &&
    !craft.recipes.some((r) => r.id === e.id) &&
    !["relic0", "relic1"].includes(e.id),
);
for (const items of [
  mounts.filter((m) => m.price !== null && m.id !== "mount0"),
  shopGear.filter((e) => e.slot === "robe"),
  shopGear.filter((e) => e.slot !== "robe"),
]) {
  for (const e of items) {
    if (
      e.currency !== (e.tier >= 2 ? "stone" : "copper") ||
      !Number.isInteger(e.price) ||
      e.price <= 0 ||
      items.some((p) => p.tier < e.tier && p.price >= e.price)
    )
      throw Error("Invalid price for " + e.id);
  }
}
