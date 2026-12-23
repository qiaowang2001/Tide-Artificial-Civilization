"use strict";
const $ = (id) => document.getElementById(id),
  map = $("map"),
  ctx = map.getContext("2d"),
  mini = $("mini"),
  atlas = $("atlas");
const set = (id, s) => ($(id).textContent = s),
  click = (id, f) => ($(id).onclick = f),
  show = (id, v) => ($(id).hidden = !v);
const terrainImg = document.createElement("canvas"),
  ground = terrainImg.getContext("2d");
let w,
  cx,
  cy,
  zoom,
  selected,
  track = false,
  run = false,
  target = 0,
  tab = 0,
  old = "",
  clone = null,
  dirty = true,
  stamp = "",
  at = null,
  drag = null,
  timer,
  frames = 0,
  revision = 0,
  lastId = -1;
let stepTime = 0;
const opt = { radius: 6, amount: 12, duration: 35, intensity: 1 };
const act = () => $("action").selectedIndex,
  variant = () => $("variant").selectedIndex,
  layer = () => $("layer").selectedIndex;
const pc = (v) => Math.round(v * 100),
  coord = (i) => [i % w.size, (i / w.size) | 0],
  obj = () => w.units.find((a) => a.id === selected);
function toast(s) {
  clearTimeout(timer);
  set("toast", s);
  timer = setTimeout(() => set("toast", ""), 3200);
}
function button(s, f, cls = "") {
  const b = document.createElement("button");
  b.className = cls;
  b.textContent = s;
  b.onclick = f;
  return b;
}
function sprite(c, k, x, y, d, h = 0) {
  const u = atlas.naturalWidth / 4,
    v = atlas.naturalHeight / 4;
  if (h) c.filter = "hue-rotate(" + h + "deg)";
  c.drawImage(
    atlas,
    u * (k % 4) + 4,
    v * (k >> 2) + 4,
    u - 8,
    v - 8,
    Math.round(x - d / 2),
    Math.round(y - d / 2),
    d,
    d,
  );
  if (h) c.filter = "none";
}
const cache = new Map();
function icon(a) {
  const s = w.species[a.sp],
    key = s.id + "-" + Math.floor(a.p.z[22] * 6);
  if (cache.has(key)) return cache.get(key);
  const b = document.createElement("canvas");
  b.width = b.height = 96;
  const c = b.getContext("2d");
  sprite(c, s.slot, 48, 48, 92, s.hue + Math.round(24 * (a.p.z[22] - 0.5)));
  c.globalCompositeOperation = "source-atop";
  c.fillStyle = "#fff4ae99";
  for (let j = 0; j < s.mark; j++) c.fillRect(36 + j * 7, 42 + (j % 2) * 5, 4, 4);
  if (cache.size > 500) cache.clear();
  cache.set(key, b);
  return b;
}
function focus(i, d = 27) {
  [cx, cy] = coord(i);
  cx += 0.5;
  cy += 0.5;
  zoom = d;
  track = false;
  bounds();
}
function choose(a, move = true) {
  if (!a) return;
  selected = a.id;
  if (move) focus(a.i, Math.max(22, zoom));
  lastId = -1;
  dirty = true;
}
function bounds() {
  const n = w.size;
  zoom = clamp(zoom, Math.min(map.width, map.height) / n, 70);
  cx = clamp(cx, 0, n);
  cy = clamp(cy, 0, n);
  if (zoom === Math.min(map.width, map.height) / n) cx = cy = n / 2;
}
function resize() {
  map.width = map.clientWidth;
  map.height = map.clientHeight;
  ctx.imageSmoothingEnabled = false;
  if (w) bounds();
}
function point(e) {
  const r = map.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
}
function tile(p) {
  const x = Math.floor(cx + (p[0] - map.width / 2) / zoom),
    y = Math.floor(cy + (p[1] - map.height / 2) / zoom);
  return x < 0 || y < 0 || x >= w.size || y >= w.size ? -1 : y * w.size + x;
}
function recolor() {
  const n = w.size,
    l = layer(),
    key = [
      revision,
      w.rev,
      l,
      l === 2 ? (w.tick / 10) | 0 : 0,
      l === 1 ? Math.round(w.climate * 30) : 0,
    ].join("-");
  if (stamp === key) return;
  stamp = key;
  terrainImg.width = terrainImg.height = n;
  const im = ground.createImageData(n, n),
    buf = im.data;
  const rgb = colors.map((s) => parseInt(s.slice(1), 16));
  for (let i = 0; i < w.map.length; i++) {
    const t = w.map[i],
      g = rgb[t],
      v = (mix32(i + w.seed) % 21) - 10;
    let r = g >> 16,
      b = g & 255,
      a = (g >> 8) & 255;
    if (l === 1) {
      const q = clamp(env[t][0] + w.climate);
      r = 45 + 194 * q;
      a = 104 + 65 * (1 - Math.abs(2 * q - 1));
      b = 210 - 149 * q;
    }
    if (l === 2) {
      const q = w.available(i) * env[t][3];
      r = 42 + 70 * q;
      a = 50 + 150 * q;
      b = 55 + 62 * q;
    }
    if (l === 4 || l === 5) {
      r *= 0.43;
      b *= 0.43;
      a *= 0.43;
      if (l === 4 && w.soc.change[i]) {
        const cause = w.soc.change[i][3];
        [r, a, b] =
          cause === "复育"
            ? [78, 216, 157]
            : ["开垦", "融雪"].includes(cause)
              ? [76, 172, 236]
              : [232, 125, 72];
      }
      if (l === 5 && [4, 6, 8, 9, 10].includes(t)) {
        [r, a, b] = w.soc.depleted[i] ? [75, 53, 52] : t === 10 ? [63, 245, 240] : [213, 165, 86];
      }
    }
    if (l === 3) {
      r *= 0.48;
      a *= 0.48;
      b *= 0.48;
    }
    buf[4 * i] = r + v;
    buf[4 * i + 1] = a + v;
    buf[4 * i + 2] = b + v;
    buf[4 * i + 3] = 255;
  }
  ground.putImageData(im, 0, 0);
}
const scenery = [-1, -1, -1, 12, 13, 14, 9, 9, 8, 10, 15, 11],
  density = [0, 0, 0, 65, 7, 28, 35, 13, 24, 17, 21, 48];
