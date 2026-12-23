// Recreate both reference worlds from empty maps and run matched continuations.
const fs = require("node:fs"),
  z = require("node:zlib"),
  assert = require("node:assert/strict");
const { World, initSoc, reshape } = new Function(
  ["model", "design", "society", "world"].map((k) => fs.readFileSync(k + ".js", "utf8")).join("\n") +
    ";return {World,initSoc,reshape}",
)();
const samples = () =>
  new Function(fs.readFileSync("sample.js", "utf8") + ";return [sampleData,crisisData]")().map((s) =>
    World.load(z.gunzipSync(Buffer.from(s, "base64")).toString()),
  );
if (process.argv.includes("--build")) {
  let txt = "";
  for (const [key, size, seed, count] of [
    ["sampleData", 500, 42, 144],
    ["crisisData", 256, 7, 180],
  ]) {
    const w = new World(size, seed, count);
    for (let j = 0; j < 4000; j++) w.step();
    txt += "const " + key + '="' + z.gzipSync(w.save()).toString("base64") + '";\n';
  }
  fs.writeFileSync("sample.js", txt);
}
const [a, b] = samples();
assert.equal(a.tick, 4000);
assert.equal(a.soc.first.聚居[0], 1752);
assert(a.soc.towns.some((s) => s.b.length === 15 && s.ai > 0));
assert(b.soc.heat > 0.4);
assert(a.soc.stats.战争 > 0 && a.soc.stats.发射 > 0);
const copy = World.load(a.save()),
  other = World.load(a.save());
for (let i = 0; i < 85; i++) {
  copy.step();
  other.step();
}
assert(copy.save() === other.save());
const empty = new World(64, 1, 0);
for (let j = 0; j < 400; j++) empty.step();
assert.equal(empty.soc.towns.length, 0);
const old = JSON.parse(new World().save());
delete old.wear;
delete old.soc;
old.format = "TIDE5";
const migrated = World.load(JSON.stringify(old));
migrated.step();
assert(migrated.soc);
const f = World.load(b.save());
f.cfg.food = 0;
f.cfg.upkeep = 3;
f.cfg.fertility = 0;
for (let i = 0; i < 350; i++) f.step();
assert(!f.units.length && f.soc.first.灭绝);
console.log(
  "PASS: both scenarios, replay, TIDE5 migration, extinction, AI industry, warfare and orbital flight",
);
if (process.argv.includes("--compare")) {
  const data = [];
  for (const [label, cfg] of [
    ["基准", {}],
    ["高采掘与停修复", { harvest: 2.5, restore: 0 }],
    ["节制采掘与强化修复", { harvest: 0.5, restore: 2 }],
    ["增温耦合关闭", { emissions: 0 }],
  ]) {
    const w = World.load(b.save());
    Object.assign(w.soc.rates, cfg);
    let low = w.units.length,
      max = w.soc.heat;
    for (let j = 0; j < 1000; j++) {
      w.step();
      low = Math.min(low, w.units.length);
      max = Math.max(max, w.soc.heat);
    }
    const result = {
      label,
      cfg,
      seed: w.seed,
      start: b.tick,
      end: w.tick,
      population: w.units.length,
      low,
      peakHeat: max,
      heat: w.soc.heat,
      towns: w.soc.towns.length,
      abandoned: (w.soc.stats.废弃 || 0) - (b.soc.stats.废弃 || 0),
    };
    data.push(result);
    console.log(result);
  }
  fs.writeFileSync("observations.json", JSON.stringify(data, null, 2));
}
