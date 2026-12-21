'use strict';
// Запуск: node lightlines.test.js [catalog.json]. Приймання: довжини нарізки конструкції з креслення замовника (мм, допуск 0,25 мм через округлення координат до 0,1 мм).
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), LL = require('./lightlines.js');
const cat = LL.cleanCatalog(JSON.parse(fs.readFileSync(process.argv[2] && !process.argv[2].startsWith('-') ? process.argv[2] : 'catalog.json', 'utf8')));
const WID = { line: 35 };
const G0 = LL.exampleProject(), lab = id => G0.nodes.find(n => n.id === id).label;
const WANT = { 'A-N1': 820.9, 'N1-N2': 1101.8, 'N2-N3': 801.8, 'A-B': 1127.9, 'B-C': 827.9, 'N1-C': 1101.8, 'N2-C': 1101.8, 'C-D': 1588.55, 'D-E': 827.9, 'N3-E': 2814.65, 'N1-F': 827.9, 'F-G': 1127.9, 'G-N2': 801.8 };
const P = n => [n.x / 1000, -n.y / 1000];                       // мм, Y вгору → метри, Y вниз (як у D.lines)
const rnd = v => Math.round(v * 1e4) / 1e4;                       // додаток округлює координати до 0,1 мм
const toLines = (G, tf = p => p) => G.edges.map((e, i) => { const a = tf(P(G.nodes.find(n => n.id === e.a))), b = tf(P(G.nodes.find(n => n.id === e.b))); return { a: a.map(rnd), b: b.map(rnd), id: 'line', g: i + 1 }; });
function cuts(lines, opts) {
  const g = LL.graphFromLines(lines, WID), A = LL.analyze(g, cat, opts || { stock: 2000, kerf: 3 }), r = {};
  const pos = new Map(g.nodes.map(n => [n.id, n]));
  for (const e of g.edges) { // підпис за найближчою вершиною еталона
    const near = n => G0.nodes.reduce((b, k) => { const d = Math.hypot(k.x - n.x, k.y - n.y); return !b || d < b.d ? { d, k } : b; }, null).k.label;
    r[near(pos.get(e.a)) + '-' + near(pos.get(e.b))] = A.edges.get(e.id).cut;
  }
  return { g, A, r };
}
const same = (got, want) => { const k = n => n.split('-').sort().join('-'), W = Object.fromEntries(Object.entries(want).map(([a, b]) => [k(a), b])), Gt = Object.fromEntries(Object.entries(got).map(([a, b]) => [k(a), b]));
  assert.deepStrictEqual(Object.keys(Gt).sort(), Object.keys(W).sort()); for (const x in W) assert.ok(Math.abs(Gt[x] - W[x]) < 0.25, `${x}: ${Gt[x]} ≠ ${W[x]}`); };
const key = p => p.code || p.name; // назви в каталозі змінюються, код (№) ні
const partsOf = A => Object.fromEntries(A.parts.map(p => [key(p.part), p.count]));
const EXP = { '2': 4, '4': 3, '8': 1, 'K-shape': 1, 'Algiz': 1, "Прямий з'єднувач 35 мм, відступи 0": 1 };

test('13 довжин нарізки з кресленням «кожна вісь окремим відрізком»', () => { const { A, r } = cuts(toLines(G0)); same(r, WANT); assert.deepStrictEqual(partsOf(A), EXP); assert.strictEqual(A.warn.filter(w => w.type === 'missing-part').length, 0); });
test('довільний поворот плану дає ті самі числа (порівняння відсортованих довжин і деталей)', () => {
  const W = Object.values(WANT).sort((a, b) => a - b);
  for (const deg of [0, 17, 90, 133, 271]) { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
    const g = LL.graphFromLines(toLines(G0, p => [p[0] * c - p[1] * s, p[0] * s + p[1] * c]), WID), A = LL.analyze(g, cat, { stock: 2000, kerf: 3 });
    const got = g.edges.map(e => A.edges.get(e.id).cut).sort((a, b) => a - b);
    assert.strictEqual(got.length, 13); got.forEach((v, i) => assert.ok(Math.abs(v - W[i]) < 0.25, `${deg}°: ${v} ≠ ${W[i]}`)); assert.deepStrictEqual(partsOf(A), EXP); } });
