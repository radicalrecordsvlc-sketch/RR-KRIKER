// RADICAL KRICKER — licensing Worker (Cloudflare Workers + KV).
// Payhip sells and issues keys; this Worker verifies them and binds one key to one machine.
// Secrets live only in Worker secrets (never in this file, the repo or the plugin).
const DAY = 86400000;
const KEY_RE = /^[A-Z0-9][A-Z0-9-]{6,79}$/;
const DEVICE_RE = /^[0-9a-f]{64}$/;
const EDITION = "kricker";

const json = (o, s = 200) => new Response(JSON.stringify(o), {
  status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const fail = (code, error, s = 200) => json({ success: false, code, error }, s);

async function sha256(text) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}

// Constant-time string comparison (hash both sides so lengths never leak).
async function safeEqual(a, b) {
  const [x, y] = await Promise.all([sha256(String(a)), sha256(String(b))]);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}

const num = (v, fallback) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : fallback; };

// products = [{secret, edition, days}] from PAYHIP_PRODUCTS (JSON) plus PAYHIP_SECRET (comma list, DAYS).
export function products(env) {
  const list = [];
  try { for (const p of JSON.parse(env.PAYHIP_PRODUCTS || "[]")) if (p && p.secret) list.push({ secret: String(p.secret), edition: p.edition || EDITION, days: num(p.days, 0) }); } catch { /* ignore bad JSON */ }
  for (const secret of String(env.PAYHIP_SECRET || "").split(",").map(s => s.trim()).filter(Boolean)) list.push({ secret, edition: EDITION, days: num(env.DAYS, 0) });
  return list;
}

function ownKey(key, env) {
  for (const item of String(env.OWN_KEYS || "").split(",")) {
    const [k, edition] = item.trim().split(":");
    if (k && k.toUpperCase() === key) return { edition: edition || EDITION, days: 0, own: true };
  }
  return null;
}

// Ask Payhip product by product. 400/404/422 = "not this product"; anything else = Payhip unavailable.
async function lookup(key, env) {
  const own = ownKey(key, env); if (own) return { found: own };
  let unavailable = false;
  for (const p of products(env)) {
    try {
      const r = await fetch("https://payhip.com/api/v2/license/verify?license_key=" + encodeURIComponent(key),
        { headers: { "product-secret-key": p.secret, "User-Agent": "Kricker-License-Worker/1.0" } });
      if (!r.ok) { if (![400, 404, 422].includes(r.status)) unavailable = true; continue; }
      const body = await r.json().catch(() => null);
      if (body?.data?.enabled === true) {
        let days = p.days;
        const purchased = Date.parse(body.data.date || "");
        const legacy = Date.parse(env.LEGACY_BEFORE || "");
        if (Number.isFinite(legacy) && Number.isFinite(purchased) && purchased < legacy) days = 0; // bought before term licences
        return { found: { edition: p.edition, days } };
      }
    } catch { unavailable = true; }
  }
  return { found: null, unavailable };
}

async function handleDemo(body, env) {
  const device = String(body.device_id || "").toLowerCase();
  if (!DEVICE_RE.test(device)) return fail("bad_request", "device_id no válido", 400);
  const days = num(env.DEMO_DAYS, 7), now = Date.now(), kv = "demo:" + device;
  let rec = await env.LICENSES.get(kv, "json");
  if (!rec || !Number.isFinite(rec.start)) { rec = { start: now }; await env.LICENSES.put(kv, JSON.stringify(rec)); }
  const expiresAt = rec.start + days * DAY;
  if (now > expiresAt) return json({ success: false, code: "expired", error: "La demo ha terminado", demo: true, started_at: rec.start, expires_at: expiresAt });
  return json({ success: true, demo: true, started_at: rec.start, expires_at: expiresAt });
}

