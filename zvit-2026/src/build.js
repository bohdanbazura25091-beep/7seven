const pptxgen = require("pptxgenjs");
const path = require("path");
const { applyTheme } = require("./apply_theme.js");

const OUT = process.argv[2] || "deck.pptx";
const LOGO_DARK = path.join(__dirname, "logo_color_light.png"); // для світлих слайдів
const LOGO_WHITE = path.join(__dirname, "logo_color_dark.png"); // для темних слайдів

// ---------- Theme ----------
const THEME = {
  name: "7Seven 2026",
  headFontFace: "Arial",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "09080D", lt1: "FFFFFF", dk2: "3A3D42", lt2: "F2F2F3",
    accent1: "E8174F", // фірмовий рожевий
    accent2: "6B6F76", // gray
    accent3: "2E7D4F", // good
    accent4: "C0392B", // bad
    accent5: "B9BCC2",
    accent6: "6A3394",
    hlink: "E8174F", folHlink: "6B6F76",
  },
};
const HEX = THEME.colors;

// ---------- Data (from "Виконання планів 2026 рік.xlsx") ----------
const MONTHS = ["Січень","Лютий","Березень","Квітень","Травень","Червень","Липень","Серпень","Вересень","Жовтень","Листопад","Грудень"];
const SHORT = ["Січ","Лют","Бер","Кві","Тра","Чер","Лип","Сер","Вер","Жов","Лис","Гру"];
// [plan, fact] ; null = ще немає даних ; Грудень площа — проміжний
// факт квадратури — з 1С (квадратура_26.xlsx), план — з таблиці планів
const AREA = [[32000,25305],[29000,30246],[41000,42882],[40500,35434],[44500,40147],[44500,47310],[59000,48553],[50000,47056],[49000,50051],[48000,44310],[45000,40489],[45000,30316]];
const PROF = [[32000,16514],[29000,17073],[41000,46876],[43335,23621],[47615,34754],[47615,53688],[67850,58442],[57500,65812],[56350,68688],[55200,46476],null,null];
// факт за весь рік (профіль.xlsx / вставка.xlsx з 1С, грудень на 21.12)
const PROF_F = [16514, 17073, 46876, 23621, 34754, 53688, 58442, 65812, 68688, 46476, 66506, 24456];
const INS_F = [29798, 25591, 55554, 34699, 39266, 44049, 49702, 44019, 62267, 42477, 41496, 29807];
const INS  = [[36800,29798],[33350,25591],[41000,55554],[46575,34699],[51175,39266],[51175,44049],[67850,49702],[57599,44019],[56350,62267],null,null,null];
const DEC_PARTIAL = true; // грудень 2026 ще триває (станом на 21.12)

// 2025 помісячний факт (зі звіту 2025)
const AREA25 = [27020,25104,32225,29049,35800,34643,46008,43574,46250,42497,37893,39973];
const PROF25 = [26580,24197,31795,28992,28993,26991,36259,43473,46250,42497,27350,34945];
const INS25  = [26103,30491,35614,27987,29473,29009,49249,39247,48858,44814,53883,42045];

const AREA_YEARS = [[2016,68094],[2017,115760],[2018,163829],[2019,175270],[2020,202242],[2021,256086],[2022,181837],[2023,285518],[2024,334035],[2025,440014]];
const REV_YEARS = [[2020,11984348],[2021,18979511],[2022,31962157],[2023,42740641],[2024,52217554],[2025,71933400]];
// клієнти і виторг по місяцях — з 1С (клієнти_і_виторг_25/26_рік.xlsx), див. clients.json
const CL = require("./clients.json");
const REV25 = CL.rev25.reduce((a, b) => a + b, 0), REV26 = CL.rev26.reduce((a, b) => a + b, 0);
const REV25_11 = CL.rev25.slice(0, 11).reduce((a, b) => a + b, 0), REV26_11 = CL.rev26.slice(0, 11).reduce((a, b) => a + b, 0);

// Додаткові позиції у планах (план, факт) по місяцях (індекс 0..11)
const EXTRA = [
  ["Профіль тіньовий XL", {5:[3000,340],6:[3000,322.5],7:[3000,460],8:[3000,1492.5],9:[2500,2765],10:[3000,773]}],
  ["Гардина ПВХ F9",      {8:[1300,1311],9:[1300,666],10:[1300,965],11:[1300,302]}],
  ["Платформи",           {2:[11000,11872],5:[12000,9737]}],
  ["Малан",               {3:[120000,76983],4:[120000,88676]}],
  ["Клей Cosmofen",       {1:[900,578],2:[900,734],3:[900,547]}],
  ["3Д елементи / кути",  {0:[450,428],1:[450,452]}],
  ["Кути XL",             {6:[100,17],7:[100,70]}],
  ["Профіль ПВХ XL",      {4:[5000,935]}],
  ["Скошений / круглий",  {10:[200,160],11:[230,55]}],
  ["Брус ПВХ",            {11:[1500,62.5]}],
  ["Бочкові світильники", {0:[200,11]}],
];

// ---------- helpers ----------
const fmt = (n, d = 0) => n.toLocaleString("uk-UA", { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/\u00a0/g, " ");
const pct = (f, p) => Math.round((f / p) * 100);
const sumRange = (arr, n, idx) => arr.slice(0, n).reduce((s, r) => s + (Array.isArray(r) ? r[idx] : r), 0);
const lastIdx = (arr) => arr.reduce((m, r, i) => (r ? i : m), -1);

const pres = new pptxgen();
pres.layout = "LAYOUT_16x9"; // 10 x 5.625
pres.author = "7-Seven";
pres.company = "7-Seven";
pres.title = "Звітність 2026 року компанії 7-Seven";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;

// ---------- Layouts ----------
pres.defineSlideMaster({
  title: "TITLE_DARK",
  background: { color: C.text1 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 2.75, w: 8.8, h: 0.9, fontSize: 40, bold: true, color: C.background1, align: "center", valign: "middle" }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.6, y: 3.65, w: 8.8, h: 0.5, fontSize: 18, color: C.accent5, align: "center", valign: "top" }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "SECTION_DARK",
  background: { color: C.text1 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 1.6, y: 2.05, w: 7.8, h: 0.9, fontSize: 36, bold: true, color: C.background1, align: "left", valign: "middle" }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 1.6, y: 2.95, w: 7.8, h: 0.6, fontSize: 16, color: C.accent5, align: "left", valign: "top" }, text: "" } },
  ],
  slideNumber: { x: 9.2, y: 5.2, w: 0.5, h: 0.3, fontSize: 10, color: C.accent5, align: "right" },
});
pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: C.background1 },
  objects: [
    { image: { path: LOGO_DARK, x: 8.5, y: 5.16, w: 1.0, h: 0.294 } },
    { placeholder: { options: { name: "title", type: "title", x: 0.5, y: 0.3, w: 9.0, h: 0.6, fontSize: 26, bold: true, color: C.text1, align: "left", valign: "middle", margin: 0 }, text: "" } },
  ],
  slideNumber: { x: 0.5, y: 5.2, w: 0.5, h: 0.3, fontSize: 10, color: C.accent2, align: "left" },
});

const content = (title, section) => {
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: section });
  s.addText(title, { placeholder: "title" });
  return s;
};

// Placeholder card for data to be added in January
function todo(slide, x, y, w, h, heading, items, name) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, {
    x, y, w, h, rectRadius: 0.08, fill: { color: C.background2 },
    line: { color: C.accent5, width: 1.25, dashType: "dash" }, objectName: name + " рамка",
  });
  slide.addText([
    { text: "ДОДАМО В СІЧНІ", options: { fontSize: 10, bold: true, color: C.accent1, charSpacing: 1.5, breakLine: true } },
    { text: heading, options: { fontSize: 15, bold: true, color: C.text1, breakLine: true, paraSpaceBefore: 4 } },
    ...items.map((t, i) => ({ text: t, options: { fontSize: 12, color: C.text2, bullet: true, paraSpaceBefore: 3, breakLine: i < items.length - 1 } })),
  ], { x: x + 0.2, y: y + 0.15, w: w - 0.4, h: h - 0.3, valign: "top", isTextBox: true, objectName: name + " текст" });
}

// big stat card
function stat(slide, x, y, w, h, value, unit, label, sub, name, dark = false) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, {
    x, y, w, h, rectRadius: 0.08, fill: { color: dark ? C.text1 : C.background2 }, line: { type: "none" }, objectName: name + " картка",
  });
  slide.addText([
    { text: value, options: { fontSize: 34, bold: true, color: dark ? C.background1 : C.text1, fontFace: "Arial" } },
    { text: " " + unit, options: { fontSize: 14, bold: true, color: C.accent1 } },
  ], { x: x + 0.2, y: y + 0.2, w: w - 0.4, h: 0.65, valign: "middle", margin: 0, isTextBox: true, objectName: name + " число" });
  slide.addText(label, { x: x + 0.2, y: y + 0.9, w: w - 0.4, h: 0.35, fontSize: 13, bold: true, color: dark ? C.background1 : C.text1, margin: 0, valign: "top", isTextBox: true, objectName: name + " підпис" });
  slide.addText(sub, { x: x + 0.2, y: y + 1.25, w: w - 0.4, h: h - 1.35, fontSize: 11, color: dark ? C.accent5 : C.accent2, margin: 0, valign: "top", isTextBox: true, objectName: name + " примітка" });
}

const pctColors = (p) => p >= 100 ? { fill: "D6EFDD", color: "1E6B3A" } : p >= 85 ? { fill: "FBEBC4", color: "7A5600" } : { fill: "F6D3CE", color: "9B2A1E" };

// ---------- computed ----------
const areaN = AREA.length; // incl. partial Dec
const areaFull = 11; // Jan–Nov complete
const area2026toDate = sumRange(AREA, areaN, 1);
const areaJanNov26 = sumRange(AREA, areaFull, 1), areaJanNov25 = sumRange(AREA25, areaFull);
const profN = lastIdx(PROF) + 1, insN = lastIdx(INS) + 1;
const prof26 = sumRange(PROF, profN, 1), prof25 = sumRange(PROF25, profN);
const ins26 = sumRange(INS, insN, 1), ins25 = sumRange(INS25, insN);
const profY = sumRange(PROF_F, 12), insY = sumRange(INS_F, 12);
const profJN26 = sumRange(PROF_F, 11), profJN25 = sumRange(PROF25, 11), insJN26 = sumRange(INS_F, 11), insJN25 = sumRange(INS25, 11);
const growth = (a, b) => ((a / b - 1) * 100);
const fulfil = (arr, n) => (sumRange(arr, n, 1) / sumRange(arr, n, 0)) * 100;

// =====================================================================
// 1. Title
pres.addSection({ title: "Титул" });
{
  const s = pres.addSlide({ masterName: "TITLE_DARK", sectionTitle: "Титул" });
  s.addImage({ path: LOGO_WHITE, x: 2.7, y: 0.85, w: 4.6, h: 1.35, objectName: "Логотип 7Seven" });
  s.addText([{ text: "Звітність " }, { text: "2026", options: { color: C.accent1 } }, { text: " року" }], { placeholder: "title" });
  s.addText("компанії 7-Seven", { placeholder: "body" });
  s.addNotes("Титульний слайд річного звіту за 2026 рік.");
}

