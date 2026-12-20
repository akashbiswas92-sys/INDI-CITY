# 📱 Project Android

A real Android app around the game, so that later the AI model and the voices run
natively, outside the browser tab.

**Step 1 is built: the app around the current game.** GitHub builds it, signs it and
publishes it, and the app offers **⬆ Update app** by itself. It has been built and
checked by automatic tests on a computer only. **It has not run on a phone or an
emulator yet**, so the first install is its real test.

**Step 2 is built: 🧩 your model runs inside the app as native code** (llama.cpp), on
all of the phone's fast cores, not just one. See section 9. Step 3 (the voices as
native code) is still to come.

The code: `android/` (the app), `game/src/app.js` (what the game does inside the
app), `game/src/app-model.js` (🧩 your model on the app's engine), `.github/workflows/android.yml` (the build), `android/signing/README.md` (the
signing key in more detail).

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

A native app (steps 2 and 3):
- runs the model (llama.cpp) and the voices (ONNX Runtime) as native code in the
  app's own process, apart from the game's view;
- reads the model straight from its file instead of copying it into memory, and
  uses the phone's processor properly (much faster: to be measured on the phone);
- can keep the AI running in the background (a foreground service with a
  notification), so switching apps doesn't restart the game;
- replaces the separate Termux setup (LOCAL-AI.md) with one install.

Step 1 does **not** solve the memory problem yet: the game still runs in Android's
web view, the same engine as Chrome, with the same memory. It is the base the next
two steps build on.

The child-safety checks don't change: they sit in the game's code (js/06k-brain.js)
above every AI provider, and the app's model will be one more provider. A voice in
the app speaks exactly the text the game hands it, nothing else.

## Steps

