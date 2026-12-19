# 📱 Project Android (parked)

A real Android app around the game, so the AI model and the voices run natively,
outside the browser tab. **Parked**: to be started after more changes to the game.
Nothing here is built yet.

## Why

On a phone, the game, 🧩 your model and the Supertonic voices all share one Chrome
tab's memory. Measured on the test server (Chromium, game + Qwen3-1.7B Q4_K_M):

| Loaded                                   | Memory of the game's tab |
|------------------------------------------|--------------------------|
| The game alone                           | about 1.7 GB             |
| + your model (measured while loading)    | about 3.35 GB            |
| + its working memory and the voices      | more on top (estimated)  |

On an 8 GB phone Android closes the tab before that: Chrome's "Aw, Snap!" while a
resident is thinking. The browser also copies the whole model into memory and runs
it slowly (WebAssembly). An installed web app ("📲 Install app") is still a Chrome
tab, so it doesn't help.

A native app:
- runs the model (llama.cpp) and the voices (ONNX Runtime) as native code in the
  app's own process, apart from the game's view;
- reads the model straight from its file instead of copying it into memory, and
  uses the phone's processor properly (much faster: to be measured on the phone);
- can keep the AI running in the background (a foreground service with a
  notification), so switching apps doesn't restart the game;
- replaces the separate Termux setup (LOCAL-AI.md) with one install.

The child-safety checks don't change: they sit in the game's code (js/06k-brain.js)
above every AI provider, and the app's model would be one more provider.

## How it would work

- **The game** is opened from the website (GitHub Pages) inside the app's view, so
  game updates reach the app exactly as they reach the website (push → deploy →
  reopen). The service worker keeps it working offline.
- **Native parts** (the model engine, the voice engine, permissions) change rarely.
  GitHub Actions builds a signed APK on each change; the app checks for a newer one
  and shows **⬆ Update app** (Android asks the player to confirm the install).
- **Older apps keep working**: the game asks the app what it can do (a version
  number) and falls back to the browser's engines when the app is older.
- Downloaded models and voices, saves and settings stay across app updates.

### The signing key

Android installs an update only if it is signed with the same key. The key is made
once by GitHub Actions and kept as a GitHub secret: never in the repository, never in
chat. Keep a backup: without it the app must be uninstalled and installed again,
which removes downloaded models and voices (online saves are kept). On the Play Store
(later, the censored version), Google signs and updates the app. Play rules allow the
game's web code to load from the website, not native code from outside the store.

## Steps

| Step | What it gives | Estimate | Tested by the player |
|------|---------------|----------|----------------------|
| 1. The app around the current game | APK built by GitHub, opens the game, ⬆ Update app, signing key | about half a day | install, works like the website |
| 2. The model in the app | native llama.cpp (arm64), model import / download, streamed answers, background service, a provider in 🤖 AI brains | 1–2 days | talks, 📋 Error log files |
| 3. Supertonic in the app | native ONNX Runtime: the same voices (Hindi from Devanagari, children's voices) | about 1 day | listen and confirm |

About 3–5 days in all, mostly test rounds on the phone: an Android emulator can be
used here, but memory, speed and Samsung's background rules only show on the phone.
The website keeps working throughout.

## Until then

- 📱 Termux / PC (LOCAL-AI.md) already runs the model outside the browser tab.
- 📋 Error log (title card, 🤖 AI brains) records what the game was doing when it
  stopped: send the saved file when it crashes.
