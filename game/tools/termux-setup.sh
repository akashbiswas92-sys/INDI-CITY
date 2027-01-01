#!/data/data/com.termux/files/usr/bin/bash
# INDI CITY: the AI on your phone, set up in Termux (LOCAL-AI.md).
#
#   bash -c "$(curl -fsSL https://akashbiswas92-sys.github.io/INDI-CITY/termux-setup.sh)"
#
# 1. installs llama-server (Termux's llama-cpp package, or builds it)
# 2. downloads a chat model (you pick; Q4_K_M GGUF from Hugging Face) to ~/models/chat.gguf
# 3. downloads the game to ~/indi-city
# 4. makes the command `indi-city`: starts the AI and the game, opens Chrome
# Safe to run again: it skips what is already there (and resumes a broken download).
set -u
SITE="${INDI_SITE:-https://akashbiswas92-sys.github.io/INDI-CITY}"
# the whole game as one zip: a GitHub release download (too big to sit on the website next to the game itself)
ZIP="${INDI_ZIP:-https://github.com/akashbiswas92-sys/INDI-CITY/releases/download/offline/indi-city-offline.zip}"
HF="${INDI_HF:-https://huggingface.co}"
PREFIX="${PREFIX:-/data/data/com.termux/files/usr}"
MODELS="$HOME/models"; GAME="$HOME/indi-city"
say()  { printf '\n\033[1;36m== %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m%s\033[0m\n' "$*"; }
die()  { printf '\033[1;31m%s\033[0m\n' "$*"; exit 1; }
ask()  {   # the answer comes from the keyboard even though the script itself came through curl
  local a; printf '%s' "$1" >&2
  if [ -z "${INDI_TEST:-}" ] && [ -r /dev/tty ]; then read -r a < /dev/tty || a=""; else read -r a || a=""; fi
  printf '%s' "$a"; }

case "$PREFIX" in *com.termux*) ;; *) [ -n "${INDI_TEST:-}" ] || die "Run this inside Termux on your phone." ;; esac

# ---------------------------------------------------------------- the command `indi-city`
write_launcher() {
cat > "$PREFIX/bin/indi-city.new" <<EOF
#!$PREFIX/bin/bash
# INDI CITY on this phone: \`indi-city\` starts the AI and the game; \`indi-city update\` gets the newest game.
SITE="$SITE"; ZIP="$ZIP"; GAME="\$HOME/indi-city"; MODEL="\$HOME/models/chat.gguf"
update() {
  echo "Downloading the game..."
  curl -#fL -o "\$HOME/indi-city-offline.zip" "\$ZIP" || { echo "Download failed."; return 1; }
  unzip -o -q "\$HOME/indi-city-offline.zip" -d "\$GAME" && rm -f "\$HOME/indi-city-offline.zip" || return 1
  [ -f "\$GAME/termux-setup.sh" ] && INDI_LAUNCHER_ONLY=1 INDI_SITE="\$SITE" INDI_ZIP="\$ZIP" bash "\$GAME/termux-setup.sh"   # this command, as the new game wants it
  echo "Game ready in \$GAME"
}
case "\${1:-start}" in
  update) update; exit \$? ;;
  start) ;;
  *) echo "indi-city          start the AI and the game"; echo "indi-city update   get the newest game"; exit 0 ;;
esac
[ -s "\$MODEL" ] || { echo "No model at \$MODEL: run the setup again."; exit 1; }
[ -f "\$GAME/index.html" ] || update || exit 1
RAM=\$(awk '/MemTotal/ { printf "%d", \$2 / 1048576 + 0.5 }' /proc/meminfo)
CTX=\${INDI_CTX:-6144}; [ "\$RAM" -lt 10 ] && CTX=\${INDI_CTX:-4096}
command -v termux-wake-lock >/dev/null && termux-wake-lock
echo "Starting the AI (\$(basename "\$(readlink "\$MODEL" || echo "\$MODEL")"), context \$CTX)."
echo "Chrome opens http://127.0.0.1:8080 by itself once it's ready. Leave Termux running; Ctrl+C stops it."
( for i in \$(seq 1 300); do
    kill -0 \$\$ 2>/dev/null || exit 0   # the AI stopped
    curl -fs http://127.0.0.1:8080/health 2>/dev/null | grep -q ok && { command -v termux-open-url >/dev/null && termux-open-url http://127.0.0.1:8080/; exit 0; }
    sleep 2
  done ) &
