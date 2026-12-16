#!/usr/bin/env bash
set -euo pipefail

mod="$(cd "${1:?usage: sync-types.sh <huecord-dir>}" && pwd)"
out="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/packages/types"

case "$(uname -s)" in
    MINGW* | MSYS* | CYGWIN*)
        mkdir -p /c/tmp
        export TMP='C:\tmp' TEMP='C:\tmp' TMPDIR='C:\tmp'
        ;;
esac

(cd "$mod/bundle" && deno run types)

rm -rf "$out"
mkdir -p "$out"
cp -r "$mod/bundle/dist/types/." "$out/"
cp "$mod/LICENSE" "$out/LICENSE"
echo "Synced $(node -p "const p = require(process.argv[1]); p.name + '@' + p.version" "$out/package.json") from $(git -C "$mod" rev-parse --short HEAD)"
