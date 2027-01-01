#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
revision="$(node --input-type=module -e "import {commit} from './scripts/runtime.mjs'; console.log(commit)")"
[[ $revision =~ ^[0-9a-f]{40}$ ]]
[[ -z "${ENGINE_REF:-}" || $ENGINE_REF == "$revision" ]]
work="$(mktemp -d)"
git init -q "$work/caldril"
(
  cd "$work/caldril"
  git remote add origin https://github.com/robert-odonnell/caldril-system.git
  git fetch --no-tags --depth 1 origin "$revision"
  git checkout --quiet --detach FETCH_HEAD
  git submodule update --init --depth=1 --jobs 4 -- \
    components/caldril-{compiler,contracts,shapes,vm,rdpg}
  cp components/caldril-compiler/global.json .
  dotnet workload install wasm-tools
  bash eng/build-wasm.sh --configuration Release
)
mkdir -p .cache
out="$(pwd)/.cache/wasm"
if [[ -e "$out" ]]; then
  echo "An engine already exists at $out. Move it aside to rebuild." >&2
  exit 1
fi
cp -R "$work/caldril/bin/wasm" "$out"
echo "Browser engine built from $revision in $out"
