#!/usr/bin/env bash
# Runs inside the emulator job of .github/workflows/android.yml, once the emulator is up.
# (That step runs each line of its script on its own, so the real work lives here.)
#
#   1. installs the debug app and starts it
#   2. waits for the app's own log line  INDI_APP: page ready  (the game page has loaded)
#   3. saves a screenshot, the app's log lines and the WebView version, whatever happened
#   4. runs the tests that need a phone (connectedDebugAndroidTest) when the project has any;
#      for the model engine's test it first downloads a tiny chat model (from huggingface.co,
#      size-capped, SHA-256 checked), pushes it to /data/local/tmp/tiny.gguf and hands that path
#      to the tests (instrumentation argument llmModel). Without the model that test is skipped.
#
# Read from the environment:
#   DEBUG_APK           the debug APK to install (needed)
#   SMOKE_OUT           folder for the screenshot and logs (needed; made if missing)
#   SMOKE_PACKAGE       default com.indicity.game.debug
#   SMOKE_WAIT_SECONDS  how long to wait for the page, default 240
#   ANDROID_PROJECT     the Gradle project folder, default: the folder above this script
#   LLM_TEST_MODEL_URL  the tiny model, default SmolLM2-135M-Instruct Q8_0 (about 140 MB) at a fixed
#                       revision; "none" skips it. LLM_TEST_MODEL_SHA256: its SHA-256 (default: of
#                       the default model; empty: not checked)
set -euo pipefail

apk="${DEBUG_APK:?DEBUG_APK is not set}"
out="${SMOKE_OUT:?SMOKE_OUT is not set}"
package="${SMOKE_PACKAGE:-com.indicity.game.debug}"
wait_seconds="${SMOKE_WAIT_SECONDS:-300}"
project="${ANDROID_PROJECT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
default_model_url="https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/09816acd5d99df7be770d85ea30822623dab342c/SmolLM2-135M-Instruct-Q8_0.gguf"
model_url="${LLM_TEST_MODEL_URL:-$default_model_url}"
if [ -z "${LLM_TEST_MODEL_URL:-}" ]; then
  model_sha="${LLM_TEST_MODEL_SHA256-5a1395716f7913741cc51d98581b9b1228d80987a9f7d3664106742eb06bba83}"
else
  model_sha="${LLM_TEST_MODEL_SHA256:-}"
fi
device_model="/data/local/tmp/tiny.gguf"

mkdir -p "$out"
failures=0
evidence_saved=0

# adb with a time limit: under the game's load the emulator can stop answering
adb_t() { timeout "${ADB_T:-30}" adb "$@"; }

# true while the emulator is still there and answering
device_ok() { [ "$(adb_t get-state 2>/dev/null | tr -d '\r')" = "device" ]; }

# The log is also written to a file as it comes, so it is kept even if the emulator dies
live_log_pid=""
start_live_log() {
  adb logcat -v time > "$out/logcat-live.txt" 2>/dev/null &
  live_log_pid=$!
}
stop_live_log() {
  if [ -n "$live_log_pid" ]; then kill "$live_log_pid" 2>/dev/null || true; live_log_pid=""; fi
}

say() { printf '%s\n' "emulator: $*"; }

problem() {
  failures=$((failures + 1))
  say "PROBLEM: $*"
  # shown on the run's page when this runs on GitHub
  if [ "${GITHUB_ACTIONS:-}" = "true" ]; then printf '%s\n' "::warning title=Emulator check::$*"; fi
}

# A warning that does not count as a problem (shown on the run's page too).
note() {
  say "NOTE: $*"
  if [ "${GITHUB_ACTIONS:-}" = "true" ]; then printf '%s\n' "::warning title=Emulator check::$*"; fi
}

# The screenshot and the logs: taken once, also when something above failed.
save_evidence() {
  if [ "$evidence_saved" = "1" ]; then return 0; fi
  evidence_saved=1
  adb_t exec-out screencap -p > "$out/screen.png" 2>/dev/null || true
  if [ ! -s "$out/screen.png" ]; then rm -f "$out/screen.png"; say "no screenshot could be taken"; fi
  ADB_T=60 adb_t logcat -d -v time > "$out/logcat.txt" 2>/dev/null || true
  # the emulator is gone: the log written as it came is all there is
  if [ ! -s "$out/logcat.txt" ] && [ -s "$out/logcat-live.txt" ]; then cp "$out/logcat-live.txt" "$out/logcat.txt"; fi
  adb_t shell dumpsys webviewupdate > "$out/webview.txt" 2>/dev/null || true
  ls -la "$out" || true
  # the app's own lines and the page's console, also in the run's log (artifacts are not always at hand)
  say "the app's log lines and the page's console messages (last 150):"
  grep -E '/(INDI_APP|INDI_LLM|chromium|cr_[A-Za-z]+|DEBUG|libc|lmkd|lowmemorykiller) *\(|/AndroidRuntime *\(|ActivityManager.*(Kill|died|ANR)' "$out/logcat.txt" | tail -n 150 || true
}
trap 'save_evidence; stop_live_log' EXIT

