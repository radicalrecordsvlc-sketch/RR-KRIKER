#pragma once
#include <JuceHeader.h>
#include "Utf8.h"
#include <atomic>
#include "Ed25519.h"
// RADICAL KRICKER licensing client. Talks to the Cloudflare Worker in /worker (see worker/README.md).
// - KRICKER_LICENSE_URL empty (default)  -> licensing is disabled, the plugin is fully open ("Open").
// - Network errors NEVER revoke a paid licence: 14 days of offline grace.
// - All HTTP happens on a private background thread, never on the audio thread.
#ifndef KRICKER_LICENSE_URL
#define KRICKER_LICENSE_URL ""
#endif
#ifndef KRICKER_BUY_URL
#define KRICKER_BUY_URL ""
#endif
#if JUCE_MAC
#define KRICKER_PLATFORM "macos"
#else
#define KRICKER_PLATFORM "windows"
#endif
// Ed25519 public key (hex) of the licence Worker. Replies must be signed by it, otherwise they are ignored.
#ifndef KRICKER_PUBKEY
#define KRICKER_PUBKEY ""
#endif
#ifndef KRICKER_DEMO_DAYS
#define KRICKER_DEMO_DAYS 7
#endif
namespace kricker {
enum class LicenseState : int { Open, Licensed, Grace, Demo, DemoExpired, NeedsOnline, Revoked, TermEnded, Welcome };
inline bool blocksAudio(LicenseState s) { return s == LicenseState::Welcome || s == LicenseState::DemoExpired || s == LicenseState::NeedsOnline || s == LicenseState::Revoked || s == LicenseState::TermEnded; }

class LicenseManager final : private juce::Thread {
public:
 static constexpr int64_t day = 86400000, graceMs = 14 * day, recheckMs = 6 * 3600000;
 LicenseManager() : juce::Thread("Kricker license") {
  enabled = juce::String(KRICKER_LICENSE_URL).startsWith("https://");
  if (!enabled) return;
  device = sha256("kricker:v1:" + juce::SystemStats::getUniqueDeviceID());
  load();
  startThread(juce::Thread::Priority::low);
 }
 ~LicenseManager() override { if (enabled) { signalThreadShouldExit(); wake.signal(); stopThread(6000); } }

 bool isEnabled() const { return enabled; }
 bool allowsAudio() const { return !blocksAudio((LicenseState) state.load(std::memory_order_relaxed)); }
 LicenseState getState() const { return (LicenseState) state.load(); }

 // Called from the message thread (UI). Both return immediately; the result shows up in info().
 void requestActivate(const juce::String& key) { if (!enabled) return; { const juce::ScopedLock l(lock); pendingKey = key.trim().toUpperCase(); pendingAction = 1; message = KRICKER_U8("Activando…"); } busy = true; wake.signal(); }
 void requestStartDemo() { if (!enabled) return; { const juce::ScopedLock l(lock); pendingAction = 3; message = KRICKER_U8("Iniciando demo…"); } busy = true; wake.signal(); }
 void requestDeactivate() { if (!enabled) return; { const juce::ScopedLock l(lock); pendingAction = 2; message = KRICKER_U8("Desactivando…"); } busy = true; wake.signal(); }
 static void openBuyPage() { const juce::String url(KRICKER_BUY_URL); if (url.startsWith("https://")) juce::URL(url).launchInDefaultBrowser(); }

 juce::var info() const {
  auto* o = new juce::DynamicObject();
  const juce::ScopedLock l(lock);
  o->setProperty("enabled", enabled); o->setProperty("state", stateName((LicenseState) state.load()));
  o->setProperty("blocked", !allowsAudio()); o->setProperty("busy", busy.load());
  o->setProperty("edition", edition); o->setProperty("message", message);
  o->setProperty("expiresAt", (juce::int64) expiresAt); o->setProperty("demoDaysLeft", demoDaysLeft()); o->setProperty("demoHoursLeft", demoHoursLeft());
  o->setProperty("canBuy", juce::String(KRICKER_BUY_URL).startsWith("https://"));
  return juce::var(o);
 }
private:
 // ---- persistent record -------------------------------------------------------------------
 juce::File file() const { return juce::File::getSpecialLocation(juce::File::userApplicationDataDirectory).getChildFile("Radical Records/Kricker/license.json"); }
 static juce::String sha256(const juce::String& s) { const auto u = s.toUTF8(); return juce::SHA256(u.getAddress(), u.sizeInBytes() - 1).toHexString(); }
 // Obfuscation bound to this machine: copying license.json to another PC is useless.
 juce::String scramble(const juce::String& text) const {
  juce::MemoryBlock b(text.toRawUTF8(), text.getNumBytesAsUTF8()); const auto pad = sha256("pad:" + device);
  for (size_t i = 0; i < b.getSize(); ++i) b[i] = (char) (b[i] ^ (char) pad[(int) (i % (size_t) pad.length())]);
  return juce::Base64::toBase64(b.getData(), b.getSize());
 }
 juce::String unscramble(const juce::String& text) const {
  juce::MemoryOutputStream out; if (!juce::Base64::convertFromBase64(out, text)) return {};
  juce::MemoryBlock b(out.getData(), out.getDataSize()); const auto pad = sha256("pad:" + device);
  for (size_t i = 0; i < b.getSize(); ++i) b[i] = (char) (b[i] ^ (char) pad[(int) (i % (size_t) pad.length())]);
  return juce::String::fromUTF8((const char*) b.getData(), (int) b.getSize());
 }
 juce::String signature(const juce::String& payload) const { return sha256("sig:" + device + ":" + payload); }
 static juce::int64 asInt(const juce::var& v) { return (juce::int64) (double) v; }

