// 7Seven · хмарна функція «shop-sync»: забирає товари й ціни з сайту-каталогу (WooCommerce, price.seven-steli.com.ua)
// і кладе їх у таблицю shop_products. Програма читає лише цю таблицю, на сайт сама не ходить.
// Ключі WooCommerce (Consumer key / secret, право лише Read) лежать ТІЛЬКИ в секретах Supabase: WC_KEY, WC_SECRET (+ WC_URL).
// Хто може запустити: власник фірми (кнопка «Оновити ціни з сайту» в Налаштуваннях) або розклад із заголовком x-sync-token = секрет SHOP_SYNC_TOKEN.
// У магазин функція нічого не пише: лише GET.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-sync-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
// message дублює error: програма показує саме message
const out = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body.error ? { ...body, message: body.error } : body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const FIELDS = "id,sku,name,status,type,regular_price,sale_price,price,qty_tiers,stock_status,images,attributes,meta_data,date_modified_gmt";
const numOrNull = (v: unknown) => {
  const n = parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
type Meta = { key: string; value: unknown };
type Attr = { name?: string; options?: string[] };

function currencyOf(p: { meta_data?: Meta[] }, shop: string) {
  const m = (k: string) => (p.meta_data || []).find((x) => x.key === k)?.value;
  const sym = String(m("custom_currency_symbol") ?? "").trim();
  if (sym === "$") return "USD";
  if (sym === "₴") return "UAH";
  const c = String(m("_price_currency") ?? "").trim().toUpperCase();
  if (/^[A-Z]{3}$/.test(c)) return c;
  return shop;
}
function unitOf(p: { meta_data?: Meta[]; attributes?: Attr[] }) {
  const m = (p.meta_data || []).find((x) => x.key === "unit" || x.key === "_unit")?.value;
  if (m && String(m).trim()) return String(m).trim();
  const a = (p.attributes || []).find((x) => /одиниц|unit/i.test(x.name || ""));
  if (a && a.options && a.options[0]) return String(a.options[0]).trim();
  return "шт";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return out(405, { error: "POST" });

  const SB_URL = Deno.env.get("SUPABASE_URL")!, SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const WC_URL = (Deno.env.get("WC_URL") || "https://price.seven-steli.com.ua").replace(/\/+$/, "");
  const WC_KEY = Deno.env.get("WC_KEY"), WC_SECRET = Deno.env.get("WC_SECRET");
  const SHOP_CUR = Deno.env.get("WC_CURRENCY") || "UAH";
  if (!WC_KEY || !WC_SECRET) return out(500, { error: "Немає ключів сайту: додайте WC_KEY і WC_SECRET у Secrets" });
  const admin = createClient(SB_URL, SERVICE, { auth: { persistSession: false } });

  // хто запускає
  let by: string | null = null;
  const tok = Deno.env.get("SHOP_SYNC_TOKEN");
  if (!(tok && req.headers.get("x-sync-token") === tok)) {
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: u } = await admin.auth.getUser(jwt);
    if (!u?.user) return out(401, { error: "Увійдіть у хмару" });
    const { data: m } = await admin.from("members").select("role").eq("user_id", u.user.id).eq("role", "owner").limit(1).maybeSingle();
    if (!m) return out(403, { error: "Оновлювати ціни з сайту може лише власник" });
    by = u.user.id;
  }

  const start = new Date().toISOString(), auth = "Basic " + btoa(WC_KEY + ":" + WC_SECRET);
  let pages = 1, total = 0;
  try {
    for (let page = 1; page <= pages && page <= 100; page++) {
      const url = `${WC_URL}/wp-json/wc/v3/products?per_page=100&page=${page}&status=publish&_fields=${FIELDS}&image_size=woocommerce_thumbnail`;
      const r = await fetch(url, { headers: { Authorization: auth, Accept: "application/json" } });
      if (!r.ok) throw new Error(`Сайт відповів ${r.status}: ${(await r.text()).slice(0, 200)}`);
      pages = Number(r.headers.get("X-WP-TotalPages") || "1") || 1;
      const list = await r.json();
      if (!Array.isArray(list)) throw new Error("Сайт повернув не список товарів");
      const rows = list.map((p) => ({
        woo_id: p.id,
        sku: String(p.sku ?? "").trim() || null,
        name: String(p.name ?? ""),
        status: p.status ?? null,
        stock_status: p.stock_status ?? null,
        currency: currencyOf(p, SHOP_CUR),
        unit: unitOf(p),
        regular_price: numOrNull(p.regular_price),
        sale_price: numOrNull(p.sale_price),
        price: numOrNull(p.price),
        tiers: Array.isArray(p.qty_tiers) ? p.qty_tiers.map((t: { from: unknown; price: unknown }) => ({ from: Number(t.from), price: Number(t.price) })) : [],
        image_url: p.images && p.images[0] ? p.images[0].src : null,
        woo_modified: p.date_modified_gmt ? p.date_modified_gmt + "Z" : null,
        synced_at: new Date().toISOString(),
      }));
      if (rows.length) {
        const { error } = await admin.from("shop_products").upsert(rows, { onConflict: "woo_id" });
        if (error) throw new Error("База: " + error.message);
      }
      total += rows.length;
    }
    // товари, яких більше немає серед опублікованих, — позначити, щоб програма не брала їхню стару ціну
    await admin.from("shop_products").update({ status: "gone" }).lt("synced_at", start);
    await admin.from("shop_sync_log").insert({ by_user: by, products: total, pages });
    return out(200, { ok: true, products: total, pages });
  } catch (e) {
    const msg = String((e as Error).message || e);
    await admin.from("shop_sync_log").insert({ by_user: by, products: total, pages, error: msg });
    return out(502, { error: msg });
  }
});