# The tiny model for the engine's on-device test: download (https only, size-capped), check,
# push. Returns 1 (the test is then skipped, which is not a problem) when it can't be had.
fetch_test_model() {
  if [ "$model_url" = "none" ]; then say "no test model (LLM_TEST_MODEL_URL=none)"; return 1; fi
  local file="${RUNNER_TEMP:-/tmp}/indi-llm-tiny.gguf"
  if [ ! -s "$file" ]; then
    say "downloading the test model $model_url"
    if ! curl -fsSL --proto '=https' --proto-redir '=https' --retry 3 --max-time 600 \
         --max-filesize 300000000 -o "$file.part" "$model_url"; then
      note "the test model could not be downloaded: the engine's on-device test is skipped"
      rm -f "$file.part"
      return 1
    fi
    mv "$file.part" "$file"
  fi
  if [ "$(head -c 4 "$file")" != "GGUF" ]; then
    note "the test model is not a GGUF file: the engine's on-device test is skipped"
    rm -f "$file"
    return 1
  fi
  if [ -n "$model_sha" ] && [ "$(sha256sum "$file" | cut -d ' ' -f 1)" != "$model_sha" ]; then
    note "the test model's SHA-256 is not the expected one: the engine's on-device test is skipped"
    rm -f "$file"
    return 1
  fi
  say "pushing the test model ($(($(stat -c %s "$file") / 1048576)) MB) to $device_model"
  if ! ADB_T=300 adb_t push "$file" "$device_model" > /dev/null; then
    note "the test model could not be copied to the emulator: the engine's on-device test is skipped"
    return 1
  fi
  adb_t shell chmod 644 "$device_model" > /dev/null 2>&1 || true
  return 0
}

page_is_ready() {
  local lines
  lines="$(adb_t logcat -d -s 'INDI_APP:I' 2>/dev/null || true)"
  grep -q 'page ready' <<<"$lines"
}

if [ ! -f "$apk" ]; then
  problem "the debug APK was not found at $apk"
  exit 1
fi

adb wait-for-device
webview="$(adb_t shell dumpsys webviewupdate 2>/dev/null || true)"
say "$(grep -m 1 -i 'Current WebView package' <<<"$webview" || echo 'WebView version: unknown')"

say "installing $apk"
if ! adb install -r -t "$apk"; then
  problem "the debug app could not be installed"
  exit 1
fi

# the emulator's network can come up a little after it has started: wait for it (at most 90 s)
for _ in $(seq 1 30); do
  if adb_t shell ping -c 1 -W 2 github.com > /dev/null 2>&1; then break; fi
  sleep 3
done

adb_t logcat -c || true
start_live_log
# start the app the way a tap on its icon does, without naming the screen's class here
activity="$(adb_t shell cmd package resolve-activity --brief -c android.intent.category.LAUNCHER "$package" 2>/dev/null | tr -d '\r' | tail -n 1 || true)"
case "$activity" in
  "$package"/*)
    say "starting $activity"
    adb shell am start -W -n "$activity" || problem "the app did not start"
    ;;
  *)
    say "starting $package"
    adb shell monkey -p "$package" -c android.intent.category.LAUNCHER 1 || problem "the app did not start"
    ;;
esac

say "waiting up to ${wait_seconds}s for the log line  INDI_APP: page ready"
# counted by the clock: an adb call that hangs can't stretch the wait
started=$SECONDS
ready=0
gone=0
while [ $((SECONDS - started)) -lt "$wait_seconds" ]; do
  if page_is_ready; then ready=1; break; fi
  if ! device_ok; then gone=1; break; fi
  sleep 5
done
waited=$((SECONDS - started))
if [ "$gone" = "1" ]; then
  problem "the emulator stopped answering after about ${waited}s (it crashed or ran out of memory): the last log lines it sent are below"
elif [ "$ready" = "1" ]; then
  say "page ready after about ${waited}s"
  sleep 8        # let the title card draw before the picture is taken
else
  # The emulator draws without a graphics chip, on 2 slow cores: the full 3D game may not finish
  # loading there in time. What the app itself must do is open the game's own page without an error.
  lines="$(adb_t logcat -d -s 'INDI_APP:*' 2>/dev/null || true)"
  if grep -q "page started, the game's own page: true" <<<"$lines" && ! grep -q 'page failed' <<<"$lines"; then
    say "the app opened the game's page without an error; the game was still loading after ${wait_seconds}s (normal here: no graphics chip)"
  else
    problem "the app did not open the game's page (see the log lines below, and screen.png and logcat.txt in the artifact)"
  fi
fi
save_evidence

# The tests that need a phone. Gradle installs its own debug build, signed on this machine,
# which cannot replace the one installed above (another debug key): remove that one first.
if ! device_ok; then
  problem "the emulator is gone: the on-device tests could not run"
elif [ -d "$project/app/src/androidTest" ]; then
  test_args=()
  # build the native engine only for this emulator's kind of processor (as Android Studio does)
  device_abi="$(adb_t shell getprop ro.product.cpu.abi 2>/dev/null | tr -d '\r' || true)"
  case "$device_abi" in
    x86_64|arm64-v8a) test_args+=("-Pandroid.injected.build.abi=$device_abi") ;;
  esac
  if fetch_test_model; then
    test_args+=("-Pandroid.testInstrumentationRunnerArguments.llmModel=$device_model")
  fi
  say "running the on-device tests (connectedDebugAndroidTest)"
  adb_t uninstall "$package" > /dev/null 2>&1 || true
  adb_t uninstall "$package.test" > /dev/null 2>&1 || true
  if ! (cd "$project" && chmod +x ./gradlew && ./gradlew connectedDebugAndroidTest "${test_args[@]}"); then
    problem "the on-device tests failed"
    ADB_T=60 adb_t logcat -d -v time > "$out/logcat-tests.txt" 2>/dev/null || true
  fi
  if [ -d "$project/app/build/reports/androidTests" ]; then
    cp -R "$project/app/build/reports/androidTests" "$out/androidTests-report" || true
  fi
else
  say "no on-device tests in this project (app/src/androidTest): skipped"
fi

if [ "$failures" -gt 0 ]; then
  say "$failures problem(s)"
  exit 1
fi
say "all good"
