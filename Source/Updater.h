#pragma once
#include <JuceHeader.h>
#include "Utf8.h"
#include <atomic>
#include "Ed25519.h"
// RADICAL KRICKER auto-update client.
// - KRICKER_UPDATE_URL (https latest.json) and KRICKER_PUBKEY must both be set, otherwise the updater is off.
// - latest.json is signed per platform (Ed25519, see worker/kricker-license.js): unsigned or altered manifests are ignored.
// - The installer is downloaded to a temp folder, its SHA-256 must equal the signed value, then it is launched.
//   Windows: the Setup.exe runs elevated (UAC) with --silent --wait and replaces the VST3 as soon as the DAW releases it.
//   macOS: the .pkg is installed through the system installer after the usual administrator prompt.
// - All network and process work happens on a private background thread, never on the audio or message thread.
#ifndef KRICKER_UPDATE_URL
#define KRICKER_UPDATE_URL ""
#endif
#ifndef KRICKER_PUBKEY
#define KRICKER_PUBKEY ""
#endif
#ifndef KRICKER_VERSION
#define KRICKER_VERSION "0.0.0"
#endif
namespace kricker {
class Updater final : private juce::Thread {
public:
 static constexpr int64_t checkEveryMs = 12 * 3600000LL;
 Updater() : juce::Thread("Kricker updater") {
  enabled = juce::String(KRICKER_UPDATE_URL).startsWith("https://") && juce::String(KRICKER_PUBKEY).isNotEmpty();
  if (enabled) startThread(juce::Thread::Priority::low);
 }
 ~Updater() override { if (enabled) { signalThreadShouldExit(); wake.signal(); stopThread(4000); } }
 bool isEnabled() const { return enabled; }
 void requestCheck() { if (enabled) { checkNow = true; wake.signal(); } }
 // Also from "error": a cancelled UAC/password prompt or a failed download can be retried without restarting the DAW.
 void requestInstall() { if (enabled && (state.load() == 1 || state.load() == 5)) { installNow = true; wake.signal(); } }
 // Updates are mandatory: while a newer signed version is on offer (and until it is installed) the plugin is not usable.
 // Only after a failed download/install can the user carry on for this session, so a broken network never locks them out.
 bool blocksUse() const { if (!enabled || skipped.load()) return false; const int s = state.load(); return s == 1 || s == 2 || s == 3 || (s == 5 && hasOffer.load()); }
 void skipForSession() { if (state.load() == 5) skipped = true; }
 juce::var info() const {
  auto* o = new juce::DynamicObject(); const juce::ScopedLock l(lock);
  static const char* names[] = { "idle", "available", "downloading", "installing", "done", "error" };
  o->setProperty("enabled", enabled); o->setProperty("state", names[state.load()]); o->setProperty("current", KRICKER_VERSION);
  o->setProperty("latest", latest); o->setProperty("message", message);
  o->setProperty("mandatory", blocksUse()); o->setProperty("canSkip", state.load() == 5 && hasOffer.load() && !skipped.load());
  return juce::var(o);
 }
 // "0.1.10" > "0.1.9": numeric, component by component.
 static bool isNewer(const juce::String& a, const juce::String& b) {
  auto sa = juce::StringArray::fromTokens(a, ".", ""), sb = juce::StringArray::fromTokens(b, ".", "");
  for (int i = 0; i < std::max(sa.size(), sb.size()); ++i) { const int x = i < sa.size() ? sa[i].getIntValue() : 0, y = i < sb.size() ? sb[i].getIntValue() : 0; if (x != y) return x > y; }
  return false;
 }
private:
 struct Offer { juce::String version, url, sha; };
 static const char* platformKey() {
#if JUCE_MAC
  return "macos";
#else
  return "windows-x64";
#endif
 }
 static juce::String originOf(const juce::String& u) { return u.upToFirstOccurrenceOf("/", true, false).isEmpty() ? u : u.fromFirstOccurrenceOf("://", false, false).upToFirstOccurrenceOf("/", false, false); }
 bool fetchOffer(Offer& out) {
  int status = 0;
  auto options = juce::URL::InputStreamOptions(juce::URL::ParameterHandling::inAddress).withConnectionTimeoutMs(8000).withNumRedirectsToFollow(2).withStatusCode(&status)
   .withExtraHeaders("User-Agent: Kricker-Updater/1.0\r\nCache-Control: no-cache\r\n");
  auto stream = juce::URL(KRICKER_UPDATE_URL).createInputStream(options);
  if (!stream || status != 200) return false;
  const auto root = juce::JSON::parse(stream->readEntireStreamAsString());
  const auto version = root.getProperty("version", {}).toString(); const auto entry = root.getProperty(platformKey(), {});
  const auto url = entry.getProperty("url", {}).toString(), sha = entry.getProperty("sha256", {}).toString().toLowerCase(), sig = entry.getProperty("sig", {}).toString();
  if (version.isEmpty() || !url.startsWith("https://") || sha.length() != 64 || originOf(url) != originOf(KRICKER_UPDATE_URL)) return false;
  uint8_t pub[32], s[64]; if (!kricker::ed::fromHex(KRICKER_PUBKEY, pub, 32) || !kricker::ed::fromHex(sig.toStdString(), s, 64)) return false;
  const auto text = ("u1|" + version + "|" + platformKey() + "|" + sha + "|" + url).toStdString();
  if (!kricker::ed::verify(s, (const uint8_t*) text.data(), text.size(), pub)) return false;   // forged or altered manifest
  out = { version, url, sha }; return true;
 }
 void setState(int s, const juce::String& msg) { const juce::ScopedLock l(lock); state = s; message = msg; }
 void install(const Offer& offer) {
  setState(2, "Descargando " + offer.version + KRICKER_U8("…"));
  const auto dir = juce::File::getSpecialLocation(juce::File::tempDirectory).getChildFile("kricker-update-" + juce::String::toHexString(juce::Random::getSystemRandom().nextInt64()));
  dir.createDirectory();
#if JUCE_MAC
  const auto file = dir.getChildFile("RADICAL-KRICKER-Setup-macos.pkg");
#else
  const auto file = dir.getChildFile("RADICAL-KRICKER-Setup-windows-x64.exe");
#endif
  int status = 0;
  auto options = juce::URL::InputStreamOptions(juce::URL::ParameterHandling::inAddress).withConnectionTimeoutMs(15000).withNumRedirectsToFollow(2).withStatusCode(&status);
  auto stream = juce::URL(offer.url).createInputStream(options);
  bool ok = false;
  if (stream && status == 200) {
   juce::FileOutputStream out(file); out.setPosition(0); out.truncate();
   if (out.openedOk()) { char buf[65536]; while (!threadShouldExit()) { const int n = stream->read(buf, sizeof buf); if (n <= 0) { ok = stream->isExhausted(); break; } out.write(buf, (size_t) n); } out.flush(); }
  }
  const bool good = ok && juce::SHA256(file).toHexString().toLowerCase() == offer.sha;   // must equal the SIGNED hash
  if (!good) { file.deleteFile(); dir.deleteRecursively(); setState(5, KRICKER_U8("La descarga no es válida. Se reintentará más tarde.")); return; }
  setState(3, "Instalando " + offer.version + KRICKER_U8("…"));
#if JUCE_MAC
  juce::ChildProcess p; const juce::String script = "do shell script \"/usr/sbin/installer -pkg '" + file.getFullPathName() + "' -target /\" with administrator privileges";
  if (p.start(juce::StringArray("/usr/bin/osascript", "-e", script)) && p.waitForProcessToFinish(15 * 60 * 1000) && p.getExitCode() == 0)
   setState(4, "Actualizado a " + offer.version + ". Reinicia el DAW para usarla.");
  else setState(5, KRICKER_U8("No se pudo instalar la actualización (¿has cancelado la contraseña?)."));
  dir.deleteRecursively();
#else
  // UAC prompt now; the installer waits until the DAW releases the plugin file, then swaps it in.
  if (file.startAsProcess("--silent --wait")) setState(4, KRICKER_U8("Actualización ") + offer.version + KRICKER_U8(" lista: se aplicará al cerrar el DAW."));
  else setState(5, KRICKER_U8("No se pudo iniciar el instalador (¿has cancelado el aviso de administrador?)."));
#endif
 }
 void run() override {
  wake.wait(20000);   // let the DAW finish loading first
  juce::int64 next = 0; Offer offer;
  while (!threadShouldExit()) {
   const auto now = juce::Time::currentTimeMillis();
   if (installNow.exchange(false)) { if ((state.load() == 1 || state.load() == 5) && offer.version.isNotEmpty()) install(offer); }
   else if ((state.load() <= 1 || state.load() == 5) && (checkNow.exchange(false) || now >= next)) {
    next = now + checkEveryMs; Offer o;
    if (fetchOffer(o) && isNewer(o.version, KRICKER_VERSION)) { offer = o; hasOffer = true; { const juce::ScopedLock l(lock); latest = o.version; } setState(1, {}); }
    else if (state.load() == 5 && offer.version.isEmpty()) setState(0, {});
   }
   wake.wait(60000);
  }
 }
 bool enabled = false; std::atomic<int> state{0}; std::atomic<bool> checkNow{false}, installNow{false}, hasOffer{false}, skipped{false};
 juce::WaitableEvent wake; mutable juce::CriticalSection lock; juce::String latest, message;
};
}