// 2. Contents
{
  const s = content("Зміст", "Титул");
  const items = [["01", "Результати року", "обсяги, виконання планів, динаміка"], ["02", "Аналіз роботи", "маршрути, продажі, клієнти"], ["03", "Покращення роботи", "що зробили у 2026 році"], ["04", "Плани на 2027 рік", "цілі та кроки"]];
  items.forEach((it, i) => {
    const x = 0.5 + i * 2.3, y = 1.5;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: 2.0, h: 2.9, rectRadius: 0.08, fill: { color: i === 0 ? C.text1 : C.background2 }, line: { type: "none" }, objectName: `Розділ ${i + 1} картка` });
    s.addText(it[0], { x: x + 0.2, y: y + 0.25, w: 1.6, h: 0.8, fontSize: 40, bold: true, color: C.accent1, margin: 0, isTextBox: true, objectName: `Розділ ${i + 1} номер` });
    s.addText(it[1], { x: x + 0.2, y: y + 1.25, w: 1.6, h: 0.75, fontSize: 16, bold: true, color: i === 0 ? C.background1 : C.text1, margin: 0, valign: "top", isTextBox: true, objectName: `Розділ ${i + 1} назва` });
    s.addText(it[2], { x: x + 0.2, y: y + 2.0, w: 1.6, h: 0.7, fontSize: 11, color: i === 0 ? C.accent5 : C.accent2, margin: 0, valign: "top", isTextBox: true, objectName: `Розділ ${i + 1} опис` });
  });
}

// =====================================================================
// Section 1
const S1 = "Результати року";
pres.addSection({ title: S1 });
{
  const s = pres.addSlide({ masterName: "SECTION_DARK", sectionTitle: S1 });
  s.addText("01", { x: 0.6, y: 2.05, w: 0.9, h: 0.9, fontSize: 36, bold: true, color: C.accent1, margin: 0, valign: "middle", isTextBox: true, objectName: "Номер розділу" });
  s.addText("Результати 2026 року", { placeholder: "title" });
  s.addText("Обсяги, виконання планів і динаміка за роками", { placeholder: "body" });
}

// 3. Headline results
{
  const s = content("Результати 2026 року", S1);
  stat(s, 0.5, 1.2, 2.85, 2.2, fmt(Math.round(area2026toDate / 1000)), "тис. м²", "стель зробили",
    `Станом на 21.12, грудень ще триває. Січень–листопад: ${fmt(Math.round(areaJanNov26 / 1000))} тис. м², +${fmt(growth(areaJanNov26, areaJanNov25), 1)}% до того ж періоду 2025`, "Квадратура", true);
  stat(s, 3.575, 1.2, 2.85, 2.2, fmt(Math.round(profY / 1000)), "км", "профілю ПВХ продали",
    `За рік на 21.12. Січень–листопад: +${fmt(growth(profJN26, profJN25), 1)}% до того ж періоду 2025`, "Профіль");
  stat(s, 6.65, 1.2, 2.85, 2.2, fmt(Math.round(insY / 1000)), "км", "вставки продали",
    `За рік на 21.12. Січень–листопад: +${fmt(growth(insJN26, insJN25), 1)}% до того ж періоду 2025`, "Вставка");
  s.addText([
    { text: "Вже зараз за квадратурою 2026 рік більший за весь 2025-й: ", options: { color: C.text2 } },
    { text: `${fmt(area2026toDate)} м² проти ${fmt(440014)} м²`, options: { bold: true, color: C.text1 } },
  ], { x: 0.5, y: 3.7, w: 9.0, h: 0.5, fontSize: 14, margin: 0, valign: "middle", isTextBox: true, objectName: "Висновок" });
  s.addText("Підсумкові річні цифри оновимо після закриття грудня.", { x: 0.5, y: 4.2, w: 9.0, h: 0.35, fontSize: 11, italic: true, color: C.accent2, margin: 0, isTextBox: true, objectName: "Примітка" });
}

// 4. Monthly plan table
{
  const s = content("Виконання місячних планів", S1);
  const hdr = (t, o = {}) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 }, align: "center", ...o } });
  const sub = (t) => ({ text: t, options: { bold: true, color: C.text2, fill: { color: C.background2 }, align: "center" } });
  const rows = [
    [hdr("", { rowspan: 2 }), hdr("Квадратура, м²", { colspan: 3 }), hdr("Профіль, пог. м", { colspan: 3 }), hdr("Вставка, пог. м", { colspan: 3 })],
    [sub("План"), sub("Факт"), sub("%"), sub("План"), sub("Факт"), sub("%"), sub("План"), sub("Факт"), sub("%")],
  ];
  MONTHS.forEach((m, i) => {
    const row = [{ text: m, options: { bold: true, color: C.text1, align: "left" } }];
    [AREA, PROF, INS].forEach((arr) => {
      const r = arr[i];
      const partial = DEC_PARTIAL && i === 11;
      const fx = arr === PROF ? PROF_F[i] : arr === INS ? INS_F[i] : null;
      if (!r) {
        row.push({ text: "—", options: { color: C.accent5, align: "right" } }, { text: fx ? fmt(fx) + (partial ? "*" : "") : "—", options: { color: fx ? C.text1 : C.accent5, align: "right" } }, { text: "—", options: { color: C.accent5, align: "center" } });
        row[row.length - 3].options.fill = row[row.length - 2].options.fill = row[row.length - 1].options.fill = { color: "F7F7F8" };
      } else {
        const p = pct(r[1], r[0]);
        const pc = partial ? { fill: "EDEDEF", color: "6B6F76" } : pctColors(p);
        row.push({ text: fmt(r[0]), options: { align: "right", color: C.text2 } }, { text: fmt(Math.round(r[1])) + (partial ? "*" : ""), options: { align: "right", color: C.text1 } },
          { text: p + "%", options: { align: "center", bold: true, fill: { color: pc.fill }, color: pc.color } });
      }
    });
    rows.push(row);
  });
  s.addTable(rows, {
    x: 0.5, y: 1.05, w: 9.0, colW: [1.0, 0.86, 0.86, 0.95, 0.86, 0.86, 0.95, 0.86, 0.86, 0.95].map(v => v * 9.0 / 9.01),
    fontSize: 9, fontFace: "Calibri", rowH: 0.24, border: { type: "solid", pt: 0.5, color: "D9DADD" }, margin: [0.01, 0.05, 0.01, 0.05], valign: "middle", objectName: "Таблиця планів",
  });
  s.addText([
    { text: "* грудень станом на 21.12   ·   — з листопада план профілю і з жовтня план вставки замінили на інші позиції     ", options: { color: C.accent2 } },
    { text: " ≥100% ", options: { color: "1E6B3A", bold: true, highlight: "D6EFDD" } }, { text: "  " },
    { text: " 85–99% ", options: { color: "7A5600", bold: true, highlight: "FBEBC4" } }, { text: "  " },
    { text: " <85% ", options: { color: "9B2A1E", bold: true, highlight: "F6D3CE" } },
  ], { x: 0.5, y: 4.75, w: 8.0, h: 0.25, fontSize: 9, margin: 0, isTextBox: true, objectName: "Легенда" });
}

// 5. Area plan vs fact chart
{
  const s = content("Квадратура: план і факт по місяцях", S1);
  s.addChart(pres.charts.BAR, [
    { name: "План", labels: SHORT, values: AREA.map(r => r[0]) },
    { name: "Факт", labels: SHORT, values: AREA.map(r => r[1]) },
  ], {
    x: 0.5, y: 1.05, w: 6.1, h: 3.9, barDir: "col", barGrouping: "clustered", barGapWidthPct: 60,
    chartColors: [HEX.accent5, HEX.dk1], showLegend: true, legendPos: "t", legendFontSize: 10, legendFontFace: "+mn-lt", legendColor: HEX.dk2,
    catAxisLabelColor: HEX.accent2, valAxisLabelColor: HEX.accent2, catAxisLabelFontSize: 10, valAxisLabelFontSize: 9,
    catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", valAxisLabelFormatCode: "#,##0",
    valGridLine: { color: "E3E4E7", size: 0.5 }, catGridLine: { style: "none" }, valAxisLineShow: false,
    objectName: "Графік квадратури",
  });
  const best = AREA.slice(0, 11).map((r, i) => [pct(r[1], r[0]), i]).sort((a, b) => b[0] - a[0]);
  const hit = AREA.slice(0, 11).filter(r => r[1] >= r[0]).length;
  const items = [
    [`${fmt(fulfil(AREA, 11), 1)}%`, "виконання річного плану за січень–листопад"],
    [`${hit} з 11`, "місяців план виконано на 100%+"],
    [`${MONTHS[best[0][1]]}`, `найкращий місяць: ${best[0][0]}% плану`],
    [`${MONTHS[best[best.length - 1][1]]}`, `найслабший місяць: ${best[best.length - 1][0]}% плану`],
  ];
  items.forEach((it, i) => {
    const y = 1.1 + i * 0.95;
    s.addText(it[0], { x: 6.9, y, w: 2.6, h: 0.45, fontSize: 22, bold: true, color: C.text1, margin: 0, isTextBox: true, objectName: `Факт ${i + 1} число` });
    s.addText(it[1], { x: 6.9, y: y + 0.45, w: 2.6, h: 0.4, fontSize: 11, color: C.accent2, margin: 0, valign: "top", isTextBox: true, objectName: `Факт ${i + 1} підпис` });
  });
  s.addText("Грудень — проміжні дані на 21.12", { x: 0.5, y: 4.95, w: 6, h: 0.22, fontSize: 9, italic: true, color: C.accent2, margin: 0, isTextBox: true, objectName: "Примітка" });
}

// 5b. Структура квадратури (1С)
{
  const s = content("Структура квадратури 2026 року", S1);
  s.addChart(pres.charts.DOUGHNUT, [{ name: "Фактура", labels: ["Мат", "Сатин", "Лак"], values: [338283, 86788, 56086] }], {
    x: 0.4, y: 1.0, w: 3.3, h: 3.4, holeSize: 58, chartColors: [HEX.dk1, HEX.accent1, HEX.accent6, HEX.accent5],
    showPercent: true, showValue: false, showLabel: false, dataLabelColor: "FFFFFF", dataLabelFontSize: 10, dataLabelFontFace: "+mn-lt",
    showLegend: true, legendPos: "b", legendFontSize: 10, legendFontFace: "+mn-lt", legendColor: HEX.dk2,
    showTitle: true, title: "За фактурою", titleFontSize: 12, titleColor: HEX.dk2, titleFontFace: "+mn-lt", objectName: "Діаграма фактур",
  });
  s.addChart(pres.charts.BAR, [
    { name: "Premium", labels: SHORT, values: [14979,18945,28981,22506,25355,28790,30424,29948,33692,28383,24448,18975] },
    { name: "Classic", labels: SHORT, values: [10261,11233,13861,12891,14754,18410,17950,17024,16311,15879,16009,11200] },
  ], {
    x: 3.9, y: 1.0, w: 5.6, h: 3.4, barDir: "col", barGrouping: "stacked", barGapWidthPct: 50, chartColors: [HEX.dk1, HEX.accent1],
    showLegend: true, legendPos: "b", legendFontSize: 10, legendFontFace: "+mn-lt", legendColor: HEX.dk2,
    showTitle: true, title: "Premium і Classic по місяцях, м²", titleFontSize: 12, titleColor: HEX.dk2, titleFontFace: "+mn-lt",
    catAxisLabelColor: HEX.accent2, valAxisLabelColor: HEX.accent2, catAxisLabelFontSize: 9, valAxisLabelFontSize: 9,
    catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", valAxisLabelFormatCode: "#,##0",
    valGridLine: { color: "E3E4E7", size: 0.5 }, catGridLine: { style: "none" }, valAxisLineShow: false, objectName: "Графік Premium Classic",
  });
  s.addText([
    { text: "Premium 63%, Classic 37% площі. ", options: { bold: true, color: C.text1 } },
    { text: "Найбільші позиції: Premium МАТТ M 303 — 192 тис. м² (40%), Classic МАТТ M 303 — 135 тис. м² (28%), Premium S 303 — 52 тис. м² (11%). Відріз — 7% площі.", options: { color: C.text2 } },
  ], { x: 0.5, y: 4.5, w: 9.0, h: 0.55, fontSize: 11, margin: 0, valign: "top", isTextBox: true, objectName: "Висновок" });
}

