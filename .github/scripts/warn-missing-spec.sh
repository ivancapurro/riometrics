#!/usr/bin/env bash
# Reads the changed file paths of a PR on stdin, one per line.
# Prints a GitHub warning when web/ or server/ behavior changes and specs/ does not.
# Tests, dependencies and tool configs do not count. Always exits 0 on a finding.
set -euo pipefail

readonly SPEC_PATTERN='^specs/'
readonly PACKAGE_PATTERN='^(web|server)/'
readonly IGNORED_PATTERN='(\.test\.[cm]?[jt]sx?|/package(-lock)?\.json|/(biome|tsconfig)\.json|/vitest[^/]*\.config\.ts|/\.gitignore)$|/(test|fixtures)/'

count_matches() {
  grep -cE "$1" || true
}

changed="$(cat)"
specs="$(count_matches "$SPEC_PATTERN" <<<"$changed")"
sources="$({ grep -E "$PACKAGE_PATTERN" <<<"$changed" || true; } | { grep -vE "$IGNORED_PATTERN" || true; } | count_matches .)"

if [[ "$sources" -gt 0 && "$specs" -eq 0 ]]; then
  echo "::warning title=Specs sin actualizar::Este PR cambia ${sources} archivo(s) de web/ o server/ y ninguno de specs/. Si cambia el comportamiento, actualizá la spec, las decisiones y la tarea. Si no, ignorá este aviso."
fi