# one slot (the game asks one thing at a time; every request starts with the same world text, read once),
# saved prompts capped at 1 GB of memory, progress reported every 512 tokens
exec llama-server -m "\$MODEL" --host 127.0.0.1 --port 8080 -c "\$CTX" -np 1 --cache-ram 1024 -b 512 -t \${INDI_THREADS:-4} --jinja --path "\$GAME"
EOF
chmod +x "$PREFIX/bin/indi-city.new" && mv -f "$PREFIX/bin/indi-city.new" "$PREFIX/bin/indi-city"   # a new file: an indi-city that is running keeps reading its own copy
}
if [ -n "${INDI_LAUNCHER_ONLY:-}" ]; then write_launcher; exit 0; fi

# ---------------------------------------------------------------- 1. packages
say "1/4  Termux packages"
pkg update -y || warn "pkg update had a problem; going on"
DEBIAN_FRONTEND=noninteractive apt-get -y -o Dpkg::Options::=--force-confnew upgrade || warn "Upgrading packages had a problem; going on"
pkg install -y curl jq unzip || die "Couldn't install curl, jq and unzip. Check the internet connection and run this again."

say "     llama-server"
if command -v llama-server >/dev/null 2>&1; then
  echo "already installed: $(command -v llama-server)"
elif pkg install -y llama-cpp && command -v llama-server >/dev/null 2>&1; then
  echo "installed from Termux's llama-cpp package"
else
  warn "No llama-cpp package: building llama.cpp from source (10-20 minutes, keep the screen on)."
  pkg install -y git cmake clang || die "Couldn't install git, cmake and clang."
  rm -rf "$HOME/llama.cpp" && git clone --depth 1 https://github.com/ggml-org/llama.cpp "$HOME/llama.cpp" || die "Couldn't download llama.cpp."
  ( cd "$HOME/llama.cpp" && cmake -B build -DLLAMA_CURL=OFF -DGGML_NATIVE=ON && cmake --build build -j 4 --target llama-server ) || die "Building llama-server failed."
  cp "$HOME/llama.cpp/build/bin/llama-server" "$PREFIX/bin/" || die "Couldn't install llama-server."
fi

# ---------------------------------------------------------------- 2. the model
say "2/4  Chat model"
RAM_GB=$(awk '/MemTotal/ { printf "%d", $2 / 1048576 + 0.5 }' /proc/meminfo 2>/dev/null || echo 8)
echo "This phone has about ${RAM_GB} GB of memory."
REPOS=("prithivMLmods/Qwen3-4B-2507-abliterated-GGUF" "mradermacher/gemma-4-E2B-it-abliterated-GGUF" "Centara/gemma-4-E4B-it-OBLITERATED-Q4_K_M-GGUF")
DEF=1; [ "$RAM_GB" -lt 11 ] && DEF=2
if [ -s "$MODELS/chat.gguf" ] && [ -z "${INDI_NEW_MODEL:-}" ]; then
  echo "Already have $(readlink "$MODELS/chat.gguf" 2>/dev/null || echo "$MODELS/chat.gguf"). (To change it: INDI_NEW_MODEL=1 and run this again.)"