// 6. Profile & insert dynamics vs 2025
{
  const s = content("Профіль і вставка: 2026 проти 2025", S1);
  const mk = (title, arr26, arr25, x, name) => {
    const n = 12;
    s.addChart(pres.charts.LINE, [
      { name: "2025", labels: SHORT.slice(0, n), values: arr25.slice(0, n) },
      { name: "2026", labels: SHORT.slice(0, n), values: arr26.slice(0, n) },
    ], {
      x, y: 1.05, w: 4.35, h: 3.5, showTitle: true, title, titleFontSize: 13, titleColor: HEX.dk1, titleFontFace: "+mn-lt",
      chartColors: [HEX.accent5, HEX.accent1], lineSize: 2.5, lineDataSymbol: "circle", lineDataSymbolSize: 6,
      showLegend: true, legendPos: "t", legendFontSize: 10, legendFontFace: "+mn-lt", legendColor: HEX.dk2,
      catAxisLabelColor: HEX.accent2, valAxisLabelColor: HEX.accent2, catAxisLabelFontSize: 9, valAxisLabelFontSize: 9,
      catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", valAxisLabelFormatCode: "#,##0",
      valGridLine: { color: "E3E4E7", size: 0.5 }, catGridLine: { style: "none" }, valAxisLineShow: false, objectName: name,
    });
  };
  mk("Профіль ПВХ, пог. м", PROF_F, PROF25, 0.5, "Графік профілю");
  mk("Вставка, пог. м", INS_F, INS25, 5.15, "Графік вставки");
  s.addText(`Профіль: ${fmt(Math.round(profY / 1000))} км за рік, січень–листопад +${fmt(growth(profJN26, profJN25), 1)}% до 2025; з червня майже щомісяця вище минулого року. Вставка: ${fmt(Math.round(insY / 1000))} км, січень–листопад +${fmt(growth(insJN26, insJN25), 1)}%. План з жовтня/листопада замінили на інші позиції, тому тут — приріст. Грудень на 21.12.`,
    { x: 0.5, y: 4.6, w: 9.0, h: 0.5, fontSize: 11, color: C.text2, margin: 0, valign: "top", isTextBox: true, objectName: "Висновок" });
}

// 7. Area by years
{
  const s = content("Приріст квадратури по роках", S1);
  const labels = [...AREA_YEARS.map(r => String(r[0])), "2026*"];
  const vals = [...AREA_YEARS.map(r => r[1]), area2026toDate];
  s.addChart(pres.charts.BAR, [{ name: "Площа, м²", labels, values: vals }], {
    x: 0.5, y: 1.05, w: 6.4, h: 3.9, barDir: "col", barGapWidthPct: 45,
    chartColors: [...Array(10).fill(HEX.accent5), HEX.accent1], invertedColors: [HEX.accent5],
    showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 8, dataLabelColor: HEX.dk2, dataLabelFontFace: "+mn-lt", dataLabelFormatCode: "#,##0",
    showLegend: false, catAxisLabelColor: HEX.accent2, catAxisLabelFontSize: 10, catAxisLabelFontFace: "+mn-lt",
    valAxisHidden: true, valGridLine: { style: "none" }, catGridLine: { style: "none" }, objectName: "Графік площі по роках",
  });
  stat(s, 7.2, 1.15, 2.3, 1.75, "×" + fmt(area2026toDate / AREA_YEARS[0][1], 1), "", "з 2016 року", "площа зросла у стільки разів", "Ріст з 2016");
  stat(s, 7.2, 3.1, 2.3, 1.75, "+" + fmt(growth(area2026toDate, 440014), 1), "%", "до 2025 року", "вже зараз, без кінця грудня", "Ріст до 2025", true);
  s.addText("* 2026 — станом на 21.12", { x: 0.5, y: 4.95, w: 5, h: 0.22, fontSize: 9, italic: true, color: C.accent2, margin: 0, isTextBox: true, objectName: "Примітка" });
}

// 8. Revenue by years
{
  const s = content("Приріст виторгу по роках", S1);
  const labels = [...REV_YEARS.map(r => String(r[0])), "2026*"];
  const vals = [...REV_YEARS.map(r => +(r[1] / 1e6).toFixed(1)), +(REV26 / 1e6).toFixed(1)];
  s.addChart(pres.charts.BAR, [{ name: "Виторг, млн грн", labels, values: vals }], {
    x: 0.5, y: 1.05, w: 6.4, h: 3.9, barDir: "col", barGapWidthPct: 45, chartColors: [...Array(6).fill(HEX.accent5), HEX.accent1],
    showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 10, dataLabelColor: HEX.dk2, dataLabelFontFace: "+mn-lt", dataLabelFormatCode: "0.0",
    showLegend: false, showTitle: true, title: "Виторг, млн грн", titleFontSize: 12, titleColor: HEX.dk2, titleFontFace: "+mn-lt",
    catAxisLabelColor: HEX.accent2, catAxisLabelFontSize: 10, catAxisLabelFontFace: "+mn-lt",
    valAxisHidden: true, valGridLine: { style: "none" }, catGridLine: { style: "none" }, objectName: "Графік виторгу",
  });
  stat(s, 7.2, 1.15, 2.3, 1.75, "+" + fmt(growth(REV26, REV25), 1), "%", "до 2025 року", `+${fmt((REV26 - REV25) / 1e6, 1)} млн грн, без кінця грудня`, "Ріст виторгу", true);
  stat(s, 7.2, 3.1, 2.3, 1.75, "+" + fmt(growth(REV26_11, REV25_11), 1), "%", "січень–листопад", "до того ж періоду 2025 року", "Ріст за 11 місяців");
  s.addText("* 2026 — станом на 21.12", { x: 0.5, y: 4.95, w: 5, h: 0.22, fontSize: 9, italic: true, color: C.accent2, margin: 0, isTextBox: true, objectName: "Примітка" });
}

// 8b. Revenue by months
{
  const s = content("Виторг по місяцях: 2026 проти 2025", S1);
  s.addChart(pres.charts.BAR, [
    { name: "2025", labels: SHORT, values: CL.rev25.map(v => +(v / 1e6).toFixed(2)) },
    { name: "2026", labels: SHORT, values: CL.rev26.map(v => +(v / 1e6).toFixed(2)) },
  ], {
    x: 0.5, y: 1.05, w: 6.1, h: 3.9, barDir: "col", barGrouping: "clustered", barGapWidthPct: 60, chartColors: [HEX.accent5, HEX.accent1],
    showLegend: true, legendPos: "t", legendFontSize: 10, legendFontFace: "+mn-lt", legendColor: HEX.dk2,
    showTitle: true, title: "млн грн", titleFontSize: 11, titleColor: HEX.accent2, titleFontFace: "+mn-lt",
    catAxisLabelColor: HEX.accent2, valAxisLabelColor: HEX.accent2, catAxisLabelFontSize: 10, valAxisLabelFontSize: 9,
    catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", valAxisLabelFormatCode: "0",
    valGridLine: { color: "E3E4E7", size: 0.5 }, catGridLine: { style: "none" }, valAxisLineShow: false, objectName: "Графік виторгу по місяцях",
  });
  const g = CL.rev26.slice(0, 11).map((v, i) => [growth(v, CL.rev25[i]), i]).sort((a, b) => b[0] - a[0]);
  const best = CL.rev26.slice(0, 11).reduce((m, v, i, a) => v > a[m] ? i : m, 0);
  const items = [
    [fmt(CL.rev26[best] / 1e6, 1) + " млн", `найбільший місяць — ${MONTHS[best].toLowerCase()}`],
    [`${CL.rev26.slice(0, 11).filter((v, i) => v > CL.rev25[i]).length} з 11`, "місяців виторг вищий, ніж у 2025"],
    ["+" + fmt(g[0][0], 0) + "%", `найбільший ріст — ${MONTHS[g[0][1]].toLowerCase()}`],
    [fmt(REV26_11 / 11 / 1e6, 1) + " млн", `середній місяць 2026 (у 2025 — ${fmt(REV25_11 / 11 / 1e6, 1)} млн)`],
  ];
  items.forEach((it, i) => {
    const y = 1.1 + i * 0.95;
    s.addText(it[0], { x: 6.9, y, w: 2.6, h: 0.45, fontSize: 22, bold: true, color: C.text1, margin: 0, isTextBox: true, objectName: `Факт ${i + 1} число` });
    s.addText(it[1], { x: 6.9, y: y + 0.45, w: 2.6, h: 0.4, fontSize: 11, color: C.accent2, margin: 0, valign: "top", isTextBox: true, objectName: `Факт ${i + 1} підпис` });
  });
  s.addText("Грудень 2026 — станом на 21.12", { x: 0.5, y: 4.95, w: 6, h: 0.22, fontSize: 9, italic: true, color: C.accent2, margin: 0, isTextBox: true, objectName: "Примітка" });
}

// 9. Comparison table 2023–2026
{
  const s = content("Порівняння з попередніми роками", S1);
  const H = (t) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 }, align: "center" } });
  const r = (label, vals, v26, unit) => [
    { text: label, options: { bold: true, color: C.text1 } },
    ...vals.map(v => ({ text: fmt(Math.round(v)), options: { align: "right", color: C.text2 } })),
    v26 ? { text: v26, options: { align: "right", bold: true, color: C.text1, fill: { color: "FBEBC4" } } } : { text: "січень", options: { align: "center", italic: true, color: C.accent1, fill: { color: C.background2 } } },
    v26 ? { text: unit, options: { align: "center", color: C.text2 } } : { text: "—", options: { align: "center", color: C.accent5 } },
  ];
  const rows = [
    [H("Показник"), H("2023"), H("2024"), H("2025"), H("2026"), H("2026 до 2025")],
    r("Квадратура, м²", [285518, 334035, 440014], fmt(area2026toDate) + "*", "+" + fmt(growth(area2026toDate, 440014), 1) + "%*"),
    r("Профіль, пог. м", [262039, 362562, 391500], null),
    r("Вставка, пог. м", [286554, 374579, 452400], null),
    r("Виторг, грн", [42740641, 52217554, REV25], fmt(REV26) + "*", "+" + fmt(growth(REV26, REV25), 1) + "%*"),
  ];
  s.addTable(rows, { x: 0.5, y: 1.2, w: 9.0, colW: [1.9, 1.35, 1.35, 1.35, 1.55, 1.5], fontSize: 13, fontFace: "Calibri", rowH: 0.5, border: { type: "solid", pt: 0.5, color: "D9DADD" }, margin: [0.02, 0.1, 0.02, 0.1], valign: "middle", objectName: "Таблиця порівняння" });
  s.addText("* станом на 21.12. Профіль і вставку за повний 2026 рік внесемо в січні.", { x: 0.5, y: 4.0, w: 9.0, h: 0.3, fontSize: 11, italic: true, color: C.accent2, margin: 0, isTextBox: true, objectName: "Примітка" });
}

// 10. Extra product plans heatmap
{
  const s = content("Додаткові позиції в планах 2026 року", S1);
  const rows = [[{ text: "Позиція", options: { bold: true, color: C.background1, fill: { color: C.text1 } } }, ...SHORT.map(m => ({ text: m, options: { bold: true, color: C.background1, fill: { color: C.text1 }, align: "center" } }))]];
  EXTRA.forEach(([name, data]) => {
    const row = [{ text: name, options: { bold: true, color: C.text1 } }];
    for (let i = 0; i < 12; i++) {
      const d = data[i];
      if (!d) { row.push({ text: "", options: {} }); continue; }
      const p = pct(d[1], d[0]);
      const partial = DEC_PARTIAL && i === 11;
      const pc = partial ? { fill: "EDEDEF", color: "6B6F76" } : pctColors(p);
      row.push({ text: p + "%" + (partial ? "*" : ""), options: { align: "center", bold: true, fill: { color: pc.fill }, color: pc.color } });
    }
    rows.push(row);
  });
  s.addTable(rows, { x: 0.5, y: 1.0, w: 9.0, colW: [1.8, ...Array(12).fill(0.6)], fontSize: 9, fontFace: "Calibri", rowH: 0.29, border: { type: "solid", pt: 0.5, color: "E3E4E7" }, margin: [0.01, 0.04, 0.01, 0.04], valign: "middle", objectName: "Теплова карта позицій" });
  s.addText("Відсоток виконання плану в місяці, коли позиція була в плані. Найважче йшли нові позиції: тіньовий профіль XL, бочкові світильники, профіль ПВХ XL. * грудень станом на 21.12",
    { x: 0.5, y: 4.65, w: 8.2, h: 0.45, fontSize: 10, color: C.accent2, margin: 0, valign: "top", isTextBox: true, objectName: "Пояснення" });
}

