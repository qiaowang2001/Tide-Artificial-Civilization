"use strict";
// Wood, metal, crystal and accumulated knowledge. Order is not an era clock.
const works = [
  ["聚居地", 0, 0, 0, 0, [], "共同储粮，吸引邻近个体"],
  ["梯田", 4, 0, 0, 3, [], "灌溉与粮食储备"],
  ["木工坊", 5, 0, 0, 4, [], "提高木材回收量"],
  ["矿井", 7, 0, 0, 8, [2], "开采岩层和稀有晶体"],
  ["冶炼炉", 8, 6, 0, 19, [3], "提高金属产出并排放废热"],
  ["机造厂", 10, 10, 1, 36, [4, 6], "消耗金属制造采掘机械"],
  ["风力站", 7, 5, 0, 14, [3], "供给计算与生产用电"],
  ["城防", 9, 5, 0, 12, [3], "减轻掠夺和战损"],
  ["光伏阵列", 4, 9, 3, 42, [4], "补充清洁电力"],
  ["计算中心", 7, 12, 4, 60, [5, 6], "电力转化为算力，辅助研究"],
  ["自研核心", 5, 16, 6, 105, [9], "算力反馈加速研究"],
  ["生态穹顶", 12, 9, 3, 65, [1, 6], "复绿、修复矿坑和供粮"],
  ["碳捕集塔", 6, 17, 5, 145, [10, 11], "耗电移除全球积碳"],
  ["轨道船坞", 10, 24, 8, 200, [8, 10], "消耗电力发射，回收轨道矿物"],
  ["记忆方舟", 12, 20, 10, 285, [10, 11], "保存文明知识，向其他聚落扩散"],
  ["遗址", 0, 0, 0, 0, [], "无人维护，后来者可重拾知识"],
];
const layouts = [
  [0, 0],
  [-3, 2],
  [3, 2],
  [-4, -2],
  [4, -2],
  [0, -4],
  [-1, 4],
  [2, 5],
  [-6, 1],
  [6, 1],
  [0, -7],
  [-4, 5],
  [5, 5],
  [5, -6],
  [-5, -6],
];
const rules = { harvest: 1, emissions: 1, research: 1, conflict: 1, restore: 1 };
function initSoc(w) {
  w.soc = {
    towns: [],
    past: [],
    links: [],
    ties: {},
    archives: [],
    carbon: 0,
    heat: 0,
    stats: {},
    events: [],
    rates: { ...rules },
    next: 1,
    depleted: {},
    change: {},
    spark: [],
    first: {},
  };
  w.wear = new Uint8Array(w.size * w.size);
}
function story(w, s, text, k) {
  const d = w.soc,
    msg = (s ? s.name + " · " : "") + text;
  d.events.unshift([w.tick, msg, s?.i ?? -1]);
  if (d.events.length > 100) d.events.pop();
  if (k && !d.first[k]) d.first[k] = d.events[0];
  w.note(msg, s?.i ?? -1);
}
function count(w, key, n = 1) {
  const d = w.soc.stats;
  d[key] = (d[key] || 0) + n;
}
function reshape(w, i, t, cause, stock = 0.15) {
  const b = w.map[i];
  if (b === t) return;
  w.map[i] = t;
  w.stock[i] = stock;
  w.last[i] = w.tick;
  w.wear[i] = 0;
  w.rev++;
  count(w, cause);
  w.soc.change[i] = [w.tick, b, t, cause];
  if (b === 3 || b === 11) w.soc.carbon += 0.025;
  if (t === 3 || t === 11) w.soc.carbon = Math.max(0, w.soc.carbon - 0.024);
}
function graze(w, i, t, food) {
  if (food > 0.18 || ![2, 3, 5, 11].includes(t)) return;
  if (++w.wear[i] >= 7) reshape(w, i, t === 2 ? 4 : 2, "过牧");
}
function found(w, a) {
  const d = w.soc,
    id = d.next++,
    name = "溪岚星沙森霜澜焰青岩"[w.int(10)] + "湾丘原港岭"[w.int(5)] + id;
  const town = {
    id,
    i: a.i,
    name,
    born: w.tick,
    b: [0],
    wood: 0,
    metal: 0,
    rare: 0,
    food: 0,
    know: 0,
    bots: 0,
    power: 0,
    ai: 0,
    health: 100,
    people: 0,
    wise: 0,
    skill: 0,
    empty: 0,
    alarm: 0,
    launch: 0,
    science: 0,
    aim: "采集",
    last: "建立聚落",
    priority: "自主",
    smart: 0,
    links: 0,
  };
  const old = d.archives.find((h) => w.distance(a.i, h.i) < 45);
  if (old) town.know = old.know * 0.5;
  d.towns.push(town);
  story(w, town, old ? "从方舟恢复部分知识" : "制具者与邻居开始共用储备", "聚居");
  return town;
}
function findCell(w, s, r, allowed, tries = 52, mining = false) {
  for (let n = 0; n < tries; n++) {
    const i = w.around(s.i, r);
    if (allowed.includes(w.map[i]) && !(mining && w.soc.depleted[i])) return i;
  }
  return -1;
}
function build(w, s) {
  const options = [];
  for (let j = 1; j < 15; j++) {
    const [, wood, m, r, k, pr] = works[j];
    if (
      s.b.includes(j) ||
      s.wood < wood ||
      s.metal < m ||
      s.rare < r ||
      s.know < k ||
      !pr.every((q) => s.b.includes(q))
    )
      continue;
    if ([5, 8, 9, 10, 11, 12, 13, 14].includes(j) && s.smart <= 0) continue;
    if (j === 10 && s.ai < 5) continue;
    let weight = 1 + w.rand();
    if (
      (j === 1 && s.food < 15) ||
      (j === 7 && s.alarm > 0) ||
      ([11, 12].includes(j) && (w.soc.heat > 0.1 || s.priority === "修复")) ||
      ([5, 9, 10, 13].includes(j) && s.priority === "工业")
    )
      weight += 4;
    options.push([weight, j]);
  }
  if (!options.length) return;
  const j = options.sort((a, b) => b[0] - a[0])[0][1],
    [label, x, y, z] = works[j];
  s.wood -= x;
  s.metal -= y;
  s.rare -= z;
  s.b.push(j);
  if (j === 14) {
    w.soc.archives.push({ i: s.i, know: s.know });
    if (w.soc.archives.length > 80) w.soc.archives.shift();
  }
  story(w, s, "建成" + label, label);
  count(w, "建造");
}
function industry(w, s, people) {
  const d = w.soc,
    c = d.rates,
    B = (j) => s.b.includes(j),
    n = people.length;
  s.people = n;
  s.wise = people.filter((a) => a.lv === 4).length;
  s.skill = people.filter((a) => a.lv >= 3).length;
  s.ai = 0;
  s.power = 0;
  s.science = 0;
  s.busy = [];
  s.alarm = Math.max(0, s.alarm - 1);
  const bad = w.fields.filter((h) => h.k < 5 && w.within(s.i, h.i, h.r));
  for (const h of bad) s.health -= h.power * (h.k === 0 ? 37 : 11);
  s.work = null;
  if (!n || !people.some((a) => a.lv >= 2)) {
    s.empty++;
    s.health -= 1.6;
    s.aim = "缺少居民";
    return;
  }
  s.empty = 0;
  if (s.health <= 0) return;
  if (s.wise) s.smart = 70;
  else s.smart = Math.max(0, s.smart - 1);
  const labour = Math.min(4, 0.32 * n + 0.25 * s.skill);
  s.work = null;
  s.aim =
    s.priority !== "自主"
      ? s.priority
      : s.alarm
        ? "守备"
        : s.food < n * 0.5
          ? "保粮"
          : d.heat > 0.12
            ? "修复"
            : s.metal < 15
              ? "采矿"
              : "研究";
  if (s.wood > 1 && s.health < 99) {
    s.wood--;
    s.health = Math.min(100, s.health + 3);
  }
  for (const a of people) {
    if (a.e > 10 && s.food < 80) {
      a.e -= 0.55;
      s.food += 0.55;
    }
    if (a.e < 7 && s.food > 1) {
      a.e += 1;
      s.food -= 1;
    }
    if (a.lv >= 3 && s.b.includes(2)) a.craft = 1;
  }
  if (B(1)) {
    const i = findCell(w, s, 9, [4, 2, 6], 12);
    if (i >= 0 && s.food < 40) {
      if (w.map[i] !== 2) reshape(w, i, 2, "开垦", 0.95);
      else w.stock[i] = 0.95;
      s.food += labour * 0.86 * Math.max(0.05, 1 - 1.8 * d.heat);
    }
  }
  s.food = Math.min(90, s.food * 0.99);
  s.power = (B(6) ? 3 : 0) + (B(8) ? 5 : 0);
  if (B(5) && s.power && s.metal >= 2 && s.bots < 4) {
    s.metal -= 2;
    s.bots++;
    s.power--;
  }
  if (s.bots && w.rand() < 0.09) s.bots--;
  const work = Math.min(6, c.harvest * (labour + 0.54 * s.bots) * (s.priority === "工业" ? 1.6 : 1));
  for (let k = 0; k < Math.floor(work + w.rand()); k++) {
    let i;
    if (s.wood < 20 || (!B(3) && s.wood < 27)) {
      i = findCell(w, s, 16 + B(2) * 9, [3, 11, 5, 2], 24);
      if (i < 0) continue;
      const t = w.map[i];
      s.wood += (B(2) ? 1.65 : 1) * (t === 2 ? 0.48 : 2.2);
      if (t !== 2) reshape(w, i, 2, "采伐");
      else if (++w.wear[i] > 4) reshape(w, i, 4, "耗竭");
      s.last = "采集建材";
      s.work = i;
    } else if (B(3) && (s.metal < 38 || s.rare < 16)) {
      i = findCell(w, s, 26 + s.bots * 5, [6, 8, 10, 4, 9], 65, true);
      if (i < 0) continue;
      const t = w.map[i];
      d.depleted[i] = w.tick;
      s.metal = Math.min(80, s.metal + (B(4) ? 1.7 : 1) * (t === 4 ? 0.78 : 1.8));
      s.rare += t === 10 ? 2.2 : t === 8 || t === 9 ? 0.7 : 0.085;
      s.work = i;
      s.last = "开采" + types[t];
      reshape(w, i, t === 4 ? 6 : 4, "采掘", 0);
      d.carbon += B(4) ? 0.13 : 0.04;
    }
  }
  if (B(11) && s.power >= 1 && c.restore > w.rand()) {
    s.power--;
    const i = findCell(w, s, 22, [4, 6, 2, 9], 25);
    if (i >= 0) {
      reshape(w, i, w.map[i] === 2 ? 3 : 2, "复育", 1);
      s.food = Math.min(90, s.food + 2);
      s.last = "复育地表";
      s.work = i;
    }
  }
  if (B(12) && s.power >= 1 && c.restore > 0) {
    s.power--;
    d.carbon = Math.max(0, d.carbon - 1.25 * c.restore);
    count(w, "捕碳");
  }
  if (B(9) && s.power >= 2 && s.smart > 0) {
    s.power -= 2;
    s.ai = B(10) ? 12 : 5;
    count(w, "计算", s.ai);
    if (B(10) && !s.surge) {
      s.surge = w.tick;
      story(w, s, "算力回馈研究，进入技术加速期", "技术爆发");
    }
  }
  if (B(13) && s.power >= 3 && s.metal >= 4 && w.tick % 120 === 0) {
    s.power -= 3;
    s.metal -= 4;
    s.rare += 3;
    s.launch++;
    d.carbon += 0.65;
    count(w, "发射");
    if (s.launch === 1) story(w, s, "轨道回收首次带回晶体", "轨道回收");
  }
  if (B(14) && s.ai > 0) {
    const archive = d.archives.find((v) => v.i === s.i);
    if (archive) archive.know = Math.max(archive.know, s.know);
    for (const t of d.towns)
      if (t !== s && w.distance(t.i, s.i) < 90 && t.know < s.know) t.know += (s.know - t.know) * 0.015;
  }
  const base = 0.08 * labour + 0.18 * s.skill + 0.5 * s.wise;
  s.science = c.research * (base * (1 + s.ai * 0.52) + s.ai * 0.12);
  s.know = Math.min(9999, s.know + s.science);
  if (s.skill) build(w, s);
}
function contact(w, a, b) {
  const d = w.soc,
    key = [a.id, b.id].sort((x, y) => x - y).join("-"),
    tie = (d.ties[key] ??= { trust: 0, war: 0, truce: 0 });
  const scarce = a.food < 6 || (a.metal < 3 && a.b.includes(3));
  const danger = (scarce ? 0.23 : 0.045) * (a.priority === "守备" ? 0.45 : 1) * d.rates.conflict;
  if (!tie.war && w.tick >= tie.truce && w.rand() < danger * (1 - 0.6 * Math.max(0, tie.trust))) {
    tie.war = 1;
    count(w, "掠夺");
    story(w, a, "争夺 " + b.name + " 的储备", "掠夺");
  }
  let kind = "交换";
  if (tie.war) {
    kind = tie.war >= 2 ? "战争" : "掠夺";
    a.alarm = b.alarm = 12;
    const win = a.people + 2 * a.bots + w.rand() * 7 > b.people + 2 * b.bots + 5 * b.b.includes(7);
    const loser = win ? b : a,
      winner = win ? a : b;
    for (const k of ["food", "metal", "rare"]) {
      const x = loser[k] * 0.23;
      loser[k] -= x;
      winner[k] += x;
    }
    loser.health -= loser.b.includes(7) ? 9 : 17;
    winner.health -= 4;
    d.carbon += 0.38;
    for (const u of w.units) if (u.home === loser.id) u.e -= 1.9;
    const target = findCell(w, loser, 7, [2, 3, 5, 11], 10);
    if (target >= 0) reshape(w, target, 4, "战损", 0);
    if (tie.war === 2) {
      count(w, "战争");
      story(w, a, "与 " + b.name + " 爆发战争", "战争");
    }
    tie.war++;
    tie.trust = -0.65;
    if (tie.war > 4 || w.rand() < 0.26) {
      tie.war = 0;
      tie.truce = w.tick + 300;
      story(w, a, "与 " + b.name + " 停战");
    }
  } else {
    tie.trust = Math.min(1, tie.trust + 0.18);
    kind = tie.trust > 0.65 ? "同盟" : "交换";
    for (const k of ["food", "wood", "metal", "rare"]) {
      const x = (a[k] - b[k]) * 0.13;
      a[k] -= x;
      b[k] += x;
    }
    const gap = (a.know - b.know) * (kind === "同盟" ? 0.09 : 0.035);
    if (gap > 0) b.know += gap;
    else a.know -= gap;
    if (tie.trust >= 0.65 && tie.trust < 0.83) {
      story(w, a, "与 " + b.name + " 结盟共享技术", "同盟");
      count(w, "同盟");
    }
    count(w, "交换");
  }
  d.links.push({ a: a.i, b: b.i, kind, t: w.tick });
}
function socialStep(w) {
  const d = w.soc;
  d.links = d.links.filter((l) => w.tick - l.t <= 72);
  const buckets = new Map(d.towns.map((s) => [s.id, []]));
  const groups = new Map();
  for (const a of w.units) {
    a.home = 0;
    a.hub = null;
    let near = null,
      best = 16;
    for (const s of d.towns) {
      const r = w.distance(s.i, a.i);
      if (r < best) {
        best = r;
        near = s;
      }
    }
    if (near) {
      buckets.get(near.id).push(a);
      a.home = near.id;
      if (a.lv >= 1) a.hub = near.i;
      continue;
    }
    if (a.lv < 2) continue;
    const k = ((a.i % w.size) >> 4) + 64 * (((a.i / w.size) | 0) >> 4);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(a);
  }
  for (const g of groups.values()) {
    if (d.towns.length >= 36) break;
    const a = g.find((u) => u.craft || u.lv === 4);
    if (
      !a ||
      g.length < 3 ||
      g.filter((u) => u.e > 4).length < 2 ||
      d.towns.some((s) => w.distance(a.i, s.i) < 21)
    )
      continue;
    const s = found(w, a);
    buckets.set(s.id, g);
    for (const u of g) {
      u.home = s.id;
      u.hub = s.i;
    }
  }
  for (const s of d.towns) industry(w, s, buckets.get(s.id));
  if (w.tick % 48 === 0)
    for (const s of d.towns) {
      if (!s.people || s.health <= 0) continue;
      const b = d.towns.filter(
        (t) => t !== s && t.people && t.health > 0 && w.distance(s.i, t.i) < (s.b.includes(9) ? 150 : 80),
      );
      if (b.length && w.rand() < 0.65) contact(w, s, b[w.int(b.length)]);
    }
  for (const s of d.towns)
    if (s.health <= 0) {
      story(w, s, "停止运作，聚落成为废墟", "遗址");
      count(w, "废弃");
      d.past.unshift([s.i, s.name, w.tick]);
      d.past.length = Math.min(70, d.past.length);
      for (const a of buckets.get(s.id)) {
        a.home = 0;
        a.hub = null;
      }
    }
  d.towns = d.towns.filter((s) => s.health > 0);
  d.carbon = clamp(d.carbon * 0.994, 0, 500);
  d.heat = clamp(d.carbon * 0.0017 * d.rates.emissions, 0, 0.62);
  if (w.tick % 48 === 0) {
    if (w.tick % 480 === 0) {
      for (const k in d.change) if (w.tick - d.change[k][0] > 1200) delete d.change[k];
      const live = new Set(d.towns.map((t) => t.id));
      for (const k in d.ties) if (k.split("-").some((x) => !live.has(+x))) delete d.ties[k];
    }
    const k = d.heat;
    for (let j = 0; j < Math.floor(k * 95); j++) {
      const i = w.int(w.map.length),
        t = w.map[i];
      if (t === 7 || t === 11) reshape(w, i, 1, "融雪");
      else if (t === 2 || t === 5) reshape(w, i, 4, "干化");
      else if (t === 3 && k > 0.23) reshape(w, i, 2, "林退");
    }
    d.spark.push([w.tick, d.heat, d.towns.length, w.units.length]);
    if (d.spark.length > 150) d.spark.shift();
  }
}
