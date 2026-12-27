#include "../Source/Ed25519.h"
#include <cstdio>
// RFC 8032 test vectors 1 and 2, plus tamper checks and SHA-512("abc").
int main() {
 using namespace kricker::ed; int fails = 0;
 auto hex = [](const std::string& s) { std::string o; char b[3]; for (unsigned char c : s) { std::snprintf(b, 3, "%02x", c); o += b; } return o; };
 if (hex(sha512((const uint8_t*) "abc", 3)).substr(0, 32) != "ddaf35a193617abacc417349ae204131") { std::puts("sha512 FAIL"); ++fails; }
 struct V { const char* pub; const char* msg; size_t n; const char* sig; } v[] = {
  {"d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a", "", 0, "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b"},
  {"3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c", "\x72", 1, "92a009a9f0d4cab8720e820b5f642540a2b27b5416503f8fb3762223ebdb69da085ac1e43e15996e458f3613d0f11d8c387b2eaeb4302aeeb00d291612bb0c00"}};
 for (auto& t : v) {
  uint8_t pub[32], sig[64]; fromHex(t.pub, pub, 32); fromHex(t.sig, sig, 64);
  if (!verify(sig, (const uint8_t*) t.msg, t.n, pub)) { std::puts("valid signature rejected"); ++fails; }
  std::string m(t.msg, t.n); m += "x"; if (verify(sig, (const uint8_t*) m.data(), m.size(), pub)) { std::puts("tampered message accepted"); ++fails; }
  sig[5] ^= 1; if (verify(sig, (const uint8_t*) t.msg, t.n, pub)) { std::puts("tampered signature accepted"); ++fails; }
 }
 std::puts(fails ? "Ed25519 FAIL" : "Ed25519 OK"); return fails;
}