| Step | What it gives | Estimate | Tested by the player |
|------|---------------|----------|----------------------|
| 1. The app around the current game | APK built by GitHub, opens the game, ⬆ Update app, signing key | **built: to be tested on the phone** | install, works like the website |
| 2. The model in the app | native llama.cpp (arm64), model import / download, streamed answers, background service, behind the same 🧩 buttons | **built: to be tested on the phone** | talks, 📋 Error log files |
| 3. Supertonic in the app | native ONNX Runtime: the same voices (Hindi from Devanagari, children's voices) | about 1 day | listen and confirm |

Mostly test rounds on the phone: an Android emulator can be used, but memory, speed
and Samsung's background rules only show on the phone. The website keeps working
throughout.

## How it works

- **The game** is opened from the website (GitHub Pages) inside the app's view, so
  game updates reach the app exactly as they reach the website (push → deploy →
  open the game again). No app update is needed for a change to the game. The
  service worker keeps it working offline after the first start.
- **The app itself** (the `android/` folder) changes rarely. Each change pushed to
  main, and each time the Android workflow is run by hand, GitHub builds a new
  signed app and publishes it as a GitHub Release. The app looks for a newer one
  and shows **⬆ Update app**; Android asks the player to confirm the install.
- **Older apps keep working**: the game asks the app what it can do (its version and
  a list of what works on this phone) and falls back to the browser's way when the
  app is older or something is missing.
- Saves, settings, downloaded models and voices stay across app updates (not across
  an uninstall).
- On the website nothing changes. The one exception: in a phone's browser the title
  card shows a small **📱 Get the Android app** link, once a release really exists.

## 1. Add the one secret (once)

The app's signing key is made from one passphrase that only you know. GitHub keeps it
as a secret. Do this in a browser (the GitHub app can't do it). On a phone, if you
don't see **Settings**, scroll the row of tabs sideways, or switch the browser to
**Desktop site**.

1. **Choose the passphrase.** At least 16 characters, on one line, with no space at
   the start or the end. Five or six random words are good, for example the kind
   of thing a dice word list gives. Don't use a sentence anyone could guess, your
   name, or a password you use anywhere else.
2. **Keep a copy somewhere safe**, now, before anything else: a password manager, or
   written on paper kept at home. GitHub never shows a secret again once it is saved.
   **This passphrase is the backup of the signing key.** There is no other copy.
3. Open the repository on GitHub → **Settings** → **Secrets and variables** →
   **Actions** → **New repository secret**.
4. **Name:** `ANDROID_KEY_PASSPHRASE` (exactly like that).
   **Secret:** the passphrase. Then **Add secret**.

Three rules:
- **Never change it.** A different passphrase is a different key, and Android
  refuses an update signed with another key. Every phone would have to uninstall the
  app and install it again, which removes what the app has downloaded (online saves
  are kept). The build checks this and refuses to sign with a changed passphrase
  (section 7).
- **Never type it into a chat**, an issue, a commit or a file. Only into the GitHub
  secret box (and your safe copy).
- If you lose it, the app can still be rebuilt with a new passphrase, but only as
  "uninstall and install again" for every phone (section 7).

| Secret | Value |
|---|---|
| `ANDROID_KEY_PASSPHRASE` | your passphrase: one line, 16 characters or more |

Without the secret, the build still runs: it checks the app and builds a test copy,
but signs and publishes nothing, and says so in the run's summary.

## 2. The first build

The build starts by itself when a change under `android/` reaches main. If that
happened before the secret was there, start it by hand:

1. On GitHub: **Actions** → **Build the Android app** (in the list on the left; on a
   phone it may be behind a menu button).
2. **Run workflow** → Branch: **main** → (optional) a line about this version →
   the green **Run workflow** button.
3. Wait until the run has a green tick. The first run is the slowest. The job
   **emulator** may show a warning: it is a try-out on a pretend phone and never
   stops a release.
4. The app is now on the repository's **Releases** page (the main page, on the right,
   or near the bottom on a phone): **INDI CITY for Android 1.0.N** → **Assets** →
   **indi-city.apk**.

The direct link always points at the newest one:
`https://github.com/akashbiswas92-sys/INDI-CITY/releases/latest/download/indi-city.apk`

The version number is the workflow's run number (1.0.1, 1.0.2, …). **Never rename or
remove the file `.github/workflows/android.yml`**: GitHub would count from 1 again, and
Android refuses a version lower than the one installed.

A run started by hand on another branch than main signs the app but publishes
nothing. A pull request only builds the test copy.

## 3. Install it on the phone

1. On the phone, open the Releases page (or the direct link above) and tap
   **indi-city.apk**. If Chrome warns that this kind of file can be harmful, choose
   **Download anyway**.
2. Open the downloaded file (from Chrome's download message, or **My Files** →
   **Downloads**).
3. Android says the browser is not allowed to install unknown apps: tap **Settings**,
   turn on **Allow from this source**, go back, then tap **Install**.
4. **Play Protect** may say it doesn't know this app, or offer to scan it. Scanning
   is fine. If it blocks the install, tap **More details** → **Install anyway**.
5. On a Samsung phone, if it says the app is blocked by **Auto Blocker**: Settings →
   **Security and privacy** → **Auto Blocker**, turn it off for the install, then on
   again afterwards.
6. Open **INDI CITY**. The title card shows **📱 Android app v1.0.N** at the bottom.

You can switch "Install unknown apps" off again for the browser afterwards.

## 4. How updates work

- **Changes to the game** arrive by themselves, as on the website: the next time the
  game is opened after a deploy.
- **A new app** (after a change under `android/`): the app looks on GitHub when it
  starts and when it comes back to the front, at most every 6 hours.
- **To look right now**, in two places:
  - on the title card: **🔄 Check for app update**;
  - during the game: the **📱 App v1.0.N** button on the right (with the other side
    buttons; on a small screen inside the ☰ menu). It says **✅ The app is up to
    date**, or that a newer one is out.
- When there is one, the button becomes **⬆ Update app to v1.0.N (… MB)** on the title
  card, and **⬆ Update app v1.0.N** (pink) on the right during the game. During a
  game a short message also says so once.
- Tap it (either one). **The first time**, Android opens the "Install unknown apps" page for
  **INDI CITY**: turn on **Allow from this source** and go back. The update goes on
  by itself. This is needed only once.
- The button shows **⬇ Downloading 42%**, then Android asks whether to update the
  app: tap **Update**. Android closes the app while it installs: open it again.
- Before Android is asked, the app checks that the file is complete and unchanged,
  that it really is INDI CITY, that it is newer, and that it is signed with the same
  key as the app on the phone. If not, nothing is installed and the app says why in
  plain words. Tap the button again to retry.

## 5. The same as the website, and what differs

The same: the whole game, from the same address, with the same updates, saves through
☁️ Account, 🌐 online AI, Supertonic voices, 📋 Error log.

Different in the app:
- **Its own storage, apart from Chrome.** Sign in again in the app. Creations saved
  only in Chrome are not in the app: use ☁️ **Save to cloud** in Chrome, then
  ☁️ **Load from cloud** in the app. Models for 🧩 your model and the downloaded
  voices are downloaded again (they then take space twice if Chrome keeps its copy).
- **Sign-in by e-mail link finishes in the browser**, not in the app. So the app
  has no **✉️ Email me a link**: sign in with your password. A new account: open
  the confirmation e-mail (it opens in the browser), then come back and sign in with
  the password. An account that was only ever used with e-mail links has no password
  yet, and the game has no "set a password" button yet.
- **The phone's own voices and the 🎤** work through the app (Android's text to
  speech and speech recognition). The first time you tap 🎤, Android asks for the
  microphone.
