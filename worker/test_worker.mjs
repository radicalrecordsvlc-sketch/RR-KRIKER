import test from "node:test";
import assert from "node:assert/strict";
import worker from "./kricker-license.js";

const DEV_A = "a".repeat(64), DEV_B = "b".repeat(64);
const KEY = "ABCDE-12345-FGHIJ", DAY = 86400000;
function kv() { const m = new Map(); return { m,
  async get(k, t) { const v = m.get(k); return v === undefined ? null : (t === "json" ? JSON.parse(v) : v); },
  async put(k, v) { m.set(k, v); }, async delete(k) { m.delete(k); } }; }
// Fake Payhip: keys->{secret,enabled,date}; mode "down" -> 503.
let payhip;
globalThis.fetch = async (url, init) => {
  if (payhip.mode === "down") return new Response("x", { status: 503 });
  const key = new URL(url).searchParams.get("license_key"), secret = init.headers["product-secret-key"];
  const rec = payhip.keys[key];
  if (!rec || rec.secret !== secret) return new Response("{}", { status: 404 });
  return new Response(JSON.stringify({ data: { enabled: rec.enabled !== false, date: rec.date || "2026-12-01T00:00:00Z" } }), { status: 200 });
};
const env0 = () => ({ LICENSES: kv(), PAYHIP_SECRET: "sec1", ADMIN_TOKEN: "admintoken" });
const call = (env, body, headers = {}) => worker.fetch(new Request("https://w.test/", { method: "POST", headers, body: JSON.stringify(body) }), env).then(async r => ({ status: r.status, ...(await r.json()) }));
const act = (env, over = {}) => call(env, { action: "activate", license_key: KEY, device_id: DEV_A, app_edition: "kricker", ...over });
test.beforeEach(() => { payhip = { mode: "up", keys: { [KEY]: { secret: "sec1" } } }; });

