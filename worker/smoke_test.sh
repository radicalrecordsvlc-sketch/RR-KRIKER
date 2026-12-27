#!/usr/bin/env bash
# Live check of a deployed Worker. Secrets come from the environment, never from this file.
#   WORKER_URL=https://kricker-license.<cuenta>.workers.dev LICENSE_KEY=<clave de prueba> ADMIN_TOKEN=<token> bash smoke_test.sh
set -u
: "${WORKER_URL:?falta WORKER_URL}" "${LICENSE_KEY:?falta LICENSE_KEY}" "${ADMIN_TOKEN:?falta ADMIN_TOKEN}"
A=$(printf 'a%.0s' {1..64}); B=$(printf 'b%.0s' {1..64}); ok=0; bad=0
post(){ curl -s -X POST "$WORKER_URL" -H "Content-Type: application/json" -H "User-Agent: kricker-smoke/1.0" "${@:2}" -d "$1"; }
expect(){ if grep -q "$3" <<<"$2"; then echo "PASS $1"; ok=$((ok+1)); else echo "FAIL $1 -> $2"; bad=$((bad+1)); fi; }
body(){ printf '{"action":"%s","license_key":"%s","device_id":"%s","app_edition":"kricker"}' "$1" "$LICENSE_KEY" "$2"; }
post "$(body reset x)" -H "Authorization: Bearer $ADMIN_TOKEN" >/dev/null
expect "key without device is rejected"       "$(post '{"action":"activate","license_key":"'"$LICENSE_KEY"'"}')" '"bad_request"'
expect "bogus key is invalid"                 "$(post '{"action":"activate","license_key":"ZZZZZ-00000-ZZZZZ","device_id":"'"$A"'"}')" '"invalid"'
expect "activate on machine A"                "$(post "$(body activate "$A")")" '"success":true'
expect "verify on machine A"                  "$(post "$(body verify "$A")")" '"success":true'
expect "machine B is refused (in_use)"        "$(post "$(body activate "$B")")" '"in_use"'
expect "machine B cannot deactivate A"        "$(post "$(body deactivate "$B")")" '"not_owner"'
expect "reset without token is unauthorized"  "$(post "$(body reset "$A")")" '"unauthorized"'
expect "deactivate on machine A"              "$(post "$(body deactivate "$A")")" '"success":true'
expect "machine B can now activate"           "$(post "$(body activate "$B")")" '"success":true'
expect "wrong edition is refused"             "$(post '{"action":"verify","license_key":"'"$LICENSE_KEY"'","device_id":"'"$B"'","app_edition":"plus"}')" '"wrong_edition"'
post "$(body reset x)" -H "Authorization: Bearer $ADMIN_TOKEN" >/dev/null
echo "$ok correctas, $bad fallidas"; [ "$bad" -eq 0 ]