function draw(now) {
  const a = obj();
  if (track && a) {
    cx = (a.i % w.size) + 0.5;
    cy = ((a.i / w.size) | 0) + 0.5;
  }
  recolor();
  const n = w.size,
    c = ctx,
    k = zoom,
    X = map.width / 2 - cx * k,
    Y = map.height / 2 - cy * k,
    l = layer();
  c.clearRect(0, 0, map.width, map.height);
  c.drawImage(terrainImg, X, Y, k * n, k * n);
  if (k >= 10 && !l) {
    const lots = new Set();
    for (const s of w.soc.towns) for (const j of s.b) w.area(townPoint(s, j), 1, (i) => lots.add(i));
    const x0 = Math.max(0, Math.floor(-X / k) - 1),
      x1 = Math.min(n, Math.ceil((map.width - X) / k) + 1);
    for (let y = Math.max(0, Math.floor(-Y / k) - 1); y < Math.min(n, (map.height - Y) / k + 1); y++)
      for (let x = x0; x < x1; x++) {
        const i = y * n + x,
          t = w.map[i],
          u = X + x * k,
          v = Y + y * k,
          h = mix32(i ^ w.seed);
        if (k >= 14)
          for (let q = 0; q < 7; q++) {
            const j = mix32(h + q);
            c.fillStyle = j % 2 ? "#11241a20" : "#f4f59b29";
            c.fillRect(
              u + (j % 89) * k * 0.01,
              v + (j % 73) * k * 0.012,
              Math.ceil(k * 0.084),
              Math.ceil(k * 0.058),
            );
          }
        if (t <= 1 || t === 9) {
          c.fillStyle = t === 9 ? "#ffffa477" : "#b0ede970";
          if (h % 4 === 0)
            c.fillRect(u + k * (0.39 + 0.22 * Math.sin(now * 0.001 + i)), v + k * 0.43, k * 0.25, 1.5);
        }
        if (!lots.has(i) && h % 100 < density[t])
          sprite(c, scenery[t], u + 0.5 * k, v + 0.36 * k, k * (1.22 + (h % 29) * 0.015));
        if (t === 2 && h % 5 === 0) {
          c.fillStyle = h % 2 ? "#f4dd8a" : "#ecaa91";
          c.fillRect(u + k * 0.52, v + k * 0.55, 3, 3);
        }
      }
  }
  cityMap(c, X, Y, k, now);
  for (const h of w.fields) {
    const [x, y] = coord(h.i),
      u = X + (x + 0.5) * k,
      v = Y + (y + 0.5) * k,
      d = h.r * k,
      col = ["#ff7848", "#ffad49", "#a6eafe", "#ff8165", "#c5da55", "#7ced93"][h.k];
    c.fillStyle = col + "44";
    c.strokeStyle = col;
    c.beginPath();
    c.arc(u, v, d, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.save();
    c.clip();
    c.fillStyle = col;
    for (let j = 0; j < 50; j++) {
      const z = mix32(j + h.i);
      c.fillRect(
        u - d + (2 * d * (z % 100)) / 100,
        v + d - 2 * d * ((now / 1400 + (z % 41) / 41) % 1),
        3,
        4,
      );
    }
    c.restore();
    c.fillStyle = "#142121";
    c.fillRect(u - 36, v - 13, 72, 20);
    c.fillStyle = "#fff";
    c.fillText(calamity[h.k] + " " + (h.until - w.tick), u - 29, v + 1);
  }
  for (const b of w.units) {
    let u = X + ((b.i % n) + 0.5) * k,
      v = Y + (((b.i / n) | 0) + 0.5) * k;
    if (run && b.prev !== undefined && w.distance(b.i, b.prev) < 4) {
      const f = clamp(1 - ((now - stepTime) * Number($("speed").value)) / 1000);
      const dx = (b.prev % n) - (b.i % n),
        dy = ((b.prev / n) | 0) - ((b.i / n) | 0);
      if (Math.abs(dx) < 5 && Math.abs(dy) < 5) {
        u += dx * k * f;
        v += dy * k * f;
      }
    }
    if (u < -50 || v < -50 || u > map.width + 50 || v > map.height + 50) continue;
    if (l === 3 || k < 9) {
      c.fillStyle =
        l === 3
          ? "hsl(" + Math.max(0, 194 - b.p.iq * 300) + " 95% 68%)"
          : b.lv === 4
            ? "#ffb453"
            : "#e5ffe5";
      const r = Math.max(2, k * 0.58);
      c.fillRect(u - r / 2, v - r / 2, r, r);
      continue;
    }
    const d = k * (0.85 + 0.66 * b.p.size),
      bob = Math.sin(now * 0.004 + b.id) * 1.7;
    c.fillStyle = "#0818185e";
    c.beginPath();
    c.ellipse(u, v + d * 0.31, d * 0.35, d * 0.11, 0, 0, 7);
    c.fill();
    c.drawImage(icon(b), u - d / 2, v - d / 2 + bob, d, d);
    if (b.signal || b.craft) {
      c.fillStyle = b.signal === 2 ? "#f9c47a" : b.signal ? "#91ebff" : "#fff3bc";
      c.fillText(b.signal ? "•••" : "◆", u + 6, v - d * 0.36);
    }
  }
  if (a) {
    const u = X + ((a.i % n) + 0.5) * k,
      v = Y + (((a.i / n) | 0) + 0.5) * k;
    c.strokeStyle = "#ffdf8d";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(u, v, Math.max(6, 0.63 * k), 0, 7);
    c.stroke();
    c.lineWidth = 1;
    if (k > 10) {
      const name = w.species[a.sp].name + " #" + a.id;
      c.font = "bold 12px sans-serif";
      const width = c.measureText(name).width + 12;
      c.fillStyle = "#102024e8";
      c.fillRect(u - width / 2, v + 0.67 * k, width, 21);
      c.fillStyle = "#ffe3a3";
      c.fillText(name, u - width / 2 + 6, v + 0.67 * k + 15);
    }
  }
  const i = at ? tile(at) : -1;
  if (i >= 0 && act()) {
    c.strokeStyle = "#ffe09a";
    c.beginPath();
    c.arc(X + ((i % n) + 0.5) * k, Y + (((i / n) | 0) + 0.5) * k, k * opt.radius, 0, 7);
    c.stroke();
  }
  const j = i < 0 ? (a?.i ?? w.anchor) : i;
  set(
    "cursor",
    coord(j).join(", ") +
      "　" +
      types[w.map[j]] +
      "　食物 " +
      pc(w.available(j) * env[w.map[j]][3]) +
      "%" +
      cellInfo(j),
  );
  const m = mini.getContext("2d"),
    r = mini.width / n;
  m.drawImage(terrainImg, 0, 0, mini.width, mini.height);
  m.fillStyle = "#fff3bc";
  for (const b of w.units) m.fillRect((b.i % n) * r, ((b.i / n) | 0) * r, 1.6, 1.6);
  for (const s of w.soc.towns) {
    m.fillStyle = s.alarm ? "#ff6838" : "#ffbd51";
    m.fillRect((s.i % n) * r - 2, ((s.i / n) | 0) * r - 2, 4, 4);
  }
  m.strokeStyle = "#fff";
  m.strokeRect((-X * r) / k, (-Y * r) / k, (map.width * r) / k, (map.height * r) / k);
}
function pause() {
  run = false;
  target = 0;
  dirty = true;
}
function switchTab(i) {
  tab = i;
  document.querySelectorAll("nav button").forEach((b, j) => b.classList.toggle("on", i === j));
  ["profile", "tree", "tools", "params", "civil"].forEach((id, j) => show(id, j === i));
  dirty = true;
}
document.querySelectorAll("nav button").forEach((b, j) => (b.onclick = () => switchTab(j)));
function slider(parent, props, key, label, min, max, step, update) {
  const el = document.createElement("label");
  el.innerHTML =
    '<div class="row between"><span>' +
    label +
    '</span><b class="mint"></b></div><input type="range" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '">';
  const input = el.querySelector("input");
  input.value = props[key];
  input.id = "set_" + key;
  const fmt = () =>
    (el.querySelector("b").textContent = Number(input.value).toFixed(
      (String(step).split(".")[1] || "").length,
    ));
  input.oninput = () => {
    fmt();
    if (update) update(key, +input.value);
    props[key] = +input.value;
    dirty = true;
  };
  fmt();
  $(parent).append(el);
  return el;
}
function settings() {
  $("sliders").replaceChildren();
  for (const [k, name, min, max, s] of [
    ["mutation", "位点突变概率", 0, 0.35, 0.005],
    ["amplitude", "突变幅度", 0, 0.65, 0.01],
    ["cross", "交换概率", 0, 1, 0.01],
    ["temp", "全球温度偏移", -0.45, 0.45, 0.01],
    ["pressure", "环境选择压力", 0, 3, 0.05],
    ["food", "食物恢复倍率", 0, 4, 0.05],
    ["fertility", "繁殖倍率", 0, 3, 0.05],
    ["upkeep", "代谢消耗倍率", 0.3, 3, 0.05],
    ["hunt", "捕食倾向", 0, 1, 0.01],
    ["events", "每步自然灾害概率", 0, 0.05, 0.001],
    ["cap", "人口容量", 100, 3000, 50],
  ])
    slider("sliders", w.cfg, k, name, min, max, s, (key, v) => {
      if (key === "food") settle();
      if (key === "temp") w.climate = v + w.soc.heat + 0.068 * Math.sin(w.tick * 0.024);
    });
}
function settle() {
  for (let j = 0; j < w.map.length; j++) {
    w.stock[j] = w.available(j);
    w.last[j] = w.tick;
  }
  stamp = "";
}
click("reset", () => {
  settle();
  Object.assign(w.cfg, defaults);
  w.climate = w.soc.heat + 0.068 * Math.sin(w.tick * 0.024);
  settings();
});
click("findWise", () => {
  const all = w.units.filter((a) => a.lv === 4).sort((a, b) => b.p.iq - a.p.iq);
  if (!all.length) return toast("目前没有同时达到智慧、社交与灵巧门槛的个体");
  choose(all[(all.findIndex((a) => a.id === selected) + 1) % all.length]);
  action(0);
  switchTab(0);
});
click("jump", () => $("new").click());
click("demo", () => openWorld(sampleData));
click("crisis", () => openWorld(crisisData));
async function openWorld(blob) {
  try {
    const bytes = Uint8Array.from(atob(blob), (c) => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    const state = World.load(await new Response(stream).text());
    $("setup").close();
    install(state);
    enterCity();
    toast("第 4,000 步 · 可存档、干预或继续演化");
  } catch {
    $("setup").close();
    toast("样本解压失败，请使用新版浏览器");
  }
}
let edits = {};
function editList() {
  $("editList").replaceChildren();
  for (const [j, name] of loci.entries()) {
    const row = document.createElement("div");
    row.className = "line";
    const cb = document.createElement("input"),
      range = document.createElement("input"),
      value = document.createElement("small"),
      label = document.createElement("span");
    cb.type = "checkbox";
    label.textContent = name;
    range.type = "range";
    range.style.width = "44%";
    range.min = 0;
    range.max = 1;
    range.step = 0.01;
    range.value = edits[j] ?? clone?.p.z[j] ?? 0.5;
    cb.checked = j in edits;
    cb.setAttribute("aria-label", "指定" + name);
    range.setAttribute("aria-label", name);
    const changed = () => {
      if (cb.checked) edits[j] = +range.value;
      else delete edits[j];
      value.textContent = cb.checked ? range.value : "默认";
      row.style.opacity = cb.checked ? "1" : ".62";
    };
    cb.onchange = changed;
    range.oninput = () => {
      cb.checked = true;
      changed();
    };
    changed();
    row.append(cb, label, range, value);
    $("editList").append(row);
  }
}
click("clearEdits", () => {
  edits = {};
  editList();
});
$("variant").onchange = () => show("editor", act() === 1 && variant() === 7);
const choices = [
  [],
  [
    "原始种群",
    "耐酸水生",
    "耐寒种群",
    "耐热种群",
    "捕食模板",
    "智慧模板（人工）",
    "已复制的个体",
    "自定义遗传值",
  ],
  calamity,
  types,
];
const brushes = [
  ["radius", "半径 / 格", 1, 30, 1],
  ["amount", "投放数量", 1, 120, 1],
  ["duration", "持续步数", 1, 200, 1],
  ["intensity", "强度", 0.1, 3, 0.1],
].map((a) => slider("brushSliders", opt, ...a));
function action(i) {
  show("editor", false);
  $("action").selectedIndex = i;
  show("variantRow", i > 0 && i <= 3);
  show("brushOptions", i > 0);
  $("variant").replaceChildren(...(choices[i] || []).map((s) => new Option(s)));
  brushes.forEach((e, k) => (e.hidden = k === 1 ? i !== 1 : k > 1 ? i !== 2 : false));
  map.classList.toggle("paint", !!i);
  set("brushInfo", i ? "点击地图生效，可拖动平移。Esc 退出画笔。" : "选择操作后点击地图。");
  set("pencil", i ? "退出画笔" : "✦ 干预");
  $("pencil").classList.toggle("on", !!i);
}
$("action").onchange = () => action(act());
click("cancel", () => action(0));
click("pencil", () => {
  if (act()) action(0);
  else {
    switchTab(2);
    action(1);
    $("tools").scrollIntoView({ block: "nearest" });
  }
});
click("clone", () => {
  if (!obj()) return;
  clone = obj();
  editList();
  switchTab(2);
  action(1);
  $("variant").selectedIndex = 6;
});
function intervene(i) {
  const mode = act(),
    v = variant(),
    r = opt.radius;
  if (mode === 1 && v === 6 && !clone) return toast("请先从个体面板复制一个样本");
  if (mode === 1 && w.units.length >= w.cfg.cap) return toast("已达容量，请在参数中调高上限");
  old = w.save();
  w.manual++;
  const n = w.units.length;
  if (mode === 1) {
    let count = 0;
    if (v === 7) {
      for (; count < opt.amount && w.units.length < w.cfg.cap; count++) {
        const g = clone ? clone.g.slice() : w.dna(0);
        for (const [j, x] of Object.entries(edits)) g[+j] = g[24 + +j] = x;
        w.add(w.around(i, r), g, 0, 0, 0, clone?.sp ?? -1);
      }
    } else count = w.release(i, opt.amount, v, r, v === 6 ? clone : null);
    w.note("人工投放 " + choices[1][v] + " × " + count, i);
    choose(w.units[n], false);
  }
  if (mode === 2) w.disaster(i, r, v, opt.duration, opt.intensity);
  if (mode === 3) w.paint(i, r, v);
  if (mode === 4 || mode === 5) {
    w.area(i, r, (j) => {
      w.stock[j] = mode === 4 ? 1 : 0;
      w.last[j] = w.tick;
    });
    w.note(mode === 4 ? "补给" : "耗尽", i);
  }
  if (mode === 6) {
    const cells = new Set();
    w.area(i, r, (j) => cells.add(j));
    w.units = w.units.filter((a) => !cells.has(a.i));
    w.dead += n - w.units.length;
    w.note("人工移除 " + (n - w.units.length) + " 个体", i);
  }
  dirty = true;
  stamp = "";
  toast(w.logs[0][1]);
}
click("undo", () => {
  if (!old) return;
  const x = cx,
    y = cy,
    d = zoom;
  install(World.load(old));
  cx = x;
  cy = y;
  zoom = d;
  toast("已恢复干预之前的世界");
});
types.forEach((s, t) =>
  $("places").append(
    button(s, () => {
      let j = -1,
        best = -1;
      for (let i = 0; i < w.map.length; i++)
        if (w.map[i] === t) {
          let v = 0;
          for (let dy = -2; dy <= 2; dy++)
            for (let dx = -2; dx <= 2; dx++)
              if (w.map[w.index((i % w.size) + dx, ((i / w.size) | 0) + dy)] === t) v++;
          if (v > best) {
            j = i;
            best = v;
          }
          if (v === 25) break;
        }
      if (j >= 0) focus(j, 22);
      else toast("当前地图没有这一地貌");
    }),
  ),
);
map.onpointerdown = (e) => {
  map.setPointerCapture(e.pointerId);
  drag = [...point(e), cx, cy, false];
};
map.onpointermove = (e) => {
  at = point(e);
  if (!drag) return;
  const dx = at[0] - drag[0],
    dy = at[1] - drag[1];
  if (Math.abs(dx) + Math.abs(dy) > 5) drag[4] = true;
  if (drag[4]) {
    track = false;
    cx = drag[2] - dx / zoom;
    cy = drag[3] - dy / zoom;
    bounds();
  }
};
map.onpointerleave = () => (at = null);
map.onpointercancel = () => (drag = null);
map.onpointerup = (e) => {
  const d = drag;
  drag = null;
  if (!d || d[4]) return;
  const p = point(e),
    i = tile(p);
  if (i < 0) return;
  if (act()) return intervene(i);
  if (pickCity(i)) return;
  let near,
    dist = Math.max(12, zoom * 0.82);
  for (const a of w.units) {
    const [x, y] = coord(a.i),
      v = Math.hypot(
        (x + 0.5 - cx) * zoom + map.width / 2 - p[0],
        (y + 0.5 - cy) * zoom + map.height / 2 - p[1],
      );
    if (v < dist) {
      near = a;
      dist = v;
    }
  }
  if (near) {
    track = false;
    choose(near, zoom < 8);
    switchTab(0);
  } else if (zoom < 8) focus(i);
};
function scale(s, p = [map.width / 2, map.height / 2]) {
  const k = zoom;
  zoom *= s;
  bounds();
  cx += (p[0] - map.width / 2) * (1 / k - 1 / zoom);
  cy += (p[1] - map.height / 2) * (1 / k - 1 / zoom);
  bounds();
}
map.onwheel = (e) => {
  e.preventDefault();
  scale(e.deltaY < 0 ? 1.25 : 0.8, point(e));
};
mini.onclick = (e) => {
  const [x, y] = [e.offsetX / mini.clientWidth, e.offsetY / mini.clientHeight];
  focus(w.index((x * w.size) | 0, (y * w.size) | 0), Math.max(12, zoom));
};
click("minus", () => scale(0.75));
click("plus", () => scale(1.33));
click("fit", () => {
  track = false;
  zoom = 0;
  bounds();
});
click("focus", () => {
  const count = new Map();
  let best = 0,
    a;
  for (const b of w.units) {
    const [x, y] = coord(b.i),
      h = (x >> 3) + 128 * (y >> 3),
      q = (count.get(h) || 0) + 1;
    count.set(h, q);
    if (q > best) {
      best = q;
      a = b;
    }
  }
  if (a) choose(a);
  else focus(w.anchor);
});
click("wise", () => {
  choose(w.units.reduce((a, b) => (!a || a.p.iq < b.p.iq ? b : a), null));
  switchTab(0);
  action(0);
});
click("random", () => choose(w.units[Math.floor(Math.random() * w.units.length)]));
click("track", () => {
  if (!obj()) return;
  track = !track;
  if (track) zoom = Math.max(zoom, 22);
  dirty = true;
});
click("new", () => {
  pause();
  $("side").value = w.size;
  $("seed").value = w.seed;
  $("side").oninput();
  $("setup").showModal();
});
click("back", () => $("setup").close());
click("dice", () => ($("seed").value = (Math.random() * 2147483647) | 0));
$("side").oninput = () => set("cells", ((+$("side").value) ** 2).toLocaleString() + " 格");
for (const n of [128, 256, 500, 768])
  $("sizes").append(
    button(n, () => {
      $("side").value = n;
      $("side").oninput();
    }),
  );
for (const b of $("sizes").children) b.type = "button";
$("create").onsubmit = (e) => {
  e.preventDefault();
  $("setup").close();
  install(new World(+$("side").value, +$("seed").value, +$("number").value));
};
click("save", () => {
  const a = document.createElement("a");
  a.download = "Tide_" + w.seed + "_" + w.tick + ".json";
  a.href = URL.createObjectURL(new Blob([w.save()], { type: "application/json" }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});
click("load", () => $("file").click());
$("file").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  pause();
  try {
    if (f.size > 6e7) throw Error();
    install(World.load(await f.text()));
    toast("存档已恢复");
  } catch {
    toast("无法读取，请使用本版本的 JSON 存档");
  }
  e.target.value = "";
};
click("play", () => {
  if (run) pause();
  else if (w.units.length) {
    run = true;
    dirty = true;
  } else toast("请先投放生物");
});
click("one", () => {
  pause();
  w.step();
});
click("skip", () => {
  target = w.tick + 1000;
  run = true;
  dirty = true;
});
window.onkeydown = (e) => {
  if ($("setup").open) return;
  if (e.key === "Escape") action(0);
  if (e.code === "Space" && !["INPUT", "SELECT", "BUTTON"].includes(e.target.tagName)) {
    e.preventDefault();
    $("play").click();
  }
};
function plot() {
  const c = $("chart").getContext("2d");
  c.clearRect(0, 0, 580, 100);
  const H = w.history,
    top = Math.max(1, ...H.map((h) => h[1]));
  c.fillStyle = "#304345";
  for (let i = 0; i <= 3; i++) c.fillRect(0, 10 + i * 28, 580, 1);
  for (const j of [1, 2]) {
    c.beginPath();
    c.strokeStyle = j === 1 ? "#8edac1" : "#f1c47a";
    c.lineWidth = 3;
    H.forEach((h, i) =>
      c.lineTo((580 * i) / Math.max(1, H.length - 1), 95 - (90 * h[j]) / (j === 1 ? top : 1)),
    );
    c.stroke();
  }
  set("window", (H[0]?.[0] || 0) + " – " + w.tick + " 步");
}
let allele = 4;
function profile(a) {
  const f = $("face").getContext("2d");
  f.clearRect(0, 0, 112, 112);
  set("track", track ? "停止跟随" : "跟随");
  if (!a) {
    lastId = -1;
    set("name", "暂无个体");
    for (const id of ["who", "kin", "genes", "traits", "alleles", "gate"]) set(id, "");
    return;
  }
  const p = a.p,
    s = w.species[a.sp];
  f.drawImage(icon(a), 0, 0, 112, 112);
  const gap = [
    ["智慧", p.iq, 0.54],
    ["社交", p.social, 0.39],
    ["灵巧", p.hand, 0.38],
  ]
    .filter((x) => x[1] < x[2])
    .map(([s, v, t]) => s + "差 " + ((t - v) * 100).toFixed(1));
  set("gate", gap.length ? "智慧种门槛　" + gap.join(" · ") : "已满足智慧种门槛，可互助与教学");
  set("name", s.name + " · #" + a.id);
  set("who", "第 " + a.gen + " 代　" + skills[a.lv] + "　子代 " + a.children);
  set("kin", a.m ? "亲本 #" + a.m + " × #" + a.f : "始祖 / 人工投放");
  $("traits").innerHTML =
    '<div class="row between"><small>年龄 ' +
    a.age +
    " / " +
    p.life +
    "</small><small>能量 " +
    a.e.toFixed(1) +
    "</small><small>移动 " +
    p.speed.toFixed(2) +
    "</small></div>" +
    [
      ["智慧", p.iq],
      ["社交", p.social],
      ["灵巧", p.hand],
      ["耐酸", p.z[12]],
      ["喜温", p.z[11]],
    ]
      .map(
        ([s, v]) =>
          '<div class="line"><span>' +
          s +
          '</span><meter max="1" value="' +
          v +
          '"></meter><b>' +
          pc(v) +
          "</b></div>",
      )
      .join("") +
    "<small>地貌记忆 " +
    Object.keys(a.mem).length +
    " 类　" +
    (a.craft ? "已有工具" : "无工具") +
    "　协作 " +
    a.social +
    " 次</small>";
  const detail = () =>
    set(
      "alleles",
      loci[allele] +
        "　A " +
        a.g[allele].toFixed(3) +
        "　B " +
        a.g[allele + 24].toFixed(3) +
        "　表达 " +
        p.z[allele].toFixed(3),
    );
  if (lastId !== a.id) {
    $("genes").replaceChildren(
      ...loci.map((s, j) => {
        const b = button(
          "",
          () => {
            allele = j;
            detail();
          },
          "gene",
        );
        b.innerHTML =
          '<div class="pair"><i style="height:' +
          pc(a.g[j]) +
          '%"></i><i style="height:' +
          pc(a.g[j + 24]) +
          '%"></i></div>' +
          s;
        return b;
      }),
    );
    lastId = a.id;
  }
  detail();
}
for (const s of types) $("zone").append(new Option(s));
$("zone").onchange = () => (dirty = true);
function lineage(groups, a) {
  const t = $("zone").selectedIndex - 1,
    group = t < 0 ? w.units : w.units.filter((b) => w.map[b.i] === t),
    means = w.means(group);
  set("adapt", group.length + " 个体 · 性状均值（0–100）");
  const box = $("selection");
  box.replaceChildren();
  if (group.length)
    for (const [j, k] of [0, 4, 8, 10, 11, 12, 13, 15, 18].entries()) {
      const el = document.createElement("div");
      el.className = "line";
      const label = document.createElement("span");
      label.textContent = loci[k];
      const chart = document.createElement("canvas");
      chart.width = 105;
      chart.height = 21;
      const c = chart.getContext("2d");
      c.strokeStyle = "#78cbb3";
      c.beginPath();
      w.line.forEach((h, i) => c.lineTo((104 * i) / Math.max(1, w.line.length - 1), 20 - h[j] * 20));
      c.stroke();
      chart.title = "全世界均值趋势";
      const result = document.createElement("b");
      result.textContent = pc(w.baseline[j]) + " → " + pc(means[j]);
      el.append(label, chart, result);
      box.append(el);
    }
  const list = $("species");
  list.replaceChildren();
  const path = [];
  let s = w.species[a?.sp];
  while (s && path.length < 24) {
    path.push(s.name + "·" + s.id);
    s = w.species[s.parent];
  }
  set("trail", "当前谱系　" + path.reverse().join(" → "));
  set(
    "interactions",
    ["捕食", "互助", "传讯", "制具", "教学"].map((k, i) => k + " " + w.counts[i]).join("　") +
      "。累计出生 " +
      w.births +
      "，死亡 " +
      w.dead +
      "，发生突变 " +
      w.muts +
      " 次。人工干预 " +
      w.manual +
      " 次。",
  );
  for (const [id, g] of [...groups.entries()].sort((a, b) => b[1].length - a[1].length)) {
    const p = w.species[id],
      b = button(
        "",
        () => {
          choose(g[0]);
          action(0);
          switchTab(0);
        },
        "kind",
      ),
      img = document.createElement("canvas");
    img.width = img.height = 64;
    img.getContext("2d").drawImage(icon(g[0]), 0, 0, 64, 64);
    const name = document.createElement("span");
    name.textContent = p.name + " · " + id + "　" + (p.wise ? "智慧" : "") + "起于 " + p.since;
    b.append(img, name, document.createTextNode(g.length + " 只"));
    list.append(b);
  }
}
function update() {
  const groups = new Map();
  let max = 0,
    q = 0,
    gen = 0;
  for (const b of w.units) {
    if (!groups.has(b.sp)) groups.set(b.sp, []);
    groups.get(b.sp).push(b);
    max = Math.max(max, b.p.iq);
    gen = Math.max(gen, b.gen);
    if (b.lv === 4) q++;
  }
  let a = obj();
  if (!a) {
    if (track) toast("跟随个体已死亡");
    track = false;
    a = w.units[0];
    selected = a?.id;
  }
  set("status", run ? "演化中" : "已暂停");
  set("meta", w.size + " × " + w.size + "　种子 " + w.seed);
  set("clock", "第 " + w.tick.toLocaleString() + " 步");
  set("period", "最高 " + gen + " 代 · " + w.tick + " 步");
  set("play", run ? "Ⅱ 暂停" : "▶ 开始演化");
  set("skip", target ? "余 " + (target - w.tick) + " 步" : "推进千步");
  $("undo").disabled = !old;
  $("stats").innerHTML = [
    ["生物", w.units.length],
    ["物种", groups.size],
    ["智慧种", q],
    ["最高智慧", pc(max)],
  ]
    .map(
      ([s, v], j) =>
        "<div><small>" +
        s +
        '</small><b class="' +
        (j === 3 ? "gold" : j === 0 ? "mint" : "") +
        '">' +
        v +
        "</b></div>",
    )
    .join("");
  plot();
  if (tab === 0) {
    profile(a);
    const home = w.soc.towns.find((s) => s.id === a?.home);
    if (home) $("kin").textContent += " · " + home.name;
  }
  if (tab === 1) lineage(groups, a);
  if (tab === 4) cityUI();
  $("logs").replaceChildren(
    ...w.logs.slice(0, 12).map(([t, s, i]) => {
      const b = button("", () => focus(i), "event");
      const v = document.createElement("b");
      v.textContent = t;
      b.append(v, document.createTextNode(s));
      b.disabled = i < 0;
      return b;
    }),
  );
  dirty = false;
}
function install(v) {
  w = v;
  revision++;
  resetCities();
  $("zone").selectedIndex = 0;
  old = "";
  pause();
  clone = null;
  edits = {};
  editList();
  cache.clear();
  lastId = -1;
  selected = w.units[0]?.id;
  focus(w.units[0]?.i ?? w.anchor, Math.max(16, Math.min(32, map.width / 30)));
  action(0);
  switchTab(0);
  settings();
  update();
}
let last = 0,
  rendered = 0,
  refreshed = 0,
  measured = 0,
  credit = 0;
function loop(t) {
  const dt = Math.min(120, t - last);
  last = t;
  if (run) {
    credit = Math.min(110, credit + (dt * (target ? 1000 : +$("speed").value)) / 1000);
    const start = performance.now();
    while (credit >= 1 && performance.now() - start < 15) {
      const prev = Object.keys(w.first).length;
      w.step();
      stepTime = performance.now();
      frames++;
      credit--;
      if (Object.keys(w.first).length > prev) toast(w.logs[0][1]);
      if (!w.units.length || (target && w.tick >= target)) {
        pause();
        toast(!w.units.length ? "所有生物已消失，可重新投放" : "已推进至第 " + w.tick + " 步");
        break;
      }
    }
  } else credit = 0;
  if (t - measured > 950) {
    set("rate", Math.round((frames * 1000) / (t - measured)) + " 步 / 秒");
    frames = 0;
    measured = t;
  }
  if (dirty || (run && t - refreshed > 220)) {
    update();
    refreshed = t;
  }
  if (t - rendered >= 30) {
    draw(t);
    rendered = t;
  }
  requestAnimationFrame(loop);
}
function start() {
  resize();
  new ResizeObserver(resize).observe(map);
  sprite($("badge").getContext("2d"), 0, 35, 35, 75);
  install(new World());
  requestAnimationFrame(loop);
}
bindCities();
if (document.readyState === "complete") start();
else window.addEventListener("load", start);
