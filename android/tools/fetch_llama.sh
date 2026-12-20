#!/usr/bin/env bash
# Fetches the llama.cpp source that the app's model engine is built from.
#
# Where from: PyPI, never GitHub. The source package of llama-cpp-python (version and
# SHA-256 pinned in llama_pin.txt next to this script) carries the whole llama.cpp
# source in vendor/llama.cpp. This script:
#   1. asks PyPI (pypi.org/pypi/<package>/<version>/json) where the source package is;
#      it must be on files.pythonhosted.org and PyPI must name the same SHA-256 as the pin
#   2. downloads it (size-capped) and checks its SHA-256 against the pin
#   3. unpacks ONLY vendor/llama.cpp (without its docs, test models and web pages) into
#      android/app/src/main/cpp/llama.cpp, which git ignores
#   4. writes a marker file there; the next run sees it and does nothing
#
# Use:   bash android/tools/fetch_llama.sh [destination folder]
# Env:   LLAMA_SDIST        an already downloaded copy of the source package (still checked)
#        LLAMA_SDIST_CACHE  a folder that keeps the downloaded package for the next run (CI
#                           caches it); a kept copy is checked against the pin like a new one
# Needs: bash, curl, tar, python3, sha256sum (or shasum)
# Exit 0: the source is there. Anything else: it is not, with the reason in plain words.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
dest="${1:-$here/../app/src/main/cpp/llama.cpp}"
pin_file="$here/llama_pin.txt"

say() { printf '%s\n' "fetch_llama: $*"; }
fail() { printf '%s\n' "fetch_llama: PROBLEM: $*" >&2; exit 1; }

pin_value() { sed -n "s/^$1=//p" "$pin_file" | head -n 1 | tr -d '[:space:]'; }
[ -f "$pin_file" ] || fail "the pin file $pin_file is missing"
package="$(pin_value package)"
version="$(pin_value version)"
want_sha="$(pin_value sha256)"
[[ "$package" =~ ^[a-z0-9._-]+$ ]] || fail "llama_pin.txt: package is missing or odd"
[[ "$version" =~ ^[0-9][0-9a-z.]*$ ]] || fail "llama_pin.txt: version is missing or odd"
[[ "$want_sha" =~ ^[0-9a-f]{64}$ ]] || fail "llama_pin.txt: sha256 must be 64 hex characters"
# "layout": what this script leaves out when unpacking; a new one unpacks again
marker_text="$package $version sha256 $want_sha layout 2"
marker="$dest/.indi-llama-source"

if [ -f "$marker" ] && [ "$(cat "$marker")" = "$marker_text" ] && [ -f "$dest/CMakeLists.txt" ]; then
  say "llama.cpp from $package $version is already there"
  exit 0
fi

for tool in curl tar python3; do
  command -v "$tool" > /dev/null 2>&1 || fail "the tool '$tool' is needed but not installed"
done
sha_of() {
  if command -v sha256sum > /dev/null 2>&1; then sha256sum "$1" | cut -d ' ' -f 1
  else shasum -a 256 "$1" | cut -d ' ' -f 1; fi
}

parent="$(dirname "$dest")"
mkdir -p "$parent"
work="$(mktemp -d "$parent/.llama-fetch.XXXXXX")"
trap 'rm -rf "$work"' EXIT

sdist="$work/sdist.tar.gz"
kept=""
if [ -n "${LLAMA_SDIST_CACHE:-}" ]; then
  mkdir -p "$LLAMA_SDIST_CACHE"
  kept="$LLAMA_SDIST_CACHE/${package}-${version}.tar.gz"
  if [ -f "$kept" ] && [ "$(sha_of "$kept")" != "$want_sha" ]; then
    say "the kept copy in $LLAMA_SDIST_CACHE does not match the pin: downloading again"
    rm -f "$kept"
  fi
  if [ -f "$kept" ] && [ -z "${LLAMA_SDIST:-}" ]; then LLAMA_SDIST="$kept"; fi