 void load() {
  const juce::ScopedLock l(lock);
  const auto root = juce::JSON::parse(file());
  if (auto* o = root.getDynamicObject()) {
   const juce::String payload = o->getProperty("key_hash").toString() + "|" + o->getProperty("demo_start").toString() + "|" + o->getProperty("verified_at").toString() + "|" + o->getProperty("expires_at").toString() + "|" + o->getProperty("flag").toString();
   if (o->getProperty("device").toString() == device && o->getProperty("sig").toString() == signature(payload)) {
    keyEnc = o->getProperty("key_enc").toString(); keyHash = o->getProperty("key_hash").toString(); edition = o->getProperty("edition").toString();
    demoStart = asInt(o->getProperty("demo_start")); verifiedAt = asInt(o->getProperty("verified_at")); expiresAt = asInt(o->getProperty("expires_at"));
    lastSeen = asInt(o->getProperty("last_seen")); flag = o->getProperty("flag").toString();
   }
  }
  const auto now = juce::Time::currentTimeMillis();
  // First run: no demo clock yet. The user chooses (demo / key / buy) in the welcome panel.
  if (lastSeen > now + day) { clockTampered = true; }         // clock moved back more than a day
  lastSeen = std::max(lastSeen, now);
  state = (int) computeState(now);
  save();
 }
 void save() {  // atomic: write a temp file and swap it in
  const juce::ScopedLock l(lock);
  juce::DynamicObject::Ptr o = new juce::DynamicObject();
  o->setProperty("device", device); o->setProperty("key_hash", keyHash); o->setProperty("key_enc", keyEnc); o->setProperty("edition", edition);
  o->setProperty("demo_start", (juce::int64) demoStart); o->setProperty("verified_at", (juce::int64) verifiedAt); o->setProperty("expires_at", (juce::int64) expiresAt);
  o->setProperty("last_seen", (juce::int64) lastSeen); o->setProperty("flag", flag);
  const juce::String payload = keyHash + "|" + juce::String((juce::int64) demoStart) + "|" + juce::String((juce::int64) verifiedAt) + "|" + juce::String((juce::int64) expiresAt) + "|" + flag;
  o->setProperty("sig", signature(payload));
  const auto f = file(); f.getParentDirectory().createDirectory();
  juce::TemporaryFile tmp(f); if (tmp.getFile().replaceWithText(juce::JSON::toString(juce::var(o.get()))))tmp.overwriteTargetFileWithTemporary();
 }
 LicenseState computeState(juce::int64 now) const {
  if (keyHash.isNotEmpty()) {
   if (flag == "revoked") return LicenseState::Revoked;
   if (flag == "term_ended" || (expiresAt > 0 && now > expiresAt)) return LicenseState::TermEnded;
   const auto age = now - verifiedAt;
   if (age <= recheckMs * 2) return LicenseState::Licensed;
   if (age <= graceMs) return LicenseState::Grace;
   return LicenseState::NeedsOnline;
  }
  if (demoStart == 0) return LicenseState::Welcome;
  if (clockTampered || now > demoStart + (juce::int64) KRICKER_DEMO_DAYS * day) return LicenseState::DemoExpired;
  return LicenseState::Demo;
 }
 int demoDaysLeft() const {
  if (keyHash.isNotEmpty() || demoStart == 0) return 0;
  const auto left = demoStart + (juce::int64) KRICKER_DEMO_DAYS * day - juce::Time::currentTimeMillis();
  return left <= 0 ? 0 : (int) ((left + day - 1) / day);
 }
 int demoHoursLeft() const {  // for the "6D 11H" counter: rounding up to whole days showed 7 D for the whole first day
  if (keyHash.isNotEmpty() || demoStart == 0) return 0;
  const juce::int64 hour = 3600000, left = demoStart + (juce::int64) KRICKER_DEMO_DAYS * day - juce::Time::currentTimeMillis();
  return left <= 0 ? 0 : (int) ((left + hour - 1) / hour);
 }
 static const char* stateName(LicenseState s) {
  switch (s) { case LicenseState::Open: return "open"; case LicenseState::Licensed: return "licensed"; case LicenseState::Grace: return "grace";
   case LicenseState::Demo: return "demo"; case LicenseState::DemoExpired: return "demo_expired"; case LicenseState::NeedsOnline: return "needs_online";
   case LicenseState::Welcome: return "welcome"; case LicenseState::Revoked: return "revoked"; case LicenseState::TermEnded: return "term_ended"; }
  return "open";
 }