// =====================================================================
// Section 2
const S2 = "Аналіз роботи";
pres.addSection({ title: S2 });
{
  const s = pres.addSlide({ masterName: "SECTION_DARK", sectionTitle: S2 });
  s.addText("02", { x: 0.6, y: 2.05, w: 0.9, h: 0.9, fontSize: 36, bold: true, color: C.accent1, margin: 0, valign: "middle", isTextBox: true, objectName: "Номер розділу" });
  s.addText("Аналіз роботи", { placeholder: "title" });
  s.addText("Маршрути, напрямки продажів, клієнти", { placeholder: "body" });
}
const RT = require("./routes.json");
const RTN = [["Франківськ", "Івано-Франківськ"], ["Нововолинськ", "Нововолинськ"], ["Вінниця", "Вінниця"]];
const shortName = (n) => n.split(" ").slice(0, 2).join(" ");
{
  const tot = RTN.reduce((a, r) => a + RT[r[0]].total, 0);
  const s = content(`Маршрути доставки: ${fmt(tot / 1e6, 2)} млн грн`, S2);
  s.addChart(pres.charts.BAR, RTN.map(r => ({ name: r[1], labels: SHORT, values: RT[r[0]].month.map(v => Math.round(v / 1000)) })), {
    x: 0.3, y: 1.0, w: 5.9, h: 3.9, barDir: "col", barGrouping: "clustered", barGapWidthPct: 45, chartColors: [HEX.dk1, HEX.accent1, HEX.accent5],
    showLegend: true, legendPos: "t", legendFontSize: 10, legendFontFace: "+mn-lt", legendColor: HEX.dk2,
    showTitle: true, title: "Виторг по місяцях, тис. грн", titleFontSize: 12, titleColor: HEX.dk2, titleFontFace: "+mn-lt",
    catAxisLabelColor: HEX.accent2, valAxisLabelColor: HEX.accent2, catAxisLabelFontSize: 10, valAxisLabelFontSize: 9,
    catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", valAxisLabelFormatCode: "#,##0",
    valGridLine: { color: "E3E4E7", size: 0.5 }, catGridLine: { style: "none" }, valAxisLineShow: false, objectName: "Графік маршрутів",
  });
  RTN.forEach((r, i) => {
    const d = RT[r[0]], y = 1.0 + i * 1.3, dark = i === 0;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 6.4, y, w: 3.1, h: 1.18, rectRadius: 0.08, fill: { color: dark ? C.text1 : C.background2 }, line: { type: "none" }, objectName: `${r[1]} картка` });
    const sub = d.trips ? `${d.clients} клієнтів · ${d.realTrips} рейсів · ${fmt(d.avgReal / 1000)} тис. за рейс` : `${d.clients} клієнтів · ${d.days} днів з відвантаженням`;
    s.addText([
      { text: r[1] + "   ", options: { fontSize: 11, bold: true, color: dark ? C.accent5 : C.accent2 } },
      { text: `${fmt(d.total / tot * 100)}% маршрутів`, options: { fontSize: 10, color: dark ? C.accent5 : C.accent2, breakLine: true } },
      { text: fmt(d.total / 1e6, 2), options: { fontSize: 24, bold: true, color: dark ? C.background1 : C.text1, fontFace: "Arial" } },
      { text: " млн грн", options: { fontSize: 12, bold: true, color: C.accent1, breakLine: true } },
      { text: sub, options: { fontSize: 10, color: dark ? C.background1 : C.text2 } },
    ], { x: 6.55, y: y + 0.08, w: 2.85, h: 1.02, valign: "middle", margin: 0, isTextBox: true, objectName: `${r[1]} дані` });
  });
  s.addText(`Разом ${fmt(tot / REV26 * 100, 1)}% виторгу компанії. Рейс — день відвантаження від 10 тис. грн. Грудень — проміжні дані`, { x: 0.5, y: 4.95, w: 9.0, h: 0.22, fontSize: 9, italic: true, color: C.accent2, margin: 0, isTextBox: true, objectName: "Примітка" });
}
{
  const s = content("Маршрути: головні клієнти", S2);
  const H = (t, al = "left") => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 }, align: al } });
  RTN.forEach((r, i) => {
    const d = RT[r[0]];
    const rows = [[H(r[1]), H("тис. грн", "right"), H("Частка", "right")],
      ...d.top.slice(0, 7).map(t => [{ text: shortName(t[0]), options: { color: C.text1 } }, { text: fmt(t[1] / 1000), options: { align: "right", bold: true, color: C.text1 } },
        { text: fmt(t[1] / d.total * 100) + "%", options: { align: "right", color: C.accent1, bold: true } }])];
    const x = 0.5 + i * 3.05;
    s.addTable(rows, { x, y: 1.0, w: 2.9, colW: [1.5, 0.75, 0.65], fontSize: 10, fontFace: "Calibri", rowH: 0.3, border: { type: "solid", pt: 0.5, color: "E3E4E7" }, margin: [0.02, 0.06, 0.02, 0.06], valign: "middle", objectName: `Клієнти ${r[1]}` });
    const top3 = d.top.slice(0, 3).reduce((a, t) => a + t[1], 0);
    s.addText([
      { text: `${fmt(top3 / d.total * 100)}%`, options: { bold: true, color: C.text1, fontSize: 18 } },
      { text: "  виторгу дають топ-3", options: { color: C.text2, fontSize: 11 } },
    ], { x, y: 3.55, w: 2.9, h: 0.4, margin: 0, valign: "middle", isTextBox: true, objectName: `Концентрація ${r[1]}` });
  });
  s.addText("Ризик: Франківськ і Вінниця тримаються на кількох клієнтах (у Вінниці один клієнт дає майже половину). Нововолинськ — найширша база. Варіант на 2027: нарощувати нових клієнтів уздовж маршрутів", { x: 0.5, y: 4.15, w: 9.0, h: 0.6, fontSize: 11, color: C.accent2, margin: 0, valign: "top", isTextBox: true, objectName: "Висновок" });
}
// картка з іконкою і саркастичним підписом
const ICON = (n) => path.join(__dirname, "icons", n + ".png");
function meme(slide, x, y, w, h, icon, circle, head, punch, name) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08, fill: { color: C.background2 }, line: { type: "none" }, objectName: name + " картка" });
  const d = Math.min(0.9, h - 0.4);
  slide.addShape(pres.shapes.OVAL, { x: x + 0.2, y: y + (h - d) / 2, w: d, h: d, fill: { color: circle }, line: { type: "none" }, objectName: name + " коло" });
  slide.addImage({ path: ICON(icon), x: x + 0.2 + d * 0.25, y: y + (h - d) / 2 + d * 0.25, w: d * 0.5, h: d * 0.5, altText: name, objectName: name + " іконка" });
  slide.addText([
    { text: head, options: { fontSize: 12, bold: true, color: C.text1, breakLine: true } },
    { text: punch, options: { fontSize: 11, italic: true, color: C.accent1, paraSpaceBefore: 4 } },
  ], { x: x + d + 0.4, y: y + 0.1, w: w - d - 0.55, h: h - 0.2, valign: "middle", margin: 0, isTextBox: true, objectName: name + " текст" });
}
function routeDetail(key, title, memes) {
  const d = RT[key];
  const s = content(title, S2);
  const g = d.groups.slice().reverse();
  s.addChart(pres.charts.BAR, [{ name: "Частка", labels: g.map(x => x[0]), values: g.map(x => Math.round(x[1] / d.total * 1000) / 10) }], {
    x: 0.3, y: 1.0, w: 4.5, h: 3.95, barDir: "bar", barGapWidthPct: 45, chartColors: g.map(x => ["Полотно", "Профіль"].includes(x[0]) ? HEX.accent1 : HEX.accent5),
    showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: '0.0"%"', dataLabelFontSize: 10, dataLabelFontFace: "+mn-lt", dataLabelColor: HEX.dk2,
    showTitle: true, title: "Що везли: частка виторгу", titleFontSize: 12, titleColor: HEX.dk2, titleFontFace: "+mn-lt",
    catAxisLabelColor: HEX.dk2, catAxisLabelFontSize: 10, catAxisLabelFontFace: "+mn-lt", valAxisHidden: true,
    valGridLine: { style: "none" }, catGridLine: { style: "none" }, showLegend: false, objectName: "Що везли",
  });
  const act = d.active.slice(0, 11);
  const st = [
    [`${d.realTrips}`, `рейсів за рік, у середньому ${fmt(d.avgReal / 1000)} тис. грн`],
    [`${fmt(d.cptReal, 1)}`, "клієнта в одному рейсі"],
    [`${Math.min(...act)}–${Math.max(...act)}`, "активних клієнтів на місяць (січ–лис)"],
    [`+${fmt(growth(d.H2, d.H1))}%`, "друге півріччя до першого"],
  ];
  st.forEach((it, i) => {
    const x = 5.1 + (i % 2) * 2.25, y = 1.0 + Math.floor(i / 2) * 0.95;
    s.addText(it[0], { x, y, w: 2.1, h: 0.42, fontSize: 22, bold: true, color: C.text1, margin: 0, isTextBox: true, objectName: `${key} показник ${i + 1}` });
    s.addText(it[1], { x, y: y + 0.42, w: 2.1, h: 0.42, fontSize: 10, color: C.accent2, margin: 0, valign: "top", isTextBox: true, objectName: `${key} підпис ${i + 1}` });
  });
  memes.forEach((m, i) => meme(s, 5.1, 2.95 + i * 1.0, 4.4, 0.9, m[0], m[1], m[2], m[3], `${key} жарт ${i + 1}`));
}
// Порівняння з 2025. Звіт 1С «Продажі ОПТ МАРШРУТИ» (що везли маршрутом) зі звіту за 2025 рік; 2026 — файли маршрутів
const RT_HIST = { "Франківськ": [4337633, 5307056], "Нововолинськ": [1124339, 3408855], "Вінниця": [419433, 536537] }; // 2024, 2025
// Франківськ: клієнти, які у 2026 майже перестали брати маршрутом, але купують далі: [маршрут 2025, маршрут 2026, усі покупки 2025, 2026]
const FR_SHIFT = [["Бігун Марін", 414477, 12918, 878156, 674766], ["Барган Вадим", 327504, 0, 382000, 293521], ["Віксич Богдан", 322904, 3480, 621602, 856746], ["Крецу Сергій", 201605, 23713, 266479, 206464], ["Колібаба Олександр", 200765, 0, 259014, 142780]];
{
  const s = content("Маршрути: 2026 проти 2025", S2);
  const two = RTN.slice(0, 2);
  s.addChart(pres.charts.BAR, ["2024", "2025", "2026"].map((y, j) => ({ name: y, labels: two.map(r => r[1]), values: two.map(r => Math.round((j < 2 ? RT_HIST[r[0]][j] : RT[r[0]].total) / 1e4) / 100) })), {
    x: 0.3, y: 1.0, w: 4.9, h: 3.75, barDir: "col", barGrouping: "clustered", barGapWidthPct: 55, chartColors: ["DADBDF", HEX.accent2, HEX.accent1],
    showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.00", dataLabelFontSize: 10, dataLabelFontFace: "+mn-lt", dataLabelColor: HEX.dk2,
    showLegend: true, legendPos: "t", legendFontSize: 10, legendFontFace: "+mn-lt", legendColor: HEX.dk2,
    showTitle: true, title: "Що везли маршрутом, млн грн", titleFontSize: 12, titleColor: HEX.dk2, titleFontFace: "+mn-lt",
    catAxisLabelColor: HEX.dk2, catAxisLabelFontSize: 10, catAxisLabelFontFace: "+mn-lt", valAxisHidden: true,
    valGridLine: { style: "none" }, catGridLine: { style: "none" }, objectName: "Маршрути 2024-2026",
  });
  const fr = RT["Франківськ"], nv = RT["Нововолинськ"], cm = RT.cmp;
  const sh25 = FR_SHIFT.reduce((a, r) => a + r[1], 0), sh26 = FR_SHIFT.reduce((a, r) => a + r[2], 0), shAll26 = FR_SHIFT.reduce((a, r) => a + r[4], 0);
  const frEx25 = RT_HIST["Франківськ"][1] - sh25, frEx26 = fr.total - sh26;
  const card = (y, h, head, big, lines, name, dark) => {
    big = big.replace("-", "−");
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 5.5, y, w: 4.0, h, rectRadius: 0.08, fill: { color: dark ? C.text1 : C.background2 }, line: { type: "none" }, objectName: name + " картка" });
    s.addText([
      { text: head + "  ", options: { fontSize: 11, bold: true, color: dark ? C.accent5 : C.accent2 } },
      { text: big, options: { fontSize: 20, bold: true, color: dark ? C.background1 : C.text1, fontFace: "Arial", breakLine: true } },
      ...lines.map((t, i) => ({ text: t, options: { fontSize: 10, color: i === lines.length - 1 ? C.accent1 : (dark ? C.background1 : C.text2), breakLine: i < lines.length - 1 } })),
    ], { x: 5.65, y: y + 0.06, w: 3.75, h: h - 0.12, valign: "middle", margin: 0, isTextBox: true, objectName: name + " текст" });
  };
  card(1.0, 1.0, "Нововолинськ", `+${fmt(growth(nv.total, RT_HIST["Нововолинськ"][1]))}%`, [`${fmt(RT_HIST["Нововолинськ"][1] / 1e6, 2)} → ${fmt(nv.total / 1e6, 2)} млн грн маршрутом`, `усі покупки клієнтів маршруту +${fmt(growth(cm["Нововолинськ"].c26, cm["Нововолинськ"].c25))}%`], "Нововолинськ 2025", false);
  card(2.1, 1.55, "Івано-Франківськ", `${fmt(growth(fr.total, RT_HIST["Франківськ"][1]))}%`, [`${fmt(RT_HIST["Франківськ"][1] / 1e6, 2)} → ${fmt(fr.total / 1e6, 2)} млн грн маршрутом`, `${FR_SHIFT.length} клієнтів (Бігун, Барган, Віксич, Крецу, Колібаба) тепер забирають через Чернівецький філіал: −${fmt((sh25 - sh26) / 1e6, 2)} млн з маршруту, але не з компанії (${fmt(shAll26 / 1e6, 2)} млн за рік)`, `без них маршрут +${fmt(growth(frEx26, frEx25))}%`], "Франківськ 2025", true);
  card(3.75, 1.0, "Вінниця", `+${fmt(growth(cm["Вінниця"].c26, cm["Вінниця"].c25))}%`, [`клієнти маршруту: ${fmt(cm["Вінниця"].c25 / 1e6, 2)} → ${fmt(cm["Вінниця"].c26 / 1e6, 2)} млн грн`, "файл 2026 — усі покупки, тому з «що везли» 2025 не порівнюємо"], "Вінниця 2025", false);
  s.addText("2024–2025 — звіт 1С «Продажі ОПТ МАРШРУТИ» з презентації за 2025 рік. Грудень 2026 — проміжний", { x: 0.5, y: 4.85, w: 4.9, h: 0.3, fontSize: 9, italic: true, color: C.accent2, margin: 0, valign: "top", isTextBox: true, objectName: "Примітка" });
}
{
  const s = content("Маршрути: хто виріс і хто просів", S2);
  const H = (t, al = "left") => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 }, align: al } });
  const RN = { "Франківськ": "Франківськ", "Нововолинськ": "Нововол.", "Вінниця": "Вінниця" };
  [["Виросли", RT.up, "1E6B3A"], ["Просіли", RT.down, "9B2A1E"]].forEach(([t, list, col], i) => {
    const rows = [[H(t), H("Маршрут"), H("2025", "right"), H("2026", "right"), H("Різниця", "right")],
      ...list.map(m => [{ text: shortName(m[0]), options: { color: C.text1 } }, { text: RN[m[1]], options: { color: C.text2 } },
        { text: m[2] ? fmt(m[2] / 1000) : "новий", options: { align: "right", color: C.text2 } }, { text: fmt(m[3] / 1000), options: { align: "right", color: C.text1, bold: true } },
        { text: (m[4] > 0 ? "+" : "") + fmt(m[4] / 1000), options: { align: "right", bold: true, color: col } }])];
    s.addTable(rows, { x: 0.5 + i * 4.6, y: 1.0, w: 4.4, colW: [1.45, 0.85, 0.65, 0.7, 0.75], fontSize: 10, fontFace: "Calibri", rowH: 0.3, border: { type: "solid", pt: 0.5, color: "E3E4E7" }, margin: [0.02, 0.06, 0.02, 0.06], valign: "middle", objectName: `${t} таблиця` });
  });
  s.addText("тис. грн, усі покупки клієнта за рік", { x: 0.5, y: 3.15, w: 4, h: 0.22, fontSize: 9, italic: true, color: C.accent2, margin: 0, isTextBox: true, objectName: "Одиниці" });
  meme(s, 0.5, 3.5, 4.4, 1.25, "rocket", C.accent6, "Шмідт і Дубовенко: торік — нуль, цього року 0,66 млн на двох", "Новенькі, а вже обганяють старожилів", "Порівняння жарт 1");
  meme(s, 5.1, 3.5, 4.4, 1.25, "search", C.text1, "Просіли переважно великі й давні клієнти", "Найкращий момент подзвонити — до того, як вони підуть зовсім", "Порівняння жарт 2");
}
{
  const f = RT["Франківськ"], n = RT["Нововолинськ"];
  const g = (d, k) => (d.groups.find(x => x[0] === k) || [k, 0])[1];
  routeDetail("Франківськ", "Івано-Франківськ: детально", [
    ["crown", C.accent6, `Один клієнт — ${fmt(f.top[0][1] / f.total * 100)}% маршруту`, "Якщо він піде у відпустку, у відпустку піде і маршрут"],
    ["search", C.text1, `${f.one} клієнтів брали товар лише 1–2 рейсами`, "Скуштували й зникли — як на дегустації в супермаркеті"],
  ]);
  pres._slides[pres._slides.length - 1].addText(`Дрібні проведення (${f.merged} шт., документи проведені не в день рейсу) віднесено до найближчого рейсу`, { x: 0.5, y: 4.95, w: 9.0, h: 0.22, fontSize: 9, italic: true, color: C.accent2, margin: 0, isTextBox: true, objectName: "Примітка" });
  routeDetail("Нововолинськ", "Нововолинськ: детально", [
    ["clock", C.accent6, `${Math.min(...n.realPerMonth.slice(0, 11))}–${Math.max(...n.realPerMonth)} рейси щомісяця, ${fmt(n.cptReal, 1)} клієнта в кожному`, "Ходить як годинник. Аж підозріло стабільно"],
    ["curtain", C.text1, `Гардини — ${fmt(g(n, "Гардини") / n.total * 100)}% виторгу, у Франківську — ${fmt(g(f, "Гардини") / f.total * 100)}%`, "Нововолинськ, схоже, шторам не довіряє"],
  ]);
  // Цілі на 2027 — розрахунок
  const s = content("Маршрути: цілі на 2027 (розрахунок)", S2);
  const H = (t, al = "left") => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 }, align: al, valign: "middle" } });
  const perCM = (d) => d.total / d.active.reduce((a, b) => a + b, 0); // виторг на одного активного клієнта в місяць
  const tgtAct = { "Франківськ": 18, "Нововолинськ": 24 };
  const extra = { "Франківськ": ["вставка", g(f, "Профіль") * (g(n, "Вставка") / g(n, "Профіль")) - g(f, "Вставка")], "Нововолинськ": ["гардини", n.total * (g(f, "Гардини") / f.total) - g(n, "Гардини")] };
  const rows = [[H("Маршрут"), H("2026, млн", "right"), H("Мінімум: темп 2-го півріччя", "center"), H("Ціль: активні клієнти щомісяця", "center"), H("Резерв", "center")]];
  RTN.slice(0, 2).forEach(([k, nm]) => {
    const d = RT[k], min = d.H2 * 2, goal = perCM(d) * tgtAct[k] * 12;
    rows.push([
      { text: nm, options: { bold: true, color: C.text1 } },
      { text: fmt(d.total / 1e6, 2), options: { align: "right", color: C.text1 } },
      { text: [{ text: `${fmt(min / 1e6, 2)} млн`, options: { bold: true, color: C.text1, breakLine: true } }, { text: `+${fmt(growth(min, d.total))}%`, options: { color: C.accent2, fontSize: 9 } }], options: { align: "center" } },
      { text: [{ text: `${fmt(goal / 1e6, 2)} млн`, options: { bold: true, color: C.accent1, breakLine: true } }, { text: `${tgtAct[k]} клієнтів × ${fmt(perCM(d) / 1000, 1)} тис./міс, +${fmt(growth(goal, d.total))}%`, options: { color: C.accent2, fontSize: 9 } }], options: { align: "center" } },
      { text: k === "Франківськ" ? [{ text: `+${fmt(extra[k][1] / 1000)} тис. грн`, options: { bold: true, color: C.text1, breakLine: true } }, { text: "вставки на профіль, як у Нововолинську", options: { color: C.accent2, fontSize: 9 } }] : [{ text: `+${fmt(extra[k][1] / 1000)} тис. грн`, options: { bold: true, color: C.text1, breakLine: true } }, { text: "гардини до частки Франківська", options: { color: C.accent2, fontSize: 9 } }], options: { align: "center" } },
    ]);
  });
  s.addTable(rows, { x: 0.5, y: 1.0, w: 9.0, colW: [1.6, 1.0, 2.0, 2.4, 2.0], fontSize: 11, fontFace: "Calibri", rowH: [0.45, 0.62, 0.62], border: { type: "solid", pt: 0.5, color: "E3E4E7" }, margin: [0.03, 0.08, 0.03, 0.08], valign: "middle", objectName: "Цілі маршрутів" });
  s.addText([
    { text: "Мінімум", options: { bold: true, color: C.text1 } }, { text: " — якщо весь 2027 працювати як у липні–грудні 2026.  ", options: { color: C.text2 } },
    { text: "Ціль", options: { bold: true, color: C.accent1 } }, { text: " — тримати стільки активних клієнтів щомісяця, скільки було в найкращі місяці (жовтень–листопад), з тим самим середнім чеком.", options: { color: C.text2 } },
  ], { x: 0.5, y: 2.85, w: 9.0, h: 0.5, fontSize: 11, margin: 0, valign: "top", isTextBox: true, objectName: "Пояснення" });
  meme(s, 0.5, 3.55, 4.4, 1.25, "snow", C.accent6, `Січень–лютий: ${Math.min(f.active[0], f.active[1])}–${Math.max(f.active[0], f.active[1])} активних клієнтів у Франківську проти ${f.active[10]} у листопаді`, "План на зиму: не дати клієнтам впасти в сплячку разом з ведмедями", "Цілі жарт 1");
  meme(s, 5.1, 3.55, 4.4, 1.25, "target", C.text1, `${f.one + n.one} клієнтів на двох маршрутах брали лише 1–2 рази`, "Вони вже знають дорогу до нас. Лишилось нагадати", "Цілі жарт 2");
}

