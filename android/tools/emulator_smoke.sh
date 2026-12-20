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
wait_seconds="${SMOKE_WAIT_SECONDS:-480}"
project="${ANDROID_PROJECT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"

mkdir -p "$out"
failures=0
evidence_saved=0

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
  adb exec-out screencap -p > "$out/screen.png" 2>/dev/null || true
  if [ ! -s "$out/screen.png" ]; then rm -f "$out/screen.png"; say "no screenshot could be taken"; fi
  adb logcat -d -v time > "$out/logcat.txt" 2>/dev/null || true
  adb shell dumpsys webviewupdate > "$out/webview.txt" 2>/dev/null || true
  ls -la "$out" || true
  # the app's own lines and the page's console, also in the run's log (artifacts are not always at hand)
  say "the app's log lines and the page's console messages (last 150):"
  grep -E '/(INDI_APP|chromium|cr_[A-Za-z]+) *\(|/AndroidRuntime *\(' "$out/logcat.txt" | tail -n 150 || true
}
trap save_evidence EXIT

page_is_ready() {
  local lines
  lines="$(adb logcat -d -s 'INDI_APP:I' 2>/dev/null || true)"
  grep -q 'page ready' <<<"$lines"
}

if [ ! -f "$apk" ]; then
  problem "the debug APK was not found at $apk"
  exit 1
fi

adb wait-for-device
webview="$(adb shell dumpsys webviewupdate 2>/dev/null || true)"
say "$(grep -m 1 -i 'Current WebView package' <<<"$webview" || echo 'WebView version: unknown')"

say "installing $apk"
if ! adb install -r -t "$apk"; then
  problem "the debug app could not be installed"
  exit 1
fi

# the emulator's network can come up a little after it has started: wait for it (at most 90 s)
for _ in $(seq 1 30); do
  if adb shell ping -c 1 -W 2 github.com > /dev/null 2>&1; then break; fi
  sleep 3
done

adb logcat -c || true
# start the app the way a tap on its icon does, without naming the screen's class here
activity="$(adb shell cmd package resolve-activity --brief -c android.intent.category.LAUNCHER "$package" 2>/dev/null | tr -d '\r' | tail -n 1 || true)"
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
  problem "the game page was not ready after ${wait_seconds}s (see screen.png and logcat.txt in the artifact)"
fi
save_evidence

# The tests that need a phone. Gradle installs its own debug build, signed on this machine,
# which cannot replace the one installed above (another debug key): remove that one first.
if [ -d "$project/app/src/androidTest" ]; then
  say "running the on-device tests (connectedDebugAndroidTest)"
  adb uninstall "$package" > /dev/null 2>&1 || true
  adb uninstall "$package.test" > /dev/null 2>&1 || true
  if ! (cd "$project" && chmod +x ./gradlew && ./gradlew connectedDebugAndroidTest); then
    problem "the on-device tests failed"
    adb logcat -d -v time > "$out/logcat-tests.txt" 2>/dev/null || true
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