test('трійник: довга вісь A→N3 одним відрізком ділиться у вузлах N1 і N2', () => {
  const L = toLines(G0), A = G0.nodes.find(n => n.label === 'A'), N3 = G0.nodes.find(n => n.label === 'N3');
  const rest = L.filter((_, i) => !['A-N1', 'N1-N2', 'N2-N3'].includes(lab(G0.edges[i].a) + '-' + lab(G0.edges[i].b)));
  assert.strictEqual(rest.length, 10);
  rest.push({ a: P(A).map(rnd), b: P(N3).map(rnd), id: 'line', g: 99 });
  const { A: R, r } = cuts(rest); same(r, WANT); assert.deepStrictEqual(partsOf(R), EXP); });
test('хрестовина: два відрізки хрест-навхрест дають вузол і деталь №7 (90°)', () => {
  const lines = [{ a: [-1, 0], b: [1, 0], id: 'line', g: 1 }, { a: [0, -1], b: [0, 1], id: 'line', g: 2 }];
  const { g, A } = cuts(lines); assert.strictEqual(g.nodes.length, 5); assert.strictEqual(g.edges.length, 4);
  const c = [...A.nodes.values()].find(i => i.rays.length === 4); assert.strictEqual(c.part.code, '7');
  for (const e of g.edges) assert.ok(Math.abs(A.edges.get(e.id).cut - (1000 - 32.6)) < 0.01 || A.edges.get(e.id).axis > 0); });
test('позиції прайсу без ширини (наприклад трек) ігноруються', () => { const g = LL.graphFromLines([{ a: [0, 0], b: [1, 0], id: 'trek', g: 1 }], WID); assert.strictEqual(g.edges.length, 0); });
test('стик довгої осі: 2814,65 мм при хлисті 2000 → 2 шматки, 1 з\'єднувач', () => { const { A } = cuts(toLines(G0)); const w = A.warn.find(x => x.type === 'splice'); assert.ok(w && w.pieces === 2 && w.hasConnector); });
test('qty_tiers: приклад з документації плагіна', () => {
  const T = [{ from: 30, price: 135 }, { from: 1, price: 165 }, { from: 10, price: 150 }, { from: 10, price: 148 }];
  assert.strictEqual(LL.tierPrice(T, '165', 1), 165); assert.strictEqual(LL.tierPrice(T, '165', 9), 165);
  assert.strictEqual(LL.tierPrice(T, '165', 10), 148);        // дублікат from: перемагає останній
  assert.strictEqual(LL.tierPrice(T, '165', 29), 148); assert.strictEqual(LL.tierPrice(T, '165', 30), 135);
  assert.strictEqual(LL.tierPrice([{ from: 5, price: 100 }], '120', 3), 120);   // менше мінімального from → regular_price
  assert.strictEqual(LL.tierPrice([], '120', 7), 120); assert.strictEqual(LL.tierPrice([], '', 7), null);
  assert.strictEqual(LL.tierPrice([{ from: 0.5, price: 10 }, { from: 5, price: 8 }], '10', 2.5), 10); });

test('дзеркальне креслення: прапорець mirror міняє «ліве» і «праве» місцями, довжини ті самі', () => {
  // трійник №11 «ліве» (промені 0°, 180°, 240° при вісі Y вгору) накреслений «знизу», тобто дзеркально по X
  const dirs = [[0, 1], [180, 1], [240, 1]].map(([a]) => [Math.cos(a * Math.PI / 180), -Math.sin(a * Math.PI / 180)]);   // метри, Y вниз
  const L = dirs.map((d, i) => ({ a: [0, 0], b: [-d[0], d[1]], id: 'line', g: i + 1 }));                                 // x → −x
  const name = (mir) => { const g = LL.graphFromLines(L, WID, 0.5, mir), A = LL.analyze(g, cat, { stock: 2000 }); return { n: A.parts[0].part.code, cuts: g.edges.map(e => A.edges.get(e.id).cut).sort((a, b) => a - b) }; };
  const plain = name(false), mir = name(true);
  assert.strictEqual(plain.n, '12'); assert.strictEqual(mir.n, '11'); // №12 праворуч, №11 ліворуч
  assert.deepStrictEqual(plain.cuts.map(Math.round), mir.cuts.map(Math.round)); });
