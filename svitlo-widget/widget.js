// Черги відключень світла (АТ «Хмельницькобленерго») для дому і роботи.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));

const { ink, gray, muted, accent, t, second, round, root: base } = system({ accent: { light: "#9A5800", dark: "#FFB340" } });
const PLACES = [
  { key: "home", name: "Дім", icon: "house", addr: "Львівське шосе, 29", street: 280755, house: "29", gpv: "4.1", gav: "" },
  { key: "work", name: "Робота", icon: "buildings", addr: "Тернопільська, 36", street: 281118, house: "36", gpv: "4.2", gav: "6" },
];
const SITE = "https://hoe.com.ua/shutdown/new", ZONE = "Europe/Kyiv", EVERY = 30, HOUR = 3600000, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const VERB = "POST"; // сайт віддає дані лише на POST (лише читання)
const urlOf = p => "https://hoe.com.ua/shutdown-events?streetId=" + p.street + "&house=" + encodeURIComponent(p.house);
// "15.12.2026 22:00" за київським часом -> мс
const wallOf = ms => { const p = {}; for (const { type, value } of formatOf("en-US", { timeZone: ZONE, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(ms))) p[type] = +value; return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute); };
const kyiv = s => { const m = /(\d{2})\.(\d{2})\.(\d{4})\s+(\d{1,2}):(\d{2})/.exec(s || ""); if (!m) return NaN; const w = Date.UTC(+m[3], m[2] - 1, +m[1], +m[4], +m[5]); let x = w; for (let i = 0; i < 2; i++) x = w - (wallOf(x) - x); return x; };
const clean = s => s.replace(/<[^>]+>/g, "").replace(/&#?\w+;/g, " ").replace(/\s+/g, " ").trim();
const parse = html => {
  if (/відсутнє зареєстроване відключення/i.test(html)) return [];
  if (!/table-shutdowns/.test(html)) throw new Error("shutdown-events gave another shape: " + clean(html).slice(0, 160));
  return [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(m => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => clean(c[1]))).filter(c => c.length >= 6)
    .map(c => ({ kind: c[0], type: c[1], gpv: c[2] === "-" ? "" : c[2], gav: c[3] === "-" ? "" : c[3], a: kyiv(c[4]), b: kyiv(c[5]) })).filter(e => e.b > e.a);
};

widget = {
  layout: 2,
  initialState: { ev: { home: [], work: [] }, q: {}, at: 0 }, refreshMinutes: EVERY,
  leftOut: { small: ["refresh"] },
  async load(ctx) {
    const got = await Promise.all(PLACES.map(async p => {
      const r = await fetch(urlOf(p), { method: VERB, headers: { "X-Requested-With": "XMLHttpRequest" } });
      if (!r.ok) throw new Error("HTTP " + r.status + " for shutdown-events: " + (await r.text()).slice(0, 200));
      const text = await r.text();
      return /^\s*\{\s*\}\s*$/.test(text) ? null : parse(text);
    }));
    if (got.includes(null)) return;
    PLACES.forEach((p, i) => {
      const ev = got[i].filter(e => e.b > ctx.now).sort((x, y) => x.a - y.a).slice(0, 12), q = ev.find(e => e.gpv), old = ctx.state.q[p.key] || {};
      ctx.state.q[p.key] = { gpv: (q && q.gpv) || old.gpv || p.gpv, gav: q ? q.gav : old.gav ?? p.gav };
      ctx.state.ev[p.key] = ev.map(({ kind, type, a, b }) => ({ kind, type, a, b }));
    });
    ctx.state.at = ctx.now;
  },
  timeline(ctx) {
    const all = PLACES.flatMap(p => ctx.state.ev[p.key] || []).flatMap(e => [e.a - 30 * 60000, e.a, e.b]);
    return [...new Set([...all, new Date(ctx.now).setHours(24, 0, 1)])].filter(x => x > ctx.now).sort((x, y) => x - y).slice(0, 24).map(at => ({ at, state: {} }));
  },
  relevantNow(ctx) { return PLACES.some(p => (ctx.state.ev[p.key] || []).some(e => ctx.now >= e.a - 30 * 60000 && ctx.now < e.b)); },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  render(ctx) {
    const f = ctx.family, s = ctx.state, now = ctx.now, today = dayOf(now, ctx.timeZone);
    const clock = formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", hour12: ctx.units.hours === 12, timeZone: ctx.timeZone });
    const hm = x => clock.format(new Date(x)), wd = x => sayDay(dayOf(x, ctx.timeZone), "uk", { weekday: "short" });
    const when = (x, short) => { const d = dayOf(x, ctx.timeZone) - today; return (d === 0 ? "" : d === 1 && !short ? "завтра " : wd(x) + " ") + hm(x); };
    const range = e => hm(e.a) + "–" + hm(e.b), near = x => (x - now < 20 * HOUR ? hm(x) : when(x, true));
    const info = p => { const ev = (s.ev[p.key] || []).filter(e => e.b > now), q = s.q[p.key] || p, on = ev.find(e => e.a <= now), next = ev.find(e => e.a > now);
      return { p, ev, gpv: q.gpv || p.gpv, gav: q.gav ?? p.gav, off: !!on, e: on || next,
        word: !s.at ? "Оновлюю" : on ? "Без світла" : "Світло є",
        line: !s.at ? "дані з сайту" : "до " + (on ? near(on.b) : next ? near(next.a) : "") || "без відключень",
        tiny: !s.at ? "оновлюю" : on ? "Нема до " + when(on.b, true) : next ? "Вимк. " + when(next.a, true) : "Світло є" }; };
    const places = PLACES.map(info);
    const state = (x, font = 17) => Icon(x.off ? "lightning-slash" : "lightning", { font, ...(font > 20 ? { style: "duotone", fill: x.off ? { light: "#FFD9A0", dark: "#5A3A00" } : { light: "#E8E8E8", dark: "#3A3A3A" } } : { style: x.off ? "fill" : undefined }), color: x.off ? accent : gray, label: x.off ? "Без світла, " + x.p.name : "Світло є, " + x.p.name });
    const stale = s.at && now - s.at > 2 * EVERY * 60000;
    const again = side => round("arrow-clockwise", "Оновити", "refresh", {}, { frameAlign: side });

    if (f === "small") return VStack({ ...base, align: "leading", spacing: 0 },
      stale ? HStack({ spacing: 4, ...LEFT }, second("Дані", 13, { fixedSize: true }), Text({ date: s.at, style: "relative" }, { font: 13, color: gray, lineLimit: 1 })) : second("Черга світла", 13, LEFT),
      Spacer({ minLength: 4 }),
      ...places.flatMap((x, i) => [i ? Spacer({ minLength: 8 }) : null, VStack({ align: "leading", spacing: 6, ...LEFT },
        HStack({ spacing: 6, ...LEFT }, t(x.p.name + " · " + x.gpv, 15, "semibold", { accentable: true, maxWidth: "infinity", frameAlign: "leading" }), state(x)),
        t(x.tiny, 13, x.off ? "semibold" : "regular", { color: x.off ? accent : gray, ...LEFT }))]));

    // Колонка: назва, черга великим, стан і час
    const col = (x, right) => VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "topLeading" },
      HStack({ spacing: 6, height: 32, ...LEFT }, Icon(x.p.icon, { font: 17, color: accent, label: x.p.name }), t(x.p.name, 15, "semibold", { maxWidth: "infinity", frameAlign: "leading" }), right ? again("trailing") : null),
      HStack({ align: "baseline", spacing: 6, ...LEFT }, t(x.gpv, 34, "bold", { accentable: true, contentTransition: "numericText" }), second("черга", 15)),
      HStack({ spacing: 6, padding: { top: 4 }, ...LEFT }, VStack({ align: "leading", spacing: 6, maxWidth: "infinity", frameAlign: "leading" },
        t(x.word, 15, "semibold", { color: x.off ? accent : ink }), second(x.line, 13)), state(x, 28)));
    const heads = HStack({ align: "top", spacing: 16, maxWidth: "infinity" }, col(places[0]), col(places[1], f !== "extraWide"));
    if (f === "medium") return VStack({ ...base, padding: { horizontal: 4, bottom: 4 } }, heads, Spacer({ minLength: 0 }));

    // Смуга наступних 24 годин: де світла не буде
    const W = (f === "extraWide" ? Math.floor((ctx.width - 72) / 2) : ctx.width - 40) - 60, from = Math.floor(now / HOUR) * HOUR, span = 24 * HOUR;
    const hr = formatOf(ctx.locale, { hour: "numeric", hour12: ctx.units.hours === 12, timeZone: ctx.timeZone });
    const bar = x => HStack({ spacing: 8, ...LEFT }, second(x.p.name, 13, { width: 52 }),
      ZStack({ align: "topLeading", width: W, height: 10, frameAlign: "topLeading" }, Capsule({ fill: { color: ink, opacity: 0.15 }, width: W, height: 10 }),
        ...x.ev.filter(e => e.a < from + span).map(e => { const a = Math.max(e.a, from), b = Math.min(e.b, from + span), w = Math.max(6, (b - a) / span * W); return Capsule({ fill: accent, width: w, height: 10, offset: { x: (a - from) / span * W } }); })));
    const tick = h => t(h ? hr.format(new Date(from + h * HOUR)) : "зараз", 13, "regular", { color: muted, fixedSize: true });
    const ticks = HStack({ spacing: 8, ...LEFT }, Rectangle({ fill: "clear", width: 52, height: 1 }), HStack({ spacing: 0, width: W }, tick(0), Spacer(), tick(12), Spacer(), tick(24)));
    const strip = VStack({ align: "leading", spacing: 6, ...LEFT }, bar(places[0]), bar(places[1]), ticks);
    const where = VStack({ align: "leading", spacing: 12, ...LEFT }, ...places.map(x => HStack({ spacing: 12, ...LEFT }, Icon(x.p.icon, { font: 17, color: gray, label: x.p.name }),
      VStack({ align: "leading", spacing: 6, maxWidth: "infinity", frameAlign: "leading" }, t(x.p.addr, 13, "semibold"), second("ГПВ " + x.gpv + " · ГАВ " + (x.gav || "—"), 13)))));

    const rows = places.flatMap(x => x.ev.map(e => ({ x, e }))).sort((m, n) => m.e.a - n.e.a);
    const rh = 56;
    const row = ({ x, e }) => Link(SITE, HStack({ spacing: 12, height: rh, ...LEFT },
      Icon(x.p.icon, { font: 17, color: e.a <= now ? accent : gray, label: x.p.name }),
      VStack({ align: "leading", spacing: 6, maxWidth: "infinity", frameAlign: "leading" }, t(x.p.name + " · " + (x.gpv || "—"), 13, "semibold"), second(e.type + (x.gav ? " · ГАВ " + x.gav : ""), 13)),
      VStack({ align: "trailing", spacing: 6 }, t(range(e), 13, "semibold", { color: e.a <= now ? accent : ink, fixedSize: true, monospacedDigit: true }), second(dayOf(e.a, ctx.timeZone) === today ? "сьогодні" : dayOf(e.a, ctx.timeZone) - today === 1 ? "завтра" : wd(e.a), 13, { fixedSize: true }))));
    const head = Header({ height: 32, padding: { trailing: f === "extraWide" ? 32 : 0 } }, stale ? HStack({ spacing: 4, maxWidth: "infinity" }, second("Дані", 15, { fixedSize: true }), Text({ date: s.at, style: "relative" }, { font: 15, color: gray, lineLimit: 1, maxWidth: "infinity", frameAlign: "leading" }))
      : t(rows.length ? "Відключення: " + rows.length : "Відключень нема", 15, "semibold", { maxWidth: "infinity", frameAlign: "leading", minScale: 0.8 }));
    const list = rows.length ? List({ id: "ev", spacing: 0 }, head, rows.map(row))
      : VStack({ spacing: 6, ...FULL }, Icon("lightning", { font: 28, style: "duotone", color: gray, fill: accent, label: "Світло є" }), second(s.at ? "Відключень не заплановано" : "Оновлюю дані", 15));
    if (f === "large") return VStack({ ...base, padding: { horizontal: 4, bottom: 4 }, spacing: 8, align: "leading" }, heads, rows.length ? null : VStack({ padding: { top: 8 }, ...LEFT }, where), list);
    if (f === "extraWide") return HStack({ ...base, padding: { horizontal: 4, bottom: 4 }, spacing: 32, align: "top" },
      VStack({ spacing: 16, align: "leading", ...FULL, frameAlign: "top" }, heads, strip, where), ZStack({ align: "topTrailing", ...FULL }, list, again("topTrailing")));
    return VStack({ ...base, padding: { horizontal: 4, bottom: 4 }, spacing: 16, align: "leading" }, heads, strip, where, list);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const ev = (ctx.state.ev.home || []).filter(e => e.b > ctx.now), on = ev.find(e => e.a <= ctx.now), nx = ev.find(e => e.a > ctx.now), x = on ? on.b : nx ? nx.a : 0;
      const hm = formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", hour12: ctx.units.hours === 12, timeZone: ctx.timeZone });
      return VStack({ spacing: 0 }, Icon(on ? "lightning-slash" : "lightning", { font: 17, style: on ? "fill" : undefined, label: on ? "Дім: без світла" : "Дім: світло є" }), Text(x ? hm.format(new Date(x)) : "є", { font: 13, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const hm = formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", hour12: ctx.units.hours === 12, timeZone: ctx.timeZone }), f = x => hm.format(new Date(x));
      const lines = PLACES.map(p => { const ev = (ctx.state.ev[p.key] || []).filter(e => e.b > ctx.now), e = ev[0]; return { off: !!(e && e.a <= ctx.now), text: p.name + " " + (e ? f(e.a) + "–" + f(e.b) : "світло є") }; });
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text(lines.some(l => l.off) ? "Зараз без світла" : "Відключення", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
        ...lines.map(l => Text(l.text, { font: 15, lineLimit: 1, minScale: 0.6 }))); },
    inline: ctx => { const hm = formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", hour12: ctx.units.hours === 12, timeZone: ctx.timeZone }), ev = (ctx.state.ev.home || []).filter(e => e.b > ctx.now), e = ev[0];
      return Text(!e ? "Дім: світло є" : e.a <= ctx.now ? "Дім: нема до " + hm.format(new Date(e.b)) : "Дім: відкл. " + hm.format(new Date(e.a))); },
  },
};
