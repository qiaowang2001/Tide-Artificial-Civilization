const fs = require("node:fs"),
  assert = require("node:assert/strict");
const { World, level, express, types } = new Function(
  ["model", "design", "world"].map((f) => fs.readFileSync(f + ".js", "utf8")).join("\n") +
    "; return {World,level,express,types}",
)();
const w = new World();
assert.equal(new Set(w.map).size, 12);
assert.equal(w.map.length, 250000);
assert(w.units.every((a) => !a.lv && a.g.length === 48 && !a.m && !a.f));
assert.equal(new World(768).map.length, 589824);
let v = World.load(w.save());
for (let i = 0; i < 180; i++) {
  w.step();
  v.step();
}
assert(w.births > 0 && w.muts > 0);
assert(w.units.filter((a) => a.gen).every((a) => a.m !== a.f && a.m && a.f));
assert.equal(w.save() === v.save(), true);
const g = Array(24).fill(0.14).concat(Array(24).fill(0.88));
v.cfg.cross = 1;
v.cfg.mutation = 0;
for (let j = 0; j < 30; j++) {
  const x = v.gamete(g);
  for (let k = 0; k < 24; k += 6) assert.deepEqual(new Set(x.slice(k, k + 6)), new Set([0.14, 0.88]));
}
assert.equal(level(express(Array(48).fill(0.16))), 0);
assert.equal(level(express(Array(48).fill(0.8))), 4);
const h = Array(48).fill(0.8);
h[14] = h[38] = 0;
assert(level(express(h)) < 4);
v.paint(0, 4, 9);
assert.equal(v.map[499], 9);
v.disaster(0, 4, 0, 3, 1);
assert.equal(v.map[499], 8);
assert(!v.within(0, 3 * 500 + 3, 4));
for (let i = 0; i < 4; i++) v.step();
assert.equal(v.fields.length, 0);
const report = [];
for (const seed of [7, 42, 101])
  for (const t of [7, 8]) {
    const v = new World(128, seed, 0);
    v.map.fill(t);
    Object.assign(v.cfg, { fertility: 0, mutation: 0, hunt: 0 });
    for (let j = 0; j < 100; j++) {
      const g = v.dna(0);
      for (const x of [0, 24]) {
        g[x + 10] = 0.18;
        g[x + 12] = 0.75;
        g[x + 13] = 0.5;
      }
      for (const temp of [0.09, 0.94]) {
        const f = g.slice();
        f[11] = f[35] = temp;
        v.add(128 * (6 + 10 * ((j / 10) | 0)) + 10 * (j % 10) + (temp < 0.5 ? 4 : 9), f, 0, 0, 0, -1);
      }
    }
    for (let j = 0; j < 15; j++) v.step();
    const cold = v.units.filter((a) => a.p.z[11] < 0.5).length,
      hot = v.units.length - cold;
    report.push({ seed, terrain: types[t], cold, hot });
    assert(t === 7 ? cold > hot : hot > cold);
  }
console.log("PASS: terrain, inheritance, crossover, gates, disasters, deterministic resume, selection");
if (process.argv.includes("--long")) {
  const runs = [];
  for (const [seed, mutation] of [
    [42, 0.075],
    [42, 0],
    [101, 0.075],
    [7, 0.075],
  ]) {
    const v = new World(500, seed, 144);
    v.cfg.mutation = mutation;
    for (let i = 0; i < 6000; i++) v.step();
    if (seed === 42 && mutation) {
      const z = require("node:zlib").gzipSync(v.save()).toString("base64");
      fs.writeFileSync("sample.js", "const sampleData='" + z + "';\n");
    }
    if (!mutation) assert.equal(v.muts + v.counts[2] + v.counts[3], 0);
    const result = {
      seed,
      mutation,
      tick: v.tick,
      n: v.units.length,
      extant: new Set(v.units.map((a) => a.sp)).size,
      wise: v.units.filter((a) => a.lv === 4).length,
      firstWise: v.first[4]?.[0] ?? null,
      counts: v.counts,
      first: v.first,
    };
    console.log(JSON.stringify(result));
    runs.push(result);
  }
  fs.writeFileSync("observations.json", JSON.stringify({ report, runs }, null, 2));
}
