#!/usr/bin/env bash
# Reads the JSON of GET /v13/deployments/{alias} on stdin.
# Prints meta.githubCommitSha when that deployment is READY production.
# Exits non-zero otherwise. Does not call the Vercel API.
set -euo pipefail

readonly ALIAS_HOST="${1:-el alias de producción}"
readonly READY_STATE="READY"
readonly PRODUCTION_TARGET="production"
readonly COMMIT_SHA_PATTERN='^[0-9a-f]{40}$'

fail() {
  echo "el deployment que sirve ${ALIAS_HOST} no está READY, no es production o no tiene meta.githubCommitSha; no se redeploya" >&2
  exit 1
}

if ! commit_sha="$(
  jq -er \
    --arg ready_state "$READY_STATE" \
    --arg production_target "$PRODUCTION_TARGET" \
    --arg commit_sha_pattern "$COMMIT_SHA_PATTERN" \
    '
      (.meta.githubCommitSha // "") as $sha
      | if (
          .readyState == $ready_state
          and .target == $production_target
          and ($sha | test($commit_sha_pattern))
        )
        then $sha
        else empty
        end
    '
)"; then
  fail
fi

printf '%s\n' "$commit_sha"