- **🧩 Your model runs on the app's own engine** (section 9), with all the fast
  cores. Models added in the app before step 2 have to be added again once.
- **The memory limit is not solved by step 1.** If Android closes the game's page,
  the app starts it again ("The game was restarted") and the 📋 Error log says why, in
  plain words, with the memory and the last steps before it (section 9). If it keeps happening, the app shows "The game keeps stopping".
- **Saving files** (📋 Error log → Save as file, 🏗 World Studio export) puts them in
  the phone's **Downloads** ("Saved in Downloads: …").
- **The Back button** closes the open panel or menu first. With nothing open, it says
  "Press back again to leave"; a second press puts the game in the background (it
  is not closed).
- Always full screen (swipe from the edge to see the phone's bars for a moment). The
  game's ⛶ Full screen button turns the picture sideways, as on the website.
- The very first start needs the internet ("No connection" with **Try again**
  otherwise). An old phone may first ask to **update Android System WebView** in the
  Play Store.
- There is no 📲 Install app button in the app (it is already an app).

## 6. What to test on the phone, and what to send

Please try these and say for each one: works, or what happened instead.

1. It installs, opens, and the title card shows **📱 Android app v…**.
2. Sign in with your password. ☁️ Load from cloud brings your creations.
3. Turn the phone; open the keyboard in a typing box (is the box still visible?).
4. The Back button: with a panel open, with nothing open, twice quickly.
5. ⛶ Full screen, and back out of it.
6. Pick a file somewhere (an outfit photo, a model to import, a world to load).
7. 📋 Error log → **Save as file**, and a 🏗 World Studio export: are they in
   Downloads?
8. The phone's voices speak; the 🎤 hears you.
9. 🧩 your model: does it load and answer, and how fast? (Also 📱 Termux / PC, if
   you use it.)
10. Switch to another app and back; start once with no internet.
11. Updating: run the Android workflow once more (section 2), then on the title card
    tap the **📱 Android app** line and **⬆ Update app**.

Send: the 📋 Error log file (it names the app version, the WebView version and the
Android version), screenshots of anything odd, and the exact words of any message.

## 7. The signing key, simply

Android installs an update only if it is signed with the same key as the app on the
phone. Here the key is never stored anywhere:

- Each build works the key out again from the passphrase (a slow, fixed recipe:
  `android/tools/signing_key.py`). The same passphrase always gives the same key.
  The key file exists only during that one run and is deleted at its end. The
  passphrase is never printed, logged or uploaded.
- Each key has a public **fingerprint** (64 letters and digits). It is not a secret:
  it is shown in the run's summary and at the bottom of each release page.
- Before signing, the build compares the fingerprint with the one the app had before
  (the pin file `android/signing/cert-sha256.txt` if it exists, else the latest
  release's `version.json`). If they differ, it stops and signs nothing: the secret
  was changed or typed differently. Put the first passphrase back and run it again.
  After signing, the finished app is checked once more.
- Optional, after the first signed build: save that fingerprint as the pin file, so
  the check never depends on GitHub's release list. On GitHub: open `android/signing`
  → **Add file** → **Create new file**, name it `cert-sha256.txt`, paste the 64
  characters as the only line, **Commit changes**. Details: `android/signing/README.md`.

If the passphrase is ever lost: a new one makes a new key, and the build stops at
the check above. To go on anyway, the pin file must hold the new key's fingerprint
(the stopped run's log shows it), and every phone must uninstall the app and install
the new one (online saves are kept; what the app downloaded is lost).

## 8. Known limits, and what could not be tested without a phone

Everything was built here and checked with automatic tests on a computer: the app
builds, Android's code check (lint) finds no issues, the app's unit tests pass, and
the game's own checks (lint, tests) pass. Nothing has run on a phone or an emulator,
and the GitHub workflow has not run on GitHub yet. Not tried, so possibly not working yet:

- The workflow itself: the first run on GitHub is its test, and its emulator job (a
  pretend phone that starts the app and takes a picture) has never run.
- The on-device bridge test (`BridgePageTest`): it builds, but has never run.
- Full screen and the space kept free for the camera cut-out and the keyboard; the
  Back button; the app's own file picker and its folders; 📱 Portrait / 🖥 Landscape; the
  memory watchdog on a real phone (`OrientationTest` runs on the emulator, not yet run).
- Restarting the page after Android closes it; the "No connection" and "update
  Android System WebView" screens; saving into Downloads; opening outside links and
  downloads in the browser.
- The whole update path against a real release (none exists yet): download, the
  checks, Android's install screen, the "Install unknown apps" round trip.
- The phone's voices and the 🎤 through the app.
- 🧩 The app's own model engine on a real phone: loading, speed, memory, the
  download notification, the file picker. On a computer it answered correctly with
  SmolLM2-135M and Qwen3-1.7B (the same engine code, built for the computer).
- A test copy from a pull request or a run without the secret is a separate app
  ("INDI CITY" too, a second icon). It cannot update itself and does not share the
  real app's saves. Use the release from section 2.

## 9. 🧩 Your model in the app (step 2)

Inside the app, **🤖 AI brains → 🧩 Your model** uses the app's own engine
(llama.cpp, built into the app). The buttons are the same as on the website:

- **📂 Choose a file**: pick a `.gguf` model from the phone. It is copied into the
  app (it then works even if you delete the original).
- **The link box + ⬇ Download**: paste a Hugging Face link to a `.gguf` file (only
  `huggingface.co` or `hf.co` links). The download goes on in the background with a
  notification ("Downloading … 42%", with Cancel). If it is cut off, the same link
  carries on from where it stopped. Android asks once whether the app may show
  notifications; the download works either way.
- **Use / ✕ Remove**, and a line with the space left on the phone. At least 300 MB
  must stay free; the biggest model it takes is 16 GB. Models in several files
  ("-00001-of-00003") and models that need a Hugging Face sign-in are not taken.
- The panel says where it runs ("📱 runs in the app: CPU, 4 threads · android_armv9.0_1
  (dotprod i8mm sve sve2 fp16 repack openmp) · cache f16": the engine library the phone
  picked and what it uses) and how the last answer went, for example "2,769 prompt tokens
  (2,208 kept, 561 read in 24 s: 23/s), 159 written in 28 s (5.7/s)" (kept: what the model
  still had from the answer before; read: what it had to read again). The same lines go into the 📋
  error log ("Your model loaded: …", "Your model answered: …"). The 1-core note and Restart
  now are gone in the app.

What is the same: the child-safety checks stay in the game, above every AI,
for everyone (admins too), and the voice only says the checked "say" text. The game
code still comes from the website (GitHub Pages); only the engine is in the app.

Good to know:
- The world description is read once: the next answers only read what is new, so
  they start much faster.
- A loaded model uses about its file size in memory (read from its file, which Android
  can drop and read again), plus the talk's memory and the engine's working memory, which
  stay. The talk's memory starts with room for 4,096 tokens (a talk is about 2,800 and its
  answer) and grows once to 6,144 when a longer talk needs it (the game's prompts are never
  cut for it). Its kind follows the phone's memory (`MemoryRules.kvBudgetMb`, chosen by
  `engine.cpp choose_kv`); for Qwen3-1.7B:

  | Phone          | Talk's memory           | at 4,096 → 6,144 tokens |
  |----------------|-------------------------|-------------------------|
  | 12 GB and more | f16 (fastest)           | 448 → 672 MB            |
  | 8 GB           | q8_0 K + f16 V          | 343 → 515 MB            |
  | 6 GB           | q8_0 (flash attention)  | 238 → 357 MB            |

  (Before 1.0.10 an 8 GB phone kept f16 at 6,144: 672 MB from the start, plus about
  170 MB working memory. On an S23 Ultra Android then closed the game's page in the
  foreground after a few minutes.) The panel and 📋 error log say it: "cache q8_0 K +
  f16 V, 4096 · 343 MB".
