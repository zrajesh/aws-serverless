#!/usr/bin/env bash
# End-to-end check against the deployed API with the real table.
# usage: scripts/smoke.sh [base-url]   (TOKEN=<access token> when auth is on)
set -uo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
source "$root/infra/.state.env"
base="${1:-$API_URL}"
id="smoke-$(date +%s)"
fail=0

call() { # method path [body] -> prints "status body"
  local args=(-s -w '\n%{http_code}' -X "$1" "$base$2" -H 'Content-Type: application/json')
  [ -n "${TOKEN:-}" ] && args+=(-H "Authorization: Bearer $TOKEN")
  [ -n "${3:-}" ] && args+=(--data "$3")
  local out; out=$(curl "${args[@]}")
  echo "$(tail -n1 <<<"$out") $(sed '$d' <<<"$out")"
}
expect() { # want method path [body]
  local want=$1; shift
  local got; got=$(call "$@")
  local code=${got%% *}
  if [ "$code" = "$want" ]; then echo "ok   $code $1 $2"; else echo "FAIL $1 $2: want $want, got $got"; fail=1; fi
}

expect 201 POST /coffee "{\"coffeeid\":\"$id\",\"name\":\"Smoke Latte\",\"price\":4.5,\"available\":true}"
expect 409 POST /coffee "{\"coffeeid\":\"$id\",\"name\":\"Again\",\"price\":1,\"available\":true}"
expect 400 POST /coffee '{"coffeeid":"x","name":"No price","available":true}'
expect 400 POST /coffee 'not json'
expect 200 GET  /coffee
expect 200 GET  "/coffee?limit=1"
expect 400 GET  "/coffee?limit=500"
expect 200 GET  "/coffee/$id"
expect 404 GET  /coffee/does-not-exist
expect 200 PUT  "/coffee/$id" '{"price":5,"available":false}'
expect 400 PUT  "/coffee/$id" '{}'
expect 404 PUT  /coffee/does-not-exist '{"price":1}'
expect 200 DELETE "/coffee/$id"
expect 404 DELETE "/coffee/$id"

exit $fail
