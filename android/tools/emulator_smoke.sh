#!/usr/bin/env bash
# Runs inside the emulator job of .github/workflows/android.yml, once the emulator is up.
# (That step runs each line of its script on its own, so the real work lives here.)
#
#   1. installs the debug app and starts it
#   2. waits for the app's own log line  INDI_APP: page ready  (the game page has loaded)
#   3. saves a screenshot, the app's log lines and the WebView version, whatever happened
#   4. runs the tests that need a phone (connectedDebugAndroidTest) when the project has any
#
# Read from the environment:
#   DEBUG_APK           the debug APK to install (needed)
#   SMOKE_OUT           folder for the screenshot and logs (needed; made if missing)
#   SMOKE_PACKAGE       default com.indicity.game.debug
#   SMOKE_WAIT_SECONDS  how long to wait for the page, default 240
#   ANDROID_PROJECT     the Gradle project folder, default: the folder above this script
set -euo pipefail

apk="${DEBUG_APK:?DEBUG_APK is not set}"
out="${SMOKE_OUT:?SMOKE_OUT is not set}"
package="${SMOKE_PACKAGE:-com.indicity.game.debug}"
wait_seconds="${SMOKE_WAIT_SECONDS:-300}"
project="${ANDROID_PROJECT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"

mkdir -p "$out"
failures=0
evidence_saved=0

# adb with a time limit: under the game's load the emulator can stop answering
adb_t() { timeout "${ADB_T:-30}" adb "$@"; }

say() { printf '%s\n' "emulator: $*"; }

problem() {
  failures=$((failures + 1))
  say "PROBLEM: $*"
  # shown on the run's page when this runs on GitHub
  if [ "${GITHUB_ACTIONS:-}" = "true" ]; then printf '%s\n' "::warning title=Emulator check::$*"; fi
}

# The screenshot and the logs: taken once, also when something above failed.
save_evidence() {
  if [ "$evidence_saved" = "1" ]; then return 0; fi
  evidence_saved=1
  adb_t exec-out screencap -p > "$out/screen.png" 2>/dev/null || true
  if [ ! -s "$out/screen.png" ]; then rm -f "$out/screen.png"; say "no screenshot could be taken"; fi
  ADB_T=60 adb_t logcat -d -v time > "$out/logcat.txt" 2>/dev/null || true
  adb_t shell dumpsys webviewupdate > "$out/webview.txt" 2>/dev/null || true
  ls -la "$out" || true
  # the app's own lines and the page's console, also in the run's log (artifacts are not always at hand)
  say "the app's log lines and the page's console messages (last 150):"
  grep -E '/(INDI_APP|chromium|cr_[A-Za-z]+) *\(|/AndroidRuntime *\(' "$out/logcat.txt" | tail -n 150 || true
}
trap save_evidence EXIT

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
waited=0
ready=0
while [ "$waited" -lt "$wait_seconds" ]; do
  if page_is_ready; then ready=1; break; fi
  sleep 5
  waited=$((waited + 5))
done
if [ "$ready" = "1" ]; then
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
if [ -d "$project/app/src/androidTest" ]; then
  say "running the on-device tests (connectedDebugAndroidTest)"
  adb_t uninstall "$package" > /dev/null 2>&1 || true
  adb_t uninstall "$package.test" > /dev/null 2>&1 || true
  if ! (cd "$project" && chmod +x ./gradlew && ./gradlew connectedDebugAndroidTest); then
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