- **The memory watchdog** (`MemoryWatch`): Android 14 and newer no longer warn an app in
  the foreground before they close it for memory. So while the game is on screen the app
  reads the phone's free memory every 3 seconds, and when it gets within about 400 MB of
  the point where Android starts closing things, it lets the model go first (an answer
  being written is finished; only when it gets within about 150 MB is the answer stopped,
  with "The phone ran short of memory…"). The model loads again (a few seconds) with the
  next answer; it is never loaded again by itself. The 📋 error log says "🧩 Freed your
  model: the phone was short of memory (… MB free)"; the second time within 10 minutes the
  player is told once, in plain words, to close other apps or pick a smaller model. When the
  game has been in the background for 2 minutes (or at once when Android says it is short
  of memory there), the model is let go too.
- The 📋 error log's "last seen … It was doing" lines in the app give the phone's real
  numbers: free memory and Android's low mark, the app's own memory, whether the model was
  loaded and its memory; the "Android app" line gives the phone's real memory; and when
  Android closed the page, the numbers at that moment. If you were playing, the game then
  goes straight back into the city (same character, outfits, residents' memories, studio
  work; where you stood is not kept, you start at the usual place).
- **Why it started again** (📋 error log, 1.0.10): every time the game starts again, one
  entry says in a line on top what happened and who did it, then the evidence. It tells
  apart: Android closed the game's page to free memory (`didCrash` false, with the priority
  it had and whether it was on screen); the page crashed by itself (a WebView fault, not
  memory); the whole app ended, as Android itself recorded it on Android 11 and newer
  (`ExitReasons.java`, `getHistoricalProcessExitReasons`: low memory, crash, native crash,
  not responding, signal 9, too much memory or CPU, stopped, swiped away, updated; with the
  memory the process held); the phone's graphics dropped the game's 3D (WebGL context lost);
  or the game was closed in the background. Example: "Android closed the game to free
  memory while you were playing: the phone had 290 MB free (its limit is 250 MB), the model
  was using 1.3 GB and the game's 3D was growing (410 → 620 textures). Try: …". Below it:
  the memory trend of the last minutes (free memory 1.9 GB → 0.6 GB → 0.3 GB, the app's
  own, WebGL textures and geometries, triangles drawn, JS heap) and "Last things before it
  happened:" with times. Those come from two trails of the last 40 steps, kept on the
  phone after every step: the app's (`Trail.java`: shown / hidden, the page started /
  ready / gone, the model loading / loaded / answering / let go, Android's memory
  warnings, the way up, the kind and size of each file picked, memory every 15 s) and the
  game's (`src/errlog.js`: the mode, each panel or studio opened and closed, who you play
  and each character loaded with its vertex count, files given, hidden / shown, errors,
  WebGL lost, memory every 12 s). Never a file's name or what you wrote. 💾 Save as file
  and 📋 Copy include both trails in full. The title card shows the one line too.
