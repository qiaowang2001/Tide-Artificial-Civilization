"use strict";
const types = [
  "深海",
  "浅滩",
  "草甸",
  "密林",
  "沙漠",
  "湿地",
  "岩岭",
  "雪原",
  "火山",
  "酸湖",
  "晶原",
  "雪松林",
];
const colors = [
  "#214263",
  "#327783",
  "#799653",
  "#3c6949",
  "#c19559",
  "#568675",
  "#74645d",
  "#bfd2da",
  "#743d36",
  "#859d3c",
  "#58658b",
  "#578688",
];
// 温度、水域、酸蚀、养分、地形阻力
const env = [
  [0.38, 1, 0, 0.56, 0.48],
  [0.54, 0.76, 0, 1, 0.16],
  [0.56, 0.23, 0, 0.91, 0.1],
  [0.52, 0.35, 0, 0.97, 0.34],
  [0.87, 0.06, 0, 0.37, 0.22],
  [0.62, 0.65, 0.1, 1, 0.23],
  [0.36, 0.18, 0, 0.45, 0.6],
  [0.06, 0.25, 0, 0.46, 0.45],
  [0.99, 0.1, 0.39, 0.48, 0.68],
  [0.64, 0.9, 0.99, 0.79, 0.36],
  [0.32, 0.28, 0.2, 0.66, 0.38],
  [0.18, 0.38, 0, 0.74, 0.36],
];
const loci =
  "修复 稳态 体量 能量库 神经 联结 记忆 感知 运动 协调 亲水 耐热 抗蚀 隔热 社交 灵巧 消化 采集 捕食 防御 繁殖 成熟 色素 纹饰".split(
    " ",
  );
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix32 = (n) => {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return (n ^ (n >>> 16)) >>> 0;
};
function terrain(w) {
  const { size: n, seed } = w,
    T = new Uint8Array(n * n);
  function noise(x, y, s, k) {
    x /= s;
    y /= s;
    const i = x | 0,
      j = y | 0;
    let u = x - i,
      v = y - j;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    const a = seed + Math.imul(k, 111713) + i + 8191 * j,
      f = (z) => mix32(z) / 4294967296;
    return ((1 - u) * f(a) + u * f(a + 1)) * (1 - v) + ((1 - u) * f(a + 8191) + u * f(a + 8192)) * v;
  }
  const s = n / 7;
  for (let i = 0; i < T.length; i++) {
    const x = i % n,
      y = (i / n) | 0,
      h = 0.58 * noise(x, y, s, 1) + 0.27 * noise(x, y, s / 3, 2) + 0.15 * noise(x, y, 5, 3),
      wet = noise(x, y, s * 0.55, 4),
      cold = Math.abs((2 * y) / n - 1) + 0.32 * (h - 0.5) + 0.2 * (wet - 0.5),
      odd = noise(x, y, s * 0.36, 6);
    T[i] =
      h < 0.33
        ? 0
        : h < 0.403
          ? 1
          : cold > 0.78
            ? wet > 0.49
              ? 11
              : 7
            : odd > 0.84 && wet > 0.48
              ? 9
              : h > 0.622 && odd < 0.24
                ? 8
                : h > 0.72
                  ? 6
                  : odd > 0.807
                    ? 10
                    : wet < 0.26
                      ? 4
                      : wet > 0.78
                        ? 5
                        : wet > 0.57
                          ? 3
                          : 2;
  }
  return T;
}
function express(g) {
  const z = [];
  for (let j = 0; j < 24; j++) {
    const x = g[j],
      y = g[j + 24];
    z.push(0.5 * (x + y) + 0.08 * Math.abs(x - y) * (j % 2 ? 1 : -1));
  }
  const brain = 0.38 * z[4] + 0.27 * z[5] + 0.2 * z[6] + 0.15 * z[7];
  return {
    z,
    iq: brain,
    life: Math.round(38 + 82 * z[0] + 44 * z[1] + 24 * z[2]),
    speed: 0.35 + 1.6 * z[8] + 0.55 * z[9] - 0.29 * z[2],
    social: 0.72 * z[14] + 0.28 * z[5],
    hand: 0.65 * z[15] + 0.35 * z[9],
    size: 0.65 * z[2] + 0.35 * z[3],
  };
}
function level(p) {
  return p.iq >= 0.54 && p.social >= 0.39 && p.hand >= 0.38
    ? 4
    : p.iq >= 0.39 && p.hand >= 0.32
      ? 3
      : p.iq >= 0.29 && p.social >= 0.28
        ? 2
        : p.iq >= 0.2
          ? 1
          : 0;
}
const skills = ["本能", "学习", "传讯", "制具", "智慧种"];
const defaults = {
  mutation: 0.075,
  amplitude: 0.25,
  cross: 0.65,
  food: 1,
  temp: 0,
  pressure: 1,
  fertility: 1,
  upkeep: 1,
  hunt: 0.12,
  events: 0,
  cap: 900,
};
const calamity = ["流星", "山火", "寒潮", "热浪", "酸雨", "丰饶"];
class World {
  constructor(size = 500, seed = 42, count = 144) {
    this.seed = seed;
    this.r = seed;
    this.size = size;
    this.tick = 0;
    this.manual = 0;
    this.line = [];
    this.baseline = null;
    this.id = 0;
    this.births = 0;
    this.dead = 0;
    this.muts = 0;
    this.cfg = { ...defaults };
    this.logs = [];
    this.history = [];
    this.species = [];
    this.units = [];
    this.fields = [];
    this.first = {};
    this.counts = [0, 0, 0, 0, 0];
    this.map = terrain(this);
    this.stock = new Float32Array(size * size);
    this.stock.fill(1);
    this.last = new Int32Array(size * size);
    this.climate = 0;
    initSoc(this);
    this.rev = 0;
    this.anchor = 0;
    for (let j = 0; j < Math.ceil(count / 24); j++) {
      let i = 0;
      for (let q = 0; q < 2000; q++) {
        i = this.int(size * size);
        if (this.map[i] === 1 && (!j ? Math.abs((i % size) - size / 2) < size * 0.32 : true)) break;
      }
      if (!j) this.anchor = i;
      this.release(i, Math.min(count - j * 24, 24), 0, 4);
    }
    this.baseline = this.means();
    this.note("初始种群 · " + count + " 个体");
    this.sample();
  }
  rand() {
    this.r = (this.r + 0x9e3779b9) | 0;
    return mix32(this.r) / 4294967296;
  }
  int(n) {
    return (this.rand() * n) | 0;
  }
  note(t, i = -1) {
    this.logs.unshift([this.tick, t, i]);
    if (this.logs.length > 65) this.logs.pop();
  }
  index(x, y) {
    const n = this.size;
    return ((y + n) % n) * n + ((x + n) % n);
  }
  around(i, r) {
    let a = this.rand() * 6.283185,
      d = r * Math.sqrt(this.rand());
    return this.index(
      (i % this.size) + Math.round(d * Math.cos(a)),
      ((i / this.size) | 0) + Math.round(d * Math.sin(a)),
    );
  }
  dna(kind) {
    const base = [
      0.24,
      0.29,
      0.16,
      0.22,
      0.062,
      0.06,
      0.07,
      0.15,
      0.22,
      0.16,
      0.72,
      0.51,
      0.08,
      0.18,
      0.17,
      0.12,
      0.36,
      0.33,
      0.06,
      0.17,
      0.42,
      0.32,
      this.rand(),
      this.rand(),
    ];
    if (kind === 1) {
      base[10] = 0.97;
      base[12] = 0.87;
    }
    if (kind === 2) {
      base[11] = 0.09;
      base[13] = 0.87;
    }
    if (kind === 3) {
      base[11] = 0.91;
      base[12] = 0.61;
    }
    if (kind === 4) {
      base[18] = 0.9;
      base[2] = 0.64;
      base[8] = 0.65;
      base[10] = 0.35;
    }
    if (kind === 5) for (const k of [4, 5, 6, 7, 9, 14, 15]) base[k] = 0.81;
    return Array.from({ length: 48 }, (_, j) => clamp(base[j % 24] + (this.rand() - 0.5) * 0.16));
  }
  release(i, n, kind, r, donor) {
    const before = this.units.length;
    for (let j = 0; j < n && this.units.length < this.cfg.cap; j++) {
      const g = donor ? donor.g.slice() : this.dna(kind);
      this.add(this.around(i, r), g, 0, 0, 0, donor?.sp ?? -1);
    }
    return this.units.length - before;
  }
  gamete(g) {
    const q = [],
      c = this.cfg;
    for (let b = 0; b < 24; b += 6) {
      let s = 24 * this.int(2),
        split = this.rand() < c.cross ? 1 + this.int(5) : 6;
      for (let j = 0; j < 6; j++) {
        if (j === split) s = 24 - s;
        let v = g[b + j + s];
        if (this.rand() < c.mutation) {
          v = clamp(v + (this.rand() * 2 - 1) * c.amplitude);
          this.muts++;
        }
        q.push(v);
      }
    }
    return q;
  }
  classify(p, parent) {
    const z = p.z,
      dist = (s) => {
        let d = 0;
        for (let j = 0; j < 22; j++) d += Math.abs(s.z[j] - z[j]);
        return d / 22 + Math.abs(s.iq - p.iq) * 0.25;
      };
    if (parent >= 0 && dist(this.species[parent]) < 0.176 && this.species[parent].wise === (level(p) === 4))
      return parent;
    let id = -1,
      best = 0.176;
    for (const s of this.species) {
      if (s.wise !== (level(p) === 4)) continue;
      let d = dist(s);
      if (d < best) {
        best = d;
        id = s.id;
      }
    }
    if (id >= 0) return id;
    const k = this.species.length;
    this.species.push({
      id: k,
      z,
      iq: p.iq,
      wise: level(p) === 4,
      parent,
      since: this.tick,
      ...design(p, mix32(this.seed + Math.imul(7919, k))),
    });
    return k;
  }
  add(i, g, gen, m, f, parent) {
    const p = express(g),
      sp = this.classify(p, parent),
      lv = level(p);
    const a = {
      id: ++this.id,
      i,
      g,
      p,
      sp,
      gen,
      m,
      f,
      age: 0,
      e: 6 + 3 * p.size,
      lv,
      mem: {},
      craft: 0,
      social: 0,
      children: 0,
      cool: 0,
    };
    this.units.push(a);
    if (lv && !this.first[lv]) {
      this.first[lv] = [this.tick, a.id, i];
      this.note("首次具备" + skills[lv] + "能力 · #" + a.id, i);
    }
    return a;
  }
  stress(p, t) {
    const z = p.z,
      h = env[t];
    return (
      this.cfg.pressure *
      (Math.max(0, Math.abs(z[11] - h[0] - this.climate) - 0.11 - 0.17 * z[13]) * 1.7 +
        Math.max(0, Math.abs(z[10] - h[1]) - 0.22) * 1.15 +
        Math.max(0, h[2] - z[12]) * 0.99)
    );
  }
  available(i) {
    return Math.min(
      1,
      this.stock[i] +
        (this.tick - this.last[i]) *
          0.028 *
          this.cfg.food *
          Math.max(0.06, 1 - this.soc.heat * 1.7) *
          env[this.map[i]][3],
    );
  }
  area(i, r, fn) {
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++)
        if (x * x + y * y <= r * r) fn(this.index((i % this.size) + x, ((i / this.size) | 0) + y));
  }
  paint(i, r, t) {
    this.area(i, r, (j) => {
      this.map[j] = t;
      this.stock[j] = 0.45;
      this.last[j] = this.tick;
    });
    this.rev++;
    this.note("改造地貌 · " + types[t], i);
  }
  disaster(i, r, k, d, power) {
    const field = { i, r, k, until: this.tick + d, power };
    this.fields.push(field);
    if (this.fields.length > 60) this.fields.shift();
    if (k === 0 || k === 1)
      this.area(i, r, (j) => {
        this.stock[j] = 0;
        this.last[j] = this.tick;
        if (k === 0) this.map[j] = 8;
        else if (this.map[j] === 3) this.map[j] = 2;
      });
    this.rev++;
    this.note(calamity[k] + " · 半径 " + r, i);
  }
  within(i, j, r) {
    const n = this.size,
      x = Math.abs((i % n) - (j % n)),
      y = Math.abs(((i / n) | 0) - ((j / n) | 0));
    return Math.min(x, n - x) ** 2 + Math.min(y, n - y) ** 2 <= r * r;
  }
  distance(i, j) {
    const n = this.size,
      x = Math.abs((i % n) - (j % n)),
      y = Math.abs(((i / n) | 0) - ((j / n) | 0));
    return Math.max(Math.min(x, n - x), Math.min(y, n - y));
  }
  step() {
    const c = this.cfg,
      n = this.size,
      A = this.units;
    this.tick++;
    this.climate = c.temp + this.soc.heat + 0.068 * Math.sin(this.tick * 0.024);
    if (c.events && this.rand() < c.events)
      this.disaster(this.int(n * n), Math.round(n * 0.075), this.int(5), 36, 1);
    this.fields = this.fields.filter((h) => h.until >= this.tick);
    const buckets = new Map(),
      B = Math.ceil(n / 8);
    for (let j = A.length - 1; j > 0; j--) {
      const h = this.int(j + 1),
        a = A[j];
      A[j] = A[h];
      A[h] = a;
    }
    for (const a of A) {
      const p = a.p,
        z = p.z,
        from = a.i;
      a.age++;
      a.cool--;
      a.signal = 0;
      let rate = p.speed / (1 + 0.55 * env[this.map[from]][4]);
      let reach = Math.floor(rate + this.rand()),
        best = -10,
        loc = from;
      for (let k = 0; k < 1 + (reach ? 2 + Math.floor(5 * p.iq + 2 * z[7]) : 0); k++) {
        const j = k ? this.around(from, reach) : from,
          t = this.map[j];
        const score =
          this.available(j) * env[t][3] * (0.31 + p.iq + z[7]) -
          (0.2 + p.iq) * this.stress(p, t) +
          0.45 * (a.mem[t] || 0) +
          this.rand() * 0.55 +
          (a.hub != null ? 0.21 * (this.distance(from, a.hub) - this.distance(j, a.hub)) : 0);
        if (score > best) {
          best = score;
          loc = j;
        }
      }
      a.prev = from;
      a.i = loc;
      const t = this.map[loc],
        s = this.stress(p, t),
        food = this.available(loc);
      let gain = Math.min(food, 0.27 + 0.44 * z[17] + 0.09 * a.craft);
      this.stock[loc] = food - gain;
      this.last[loc] = this.tick;
      graze(this, loc, t, food);
      gain *= env[t][3] * (1.9 + 1.35 * z[16] + 0.46 * p.iq);
      const cost =
        (0.29 +
          0.12 * z[2] +
          0.14 * z[8] +
          0.21 * p.iq * p.iq +
          0.08 * z[13] +
          0.1 * z[18] +
          0.05 * z[12] +
          0.06 * z[0]) *
        c.upkeep;
      a.e += gain - cost - s;
      if (a.lv > 0) a.mem[t] = clamp((a.mem[t] || 0) * 0.82 + 0.18 * (gain - s), -1, 1);
      if (a.lv >= 3 && a.craft < 1 && [3, 6, 10, 11].includes(t) && this.rand() < 0.09 * p.hand) {
        a.craft = 1;
        this.counts[3]++;
      }
      for (const h of this.fields)
        if (this.within(loc, h.i, h.r)) {
          a.e -=
            h.power *
            [3.8, 1.3 * (1 - z[13] * 0.4), 1.55 * z[11], 1.55 * (1 - z[11]), 1.65 * (1 - z[12]), -1][h.k];
        }
      a.e = Math.min(14 + 8 * z[3], a.e);
      if (a.age >= p.life) a.e = -1;
      if (a.e <= 0) continue;
      const key = ((loc % n) >> 3) + B * (((loc / n) | 0) >> 3);
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(a);
    }
    const N = A.length;
    for (let j = 0; j < N; j++) {
      const a = A[j];
      if (a.e <= 0) continue;
      const z = a.p.z,
        adult = a.age >= 10 + 12 * (1 - z[21]),
        mate =
          adult &&
          a.cool <= 0 &&
          a.e > 8 &&
          A.length < c.cap &&
          this.rand() < (0.075 + 0.19 * z[20]) * c.fertility;
      if (!mate && this.rand() > 0.14 + z[18] * c.hunt) continue;
      const x = (a.i % n) >> 3,
        y = ((a.i / n) | 0) >> 3;
      let b = null;
      for (let k = 0; k < 8; k++) {
        const group = buckets.get(
          ((x + (k < 3 ? 0 : this.int(3) - 1) + B) % B) + B * ((y + (k < 3 ? 0 : this.int(3) - 1) + B) % B),
        );
        if (!group) continue;
        const other = group[this.int(group.length)];
        if (a === other || other.e <= 0 || this.distance(a.i, other.i) > 6) continue;
        b = other;
        if (!mate || (b.e > 7 && b.cool <= 0 && b.age >= 10 + 12 * (1 - b.p.z[21]))) break;
      }
      if (!b) continue;
      if (z[18] > 0.45 && this.rand() < c.hunt * z[18] && a.sp !== b.sp && a.e < 10) {
        const take = Math.min(b.e, 3 * (1 - b.p.z[19]) * (1 + a.p.size));
        b.e -= take;
        a.e += take * 0.62;
        this.counts[0]++;
        continue;
      }
      if (a.lv >= 2 && b.lv >= 2 && a.p.social >= 0.28 && b.p.social >= 0.28 && this.rand() < a.p.social) {
        const t = this.map[a.i];
        b.mem[t] = 0.5 * (b.mem[t] || 0) + 0.5 * (a.mem[t] || 0);
        a.signal = 1;
        this.counts[2]++;
        if (a.lv === 4 && b.lv === 4) {
          if (a.craft && !b.craft) {
            b.craft = 1;
            this.counts[4]++;
          }
          if (a.e > b.e + 3) {
            a.e -= 1.3;
            b.e += 1.3;
            this.counts[1]++;
          }
          a.social++;
          b.social++;
          a.signal = 2;
        }
      }
      if (!mate || b.e <= 7 || b.cool > 0 || b.age < 10 + 12 * (1 - b.p.z[21])) continue;
      let dist = 0;
      for (let k = 0; k < 22; k++) dist += Math.abs(z[k] - b.p.z[k]);
      if (dist > 5.6) continue;
      a.e -= 4;
      b.e -= 4;
      a.children++;
      b.children++;
      a.cool = b.cool = 6;
      this.add(
        this.around(a.i, 2),
        this.gamete(a.g).concat(this.gamete(b.g)),
        1 + Math.max(a.gen, b.gen),
        a.id,
        b.id,
        a.sp,
      );
      this.births++;
    }
    if (this.tick % 12 === 0) socialStep(this);
    this.units = A.filter((a) => a.e > 0);
    if (A.length && !this.units.length) story(this, null, "最后一个个体死亡，世界进入无人期", "灭绝");
    this.dead += A.length - this.units.length;
    if (this.tick % 10 === 0) this.sample();
  }
  means(list = this.units) {
    const keys = [0, 4, 8, 10, 11, 12, 13, 15, 18];
    return keys.map((k) => list.reduce((sum, a) => sum + a.p.z[k], 0) / Math.max(1, list.length));
  }
  sample() {
    const a = this.units;
    this.line.push(this.means());
    if (this.line.length > 200) this.line.shift();
    this.history.push([
      this.tick,
      a.length,
      Math.max(0, ...a.map((x) => x.p.iq)),
      a.filter((x) => x.lv === 4).length,
    ]);
    if (this.history.length > 200) this.history.shift();
  }
  save() {
    return JSON.stringify({
      ...this,
      map: Array.from(this.map),
      stock: Array.from(this.stock),
      last: Array.from(this.last),
      wear: Array.from(this.wear),
      format: "TIDE51",
    });
  }
  static load(data) {
    const v = JSON.parse(data),
      n = v.size;
    if (
      !Array.isArray(v.units) ||
      !Array.isArray(v.species) ||
      !Array.isArray(v.logs) ||
      !v.baseline ||
      !v.line ||
      !Array.isArray(v.history) ||
      !["TIDE51", "TIDE5"].includes(v.format) ||
      !Number.isInteger(n) ||
      n < 64 ||
      n > 768 ||
      [v.map, v.stock, v.last].some((x) => x.length !== n * n) ||
      v.units.length > 5000 ||
      v.map.some((t) => !env[t])
    )
      throw Error("存档格式有误");
    if (
      !Number.isSafeInteger(v.tick) ||
      !Number.isInteger(v.seed) ||
      typeof v.cfg !== "object" ||
      Object.keys(defaults).some((k) => !Number.isFinite(v.cfg[k])) ||
      v.species.some(
        (s, j) =>
          s.id !== j || !Number.isInteger(s.slot) || s.slot < 0 || s.slot > 7 || !Array.isArray(s.z),
      ) ||
      v.units.some(
        (a) =>
          !v.species[a.sp] ||
          !Number.isInteger(a.id) ||
          !a.p ||
          a.g?.length !== 48 ||
          !a.g.every(Number.isFinite) ||
          !Number.isFinite(a.e) ||
          !Number.isInteger(a.i) ||
          a.i < 0 ||
          a.i >= n * n ||
          !Number.isInteger(a.age) ||
          !Number.isInteger(a.gen) ||
          !Number.isInteger(a.children) ||
          !Number.isInteger(a.social),
      )
    )
      throw Error("损坏的存档");
    for (const a of v.units) {
      a.p = express(a.g);
      a.lv = level(a.p);
    }
    if (!v.soc) initSoc(v);
    return Object.assign(Object.create(World.prototype), v, {
      wear: Uint8Array.from(v.wear),
      map: Uint8Array.from(v.map),
      stock: Float32Array.from(v.stock),
      last: Int32Array.from(v.last),
    });
  }
}
