/*! lightlines.js — розрахунок світлових ліній 7Seven: підбір кутів/трійників/хрестовин з каталогу, довжини нарізки, стики, розкрій хлистів.
 * Чисті функції без DOM. Працює в браузері (window.LL) і в Node (require). Усі довжини в МІЛІМЕТРАХ; адаптер graphFromLines бере відрізки D.lines (метри, вісь Y вниз).
 * Тест: node lightlines.test.js */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.LL=factory()})(typeof self!=='undefined'?self:this,function(){
'use strict';
/**
 * Эталонное ядро чертилки: чистые функции без DOM. Проверено на конструкции с чертежа (см. тест внизу).
 * Система координат: мм, ось Y вверх, углы против часовой стрелки от оси X.
 * Граф: { nodes:[{id,x,y,label?}], edges:[{id,a,b,w}] }, w = ширина профиля (20/35/50).
 */
const rad = Math.PI / 180, EPS = 0.5, ANG_TOL = 0.7;
const norm = a => ((a % 360) + 360) % 360;
const adiff = (a, b) => { const d = Math.abs(norm(a) - norm(b)); return Math.min(d, 360 - d); };
const dirOf = (p, q) => norm(Math.atan2(q.y - p.y, q.x - p.x) / rad);
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const SNAP_SET = [0, 45, 60, 90, 120, 135, 180, 225, 240, 270, 300, 315];

/** Каталог: отбрасывает битые детали. */
function cleanCatalog(d) {
  if (!d || !Array.isArray(d.parts)) throw new Error('bad catalog');
  const parts = d.parts.map(p => ({
    name: String(p.name ?? ''), code: String(p.code ?? ''), wooId: String(p.wooId ?? ''), sku: String(p.sku ?? ''),
    mirror: !!p.mirror, note: String(p.note ?? ''),
    rays: (Array.isArray(p.rays) ? p.rays : []).map(r => ({ angle: Number(r.angle), width: Number(r.width), offset: Number(r.offset) })),
  })).filter(p => p.rays.length >= 2 && p.rays.every(r => Number.isFinite(r.angle) && r.width > 0 && r.offset >= 0));
  return { minAngle: Number(d.minAngle) || 20, parts };
}

/** Лучи узла: по одному на ребро, отсортированы по углу. ang = направление от узла наружу. */
function raysAt(G, id) {
  const n = G.nodes.find(x => x.id === id), out = [];
  for (const e of G.edges) {
    if (e.a !== id && e.b !== id) continue;
    const o = G.nodes.find(x => x.id === (e.a === id ? e.b : e.a));
    out.push({ e, other: o.id, ang: dirOf(n, o), w: e.w });
  }
  return out.sort((p, q) => p.ang - q.ang);
}

/**
 * Подбор детали к узлу. Деталь описана лучами относительно луча 0; узел может быть повёрнут как угодно.
 * Перебираем, какой луч узла соответствует лучу 0 детали (и зеркало, если part.mirror).
 * Возвращает все совпадения: [{part, offsets[по индексам rays узла], mirrored}].
 */
function matchNode(rays, parts) {
  const k = rays.length, res = [];
  for (const part of parts) {
    if (part.rays.length !== k) continue;
    const pr = part.rays, rel = pr.map(r => norm(r.angle - pr[0].angle));
    for (const mirrored of (part.mirror ? [false, true] : [false])) {
      const relm = rel.map(a => (mirrored ? norm(-a) : a));
      for (let s = 0; s < k; s++) {
        const used = new Set(), off = new Array(k);
        let ok = true;
        for (let i = 0; i < k && ok; i++) {
          const target = norm(rays[s].ang + relm[i]);
          let f = -1;
          for (let j = 0; j < k; j++) {
            if (!used.has(j) && adiff(rays[j].ang, target) < ANG_TOL && Math.abs(rays[j].w - pr[i].width) < 0.5) { f = j; break; }
          }
          if (f < 0) ok = false; else { used.add(f); off[f] = pr[i].offset; }
        }
        if (ok) { res.push({ part, offsets: off, mirrored }); break; }
      }
    }
  }
  return res;
}

/**
 * Оценка отступа, когда детали нет в каталоге: offset = h/tan(g/2) + c,
 * h = w/2 + 4.5 (полуширина профиля), c = 11.77 - w/30, g = меньший из соседних углов (если < 180).
 * На каталоге даёт ±1 мм для обычных углов/тройников; для особых деталей (Algiz) ошибается.
 */
function estimate(rays) {
  const k = rays.length;
  return rays.map((r, i) => {
    const h = r.w / 2 + 4.5, c = 11.77 - r.w / 30;
    const next = norm(rays[(i + 1) % k].ang - r.ang) || 360, prev = norm(r.ang - rays[(i - 1 + k) % k].ang) || 360;
    let m = 0;
    for (const g of [next, prev]) if (g < 179.5) m = Math.max(m, h / Math.tan(g * rad / 2));
    return +(m + c).toFixed(1);
  });
}

const describe = rays => {
  const k = rays.length;
  const gaps = rays.map((r, i) => +(norm(rays[(i + 1) % k].ang - r.ang) || 360).toFixed(1));
  return `${k} луча, углы между ними ${gaps.join('/')}°, профиль ${[...new Set(rays.map(r => r.w))].join('/')}`;
};

/**
 * Полный расчёт. opts: { stock:2000, kerf:3, splicePart:'имя детали-соединителя' }.
 * Если splicePart не задан, для стыков берётся прямой соединитель с наименьшим суммарным отступом.
 * Возвращает { nodes:Map, edges:Map, parts:[{part,count}], groups:[{w,rows,bins,total}], warn:[{type,...}] }.
 */
function analyze(G, catalog, opts = {}) {
  const stock = opts.stock ?? 2000, kerf = opts.kerf ?? 3;
  const nodes = new Map(), edges = new Map(), warn = [];
  for (const n of G.nodes) {
    const rays = raysAt(G, n.id), k = rays.length, off = new Map();
    const info = { n, rays, off, part: null, status: 'ok', est: false, alts: 0 };
    if (k < 2) { info.status = k ? 'end' : 'lonely'; rays.forEach(r => off.set(r.e.id, 0)); }
    else {
      const ms = matchNode(rays, catalog.parts);
      if (ms.length) {
        info.part = ms[0].part; info.alts = new Set(ms.map(m => m.part)).size - 1;
        rays.forEach((r, i) => off.set(r.e.id, ms[0].offsets[i]));
      } else if (k === 2 && adiff(rays[1].ang - rays[0].ang, 180) < ANG_TOL && Math.abs(rays[0].w - rays[1].w) < 0.5) {
        info.status = 'straight'; rays.forEach(r => off.set(r.e.id, 0));
      } else {
        info.status = 'missing'; info.est = true;
        const es = estimate(rays); rays.forEach((r, i) => off.set(r.e.id, es[i]));
        warn.push({ type: 'missing-part', node: n.id, text: describe(rays) });
      }
    }
    nodes.set(n.id, info);
  }
  for (const e of G.edges) {
    const a = G.nodes.find(x => x.id === e.a), b = G.nodes.find(x => x.id === e.b);
    const ia = nodes.get(e.a), ib = nodes.get(e.b);
    const axis = dist(a, b), oa = ia.off.get(e.id), ob = ib.off.get(e.id), cut = axis - oa - ob;
    edges.set(e.id, { axis, oa, ob, cut, est: ia.est || ib.est });
    if (cut <= 0.5) warn.push({ type: 'too-short', edge: e.id, axis, oa, ob });
  }
  const parts = new Map();
  for (const i of nodes.values()) if (i.part) parts.set(i.part, (parts.get(i.part) || 0) + 1);
  // прямой соединитель = деталь с двумя лучами на 180° и одной шириной; его отступы уменьшают материал на каждом стыке
  const straight = w => {
    const c = catalog.parts.filter(p => p.rays.length === 2 && p.rays[0].width === w && p.rays[1].width === w && adiff(p.rays[1].angle - p.rays[0].angle, 180) < ANG_TOL);
    const pick = opts.splicePart && c.find(p => p.name === opts.splicePart);
    return pick || c.sort((p, q) => (p.rays[0].offset + p.rays[1].offset) - (q.rays[0].offset + q.rays[1].offset))[0];
  };
  const groups = new Map();
  for (const e of G.edges) {
    const m = edges.get(e.id); if (m.cut <= 0.5) continue;
    let g = groups.get(e.w); if (!g) groups.set(e.w, g = { w: e.w, pieces: [] });
    const sp = straight(e.w), loss = sp ? sp.rays[0].offset + sp.rays[1].offset : 0;
    let n = 1, chunk = m.cut;
    while (chunk > stock && n < 50) { n++; chunk = (m.cut - (n - 1) * loss) / n; }
    if (n > 1) {
      warn.push({ type: 'splice', edge: e.id, pieces: n, hasConnector: !!sp });
      if (sp) parts.set(sp, (parts.get(sp) || 0) + (n - 1));
    }
    for (let i = 0; i < n; i++) g.pieces.push({ len: chunk, edge: e.id, est: m.est, spliced: n > 1 });
  }
  for (const g of groups.values()) {
    const ps = [...g.pieces].sort((p, q) => q.len - p.len), bins = [], rows = new Map();
    for (const p of ps) {
      const key = Math.round(p.len * 100) / 100;
      rows.set(key, (rows.get(key) || 0) + 1);
      let b = bins.find(b => b.left >= p.len + kerf - 1e-9);
      if (!b) { b = { left: stock + kerf, items: [] }; bins.push(b); }
      b.items.push(p.len); b.left -= p.len + kerf;
    }
    g.rows = [...rows].map(([len, qty]) => ({ len, qty })); g.bins = bins;
    g.total = ps.reduce((s, p) => s + p.len, 0); delete g.pieces;
  }
  return {
    nodes, edges, warn,
    parts: catalog.parts.filter(p => parts.has(p)).map(p => ({ part: p, count: parts.get(p) })),
    groups: [...groups.values()].sort((p, q) => p.w - q.w),
  };
}

/** Конструкция с чертежа «Владосік_frw.jpg». Все оси профиля 35. */
function exampleProject() {
  const c30 = Math.cos(30 * rad), P = {};
  P.N1 = [0, 0]; P.A = [0, 900]; P.N2 = [0, -1200]; P.N3 = [0, -2100];
  P.B = [1200 * c30, 300]; P.C = [1200 * c30, -600];
  P.D = [2886.75 * c30, -1200 + 2886.75 / 2]; P.E = [P.D[0], P.D[1] - 900];
  P.F = [-900 * c30, -450]; P.G = [-900 * c30, -1650];
  const names = Object.keys(P), id = Object.fromEntries(names.map((k, i) => [k, i + 1]));
  const pairs = [['A','N1'],['N1','N2'],['N2','N3'],['A','B'],['B','C'],['N1','C'],['N2','C'],['C','D'],['D','E'],['N3','E'],['N1','F'],['F','G'],['G','N2']];
  return {
    nodes: names.map(k => ({ id: id[k], x: P[k][0], y: P[k][1], label: k })),
    edges: pairs.map(([a, b], i) => ({ id: i + 1, a: id[a], b: id[b], w: 35 })),
  };
}


/* ---------- адаптер: D.lines (метри, Y вниз) → граф у мм (Y вгору) ----------
 * Відрізок: {a:[x,y], b:[x,y], id, g}. widthById — {id позиції прайсу: ширина профілю, мм}; відрізки інших id (наприклад, магнітний трек) ігноруються.
 * Вузол — точка, де сходяться кінці. Кінець, що торкається ВНУТРІШНОСТІ чужого відрізка, ділить його (трійник). Два відрізки, що перетинаються
 * хрест-навхрест, діляться в точці перетину (хрестовина). Допуск tol, мм. Вісь Y перевертається, щоб кути каталогу збігались з тим, що бачить людина на плані (вид зверху). mirror=true додатково відображає план по X: для креслень, зроблених знизу/зсередини (мансарди), де «ліве» і «праве» міняються місцями. */
function graphFromLines(lines, widthById, tol = 0.5, mirror = false) {
  const warn = [], S = [];
  (lines || []).forEach((l, i) => {
    const w = widthById && widthById[l.id]; if (!w) return;
    const k = mirror ? -1000 : 1000, a = { x: l.a[0] * k, y: -l.a[1] * 1000 }, b = { x: l.b[0] * k, y: -l.b[1] * 1000 };
    if (dist(a, b) < tol) return;
    S.push({ a, b, w, src: i, g: l.g });
  });
  const nodes = [];
  const nodeAt = p => { for (const n of nodes) if (dist(n, p) <= tol) return n; const n = { id: nodes.length + 1, x: p.x, y: p.y }; nodes.push(n); return n; };
  for (const s of S) { nodeAt(s.a); nodeAt(s.b); }
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { // хрест-навхрест
    const p = S[i].a, r = { x: S[i].b.x - p.x, y: S[i].b.y - p.y }, q = S[j].a, u = { x: S[j].b.x - q.x, y: S[j].b.y - q.y };
    const den = r.x * u.y - r.y * u.x, Lr = Math.hypot(r.x, r.y), Lu = Math.hypot(u.x, u.y);
    if (Math.abs(den) < 1e-9 * Lr * Lu) {
      const off = Math.abs((q.x - p.x) * r.y - (q.y - p.y) * r.x) / Lr;
      if (off < tol) { const t0 = ((q.x - p.x) * r.x + (q.y - p.y) * r.y) / Lr, t1 = ((S[j].b.x - p.x) * r.x + (S[j].b.y - p.y) * r.y) / Lr;
        if (Math.min(Math.max(t0, t1), Lr) - Math.max(Math.min(t0, t1), 0) > tol) warn.push({ type: 'overlap', segs: [S[i].src, S[j].src] }); }
      continue; }
    const t = ((q.x - p.x) * u.y - (q.y - p.y) * u.x) / den, v = ((q.x - p.x) * r.y - (q.y - p.y) * r.x) / den;
    if (t * Lr > tol && (1 - t) * Lr > tol && v * Lu > tol && (1 - v) * Lu > tol) nodeAt({ x: p.x + r.x * t, y: p.y + r.y * t });
  }
  const edges = [], seen = new Set();
  for (const s of S) {
    const L = dist(s.a, s.b), ux = (s.b.x - s.a.x) / L, uy = (s.b.y - s.a.y) / L, on = [];
    for (const n of nodes) {
      const t = (n.x - s.a.x) * ux + (n.y - s.a.y) * uy, off = Math.abs((n.x - s.a.x) * uy - (n.y - s.a.y) * ux);
      if (off <= tol && t >= -tol && t <= L + tol) on.push({ n, t });
    }
    on.sort((p, q) => p.t - q.t);
    for (let k = 0; k + 1 < on.length; k++) {
      const A = on[k].n, B = on[k + 1].n; if (A === B) continue;
      const key = Math.min(A.id, B.id) + '-' + Math.max(A.id, B.id);
      if (seen.has(key)) { warn.push({ type: 'duplicate', segs: [s.src] }); continue; }
      seen.add(key); edges.push({ id: edges.length + 1, a: A.id, b: B.id, w: s.w, seg: s.src, g: s.g });
    }
  }
  const used = new Set(); edges.forEach(e => { used.add(e.a); used.add(e.b); });
  return { nodes: nodes.filter(n => used.has(n.id)), edges, warn };
}

/* ---------- ціни: ступені qty_tiers з плагіна qty-price-tiers (див. PLAN.md, розділ 6) ----------
 * tiers: [{from, price}] (будь-який порядок, дублікати from: перемагає останній). regular — regular_price товару.
 * Ціна діє від from до наступної ступені; якщо найменше from > 1 і qty менше за нього, діє regular. sale_price на ступені не впливає. */
function tierPrice(tiers, regular, qty) {
  const m = new Map(); for (const t of tiers || []) { const f = Number(t.from), p = Number(t.price); if (f > 0 && p >= 0) m.set(f, p); }
  const L = [...m].sort((a, b) => a[0] - b[0]);
  let price = Number.isFinite(Number(regular)) && regular !== '' && regular != null ? Number(regular) : null;
  for (const [f, p] of L) if (qty >= f - 1e-9) price = p;
  return price;
}

return { norm, adiff, dirOf, dist, SNAP_SET, cleanCatalog, raysAt, matchNode, estimate, describe, analyze, graphFromLines, tierPrice, exampleProject };
});