- The engine uses at most 4 threads (2 cores always stay for the game itself).
- A model file is never deleted because the app's list of models was lost or damaged:
  when the app starts, every whole model file in its folder is put back on the list (with
  its old name when the old list still has it, otherwise "Recovered model 1.1 GB").
- Models from the website's 🧩 (inside the app's browser storage) can't be used by
  the app's engine: the panel says so once and can delete those old copies.
- The app is now about 7 MB (it was under 1 MB): the engine has one version for each
  kind of phone processor, and the phone picks the best one by itself.

For the build: the llama.cpp source is not kept in git. `android/tools/fetch_llama.sh`
takes it from PyPI (the `llama-cpp-python` 0.3.38 package, checked by its SHA-256 in
`android/tools/llama_pin.txt`). llama.cpp is MIT licensed; its licence (and those of
the two small libraries it brings) is in the app at `assets/licenses/`. A test on the
computer: `android/tools/llm_host_test` (`llm_host_test <model.gguf>`).

## 9b. Which way up, and the file picker (1.0.10)

- The app holds the screen itself: **landscape** (either side up) from the very start,
  title screen included. In the game, **📱 Portrait** (next to 📷 Chase; it then says
  **🖥 Landscape**) turns it, and the app keeps the choice for the next start
  (`Orientation.java`). Nothing else turns it: not 👥 Cast, a file picker, a message box,
  the keyboard, loading a model, or the page being started again. The page's own "full
  screen" is not used in the app (the app is full screen already), so ⛶ Full screen is not
  shown there.