// ---- Клієнти
const H8 = (t, al = "left") => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 }, align: al } });
const chg = (a, b) => {
  if (!b || b < 20000) return { text: "новий", options: { align: "center", bold: true, color: "1E6B3A", fill: { color: "D6EFDD" } } };
  const p = Math.round(growth(a, b));
  const c = p >= 0 ? { fill: "D6EFDD", color: "1E6B3A" } : p > -25 ? { fill: "FBEBC4", color: "7A5600" } : { fill: "F6D3CE", color: "9B2A1E" };
  return { text: (p > 0 ? "+" : "") + p + "%", options: { align: "center", bold: true, fill: { color: c.fill }, color: c.color } };
};
const tbl = { fontSize: 9, fontFace: "Calibri", border: { type: "solid", pt: 0.5, color: "E3E4E7" }, margin: [0.01, 0.05, 0.01, 0.05], valign: "middle" };
// Маркетплейси і Власноруч — з окремих звітів 1С (маркетплейс_25/26, власноруч_25/26), див. channels.json
const CH = require("./channels.json");
{
  const s = content("Маркетплейси", S2);
  const g25 = CH.mp25.groups, g26 = CH.mp26.groups;
  const plats = [["пром Оксана", "Пром"], ["Розетка", "Розетка"], ["Епіцентр", "Епіцентр"], ["ОЛХ", "OLX"]];
  s.addChart(pres.charts.BAR, [
    { name: "2025", labels: plats.map(p => p[1]), values: plats.map(p => +((g25[p[0]] || 0) / 1e6).toFixed(2)) },
    { name: "2026", labels: plats.map(p => p[1]), values: plats.map(p => +((g26[p[0]] || 0) / 1e6).toFixed(2)) },
  ], {
    x: 0.5, y: 1.05, w: 4.6, h: 3.6, barDir: "col", barGrouping: "clustered", barGapWidthPct: 50, chartColors: [HEX.accent5, HEX.accent1],
    showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 10, dataLabelColor: HEX.dk2, dataLabelFontFace: "+mn-lt", dataLabelFormatCode: "0.00",
    showLegend: true, legendPos: "t", legendFontSize: 10, legendFontFace: "+mn-lt", legendColor: HEX.dk2,
    showTitle: true, title: "Виторг за майданчиками, млн грн", titleFontSize: 11, titleColor: HEX.dk2, titleFontFace: "+mn-lt",
    catAxisLabelColor: HEX.accent2, catAxisLabelFontSize: 10, catAxisLabelFontFace: "+mn-lt",
    valAxisHidden: true, valGridLine: { style: "none" }, catGridLine: { style: "none" }, objectName: "Графік маркетплейсів",
  });
  const t25 = CH.mp25.months.reduce((a, b) => a + b, 0), t26 = CH.mp26.months.reduce((a, b) => a + b, 0);
  stat(s, 5.4, 1.1, 1.95, 1.55, fmt(t26 / 1e6, 2), "млн", "за 2026 рік", `+${fmt(growth(t26, t25), 0)}% до 2025`, "Маркетплейси разом", true);
  stat(s, 7.55, 1.1, 1.95, 1.55, "+" + fmt(growth(g26["Розетка"], g25["Розетка"]), 0), "%", "Розетка", `Пром: +${fmt(growth(g26["пром Оксана"], g25["пром Оксана"]), 0)}%`, "Ріст Розетки");
  const rows = [[H8("Топ товарів на маркетплейсах 2026"), H8("грн", "right")]];
  CH.mp26.top.slice(0, 5).forEach(r => rows.push([{ text: r[0].replace(" (з вентилятором - фарбовані)", ""), options: { color: C.text1 } }, { text: fmt(r[1]), options: { align: "right", color: C.text1, bold: true } }]));
  s.addTable(rows, { ...tbl, x: 5.4, y: 2.85, w: 4.1, colW: [3.2, 0.9], rowH: 0.27, objectName: "Топ товарів маркетплейсів" });
  s.addText("OLX у 2026 не працював. Грудень 2026 — станом на 21.12", { x: 0.5, y: 4.8, w: 6, h: 0.22, fontSize: 9, italic: true, color: C.accent2, margin: 0, isTextBox: true, objectName: "Примітка" });
}
{
  const s = content("Власноруч: перший повний рік", S2);
  const labels = [...SHORT.slice(5).map(m => m + " 25"), ...SHORT.map(m => m + " 26")];
  const vals = [...CH.vl25.months.slice(5), ...CH.vl26.months].map(v => Math.round(v / 1000));
  s.addChart(pres.charts.BAR, [{ name: "Виторг, тис. грн", labels, values: vals }], {
    x: 0.5, y: 1.05, w: 6.1, h: 3.6, barDir: "col", barGapWidthPct: 35, chartColors: [...Array(7).fill(HEX.accent5), ...Array(12).fill(HEX.accent1)],
    showLegend: false, showTitle: true, title: "Виторг по місяцях, тис. грн", titleFontSize: 11, titleColor: HEX.dk2, titleFontFace: "+mn-lt",
    catAxisLabelColor: HEX.accent2, valAxisLabelColor: HEX.accent2, catAxisLabelFontSize: 8, valAxisLabelFontSize: 9, catAxisLabelRotate: -45,
    catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", valAxisLabelFormatCode: "#,##0",
    valGridLine: { color: "E3E4E7", size: 0.5 }, catGridLine: { style: "none" }, valAxisLineShow: false, objectName: "Графік Власноруч",
  });
  const c = CH.vl26.channels, T = CH.vl26.total;
  const items = [
    [fmt(T / 1e6, 2) + " млн", `за 2026 рік — у ${fmt(T / CH.vl25.total, 1)} раза більше, ніж 2025 (${fmt(CH.vl25.total / 1e3, 0)} тис. з червня)`],
    [`${CH.vl25.buyers} → ${fmt(CH.vl26.buyers)}`, "покупців за рік"],
    [`${fmt(T / CH.vl26.buyers, 0)} грн`, "середня сума на покупця у 2026"],
    [`${fmt(c["Сайт Власноруч"] / T * 100, 0)} / ${fmt(c["Таргет Власноруч"] / T * 100, 0)} / ${fmt(c["Пром Власноруч"] / T * 100, 0)}%`, "сайт / таргет / Пром (з квітня)"],
  ];
  items.forEach((it, i) => {
    const y = 1.1 + i * 0.95;
    s.addText(it[0], { x: 6.9, y, w: 2.6, h: 0.45, fontSize: 22, bold: true, color: C.text1, margin: 0, isTextBox: true, objectName: `Власноруч факт ${i + 1} число` });
    s.addText(it[1], { x: 6.9, y: y + 0.45, w: 2.6, h: 0.45, fontSize: 10, color: C.accent2, margin: 0, valign: "top", isTextBox: true, objectName: `Власноруч факт ${i + 1} підпис` });
  });
  s.addText("Сірим — 2025 рік (запуск у червні). Грудень 2026 — станом на 21.12", { x: 0.5, y: 4.8, w: 6, h: 0.22, fontSize: 9, italic: true, color: C.accent2, margin: 0, isTextBox: true, objectName: "Примітка" });
}
{
  const s = content("Продажі товарів", S2);
  todo(s, 0.5, 1.15, 4.4, 3.4, "Топ товарів 2026", ["назва, кількість, сума", "порівняння з топом 2025", "2025: №1 — профіль ПВХ стандарт білий 2.5, 4,8 млн грн"], "Топ товарів");
  todo(s, 5.1, 1.15, 4.4, 1.6, "Власне виробництво: заглушки", ["кількість і сума (2025: 7 222 шт, 779,6 тис. грн)"], "Заглушки");
  todo(s, 5.1, 2.95, 4.4, 1.6, "Демпферний трек", ["2025: 1 272 м, 860 тис. грн"], "Трек");
}
// Чернівці — з 1С (Чернівці_25/26_рік_квадратура.xlsx); виробництво запущене в жовтні 2025
const CHV25 = [0,0,0,0,0,0,0,0,0,1253,3095,4807], CHV26 = [2497,4621,6094,5330,4680,5529,6706,6486,8601,7536,6588,5131];
{
  const s = content("Чернівецьке виробництво: перший повний рік", S2);
  s.addChart(pres.charts.BAR, [
    { name: "2025", labels: SHORT, values: CHV25 },
    { name: "2026", labels: SHORT, values: CHV26 },
  ], {
    x: 0.5, y: 1.05, w: 6.1, h: 3.6, barDir: "col", barGrouping: "clustered", barGapWidthPct: 60, chartColors: [HEX.accent5, HEX.accent1],
    showLegend: true, legendPos: "t", legendFontSize: 10, legendFontFace: "+mn-lt", legendColor: HEX.dk2,
    showTitle: true, title: "Квадратура по місяцях, м²", titleFontSize: 11, titleColor: HEX.dk2, titleFontFace: "+mn-lt",
    catAxisLabelColor: HEX.accent2, valAxisLabelColor: HEX.accent2, catAxisLabelFontSize: 10, valAxisLabelFontSize: 9,
    catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", valAxisLabelFormatCode: "#,##0",
    valGridLine: { color: "E3E4E7", size: 0.5 }, catGridLine: { style: "none" }, valAxisLineShow: false, objectName: "Графік Чернівці",
  });
  const t26 = 69798 /* точна сума з 1С */, avg26 = CHV26.slice(0, 11).reduce((a, b) => a + b, 0) / 11;
  const items = [
    [fmt(t26) + " м²", `за 2026 рік — ${fmt(t26 / area2026toDate * 100, 1)}% усієї квадратури (у 2025 — 9 155 м², ${fmt(9155 / 440014 * 100, 1)}%)`],
    [fmt(Math.round(avg26)) + " м²", "середній місяць 2026 (січень–листопад)"],
    [fmt(8601) + " м²", "рекорд — вересень"],
    ["×" + fmt((CHV26[9] + CHV26[10]) / (CHV25[9] + CHV25[10]), 1), "жовтень–листопад 2026 до жовтня–листопада 2025"],
  ];
  items.forEach((it, i) => {
    const y = 1.1 + i * 0.95;
    s.addText(it[0], { x: 6.9, y, w: 2.6, h: 0.45, fontSize: 22, bold: true, color: C.text1, margin: 0, isTextBox: true, objectName: `Чернівці факт ${i + 1} число` });
    s.addText(it[1], { x: 6.9, y: y + 0.45, w: 2.6, h: 0.45, fontSize: 11, color: C.accent2, margin: 0, valign: "top", isTextBox: true, objectName: `Чернівці факт ${i + 1} підпис` });
  });
  s.addText([
    { text: `Через філіал тепер беруть ${FR_SHIFT.length} клієнтів з маршруту Франківськ — ${fmt(FR_SHIFT.reduce((a, r) => a + r[4], 0) / 1e6, 2)} млн грн покупок за рік`, options: { bold: true, color: C.text1, fontSize: 10, breakLine: true } },
    { text: "Структура 2026: Premium 69%, Classic 31%; мат 65%, сатин 26%, лак 9%. Грудень — станом на 21.12", options: { italic: true, color: C.accent2, fontSize: 9 } },
  ], { x: 0.5, y: 4.7, w: 6.2, h: 0.45, margin: 0, valign: "top", isTextBox: true, objectName: "Примітка" });
}
{
  const s = content("Навчання дилерів", S2);
  todo(s, 0.5, 1.15, 9.0, 3.4, "Навчання дилерів", ["кількість навчань у 2026", "2025: 2 навчання і 1 підвищення кваліфікації"], "Навчання");
}
{
  const s = content("Клієнти: великих стає більше", S2);
  const T = CL.tiers, keys = ["100000", "300000", "500000", "1000000"], lab = ["від 100 тис.", "від 300 тис.", "від 500 тис.", "від 1 млн"];
  s.addChart(pres.charts.BAR, [
    { name: "2025", labels: lab, values: keys.map(k => T[k][0]) },
    { name: "2026", labels: lab, values: keys.map(k => T[k][1]) },
  ], {
    x: 0.5, y: 1.05, w: 5.6, h: 3.9, barDir: "col", barGrouping: "clustered", barGapWidthPct: 50, chartColors: [HEX.accent5, HEX.accent1],
    showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 10, dataLabelColor: HEX.dk2, dataLabelFontFace: "+mn-lt",
    showLegend: true, legendPos: "t", legendFontSize: 10, legendFontFace: "+mn-lt", legendColor: HEX.dk2,
    showTitle: true, title: "Скільки клієнтів купили на суму за рік, грн", titleFontSize: 11, titleColor: HEX.dk2, titleFontFace: "+mn-lt",
    catAxisLabelColor: HEX.accent2, catAxisLabelFontSize: 10, catAxisLabelFontFace: "+mn-lt",
    valAxisHidden: true, valGridLine: { style: "none" }, catGridLine: { style: "none" }, objectName: "Графік рівнів клієнтів",
  });
  const top30_26 = CL.top30.reduce((a, r) => a + r[1], 0);
  const mini = (y, val, label, name, dark) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 6.4, y, w: 3.1, h: 1.15, rectRadius: 0.08, fill: { color: dark ? C.text1 : C.background2 }, line: { type: "none" }, objectName: name + " картка" });
    s.addText(val, { x: 6.6, y: y + 0.12, w: 2.7, h: 0.55, fontSize: 28, bold: true, color: dark ? C.background1 : C.text1, fontFace: "Arial", margin: 0, valign: "middle", isTextBox: true, objectName: name + " число" });
    s.addText(label, { x: 6.6, y: y + 0.68, w: 2.7, h: 0.38, fontSize: 11, color: dark ? C.accent5 : C.text2, margin: 0, valign: "top", isTextBox: true, objectName: name + " підпис" });
  };
  mini(1.1, `${T["1000000"][0]} → ${T["1000000"][1]}`, "клієнтів купили більш ніж на 1 млн грн", "Мільйонники", true);
  mini(2.4, String(CL.new.length), `нових клієнтів від 100 тис. грн, разом ${fmt(CL.new.reduce((a, r) => a + r[1], 0) / 1e6, 1)} млн`, "Нові");
  mini(3.7, fmt(top30_26 / 1e6, 1) + " млн", `дав топ-30 клієнтів — ${fmt(top30_26 / REV26 * 100, 0)}% виторгу`, "Топ-30");
  s.addText("Без роздрібних продажів «Власноруч» і Пром — їх рахуємо окремо", { x: 0.5, y: 4.95, w: 6, h: 0.22, fontSize: 9, italic: true, color: C.accent2, margin: 0, isTextBox: true, objectName: "Примітка" });
}
{
  const s = content("Топ-30 клієнтів 2026 року", S2);
  [0, 15].forEach((off, k) => {
    const rows = [[H8("#", "center"), H8("Клієнт"), H8("2026, грн", "right"), H8("2025, грн", "right"), H8("Зміна", "center")]];
    CL.top30.slice(off, off + 15).forEach((r, i) => rows.push([
      { text: String(off + i + 1), options: { align: "center", color: C.accent2 } },
      { text: r[0], options: { color: C.text1, bold: true } },
      { text: fmt(r[1]), options: { align: "right", color: C.text1 } },
      { text: r[2] ? fmt(r[2]) : "—", options: { align: "right", color: C.text2 } },
      chg(r[1], r[2]),
    ]));
    s.addTable(rows, { ...tbl, fontSize: 8, margin: [0.01, 0.04, 0.01, 0.04], x: 0.5 + k * 4.6, y: 1.0, w: 4.4, colW: [0.25, 2.12, 0.75, 0.75, 0.53], rowH: 0.215, objectName: `Топ-30 частина ${k + 1}` });
  });
  s.addText("Зміна — до суми цього клієнта за 2025 рік. Грудень 2026 — станом на 21.12", { x: 0.5, y: 4.75, w: 8, h: 0.25, fontSize: 9, italic: true, color: C.accent2, margin: 0, isTextBox: true, objectName: "Примітка" });
}
{
  const s = content("Нові потужні клієнти 2026 року", S2);
  const half = Math.ceil(CL.new.length / 2);
  [0, half].forEach((off, k) => {
    const rows = [[H8("Клієнт"), H8("2026, грн", "right"), H8("Перша покупка", "center")]];
    CL.new.slice(off, off + half).forEach(r => rows.push([
      { text: r[0], options: { color: C.text1, bold: true } },
      { text: fmt(r[1]), options: { align: "right", color: C.text1 } },
      { text: MONTHS[r[2]].toLowerCase(), options: { align: "center", color: C.text2 } },
    ]));
    s.addTable(rows, { ...tbl, x: 0.5 + k * 4.6, y: 1.0, w: 4.4, colW: [2.3, 1.1, 1.0], rowH: 0.24, objectName: `Нові клієнти частина ${k + 1}` });
  });
  s.addText(`${CL.new.length} клієнтів, які у 2026 купили на 100+ тис. грн, а у 2025 майже не купували (до 20 тис.). Разом ${fmt(CL.new.reduce((a, r) => a + r[1], 0) / 1e6, 2)} млн грн`,
    { x: 0.5, y: 4.62, w: 8, h: 0.4, fontSize: 10, color: C.text2, margin: 0, valign: "top", isTextBox: true, objectName: "Пояснення" });
}
{
  const s = content("Втрачені клієнти", S2);
  const L = CL.lost.slice(0, 15);
  const rows = [[H8("Клієнт"), H8("2025, грн", "right"), H8("2026, грн", "right"), H8("Причина (заповнити)")]];
  L.forEach(r => rows.push([
    { text: r[0], options: { color: C.text1, bold: true } },
    { text: fmt(r[1]), options: { align: "right", color: C.text2 } },
    { text: r[2] ? fmt(r[2]) : "0", options: { align: "right", color: "9B2A1E", bold: true } },
    { text: "", options: { fill: { color: C.background2 } } },
  ]));
  s.addTable(rows, { ...tbl, x: 0.5, y: 1.0, w: 9.0, colW: [2.6, 1.1, 1.1, 4.2], rowH: 0.225, objectName: "Втрачені клієнти" });
  const a = CL.lost.reduce((x, r) => x + r[1], 0), b = CL.lost.reduce((x, r) => x + r[2], 0);
  s.addText(`Купували у 2025 на 80+ тис. грн, а у 2026 — менше чверті від цього. Таких ${CL.lost.length}: у 2025 вони дали ${fmt(a / 1e6, 2)} млн грн, у 2026 — ${fmt(b / 1e6, 2)} млн. Показано 15 найбільших.`,
    { x: 0.5, y: 4.7, w: 8, h: 0.4, fontSize: 10, color: C.text2, margin: 0, valign: "top", isTextBox: true, objectName: "Пояснення" });
}
{
  const s = content("Хто найбільше виріс і хто просів", S2);
  [["Найбільший ріст", CL.grow], ["Найбільше просіли (ще працюють)", CL.drop]].forEach(([t, arr], k) => {
    const x = 0.5 + k * 4.6;
    s.addText(t, { x, y: 1.0, w: 4.4, h: 0.35, fontSize: 14, bold: true, color: k ? "9B2A1E" : "1E6B3A", margin: 0, isTextBox: true, objectName: `${t} заголовок` });
    const rows = [[H8("Клієнт"), H8("2025", "right"), H8("2026", "right"), H8("Різниця", "right")]];
    arr.forEach(r => rows.push([
      { text: r[0], options: { color: C.text1, bold: true } },
      { text: fmt(r[1]), options: { align: "right", color: C.text2 } },
      { text: fmt(r[2]), options: { align: "right", color: C.text1 } },
      { text: (r[2] > r[1] ? "+" : "") + fmt(r[2] - r[1]), options: { align: "right", bold: true, color: r[2] > r[1] ? "1E6B3A" : "9B2A1E" } },
    ]));
    s.addTable(rows, { ...tbl, x, y: 1.45, w: 4.4, colW: [1.9, 0.8, 0.8, 0.9], rowH: 0.3, objectName: `${t} таблиця` });
  });
  s.addText("Ріст — серед клієнтів, що купували у 2025 на 100+ тис. грн; суми в грн", { x: 0.5, y: 4.75, w: 8, h: 0.25, fontSize: 9, italic: true, color: C.accent2, margin: 0, isTextBox: true, objectName: "Примітка" });
}