const core = {
  async fetch(req, env) {
    if (req.method === "GET") {
      // Public downloads: installers and latest.json are copied into KV (keys "rel:...") by the release process.
      const path = new URL(req.url).pathname;
      let name = null;
      if (path === "/latest.json") name = "latest.json";
      else if (path.startsWith("/dl/") && /^[A-Za-z0-9._-]+$/.test(path.slice(4))) name = path.slice(4);
      if (!name) return new Response("Not found", { status: 404 });
      const data = await env.LICENSES.get("rel:" + name, "arrayBuffer");
      if (!data) return new Response("Not found", { status: 404 });
      const type = name.endsWith(".json") ? "application/json" : "application/octet-stream";
      return new Response(data, { headers: { "Content-Type": type, "Cache-Control": name === "latest.json" ? "no-cache" : "public, max-age=300", "Content-Disposition": name === "latest.json" ? "inline" : 'attachment; filename="' + name + '"' } });
    }
    if (req.method !== "POST") return fail("bad_request", "Método no permitido", 405);
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return fail("bad_request", "JSON no válido", 400);
    const action = String(body.action || "activate");
    if (action === "demo") return handleDemo(body, env);

    const key = String(body.license_key || "").trim().toUpperCase();
    if (!KEY_RE.test(key)) return fail("invalid", "Clave no válida");
    const hash = await sha256(key), licKey = "lic:" + hash, startKey = "start:" + hash;

    if (action === "reset") {
      if (!env.ADMIN_TOKEN || !(await safeEqual(req.headers.get("Authorization") || "", "Bearer " + env.ADMIN_TOKEN)))
        return fail("unauthorized", "No autorizado", 401);
      await env.LICENSES.delete(licKey);
      return json({ success: true });
    }
    if (!["activate", "verify", "deactivate"].includes(action)) return fail("bad_request", "Acción desconocida", 400);

    const device = String(body.device_id || "").toLowerCase();
    if (!DEVICE_RE.test(device)) return fail("bad_request", "device_id no válido", 400);

    const { found, unavailable } = await lookup(key, env);
    if (!found) return unavailable ? fail("unavailable", "Servicio no disponible. Inténtalo más tarde.", 503) : fail("invalid", "Clave no válida");
    if (body.app_edition && body.app_edition !== found.edition) return fail("wrong_edition", "Esta clave es de otra edición");

    const bound = await env.LICENSES.get(licKey, "json");
    const mine = !!bound && bound.device === device;
    if (action === "deactivate") {
      if (!bound || mine) { if (bound) await env.LICENSES.delete(licKey); return json({ success: true }); }
      return fail("not_owner", "Esta licencia está activada en otro equipo");
    }

    const now = Date.now();
    let expiresAt = 0;
    if (found.days > 0) {
      let start = await env.LICENSES.get(startKey, "json");
      if (!start) { start = { at: now, days: found.days }; await env.LICENSES.put(startKey, JSON.stringify(start)); }
      expiresAt = start.at + found.days * DAY;
      if (now > expiresAt) return json({ success: false, code: "expired", error: "La licencia ha caducado", expires_at: expiresAt });
    }

    // A bound key never moves by itself: another computer gets in_use until the owner deactivates it
    // or support runs "reset". STALE_DAYS > 0 (opt-in) releases a computer unseen for that many days.
    const staleDays = num(env.STALE_DAYS, 0);
    const stale = staleDays > 0 && !!bound && !mine && now - (bound.last_seen || 0) > staleDays * DAY;
    if (!bound || mine || stale) {
      // KV free tier allows 1000 writes/day: only write when binding changes or every 12 h.
      if (!bound || !mine || now - (bound.last_seen || 0) > 12 * 3600000)
        await env.LICENSES.put(licKey, JSON.stringify({ device, edition: found.edition, activated_at: bound && mine ? bound.activated_at : now, last_seen: now }));
      return json({ success: true, edition: found.edition, expires_at: expiresAt });
    }
    return fail("in_use", "Esta licencia ya está activada en otro equipo");
  },
};

// ---- Ed25519 signing (SIGNING_KEY secret = PKCS#8 private key, base64) -------------------------------
// Every licence reply and every platform entry of latest.json carries a signature the plugin checks with the
// public key built into it, so a fake server (hosts file, proxy) or a tampered download is rejected.
const hex = (buf) => [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, "0")).join("");
let keyCache = null, keyCacheSrc = null;
async function sign(env, text) {
  if (!env.SIGNING_KEY) return null;
  if (keyCacheSrc !== env.SIGNING_KEY) {
    const der = Uint8Array.from(atob(env.SIGNING_KEY.trim()), c => c.charCodeAt(0));
    keyCache = await crypto.subtle.importKey("pkcs8", der, { name: "Ed25519" }, false, ["sign"]); keyCacheSrc = env.SIGNING_KEY;
  }
  return hex(await crypto.subtle.sign({ name: "Ed25519" }, keyCache, new TextEncoder().encode(text)));
}
// Canonical string; the C++ client builds exactly the same one.
export const replyText = (nonce, device, action, b, ts) =>
  ["v1", nonce, device, action, b.success === true ? "1" : "0", b.code ?? "", b.edition ?? "", b.expires_at ?? "", b.started_at ?? "", ts].join("|");
export const updateText = (version, platform, e) => ["u1", version, platform, e.sha256, e.url].join("|");

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (req.method === "GET" && path === "/latest.json") {
      const raw = await env.LICENSES.get("rel:latest.json");
      if (!raw) return new Response("Not found", { status: 404 });
      const m = JSON.parse(raw);
      for (const platform of ["windows-x64", "macos"]) if (m[platform]) m[platform].sig = await sign(env, updateText(m.version, platform, m[platform]));
      return new Response(JSON.stringify(m), { headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" } });
    }
    if (req.method !== "POST") return core.fetch(req, env);
    const copy = req.clone();
    const res = await core.fetch(req, env);
    const sent = await copy.json().catch(() => null);
    if (!sent || typeof sent !== "object" || !env.SIGNING_KEY) return res;
    const out = await res.clone().json().catch(() => null);
    if (!out) return res;
    const nonce = String(sent.nonce || ""), device = String(sent.device_id || "").toLowerCase(), action = String(sent.action || "activate"), ts = Date.now();
    out.ts = ts; out.nonce = nonce; out.sig = await sign(env, replyText(nonce, device, action, out, ts));
    return new Response(JSON.stringify(out), { status: res.status, headers: res.headers });
  },
};
