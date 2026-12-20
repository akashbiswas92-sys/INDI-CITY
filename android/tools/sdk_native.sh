#!/usr/bin/env bash
# Makes sure the Android SDK has exactly the NDK and CMake that the model engine's native build
# names in app/build.gradle (ndkVersion, externalNativeBuild cmake version), installing what is
# missing with the SDK's own sdkmanager. Used by .github/workflows/android.yml.
#
# Use:  bash android/tools/sdk_native.sh <Android SDK folder>
# Exit 0: both are there. 1: not, with the reason in plain words.
set -euo pipefail

ndk="29.0.13113456"
cmake="3.31.6"
sdk="${1:-${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}}"

say() { printf '%s\n' "sdk_native: $*"; }
fail() {
  printf '%s\n' "sdk_native: PROBLEM: $*" >&2
  if [ "${GITHUB_ACTIONS:-}" = "true" ]; then printf '%s\n' "::error title=Android NDK::$*"; fi
  exit 1
}

[ -n "$sdk" ] && [ -d "$sdk" ] || fail "no Android SDK folder was given (ANDROID_HOME is not set)"

missing=()
[ -f "$sdk/ndk/$ndk/source.properties" ] || missing+=("ndk;$ndk")
[ -x "$sdk/cmake/$cmake/bin/cmake" ] || missing+=("cmake;$cmake")
if [ "${#missing[@]}" -eq 0 ]; then
  say "NDK $ndk and CMake $cmake are there"
  exit 0
fi

manager="$sdk/cmdline-tools/latest/bin/sdkmanager"
[ -x "$manager" ] || fail "the SDK has no sdkmanager, so ${missing[*]} cannot be installed"
say "installing ${missing[*]} (the NDK is about 1 GB: this takes a few minutes)"
(yes || true) | "$manager" --licenses > /dev/null || true
"$manager" --install "${missing[@]}" > /dev/null || fail "sdkmanager could not install ${missing[*]}"
[ -f "$sdk/ndk/$ndk/source.properties" ] || fail "NDK $ndk is still missing after the install"
[ -x "$sdk/cmake/$cmake/bin/cmake" ] || fail "CMake $cmake is still missing after the install"
say "NDK $ndk and CMake $cmake are installed"