// =====================================================================
// Section 3
const S3 = "Покращення роботи";
pres.addSection({ title: S3 });
{
  const s = pres.addSlide({ masterName: "SECTION_DARK", sectionTitle: S3 });
  s.addText("03", { x: 0.6, y: 2.05, w: 0.9, h: 0.9, fontSize: 36, bold: true, color: C.accent1, margin: 0, valign: "middle", isTextBox: true, objectName: "Номер розділу" });
  s.addText("Покращення 2026 року", { placeholder: "title" });
  s.addText("Що з плану на 2026 рік ми зробили, рекламації і слабкі сторони", { placeholder: "body" });
}
{
  const s = content("План на 2026 рік: що виконали", S3);
  const plan = [
    "Набрати новий відділ напрацювання", "Збільшити потужність Чернівецького філіалу",
    "Покращити роботу цеху (навчання)", "Збільшити маршрути доставок", "Відкрити нові виробництва",
    "Додаткові акції на товари раз на кілька місяців", "Онлайн-навчання з підвищення кваліфікації",
    "Цех: перевірка станків і ножів, відділ УТК", "Покращити роботу 1С (видача замовлень)",
  ];
  const rows = [[
    { text: "Пункт плану", options: { bold: true, color: C.background1, fill: { color: C.text1 } } },
    { text: "Статус", options: { bold: true, color: C.background1, fill: { color: C.text1 }, align: "center" } },
    { text: "Коментар / результат", options: { bold: true, color: C.background1, fill: { color: C.text1 } } },
  ], ...plan.map(p => [{ text: p, options: { color: C.text1 } }, { text: "?", options: { align: "center", bold: true, color: C.accent1, fill: { color: C.background2 } } }, { text: "", options: {} }])];
  s.addTable(rows, { x: 0.5, y: 1.0, w: 9.0, colW: [4.2, 0.9, 3.9], fontSize: 10, fontFace: "Calibri", rowH: 0.31, border: { type: "solid", pt: 0.5, color: "E3E4E7" }, margin: [0.01, 0.08, 0.01, 0.08], valign: "middle", objectName: "Таблиця виконання плану" });
  s.addText("У січні проставимо статус: ✓ виконано · ◐ частково · ✗ не виконано", { x: 0.5, y: 4.8, w: 7.5, h: 0.3, fontSize: 10, italic: true, color: C.accent1, margin: 0, isTextBox: true, objectName: "Підказка" });
}
{
  const s = content("Покращення 2026 року", S3);
  todo(s, 0.5, 1.15, 9.0, 3.4, "Що нового зробили за рік", ["нові відділи, люди, посади", "автоматизація, звіти, 1С", "склад, логістика, обладнання", "нові продукти й напрямки (тіньовий профіль XL, гардина F9, брус ПВХ, скошений/круглий профіль — вже є в планах)"], "Покращення");
}