test("valid key activates and binds the machine", async () => {
  const env = env0(); const r = await act(env);
  assert.equal(r.success, true); assert.equal(r.edition, "kricker"); assert.equal(r.expires_at, 0);
  assert.equal(env.LICENSES.m.size, 1);
  assert.ok(![...env.LICENSES.m.keys()].some(k => k.includes(KEY)), "KV never stores the raw key");
});
test("unknown key is invalid; malformed key is invalid", async () => {
  const env = env0();
  assert.equal((await act(env, { license_key: "ZZZZZ-99999-ZZZZZ" })).code, "invalid");
  assert.equal((await act(env, { license_key: "x" })).code, "invalid");
});
test("Payhip down is unavailable (503), never invalid", async () => {
  payhip.mode = "down"; const r = await act(env0());
  assert.equal(r.code, "unavailable"); assert.equal(r.status, 503);
});
test("refunded key (enabled:false) is invalid", async () => {
  payhip.keys[KEY].enabled = false; assert.equal((await act(env0())).code, "invalid");
});
test("same key on another machine is in_use", async () => {
  const env = env0(); await act(env);
  const r = await act(env, { device_id: DEV_B }); assert.equal(r.success, false); assert.equal(r.code, "in_use");
});
test("verify on the owning machine succeeds", async () => {
  const env = env0(); await act(env); assert.equal((await act(env, { action: "verify" })).success, true);
});
test("deactivate frees the key for another machine", async () => {
  const env = env0(); await act(env);
  assert.equal((await act(env, { action: "deactivate", device_id: DEV_B })).code, "not_owner");
  assert.equal((await act(env, { action: "deactivate" })).success, true);
  assert.equal((await act(env, { device_id: DEV_B })).success, true);
});
test("a bound key is never released by itself, even after a year unseen", async () => {
  const env = env0(); await act(env);
  const k = [...env.LICENSES.m.keys()].find(x => x.startsWith("lic:"));
  const rec = JSON.parse(env.LICENSES.m.get(k)); rec.last_seen = Date.now() - 365 * DAY; env.LICENSES.m.set(k, JSON.stringify(rec));
  assert.equal((await act(env, { device_id: DEV_B })).code, "in_use");
  assert.equal((await act(env)).success, true); // the owner still works
});
test("STALE_DAYS (opt-in) releases a machine unseen for longer", async () => {
  const env = { ...env0(), STALE_DAYS: "15" }; await act(env);
  const k = [...env.LICENSES.m.keys()].find(x => x.startsWith("lic:"));
  const rec = JSON.parse(env.LICENSES.m.get(k)); rec.last_seen = Date.now() - 16 * DAY; env.LICENSES.m.set(k, JSON.stringify(rec));
  assert.equal((await act(env, { device_id: DEV_B })).success, true);
});
test("wrong edition is rejected without binding", async () => {
  const env = env0(); const r = await act(env, { app_edition: "plus" });
  assert.equal(r.code, "wrong_edition"); assert.equal(env.LICENSES.m.size, 0);
});
test("reset needs the admin token (constant-time) and frees the key", async () => {
  const env = env0(); await act(env);
  assert.equal((await call(env, { action: "reset", license_key: KEY })).status, 401);
  assert.equal((await call(env, { action: "reset", license_key: KEY }, { Authorization: "Bearer wrong" })).status, 401);
  assert.equal((await call(env, { action: "reset", license_key: KEY }, { Authorization: "Bearer admintoken" })).success, true);
  assert.equal((await act(env, { device_id: DEV_B })).success, true);
});
test("reset is refused when ADMIN_TOKEN is not configured", async () => {
  const env = env0(); delete env.ADMIN_TOKEN;
  assert.equal((await call(env, { action: "reset", license_key: KEY }, { Authorization: "Bearer undefined" })).status, 401);
});
test("term licence counts from first activation and expires", async () => {
  const env = env0(); env.DAYS = "90";
  const r = await act(env); assert.ok(r.expires_at > Date.now() + 89 * DAY && r.expires_at < Date.now() + 91 * DAY);
  const k = [...env.LICENSES.m.keys()].find(x => x.startsWith("start:"));
  env.LICENSES.m.set(k, JSON.stringify({ at: Date.now() - 100 * DAY, days: 90 }));
  assert.equal((await act(env, { action: "verify" })).code, "expired");
});
test("deactivate and reactivate does not restart the term", async () => {
  const env = env0(); env.DAYS = "90"; const a = await act(env);
  await act(env, { action: "deactivate" }); const b = await act(env); assert.equal(a.expires_at, b.expires_at);
});
test("PAYHIP_PRODUCTS gives per-product durations", async () => {
  const env = env0(); delete env.PAYHIP_SECRET;
  env.PAYHIP_PRODUCTS = JSON.stringify([{ secret: "sec1", edition: "kricker", days: 365 }]);
  const r = await act(env); assert.ok(r.expires_at > Date.now() + 364 * DAY);
});
test("LEGACY_BEFORE makes earlier purchases permanent", async () => {
  const env = env0(); env.DAYS = "90"; env.LEGACY_BEFORE = "2026-12-01T00:00:00Z";
  payhip.keys[KEY].date = "2026-06-01T00:00:00Z"; assert.equal((await act(env)).expires_at, 0);
});
test("OWN_KEYS are permanent without asking Payhip", async () => {
  payhip.mode = "down"; const env = env0(); env.OWN_KEYS = "OWNER-KEY-0001:kricker";
  assert.equal((await act(env, { license_key: "owner-key-0001" })).success, true);
});
test("bad device id and bad JSON are rejected", async () => {
  assert.equal((await act(env0(), { device_id: "short" })).code, "bad_request");
  const r = await worker.fetch(new Request("https://w.test/", { method: "POST", body: "not json" }), env0());
  assert.equal(r.status, 400);
  assert.equal((await worker.fetch(new Request("https://w.test/", { method: "PUT" }), env0())).status, 405);
});
test("demo starts once per machine and expires", async () => {
  const env = env0(); env.DEMO_DAYS = "7";
  const a = await call(env, { action: "demo", device_id: DEV_A }); assert.equal(a.success, true);
  const b = await call(env, { action: "demo", device_id: DEV_A }); assert.equal(a.started_at, b.started_at);
  env.LICENSES.m.set("demo:" + DEV_A, JSON.stringify({ start: Date.now() - 8 * DAY }));
  const c = await call(env, { action: "demo", device_id: DEV_A }); assert.equal(c.success, false); assert.equal(c.code, "expired");
});

import crypto from "node:crypto";
import { replyText } from "./kricker-license.js";
test("replies and latest.json are Ed25519-signed when SIGNING_KEY is set", async () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  const env = { ...env0(), SIGNING_KEY: privateKey.export({ type: "pkcs8", format: "der" }).toString("base64") };
  const r = await act(env, { nonce: "n123" });
  assert.equal(r.nonce, "n123"); assert.ok(r.sig && r.ts);
  assert.ok(crypto.verify(null, Buffer.from(replyText("n123", DEV_A, "activate", r, r.ts)), publicKey, Buffer.from(r.sig, "hex")));
  r.success = false; // tampering invalidates the signature
  assert.ok(!crypto.verify(null, Buffer.from(replyText("n123", DEV_A, "activate", r, r.ts)), publicKey, Buffer.from(r.sig, "hex")));
  env.LICENSES.m.set("rel:latest.json", JSON.stringify({ version: "9.9.9", "windows-x64": { url: "https://x/y.exe", sha256: "ab" } }));
  const m = await (await worker.fetch(new Request("https://w.test/latest.json"), env)).json();
  assert.ok(crypto.verify(null, Buffer.from("u1|9.9.9|windows-x64|ab|https://x/y.exe"), publicKey, Buffer.from(m["windows-x64"].sig, "hex")));
});