else
  echo "  1) Qwen3 4B 2507 (~2.5 GB) - best overall, Hinglish roleplay      [12 GB phones]"
  echo "  2) Gemma 4 E2B  (~3.4 GB) - lightest on memory and heat           [8 GB phones]"
  echo "  3) Gemma 4 E4B  (larger)  - richer writing, tight with big scenes [12 GB only]"
  echo "  4) another Hugging Face GGUF repository"
  C=$(ask "Choose 1-4 [${DEF}]: "); C="${C:-$DEF}"
  case "$C" in 1|2|3) REPO="${REPOS[$((C - 1))]}" ;; 4) REPO=$(ask "Repository (user/name): ") ;; *) die "Not a choice: $C" ;; esac
  [ -n "$REPO" ] || die "No repository given."
  echo "Looking in $REPO ..."
  INFO=$(curl -fsSL "$HF/api/models/$REPO?blobs=true") || die "Couldn't read $REPO on Hugging Face (spelling? internet?)."
  ALL=$(printf '%s' "$INFO" | jq -r '.siblings[].rfilename' | grep -i '\.gguf$' | grep -vi 'mmproj')
  [ -n "$ALL" ] || die "$REPO has no .gguf files."
  # Q4_K_M, the instruct (non-thinking) one first
  PICK=$( { printf '%s\n' "$ALL" | grep -i 'q4_k_m' | grep -vi 'think'; printf '%s\n' "$ALL" | grep -i 'q4_k_m' | grep -i 'think'; } | head -1)
  if [ -z "$PICK" ] || [ "$(printf '%s\n' "$ALL" | grep -ci 'q4_k_m')" -gt 1 ]; then
    echo "GGUF files in $REPO:"; printf '%s\n' "$ALL" | nl -w2 -s') '
    N=$(ask "Which one? (number; Enter = ${PICK:-1st}) ")
    if [ -n "$N" ]; then PICK=$(printf '%s\n' "$ALL" | sed -n "${N}p"); elif [ -z "$PICK" ]; then PICK=$(printf '%s\n' "$ALL" | head -1); fi
  fi
  [ -n "$PICK" ] || die "No file chosen."
  mkdir -p "$MODELS"; FILE="$MODELS/$(basename "$PICK")"
  SIZE=$(printf '%s' "$INFO" | jq -r --arg f "$PICK" '.siblings[] | select(.rfilename == $f) | .size // empty')
  have() { [ -n "$SIZE" ] && [ -f "$FILE" ] && [ "$(wc -c < "$FILE" | tr -d ' ')" = "$SIZE" ]; }
  echo "Downloading $PICK${SIZE:+ ($((SIZE / 1048576)) MB)} (it can take a while; if it stops, run this again: it carries on)"
  ok=""; have && { ok=1; echo "already downloaded"; }
  for try in 1 2 3; do
    [ -n "$ok" ] && break
    curl -#fL -C - --retry 3 -o "$FILE" "$HF/$REPO/resolve/main/$PICK" && { [ -z "$SIZE" ] || have; } && { ok=1; break; }
    warn "Download interrupted (try $try of 3)"; sleep 3
  done
  [ -n "$ok" ] || die "The model download failed. Run this again to carry on where it stopped."
  ln -sf "$FILE" "$MODELS/chat.gguf"
  echo "Model: $FILE ($(du -h "$FILE" | cut -f1))"
fi

# ---------------------------------------------------------------- 3. the game
say "3/4  The game"
write_launcher
"$PREFIX/bin/indi-city" update || die "Couldn't download the game. Check the internet connection and run this again."

# ---------------------------------------------------------------- 4. done
say "4/4  Done"
cat <<'EOF'
Two settings on the phone itself (once), so Android doesn't stop the AI while Chrome is open:
  - Settings > About phone > Software information > tap "Build number" 7 times,
    then Settings > Developer options > turn ON "Disable child process restrictions".
  - Settings > Apps > Termux > Battery > "Unrestricted".

To play, type in Termux:   indi-city
  Chrome opens the game at http://127.0.0.1:8080 when the AI is ready.
  In the game: Cast > AI brains (it is already on "Termux / PC") > Test,
  then "Download voices" once (about 400 MB, on Wi-Fi).
To get a newer game later:  indi-city update
EOF