// ---- Рекламації (Google Sheet "Рекламації 2026", січень–листопад, без подяк)
const RK = require("./rekl.json");
const RKM = (k) => RK.months[k].slice(0, 11);
const rkMonth = Array.from({ length: 11 }, (_, i) => Object.keys(RK.months).reduce((a, k) => a + RK.months[k][i], 0));
const rkRate = rkMonth.map((v, i) => v / AREA[i][1] * 1000);
const rkRateAll = RK.tot / areaJanNov26 * 1000;
const RKN = { "Цех": "Цех (полотно)", "Пласт": "Пласт (профіль, вставка, гарпун)", "Пакування": "Пакування / комплектація", "Офіс": "Офіс (конструктор, менеджер)", "Доставка": "Доставка, НП, наложка", "Постачальники": "Брак постачальників", "Клієнт": "Помилка клієнта", "Чернівці": "Чернівці (відвантаження)", "Інше": "Інше" };
{
  const s = content(`Рекламації 2026: ${RK.tot} за 11 місяців`, S3);
  const cats = RK.cats.slice().reverse();
  s.addChart(pres.charts.BAR, [{ name: "Рекламації", labels: cats.map(c => RKN[c[0]]), values: cats.map(c => c[1]) }], {
    x: 0.3, y: 1.0, w: 5.9, h: 3.95, barDir: "bar", barGapWidthPct: 45,
    chartColors: cats.map(c => ["Цех", "Пласт", "Пакування"].includes(c[0]) ? HEX.accent1 : HEX.accent5),
    showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 10, dataLabelFontFace: "+mn-lt", dataLabelColor: HEX.dk2,
    catAxisLabelColor: HEX.dk2, catAxisLabelFontSize: 10, catAxisLabelFontFace: "+mn-lt", valAxisHidden: true,
    valGridLine: { style: "none" }, catGridLine: { style: "none" }, showLegend: false, objectName: "Рекламації за зонами",
  });
  const top3 = RK.cats.slice(0, 3).reduce((a, c) => a + c[1], 0);
  const items = [
    [`${Math.round(RK.tot / 11)}`, "рекламацій на місяць у середньому"],
    [fmt(rkRateAll, 2), "рекламації на 1 000 м² квадратури"],
    [`${Math.round(top3 / RK.tot * 100)}%`, "припадає на цех, Пласт і пакування"],
    [`${RK.cats[0][1]}`, `рекламацій по цеху — ${Math.round(RK.cats[0][1] / RK.tot * 100)}%, найбільша зона`],
  ];
  items.forEach((it, i) => {
    const y = 1.05 + i * 0.95;
    s.addText(it[0], { x: 6.6, y, w: 2.9, h: 0.45, fontSize: 22, bold: true, color: C.text1, margin: 0, isTextBox: true, objectName: `Рекламації факт ${i + 1} число` });
    s.addText(it[1], { x: 6.6, y: y + 0.45, w: 2.9, h: 0.4, fontSize: 11, color: C.accent2, margin: 0, valign: "top", isTextBox: true, objectName: `Рекламації факт ${i + 1} підпис` });
  });
  s.addText("Без 9 подяк від клієнтів. Грудень ще не заповнений", { x: 0.5, y: 4.95, w: 6, h: 0.22, fontSize: 9, italic: true, color: C.accent2, margin: 0, isTextBox: true, objectName: "Примітка" });
}
{
  const s = content("Рекламації по місяцях", S3);
  const grp = [["Цех", RKM("Цех")], ["Пласт", RKM("Пласт")], ["Пакування", RKM("Пакування")],
    ["Інші зони", Array.from({ length: 11 }, (_, i) => ["Офіс", "Доставка", "Постачальники", "Клієнт", "Чернівці", "Інше"].reduce((a, k) => a + RK.months[k][i], 0))]];
  s.addChart(pres.charts.BAR, grp.map(g => ({ name: g[0], labels: SHORT.slice(0, 11), values: g[1] })), {
    x: 0.3, y: 1.0, w: 6.1, h: 3.95, barDir: "col", barGrouping: "stacked", barGapWidthPct: 50,
    chartColors: [HEX.dk1, HEX.accent6, HEX.accent1, HEX.accent5],
    showLegend: true, legendPos: "t", legendFontSize: 10, legendFontFace: "+mn-lt", legendColor: HEX.dk2,
    catAxisLabelColor: HEX.accent2, valAxisLabelColor: HEX.accent2, catAxisLabelFontSize: 10, valAxisLabelFontSize: 9,
    catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt",
    valGridLine: { color: "E3E4E7", size: 0.5 }, catGridLine: { style: "none" }, valAxisLineShow: false, objectName: "Рекламації по місяцях",
  });
  const lo = rkRate.indexOf(Math.min(...rkRate)), hi = rkRate.indexOf(Math.max(...rkRate));
  const ceh = RKM("Цех"), pak = RKM("Пакування");
  const items = [
    [`${fmt(rkRate[lo], 2)} → ${fmt(rkRate[hi], 2)}`, `на 1 000 м²: найкраще ${MONTHS[lo].toLowerCase()}, найгірше ${MONTHS[hi].toLowerCase()}`],
    [`${ceh.slice(0, 3).reduce((a, b) => a + b)} → ${ceh.slice(8, 11).reduce((a, b) => a + b)}`, "рекламацій по цеху: січ–бер проти вер–лис"],
    [`${pak.slice(0, 3).reduce((a, b) => a + b)} → ${pak.slice(8, 11).reduce((a, b) => a + b)}`, "по пакуванню: січ–бер проти вер–лис, ріст через стажерів"],
    [`${fmt(rkRate[10], 2)}`, `на 1 000 м² у листопаді: восени рівень знову росте`],
  ];
  items.forEach((it, i) => {
    const y = 1.05 + i * 0.95;
    s.addText(it[0], { x: 6.7, y, w: 2.8, h: 0.45, fontSize: 22, bold: true, color: C.text1, margin: 0, isTextBox: true, objectName: `Динаміка ${i + 1} число` });
    s.addText(it[1], { x: 6.7, y: y + 0.45, w: 2.8, h: 0.4, fontSize: 11, color: C.accent2, margin: 0, valign: "top", isTextBox: true, objectName: `Динаміка ${i + 1} підпис` });
  });
}
{
  const s = content("Слабкі сторони: де найчастіше помиляємось", S3);
  const n = Object.fromEntries(RK.cats);
  const H = (t, al = "left") => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 }, align: al } });
  const rows = [[H("Зона"), H("Рекл.", "center"), H("Що саме повторюється")],
    ["Цех (полотно)", n["Цех"], "дирки й порізи в полотні (62), невірно врізали кути / розкрій (35), перепай і недопай (22), полоси, плями, клей, брудна стеля"],
    ["Пласт", n["Пласт"], "ПВХ-профіль кривий або вузький, гарпун м'який і випадає, брак чорного гарпуна, вставка жовтіє чи різного відтінку в партіях, недокомплект (бігунки до гардини)"],
    ["Пакування", n["Пакування"], "не доклали комплектуючі, пересорт (кільця, платформи, шпателі, кути), переплутані розкрої; 17 випадків зі стажерами"],
    ["Офіс", n["Офіс"], "помилки конструктора (30) і менеджера (29): невірно зрозуміли клієнта, не та фактура чи колір"],
    ["Доставка", n["Доставка"], "невірна адреса НП (12), не поставили наложку, не закрили доставку, пошкодження в дорозі"],
    ["Постачальники", n["Постачальники"], "блоки живлення, світильники, трек, полотно з полосами"],
  ].map((r, i) => i === 0 ? r : [
    { text: r[0], options: { bold: true, color: C.text1 } },
    { text: String(r[1]), options: { align: "center", bold: true, color: C.accent1 } },
    { text: r[2], options: { color: C.text2 } }]);
  s.addTable(rows, { x: 0.5, y: 1.0, w: 9.0, colW: [1.45, 0.7, 6.85], fontSize: 10, fontFace: "Calibri", rowH: [0.3, 0.5, 0.62, 0.5, 0.5, 0.42, 0.42], border: { type: "solid", pt: 0.5, color: "E3E4E7" }, margin: [0.03, 0.08, 0.03, 0.08], valign: "middle", objectName: "Таблиця слабких сторін" });
  s.addText("Відповідальний «Чернівці» — 50 рекламацій (8,7%), здебільшого «не відправили / не те відправили». На 1 000 м² у філіалі рекламацій не більше, ніж загалом", { x: 0.5, y: 4.6, w: 9.0, h: 0.45, fontSize: 10, italic: true, color: C.accent2, margin: 0, valign: "top", isTextBox: true, objectName: "Примітка Чернівці" });
}
{
  const s = content("Що покращити у 2027: варіанти", S3);
  const cards = [
    ["Цех: контроль якості", ["огляд кожної стелі на світловому столі (ВТК)", "чек-лист кутів і розкрою для складних стель", "заміна ножів і перевірка станків за графіком"]],
    ["Пласт: якість кожної партії", ["вхідний контроль сировини і кольору", "еталон відтінку вставки, маркування партій", "тест гарпуна на профілі перед відвантаженням"]],
    ["Пакування: без недокладень", ["сканування штрихкодів при комплектації", "фото посилки перед закриттям", "наставник і перевірка замовлень стажера"]],
    ["Офіс: замовлення без помилок", ["підтвердження креслення і специфікації з клієнтом", "шаблони складних замовлень", "навчання конструкторів і менеджерів"]],
    ["Доставка і НП", ["перевірка адреси й наложки до відправки", "інтеграція 1С з Новою Поштою", "чек-лист відвантаження для Чернівців"]],
    ["Система роботи з рекламаціями", ["щомісячний розбір по відділах", "відділ заповнювати з січня у кожному рядку", "ціль 2027: ≤ 1,0 на 1 000 м² (зараз " + fmt(rkRateAll, 2) + ")"]],
  ];
  const w = 2.9, h = 1.85;
  cards.forEach((c, i) => {
    const x = 0.5 + (i % 3) * (w + 0.15), y = 1.0 + Math.floor(i / 3) * (h + 0.15);
    const hl = i === 5;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08, fill: { color: hl ? C.text1 : C.background2 }, line: { type: "none" }, objectName: `Варіант ${i + 1} картка` });
    s.addText([
      { text: c[0], options: { fontSize: 13, bold: true, color: hl ? C.background1 : C.text1, breakLine: true } },
      ...c[1].map((t, j) => ({ text: t, options: { fontSize: 11, color: hl ? C.accent5 : C.text2, bullet: { indent: 10 }, paraSpaceBefore: 4, breakLine: j < c[1].length - 1 } })),
    ], { x: x + 0.15, y: y + 0.12, w: w - 0.3, h: h - 0.24, valign: "top", margin: 0, isTextBox: true, objectName: `Варіант ${i + 1} текст` });
  });
}