 // ---- network (background thread only) ----------------------------------------------------
 struct Reply { bool network = false; int status = 0; bool untrusted = false; juce::var body; };
 Reply post(const juce::var& payload) const {
  Reply r; int status = 0;
  auto url = juce::URL(KRICKER_LICENSE_URL).withPOSTData(juce::JSON::toString(payload, true));
  auto options = juce::URL::InputStreamOptions(juce::URL::ParameterHandling::inPostData)
   .withExtraHeaders("Content-Type: application/json\r\nUser-Agent: Kricker-License/1.0\r\n").withConnectionTimeoutMs(8000)
   .withNumRedirectsToFollow(2).withStatusCode(&status).withHttpRequestCmd("POST");
  if (auto stream = url.createInputStream(options)) { r.network = true; r.status = status; r.body = juce::JSON::parse(stream->readEntireStreamAsString()); }
  if (r.network && juce::String(KRICKER_PUBKEY).isNotEmpty() && !replyIsAuthentic(payload, r.body)) { r.network = false; r.untrusted = true; r.body = juce::var(); }
  return r;
 }
 static juce::String numText(const juce::var& v) { return v.isVoid() ? juce::String() : juce::String((juce::int64) (double) v); }
 // The Worker signs "v1|nonce|device|action|success|code|edition|expires_at|started_at|ts" (see worker/kricker-license.js).
 bool replyIsAuthentic(const juce::var& request, const juce::var& b) const {
  uint8_t pub[32], sig[64];
  if (!kricker::ed::fromHex(KRICKER_PUBKEY, pub, 32) || !b.isObject()) return false;
  if (!kricker::ed::fromHex(b.getProperty("sig", {}).toString().toStdString(), sig, 64)) return false;
  const auto nonce = request.getProperty("nonce", {}).toString();
  if (b.getProperty("nonce", {}).toString() != nonce) return false;                       // a recorded reply cannot be replayed
  const auto ts = (juce::int64) (double) b.getProperty("ts", 0);
  if (std::llabs(ts - juce::Time::currentTimeMillis()) > day) return false;
  const juce::String text = "v1|" + nonce + "|" + request.getProperty("device_id", {}).toString() + "|" + request.getProperty("action", {}).toString() + "|"
   + (b.getProperty("success", false) == juce::var(true) ? "1" : "0") + "|" + b.getProperty("code", {}).toString() + "|" + b.getProperty("edition", {}).toString() + "|"
   + numText(b.getProperty("expires_at", {})) + "|" + numText(b.getProperty("started_at", {})) + "|" + juce::String(ts);
  const auto utf8 = text.toStdString();
  return kricker::ed::verify(sig, (const uint8_t*) utf8.data(), utf8.size(), pub);
 }
 juce::var makePayload(const char* action, const juce::String& key) const {
  auto* o = new juce::DynamicObject(); o->setProperty("action", action); o->setProperty("device_id", device); o->setProperty("platform", KRICKER_PLATFORM); o->setProperty("app_edition", "kricker");
  o->setProperty("nonce", juce::String::toHexString(juce::Random::getSystemRandom().nextInt64()) + juce::String::toHexString(juce::Random::getSystemRandom().nextInt64()));
  if (key.isNotEmpty()) o->setProperty("license_key", key); return juce::var(o);
 }
 static juce::String friendly(const juce::String& code, const juce::String& fallback) {
  if (code == "in_use") return KRICKER_U8("Esta licencia ya está activada en otro equipo. Desactívala allí o escribe a soporte.");
  if (code == "invalid") return KRICKER_U8("Clave no válida o reembolsada.");
  if (code == "wrong_edition") return KRICKER_U8("Esta clave es de otra edición.");
  if (code == "expired") return "La licencia ha caducado.";
  if (code == "unavailable") return KRICKER_U8("El servicio de licencias no responde. Inténtalo más tarde.");
  return fallback.isNotEmpty() ? fallback : KRICKER_U8("No se pudo completar la operación.");
 }
 void applyResult(const Reply& r, const juce::String& key, bool interactive) {
  const juce::String code = r.body.getProperty("code", {}).toString();
  const bool ok = (bool) r.body.getProperty("success", false);
  const auto now = juce::Time::currentTimeMillis();
  const juce::ScopedLock l(lock);
  if (!r.network || r.status >= 500 || code == "unavailable" || (!ok && code.isEmpty())) {  // never punish a paying customer for a network/service problem
   if (interactive) message = r.network ? friendly("unavailable", {}) : r.untrusted ? "Respuesta del servidor no verificada. Revisa la hora de tu equipo y tu red." : KRICKER_U8("Sin conexión. Comprueba tu red e inténtalo de nuevo.");
   return;
  }
  if (ok) {
   if (key.isNotEmpty()) { keyEnc = scramble(key); keyHash = sha256(key); }
   edition = r.body.getProperty("edition", "kricker").toString(); verifiedAt = now; expiresAt = asInt(r.body.getProperty("expires_at", 0)); flag = {};
   state = (int) computeState(now); message = interactive ? KRICKER_U8("Licencia activada. ¡Gracias!") : message; save(); return;
  }
  if (interactive) { message = friendly(code, r.body.getProperty("error", {}).toString()); return; }
  // Background verification: persist the verdict, it takes effect on the next load (never mid-session).
  if (code == "expired") flag = "term_ended"; else if (code == "in_use" || code == "invalid" || code == "wrong_edition") flag = "revoked";
  message = friendly(code, {}) + KRICKER_U8(" Se aplicará al reiniciar el plugin."); save();
 }
 void run() override {
  juce::int64 nextCheck = 0;
  while (!threadShouldExit()) {
   int action = 0; juce::String key;
   { const juce::ScopedLock l(lock); action = pendingAction; key = pendingKey; pendingAction = 0; }
   const auto now = juce::Time::currentTimeMillis();
   if (action == 1) { applyResult(post(makePayload("activate", key)), key, true); busy = false; }
   else if (action == 3) {  // start the 7-day demo now; the server may remember an earlier start (reinstall)
    { const juce::ScopedLock l(lock); if (demoStart == 0) demoStart = now; message = {}; }
    const auto r = post(makePayload("demo", {})); const juce::ScopedLock l(lock);
    if (r.network && r.body.hasProperty("started_at")) { const auto st = asInt(r.body.getProperty("started_at", 0)); if (st > 0 && st < demoStart) demoStart = st; if (!(bool) r.body.getProperty("success", false) && r.body.getProperty("code", {}).toString() == "expired") demoStart = std::min(demoStart, now - (juce::int64) KRICKER_DEMO_DAYS * day - 1); }
    state = (int) computeState(now); save(); busy = false;
   }
   else if (action == 2) {
    juce::String stored; { const juce::ScopedLock l(lock); stored = unscramble(keyEnc); }
    const auto r = post(makePayload("deactivate", stored));
    if (r.network && (bool) r.body.getProperty("success", false)) {
     const juce::ScopedLock l(lock); keyEnc = {}; keyHash = {}; edition = {}; verifiedAt = 0; expiresAt = 0; flag = {}; message = "Licencia desactivada en este equipo.";
     state = (int) computeState(now); save();
    } else { const juce::ScopedLock l(lock); message = friendly(r.body.getProperty("code", {}).toString(), KRICKER_U8("No se pudo desactivar. Comprueba la conexión.")); }
    busy = false;
   } else if (now >= nextCheck) {
    nextCheck = now + recheckMs; juce::String stored; { const juce::ScopedLock l(lock); stored = unscramble(keyEnc); }
    if (stored.isNotEmpty()) applyResult(post(makePayload("verify", stored)), {}, false);
    else if ([this] { const juce::ScopedLock l(lock); return demoStart != 0; }()) {  // demo: adopt the earliest start the server remembers (blocks reinstall tricks)
     const auto r = post(makePayload("demo", {})); const juce::ScopedLock l(lock);
     if (r.network && r.body.hasProperty("started_at")) { const auto s = asInt(r.body.getProperty("started_at", 0)); if (s > 0 && s < demoStart) demoStart = s; if (!(bool) r.body.getProperty("success", false) && r.body.getProperty("code", {}).toString() == "expired") demoStart = std::min(demoStart, now - (juce::int64) KRICKER_DEMO_DAYS * day - 1); state = (int) computeState(now); save(); }
    }
   }
   wake.wait(30000);
  }
 }
 bool enabled = false, clockTampered = false;
 std::atomic<int> state{(int) LicenseState::Open};
 std::atomic<bool> busy{false};
 juce::WaitableEvent wake;
 mutable juce::CriticalSection lock;
 juce::String device, keyEnc, keyHash, edition, message, flag, pendingKey;
 juce::int64 demoStart = 0, verifiedAt = 0, expiresAt = 0, lastSeen = 0;
 int pendingAction = 0;
};
}
