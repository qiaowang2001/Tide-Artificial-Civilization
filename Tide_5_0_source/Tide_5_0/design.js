// The network chooses a joint body plan and name family. Sampling is local to the lineage.
function design(p, seed) {
  const z = p.z,
    rand = () => mix32((seed += 11549)) / 4294967296;
  const layer = (x, w, b) => b.map((v, j) => x.reduce((sum, u, i) => sum + u * w[i][j], v));
  const h = layer([p.iq, p.size, z[10], p.speed, z[13], p.hand, p.social], net[0], net[1]).map(Math.tanh);
  const scores = layer(h, net[2], net[3]).map((v) => v - 0.7 * Math.log(-Math.log(rand() + 1e-14)));
  const allowed =
    level(p) === 4 ? [6, 7] : p.iq < 0.17 ? [0, 1] : p.iq < 0.3 ? [1, 2, 3, 4, 5] : [2, 3, 4, 5, 6];
  const slot = allowed.reduce((a, b) => (scores[a] > scores[b] ? a : b));
  const pick = (s) => s[Math.floor(rand() * s.length)];
  const prefix =
    z[12] > 0.62
      ? "硫碧蚀"
      : z[11] < 0.28
        ? "霜雪凛"
        : z[11] > 0.68
          ? "烬赤焰"
          : z[10] > 0.62
            ? "澜汐沫"
            : z[13] > 0.48
              ? "绒岚风"
              : "苔野青";
  const body = ["浮粒微", "螺柔绵", "鳍梭尾", "斑蹼纹", "棘鳞爪", "茸绒耳", "翎羽冠", "瞳语灵"][slot];
  const name =
    pick(prefix) +
    pick(body) +
    pick(["胞藻", "蠕虫", "鱼鲵", "螈蛙", "蜥龙", "貂狸", "羽禽", "民族"][slot]);
  return {
    slot,
    name,
    hue: Math.round(245 * (z[22] - 0.5) + 25 * (rand() - 0.5)),
    mark: Math.floor(4 * z[23]),
  };
}