// =====================================================================
// Section 4
const S4 = "Плани на 2027 рік";
pres.addSection({ title: S4 });
{
  const s = pres.addSlide({ masterName: "SECTION_DARK", sectionTitle: S4 });
  s.addText("04", { x: 0.6, y: 2.05, w: 0.9, h: 0.9, fontSize: 36, bold: true, color: C.accent1, margin: 0, valign: "middle", isTextBox: true, objectName: "Номер розділу" });
  s.addText("Плани на 2027 рік", { placeholder: "title" });
  s.addText("Цілі та кроки для збільшення продажу", { placeholder: "body" });
}
{
  const s = content("План на 2027 рік для збільшення продажу", S4);
  todo(s, 0.5, 1.15, 4.4, 3.4, "Цілі в цифрах", ["квадратура, профіль, вставка на 2027", "цільовий виторг", "середній місячний план (у 2026: квадратура 29–59 тис. м²)"], "Цілі");
  todo(s, 5.1, 1.15, 4.4, 3.4, "Кроки", ["люди і відділи", "виробництво та маршрути", "продукти, акції, навчання", "якість: варіанти з аналізу рекламацій"], "Кроки");
}
{
  const s = pres.addSlide({ masterName: "TITLE_DARK", sectionTitle: S4 });
  s.addImage({ path: LOGO_WHITE, x: 2.7, y: 0.85, w: 4.6, h: 1.35, objectName: "Логотип 7Seven" });
  s.addText("Дякуємо за роботу у 2026 році", { placeholder: "title" });
  s.addText("7-Seven, натяжні стелі", { placeholder: "body" });
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("written", OUT, { area2026toDate, areaJanNov26, areaJanNov25, prof26, prof25, ins26, ins25, fA: fulfil(AREA, 11), fP: fulfil(PROF, profN), fI: fulfil(INS, insN) });
})();