fi
if [ -n "${LLAMA_SDIST:-}" ]; then
  [ -f "$LLAMA_SDIST" ] || fail "LLAMA_SDIST is set but $LLAMA_SDIST is not a file"
  say "using the copy at $LLAMA_SDIST"
  cp "$LLAMA_SDIST" "$sdist"
else
  say "asking PyPI where $package $version is"
  meta="$work/meta.json"
  curl -fsS --retry 3 --max-time 60 --proto '=https' --tlsv1.2 \
    -o "$meta" "https://pypi.org/pypi/$package/$version/json" \
    || fail "PyPI did not answer (no network?). Nothing was changed."
  # prints: url sha256 size   of the one source package (.tar.gz)
  if ! info="$(python3 -I - "$meta" <<'PY'
import json, sys
with open(sys.argv[1], encoding="utf-8") as f:
    data = json.load(f)
files = [u for u in data.get("urls", []) if u.get("packagetype") == "sdist" and u.get("filename", "").endswith(".tar.gz")]
if len(files) != 1:
    sys.exit("expected exactly one source package, found %d" % len(files))
u = files[0]
print(u["url"], u["digests"]["sha256"], int(u["size"]))
PY
)"; then
    fail "PyPI's answer did not name one source package"
  fi
  read -r url pypi_sha size <<<"$info"
  case "$url" in
    https://files.pythonhosted.org/*) ;;
    *) fail "PyPI named an unexpected place for the file: $url" ;;
  esac
  [ "$pypi_sha" = "$want_sha" ] || fail "PyPI names another SHA-256 ($pypi_sha) than the pin ($want_sha). Nothing was changed."
  [ "$size" -gt 0 ] && [ "$size" -lt 400000000 ] || fail "the source package has an odd size ($size bytes)"
  say "downloading $url ($((size / 1048576)) MB)"
  curl -fsS --retry 3 --max-time 900 --proto '=https' --tlsv1.2 --max-filesize 400000000 \
    -o "$sdist" "$url" || fail "the download failed. Nothing was changed."
fi

got_sha="$(sha_of "$sdist")"
[ "$got_sha" = "$want_sha" ] || fail "the downloaded file's SHA-256 is $got_sha, the pin says $want_sha. Nothing was changed."
say "SHA-256 checked: $got_sha"
if [ -n "$kept" ] && [ ! -f "$kept" ]; then cp "$sdist" "$kept.part" && mv "$kept.part" "$kept"; fi

top="${package//-/_}-$version"
inner="$top/vendor/llama.cpp"
say "unpacking $inner"
mkdir -p "$work/x"
# only the llama.cpp folder; leave out what the build never reads (docs, test models, web pages,
# the notes upstream keeps for coding assistants, which must not steer work in this repository,
# and its .git link to a folder that only exists in the package's own repository)
tar -xzf "$sdist" -C "$work/x" --no-same-owner --no-same-permissions \
  --exclude="$inner/models" --exclude="$inner/docs" --exclude="$inner/media" \
  --exclude="$inner/tools/ui" --exclude="$inner/ui" --exclude="$inner/gguf-py" \
  --exclude="$inner/benches" --exclude="$inner/conversion" --exclude="$inner/.github" \
  --exclude="$inner/skills" --exclude="$inner/.claude" --exclude="CLAUDE.md" --exclude="AGENTS.md" \
  --exclude="$inner/.git" \
  "$inner" || fail "the source package could not be unpacked"
[ -f "$work/x/$inner/CMakeLists.txt" ] && [ -f "$work/x/$inner/include/llama.h" ] \
  || fail "the source package does not hold llama.cpp where expected ($inner)"
[ -f "$work/x/$inner/LICENSE" ] || fail "llama.cpp's LICENSE file is missing from the source package"

printf '%s\n' "$marker_text" > "$work/x/$inner/.indi-llama-source"
rm -rf "$dest"
mv "$work/x/$inner" "$dest"
say "llama.cpp from $package $version is now in $dest"
