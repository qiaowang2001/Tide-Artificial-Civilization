"use strict";
let cityID = 0,
  mark51 = null,
  lot = 0,
  uiSig = "",
  lotSig = "";
const city = () => w.soc.towns.find((s) => s.id === cityID);
function townPoint(s, k) {
  const [dx, dy] = layouts[k];
  return w.index((s.i % w.size) + dx, ((s.i / w.size) | 0) + dy);
}
function cellInfo(i) {
  const d = w.soc,
    u = d.change[i];
  let extra = d.depleted[i] ? " · 矿藏耗尽" : w.map[i] === 10 ? " · 富晶矿" : "";
  if (u) extra += " · " + u[0] + " 步 " + u[3] + " " + types[u[1]] + "→" + types[u[2]];
  return extra;
}
function citySprite(c, j, x, y, size) {
  const im = $("cities"),
    u = im.naturalWidth / 4,
    v = im.naturalHeight / 4;
  if (!u) return;
  c.drawImage(im, (j % 4) * u + 4, (j >> 2) * v + 4, u - 8, v - 9, x - size / 2, y - size / 2, size, size);
}
function platform(c, a, b, k, t) {
  c.save();
  c.translate(a, b + 0.56 * k);
  c.scale(k, k);
  const wet = t <= 1 || t === 5 || t === 9;
  if (wet) {
    c.fillStyle = "#172f36";
    c.fillRect(-1.12, -0.24, 2.24, 0.77);
    for (let j = 0; j < 7; j++) {
      c.fillStyle = j % 2 ? "#996741" : "#af8157";
      c.fillRect(-1.08, -0.25 + j * 0.092, 2.16, 0.08);
    }
    for (const u of [-1, -0.57, 0.57, 1]) {
      c.fillStyle = "#45382a";
      c.fillRect(u - 0.07, 0.1, 0.14, 0.57);
      c.fillStyle = "#d5aa76";
      c.fillRect(u - 0.07, 0.06, 0.14, 0.1);
    }
    c.fillStyle = "#9ad2cf9c";
    c.fillRect(-1.15, 0.67, 0.44, 0.04);
    c.fillRect(0.27, 0.65, 0.64, 0.04);
  } else {
    c.fillStyle = "#8d744b";
    c.fillRect(-0.93, -0.19, 1.86, 0.56);
    c.fillStyle = "#ad8e62";
    c.fillRect(-0.91, -0.22, 1.82, 0.48);
  }
  c.restore();
}
function cityMap(c, X, Y, k, now) {
  const n = w.size,
    d = w.soc,
    px = (i) => X + ((i % n) + 0.5) * k,
    py = (i) => Y + (((i / n) | 0) + 0.5) * k;
  c.save();
  c.font = "bold 12px sans-serif";
  c.lineCap = "round";
  function line(from, to, color, width, flow = false) {
    const x = px(from),
      y = py(from),
      dx = px(to) - x,
      dy = py(to) - y;
    if (Math.abs(dx) > n * k * 0.5 || Math.abs(dy) > n * k * 0.5) return;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + dx, y + dy);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
    if (flow) {
      const p = (now / 2400 + from * 0.63) % 1;
      c.fillStyle = color;
      c.fillRect(x + p * dx - 2, y + p * dy - 2, 5, 5);
    }
  }
  for (const e of d.links)
    line(
      e.a,
      e.b,
      e.kind === "同盟" ? "#83ecbfbb" : e.kind === "交换" ? "#f6cf8699" : "#ff8056ed",
      e.kind === "战争" ? 3 : 1.6,
      true,
    );
  if (k > 5) for (const [i] of d.past) citySprite(c, 15, px(i), py(i), k * 2.1);
  for (const s of d.towns) {
    const x = px(s.i),
      y = py(s.i);
    if (x < -k * 10 || x > map.width + 10 * k || y < -10 * k || y > map.height + 10 * k) continue;
    const color = s.alarm ? "#ff926e" : s.ai ? "#87f9eb" : "#ffda94";
    if (k < 7) {
      c.fillStyle = "#071a1d";
      c.fillRect(x - 5, y - 5, 11, 11);
      c.fillStyle = color;
      c.fillRect(x - 3, y - 3, 7, 7);
      continue;
    }
    if (s.work != null) line(s.i, s.work, "#f9d88e88", 1, true);
    for (const j of s.b)
      if (j) {
        const dest = townPoint(s, j);
        line(s.i, dest, "#503c2e", k * 0.41);
        line(s.i, dest, "#ad8054", k * 0.33);
        c.setLineDash([2, 4]);
        line(s.i, dest, "#dfb685", k * 0.26);
        c.setLineDash([]);
      }
    for (const j of s.b) {
      const i = townPoint(s, j),
        a = px(i),
        b = py(i);
      platform(c, a, b, k, w.map[i]);
      if (tab === 4 && cityID === s.id && lot === j) {
        c.beginPath();
        c.strokeStyle = "#f7d47d";
        c.lineWidth = 1.5;
        c.arc(a, b, k * 1.27, 0, 7);
        c.stroke();
      }
      c.fillStyle = "#14272664";
      c.beginPath();
      c.ellipse(a, b + 0.67 * k, k, 0.32 * k, 0, 0, 7);
      c.fill();
      citySprite(c, j, a, b, k * (j ? 2.28 : 2.45));
      if (s.ai && [9, 10, 14].includes(j)) {
        c.fillStyle = "rgba(102,255,240," + (0.48 + 0.42 * Math.cos(now * 0.006)) + ")";
        c.fillRect(a - 3, b - 3, 6, 6);
      }
      if (j === 4 && s.people)
        for (let r = 0; r < 4; r++) {
          const v = (now * 0.00055 + r / 4) % 1;
          c.fillStyle = "rgba(211,205,188," + (0.68 - 0.65 * v) + ")";
          c.fillRect(a - 0.51 * k + v * k * 0.4, b - (0.75 + v) * k, 5, 5);
        }
    }
    const text = s.name + "  " + s.people + " 位",
      width = c.measureText(text).width + 12;
    c.fillStyle = "#112023ec";
    c.fillRect(x - width / 2, y + 1.15 * k, width, 21);
    c.fillStyle = color;
    c.fillText(text, x - width / 2 + 6, y + 1.15 * k + 15);
  }
  c.restore();
}
function resetCities() {
  cityID = 0;
  mark51 = null;
  uiSig = "";
  lotSig = "";
  lot = 0;
  $("socSliders").replaceChildren();
  for (const args of [
    ["harvest", "采掘强度"],
    ["emissions", "积碳增温系数"],
    ["research", "研发效率"],
    ["conflict", "冲突倾向"],
    ["restore", "生态修复强度"],
  ])
    slider("socSliders", w.soc.rates, ...args, 0, 3, 0.1);
}
function enterCity(s = null, j = 0) {
  const score = (t) => t.b.length * 10 + t.ai + Math.min(8, t.people);
  s = s || w.soc.towns.slice().sort((a, b) => score(b) - score(a))[0];
  action(0);
  switchTab(4);
  if (!s) return;
  cityID = s.id;
  lot = j;
  lotSig = "";
  focus(s.i, clamp(Math.min(map.width / 23, map.height / 19), 13, 36));
  $("town").value = s.id;
  dirty = true;
}
function pickCity(i) {
  for (const s of w.soc.towns)
    for (const j of s.b)
      if (townPoint(s, j) === i || (zoom < 7 && w.distance(i, s.i) * zoom <= 6)) {
        enterCity(s, j);
        return true;
      }
  return false;
}
function bindCities() {
  click("tour", () => {
    const a = w.soc.towns;
    if (!a.length) return toast("还没有聚落");
    enterCity(a[(a.indexOf(city()) + 1) % a.length]);
  });
  $("town").onchange = () => enterCity(w.soc.towns.find((s) => s.id === +$("town").value));
  $("priority").onchange = () => {
    const s = city();
    if (s) {
      s.priority = $("priority").value;
      story(w, s, "调整发展倾向 · " + s.priority);
      dirty = true;
    }
  };
  click("surface", () => {
    $("layer").selectedIndex = 4;
    stamp = "";
    toast("指向地块查看最近一次变化");
  });
  click("network", () => {
    $("layer").selectedIndex = 0;
    $("fit").click();
  });
  click("ore", () => {
    $("layer").selectedIndex = 5;
    let best = Infinity,
      where = -1;
    const center = city()?.i ?? w.anchor;
    for (let i = 0; i < w.map.length; i++)
      if (w.map[i] === 10 && !w.soc.depleted[i] && w.distance(i, center) < best) {
        best = w.distance(i, center);
        where = i;
      }
    if (where >= 0) focus(where, 19);
    toast("青色为富晶矿，黄色为普通矿，暗红为已开采");
  });
  click("checkpoint", () => {
    mark51 = [w.tick, w.save(), cityID];
    dirty = true;
    toast("已记住本机当前状态");
  });
  click("rewind", () => {
    if (!mark51) return;
    const k = mark51;
    install(World.load(k[1]));
    mark51 = k;
    enterCity(w.soc.towns.find((s) => s.id === k[2]));
  });
  click("normal", () => {
    for (const k in rules) {
      const el = $("set_" + k);
      el.value = 1;
      el.dispatchEvent(new Event("input"));
    }
  });
}
function cityUI() {
  const d = w.soc,
    T = d.towns;
  if (!city() && T.length) {
    cityID = T[0].id;
    lot = 0;
  }
  const s = city();
  show("settled", !!s);
  show("none", !s);
  const txt = (id, v) => {
    const e = $(id);
    e.classList.add("statline");
    if (e.textContent !== v) e.textContent = v;
  };
  const sig = T.map((t) => t.id).join("-");
  if (uiSig !== sig) {
    $("town").replaceChildren(...T.map((t) => new Option(t.name, t.id)));
    uiSig = sig;
  }
  set("markInfo", mark51 ? "已标记第 " + mark51[0] + " 步 · 返回会替换当前进度" : "仅保留一个内存分叉点");
  $("rewind").disabled = !mark51;
  txt(
    "totals",
    T.length +
      " 座聚落　" +
      (d.stats.废弃 || 0) +
      " 处废弃　积碳 " +
      d.carbon.toFixed(1) +
      "　人为增温 +" +
      d.heat.toFixed(3) +
      "　食物再生系数 ×" +
      Math.max(0.06, 1 - 1.7 * d.heat).toFixed(2),
  );
  const h = d.spark,
    c = $("heatplot").getContext("2d");
  c.clearRect(0, 0, 580, 92);
  for (const [key, top, color] of [
    [1, 0.62, "#ffbe7c"],
    [3, Math.max(1, ...h.map((v) => v[3])), "#8edac1"],
  ]) {
    c.strokeStyle = color;
    c.lineWidth = 3;
    c.beginPath();
    h.forEach((v, j) => c.lineTo((j * 578) / Math.max(1, h.length - 1), 89 - (86 * v[key]) / top));
    c.stroke();
  }
  set("since", (h[0]?.[0] || 0) + "–" + w.tick);
  if (s) {
    $("town").value = s.id;
    $("priority").value = s.priority;
    const p = s.people === 0 ? "无人维护" : s.aim;
    txt(
      "summary",
      p +
        " · " +
        s.people +
        " 位居民　智慧种 " +
        s.wise +
        "　维护度 " +
        Math.max(0, Math.round(s.health)) +
        "%　储粮 " +
        s.food.toFixed(1) +
        "　木材 " +
        s.wood.toFixed(1) +
        "　金属 " +
        s.metal.toFixed(1) +
        "　晶体 " +
        s.rare.toFixed(1) +
        "　机械 " +
        s.bots +
        "　余电 " +
        s.power +
        "　算力 " +
        s.ai +
        "　知识 " +
        Math.floor(s.know) +
        "（每期 +" +
        s.science.toFixed(1) +
        "）　发射 " +
        s.launch +
        " 次 " +
        (s.work != null ? " · " + s.last : ""),
    );
    const key = [s.id, s.b.join(","), lot].join("/");
    if (lotSig !== key) {
      lotSig = key;
      $("lots").replaceChildren(
        ...works.slice(0, 15).map(([name], j) => {
          const b = button(
            "",
            () => {
              lot = j;
              dirty = true;
              focus(s.i, Math.max(zoom, 19));
            },
            (s.b.includes(j) ? "" : "missing ") + (lot === j ? "on" : ""),
          );
          const c = document.createElement("canvas");
          c.width = c.height = 68;
          citySprite(c.getContext("2d"), j, 34, 34, 64);
          b.append(c, document.createTextNode(name));
          return b;
        }),
      );
    }
    const [name, x, y, z, k, pre, description] = works[lot];
    const missing = pre.filter((j) => !s.b.includes(j)).map((j) => works[j][0]);
    if ([5, 8, 9, 10, 11, 12, 13, 14].includes(lot) && !s.smart) missing.push("近期智慧种参与");
    if (lot === 10 && s.ai < 5) missing.push("算力 5");
    set(
      "building",
      name +
        " · " +
        description +
        "。" +
        (s.b.includes(lot)
          ? "已建成。" + (s.smart ? "高阶经验剩余 " + s.smart + " 期" : "")
          : "需木材 " +
            x +
            "、金属 " +
            y +
            "、晶体 " +
            z +
            "、知识 " +
            k +
            "，由制具者施工。" +
            (missing.length ? "尚缺 " + missing.join("、") : "每期最多新建一处。")),
    );
  }
  txt(
    "ledger51",
    Object.entries(d.stats)
      .map(([k, n]) => k + " " + n)
      .join("　") || "尚无地表变化",
  );
  for (const [id, list] of [
    ["civlog", d.events.slice(0, 15)],
    ["firsts", Object.values(d.first)],
  ]) {
    const key = JSON.stringify(list);
    if ($(id).dataset.key === key) continue;
    $(id).dataset.key = key;
    $(id).replaceChildren(
      ...list.map(([tick, msg, i]) => {
        const b = button(
          "",
          () => {
            const t = w.soc.towns.find((a) => a.i === i);
            if (t) enterCity(t);
            else focus(i);
          },
          "event",
        );
        const q = document.createElement("b");
        q.textContent = tick;
        b.append(q, document.createTextNode(msg));
        b.disabled = i < 0;
        return b;
      }),
    );
  }
}