- On the website, ⛶ Full screen stays, a phone holds landscape by default when it goes
  full screen, and the same 📱 Portrait / 🖥 Landscape choice is there (a browser can only
  hold a way while it is full screen: if full screen was lost, the next tap in the game
  brings it back).
- **The file picker is the app's own** (`FilePicker.java`), a panel inside the game's
  screen, so it keeps the game's way up. It lists the files of folders you let the app see
  once (**➕ Add a folder**, Android's own folder chooser; the permission is kept, no
  storage permission is needed), newest first, only the kinds the game asked for (.glb,
  .gguf, images …), with folders to open, and the files picked before with the phone's
  picker. **📂 Phone's picker** opens Android's picker as before (it may turn the screen
  while it shows: it is another app). Android does not let an app see the Download folder
  itself (Android 11 and newer), only folders inside it: make one, for example
  Download/INDI CITY, and keep the game's files there. Hold a folder or a file in the list
  to take it off. 🧩 Choose a file (your model) uses the same picker.

## 10. Later: Google's rules and the Play Store

- **Verified developers.** Google has announced that from 2026 to 2027, apps on
  certified Android phones may have to come from a developer registered with Google,
  also when they are installed from a file like this one. Whether and when this
  applies to this app and this phone is not certain: check it when it comes up (a
  warning on install, or news about it). The app's package name `com.indicity.game`
  stays the same either way.
- **A Play Store version** (later, the censored version) must not update itself:
  Google Play updates it. Its build will have to switch the updater off
  (`BuildConfig.SELF_UPDATE = false` in `android/app/build.gradle`) and drop the
  permission to install apps (`REQUEST_INSTALL_PACKAGES`). On the Play Store, Google
  signs and updates the app. Play rules allow the game's web code to load from the
  website, not native code from outside the store.

## Until then

- 📱 Termux / PC (LOCAL-AI.md) already runs the model outside the browser tab. The
  app allows it (the game may talk to `http://127.0.0.1:8080`), still to be tried.
- 📋 Error log (title card, 🤖 AI brains) records what the game was doing when it
  stopped: send the saved file when it crashes.
