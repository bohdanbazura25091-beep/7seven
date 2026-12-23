// 7Seven · хмарна функція «eskiz»: фото плану, ескізу від руки або самої кімнати → контури стель (Claude читає фото).
// Ключ Anthropic лежить лише в секретах Supabase (ANTHROPIC_API_KEY), у програмі його немає.
// Користуватись можуть лише люди з фірми (таблиця members). Ліміт фото на місяць на фірму — секрет ESKIZ_LIMIT (за замовч. 200).
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["rooms", "note"],
  properties: {
    note: { type: "string" },
    rooms: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "corners", "walls", "note"],
        properties: {
          name: { type: "string" },
          note: { type: "string" },
          corners: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["x", "y"],
              properties: { x: { type: "number" }, y: { type: "number" } },
            },
          },
          walls: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["cm", "signed"],
              properties: { cm: { type: "number" }, signed: { type: "boolean" } },
            },
          },
        },
      },
    },
  },
};

const SYSTEM = `You read printed floor plans and hand-drawn room sketches for a stretch-ceiling measurer.
Return the CEILING contour of every room shown (only rooms whose outline is drawn; skip balconies only if they are clearly not to be measured).

For each room:
- corners: the polygon corners in order around the room (clockwise as seen on the sketch), coordinates in centimetres, x to the right, y downwards, first corner = the top-left-most corner. Make the polygon match the written lengths as closely as possible.
- walls: exactly one entry per corner; walls[i] is the wall from corners[i] to corners[i+1] (the last one closes back to corners[0]).
  - If a length is written next to that wall, copy it into cm exactly as written (convert mm or metres to cm) and set signed=true.
  - If nothing is written, set cm to your best estimate from the drawing (closure of the contour, parallel walls, proportions) and set signed=false.
- Assume right angles unless the sketch clearly shows a slanted wall or an arc; approximate an arc by its chord.
- Ignore furniture, doors, windows, radiators, diagonals and any text that is not a wall length.
- name: the room name written on the sketch, else "Приміщення N".
- note: one short sentence in Ukrainian about anything uncertain in this room (empty string if nothing).

note (top level): one or two short sentences in Ukrainian for the measurer: what was recognised and what to double-check with a tape measure. If the photo is not a room sketch or plan, return rooms: [] and explain in note.`;

// Фото самої кімнати: лише приблизна форма. Програма все одно ставить «≈» на всі стіни, крім зміряної.
const SYSTEM_ROOM = `You estimate the CEILING contour of one real room from 1-4 photos taken inside it, for a stretch-ceiling measurer. All photos show the same room.

Return exactly one room (or rooms: [] if the photos do not show the inside of a room, with the reason in note):
- corners: the ceiling polygon as seen from above on a floor plan, in order clockwise, centimetres, x to the right, y downwards. The camera of the FIRST photo looks towards the top of the plan (decreasing y), so the wall opposite the camera is at the top, the wall on the left of the photo is on the left. Do not mirror the room.
- walls: exactly one entry per corner; walls[i] is the wall from corners[i] to corners[i+1] (the last one closes back to corners[0]). cm is your best estimate and must agree with the corners.
- signed: true only for the one wall whose measured length is given in the message, with exactly that length; false for every other wall.
- Scale: use the measured wall if given, then the ceiling height if given, then usual sizes (door leaf about 200 cm high, window sill about 85 cm above the floor).
- Combine the photos by matching windows, doors and corners. Include projections, niches and columns that reach the ceiling. Assume right angles unless clearly otherwise.
- name: "Приміщення 1". note (room): empty string.

note (top level): one or two short plain sentences in Ukrainian: which walls or corners are not visible or least certain and must be measured first.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return out(405, { error: "POST only" });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: auth } },
    });
    const { data: u } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
    if (!u?.user) return out(401, { error: "Потрібно увійти в хмару" });
    const { data: m } = await sb.from("members").select("org_id").eq("user_id", u.user.id).limit(1).maybeSingle();
    if (!m) return out(403, { error: "Немає доступу до фірми" });

    const limit = Number(Deno.env.get("ESKIZ_LIMIT") ?? "200");
    const since = new Date();
    since.setUTCDate(1);
    since.setUTCHours(0, 0, 0, 0);
    const { count } = await sb.from("ai_uses").select("id", { count: "exact", head: true })
      .eq("org_id", m.org_id).gte("at", since.toISOString());
    const used = count ?? 0;
    if (used >= limit) return out(429, { error: `Ліміт ${limit} фото на місяць вичерпано` });

    const q = await req.json();
    const room = q.kind === "room";
    // image — один знімок від програми до v 1.15
    const images: unknown[] = Array.isArray(q.images) ? q.images : [q.image];
    if (!images.length || images.length > (room ? 4 : 1) ||
      images.some((x) => typeof x !== "string" || x.length < 100 || x.length > 5_000_000)) return out(400, { error: "Немає фото" });
    let ask = "Розпізнай стелі кімнат на цьому фото.";
    if (room) {
      const wall = Number(q.wall), height = Number(q.height);
      const side = q.side === "left" ? "on the left in" : q.side === "right" ? "on the right in" : "opposite the camera in";
      ask = "Estimate the ceiling contour of this room." +
        (wall > 20 && wall < 5000 ? ` Measured: the wall ${side} the first photo is ${wall} cm long.` : " No wall was measured.") +
        (height > 150 && height < 600 ? ` Ceiling height: ${height} cm.` : "");
    }

    const client = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });
    const msg = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      system: room ? SYSTEM_ROOM : SYSTEM,
      messages: [{
        role: "user",
        content: [
          ...(images as string[]).map((data) => ({
            type: "image" as const,
            source: { type: "base64" as const, media_type: "image/jpeg" as const, data },
          })),
          { type: "text" as const, text: ask },
        ],
      }],
    });
    if (msg.stop_reason === "refusal") return out(422, { error: "ШІ відмовився читати це фото" });
    const block = msg.content.find((b) => b.type === "text");
    const txt = block && block.type === "text" ? block.text : "";
    let res;
    try { res = JSON.parse(txt); } catch { return out(502, { error: "ШІ відповів незрозуміло, спробуйте ще раз" }); }

    await sb.from("ai_uses").insert({ org_id: m.org_id, kind: "eskiz" });
    return out(200, { ...res, left: Math.max(0, limit - used - 1), limit });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return out(429, { error: "ШІ зайнятий, спробуйте за хвилину" });
    if (e instanceof Anthropic.AuthenticationError) return out(500, { error: "Невірний ключ ШІ в налаштуваннях хмари" });
    if (e instanceof Anthropic.APIError) return out(502, { error: "Помилка ШІ: " + e.message });
    return out(500, { error: String((e as Error)?.message ?? e) });
  }
});
