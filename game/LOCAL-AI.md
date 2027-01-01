# 📱 The AI on your phone: free and offline

The residents' 🤖 AI minds can run on your phone instead of Google's Gemini.
No API key is needed, nothing is sent to Google, and it costs nothing.

- **Chat:** a language model runs in **Termux** with `llama-server`
  (llama.cpp), as a separate Android app, so it can't crash the 3D world.
- **Voices:** Supertonic 3 (31 languages, Hindi too) runs inside Chrome in a
  Web Worker (`src/tts-worker.js`), off the game's main thread. It downloads
  once (about 400 MB) and is then kept on the phone.

The game sends its usual requests to `http://127.0.0.1:8080/v1/chat/completions`
(the API llama-server speaks), asks for JSON answers, and puts the part of the
prompt that is the same for everyone first, so llama-server reuses it and only
reads what's new each turn.

Written for a Samsung Galaxy S23 Ultra (12 GB). Any recent Android phone with
8 GB or more works with the lighter model.

---

## 🧩 Easiest: your own model, inside the game (no Termux)

The game can run a model itself: **👥 Cast → 🤖 AI brains → 🧩 Your model**.
It uses wllama, which is llama.cpp compiled for the browser (`src/own-model.js`).
It runs on the phone's graphics chip through WebGPU, or on its CPU if WebGPU isn't
available. Nothing to install, and no permissions to give.

1. **Get a model.** Models are `.gguf` files. On huggingface.co, search for the
   model's name with "GGUF", for example *Qwen3 4B GGUF*. Open **Files** and pick
   the file that ends in `Q4_K_M.gguf`.
   - **1–2 GB** (1–3B models) is quick.
   - **About 2.5 GB** (4B) gives better answers, but slower.
   - **5 GB and up** (7–8B) is slow and may not load.
   - Good first choices: **Qwen3 1.7B** (about 1.1 GB), **Llama 3.2 3B Instruct**
     (about 2 GB), **Qwen3 4B** or **Gemma 3 4B** (about 2.5 GB).
   - Choose the "Instruct" or chat version of a model, not "base".
2. **Add it**, in one of two ways:
   - Download the file in Chrome, then tap **📂 Choose a file**. The game keeps its
     own copy, and you can delete the one in Downloads afterwards.
   - Or copy the file's download link (the ⬇ next to it on Hugging Face), paste it,
     and tap **⬇ Download**. The download uses several connections and carries on
     if the line drops. A link to a Hugging Face page (`…/blob/…`) works too.
3. **Tap 🧪 Test.** The first answer loads the model, which takes a few seconds to
   a minute. After that it stays loaded.

How it works:
- You can keep several models. Tap **Use** to switch between them, and 🗑 to delete one.
- Models are kept in the browser's private storage for this site. They aren't
  part of ☁️ cloud saves, because they are too big.
- The panel shows how much space is free, where the model runs (graphics chip or
  CPU) and how fast the last answer was.
- On the CPU, the game uses all of the phone's cores from the next start. While
  🧩 is chosen, the service worker makes the page *cross-origin isolated*; it does
  this for no one else.
- The game's child-safety checks run on every answer, whatever model you load.

It is slower than Termux (llama.cpp built for Android). For the fastest answers,
use 📱 Termux / PC below.

---

## ⚡ Termux: quick setup, one command

1. Install **Termux** from F-Droid or its GitHub releases (not the Play Store
   version, it's outdated). Open it.
2. Paste this and press Enter:

   ```sh
   bash -c "$(curl -fsSL https://akashbiswas92-sys.github.io/INDI-CITY/termux-setup.sh)"
   ```

   It installs llama-server, asks which model to use (Enter takes the one that
   fits your phone's memory), downloads it and the game, and makes the
   command `indi-city`. If the internet drops, run it again: it carries on.
3. Once, on the phone: **Developer options → "Disable child process
   restrictions" ON**, and **Apps → Termux → Battery → Unrestricted**
   (why: see 1 below).
4. To play, type `indi-city` in Termux. Chrome opens
   `http://127.0.0.1:8080` when the AI is ready, and the game is already on
   📱 **Termux / PC**. In 🎭 Cast → AI brains tap **Test**, then **Download
   voices** once.

`indi-city update` gets the newest game. The script is
[`tools/termux-setup.sh`](tools/termux-setup.sh). The sections below are the
same steps by hand.

---

## 1. Termux

1. Install **Termux** from F-Droid or from its GitHub releases. The Play Store
   version is outdated.
2. In Termux:

   ```sh
   pkg update && pkg upgrade -y
   pkg install -y llama-cpp
   ```

   `llama-cpp` is Termux's own build of llama.cpp: it includes `llama-server`.
   If your Termux doesn't have it, build it instead (takes a few minutes):

   ```sh
   pkg install -y git cmake clang
   git clone --depth 1 https://github.com/ggml-org/llama.cpp
   cd llama.cpp && cmake -B build -DLLAMA_CURL=OFF && cmake --build build -j 4 --target llama-server
   cp build/bin/llama-server $PREFIX/bin/
   ```

3. **Keep Android from stopping it** while Chrome is in front (Android 12 and
   later stop "phantom" background processes):
   - Settings → About phone → Software information → tap *Build number*
     7 times to unlock Developer options.
   - Settings → Developer options → turn on **Disable child process
     restrictions**.
   - Settings → Apps → Termux → Battery → **Unrestricted**.

## 2. A model

Pick one (GGUF files, **Q4_K_M**):

| Model | Size | When |
|---|---|---|
| `prithivMLmods/Qwen3-4B-2507-abliterated-GGUF` | ~2.5 GB | Best overall; Hinglish roleplay. **Use the Instruct (non-thinking) one.** |
| `mradermacher/gemma-4-E2B-it-abliterated-GGUF` | ~3.4 GB | Lightest on RAM and heat; 8 GB phones |
| `Centara/gemma-4-E4B-it-OBLITERATED-Q4_K_M-GGUF` | larger | Richer writing; 12 GB phones only, tight with big scenes |

Download it in Termux. On the model's Hugging Face page, open **Files**, find
the file ending in `Q4_K_M.gguf`, and copy its download link:

```sh
mkdir -p ~/models && cd ~/models
curl -L -o chat.gguf "PASTE-THE-DOWNLOAD-LINK-HERE"
```

(If your `llama-server` was built with download support you can instead run
`llama-server -hf prithivMLmods/Qwen3-4B-2507-abliterated-GGUF:Q4_K_M ...`.)

> **About "abliterated" models:** their own refusals were removed on purpose,
> so for adults they say anything. Where children are concerned the game does
> not rely on the model: every answer goes through the game's own
> **🛡 child-safety hard check** (`js/06k-brain.js`), whichever model wrote it,
> and no setting turns it off. See the README, *🤖 AI brains → 🛡 Children*.

## 3. The game on the phone (once, and again after an update)

The most reliable way is to let `llama-server` serve the game too: the game
and the AI then share one address (`http://127.0.0.1:8080`), so Chrome has
nothing to block. Every deploy publishes the built game as one zip (a GitHub
release download, as it is too big to sit on the website too). In Termux:

```sh
pkg install -y unzip
cd ~ && curl -LO https://github.com/akashbiswas92-sys/INDI-CITY/releases/download/offline/indi-city-offline.zip
unzip -o indi-city-offline.zip -d ~/indi-city
```

Run the same three lines again whenever the game is updated.

## 4. Start (each time you play)

```sh
termux-wake-lock
llama-server -m ~/models/chat.gguf --host 127.0.0.1 --port 8080 -c 6144 -np 1 --cache-ram 1024 -b 512 -t 4 --jinja --path ~/indi-city
```

- Wait until it prints `server is listening on http://127.0.0.1:8080`.
  While the model is still loading, every page answers *503 Loading model*.
- `-c 6144`: room for the city, the person's mind and the conversation. If
  the phone runs short of memory, use `-c 4096`.
- `-t 4`: four CPU threads leave the rest for the 3D world.
- `-np 1`: one conversation slot. The game asks one thing at a time, and every
  request starts with the same city text, so it is read once and kept.
- `--cache-ram 1024`: saved prompts may use at most 1 GB of memory (the default
  is 8 GB, enough for Android to close Termux).
- `-b 512`: reports how far it has read every 512 tokens (the game shows it).
- `termux-wake-lock` (Termux shows *wake lock held*) keeps the phone's
  processor running with the screen off or Chrome in front. It stays on after
  you stop: tap **Release wakelock** on Termux's notification, or
  `termux-wake-unlock`.
- `--path ~/indi-city`: llama-server also serves the game.

Then switch to Chrome and open **http://127.0.0.1:8080**. Leave Termux
running.

## 5. In the game

1. **👥 Cast → 🤖 AI brains → 📱 Termux / PC**, then **🧪 Test**. It should say
   *✅ The phone's AI answered in … s*. **🩺 Check server** opens
   `http://127.0.0.1:8080/health`: `{"status":"ok"}` means llama-server is
   running.
2. **⬇ Download voices** (about 400 MB, use Wi-Fi), then **🗣 Try a voice**.
   Until they are downloaded the browser's own voices speak.
3. Talk to anyone (T). As soon as the game starts, the phone reads the city
   (about 1,500 tokens) in the background, so give it a minute before your
   first talk. Meeting someone new, they first get a personality, then
   answer: about a minute, a line under their name shows what the phone is
   doing (*📱 reading 1,308 / 2,615*, then *📱 writing… 40 words*). After
   that, roughly 10 to 30 seconds a line. You can type while they think:
   it's said once they've answered. *Goodbye.* always works.

`http://127.0.0.1:8080` is a different address from the website, and Chrome
keeps each address's saved things apart: the first time there, choose 📱 This
phone again, and characters, outfits and worlds you saved on the website
aren't there (🏗 World Studio can export a world from one and import it in
the other).

How it shares the phone:
- The person you're talking to always comes first.
- Background thoughts (a resident reacting to a fight or a car) run only when
  the phone has been idle for 20 seconds, else that resident uses the game's
  scripted lines. Residents don't ask for day plans on the phone.
- Supertonic has 5 women's and 5 men's voices (F1–F5, M1–M5); each resident
  keeps one, at their own pace. It has no children's voices: children get a
  woman's voice, a little faster.

## 6. Voices without the internet (optional)

The voices come from Hugging Face the first time and are then kept by Chrome.
To have them on the phone instead:

```sh
cd ~/indi-city && mkdir -p supertonic-3 && cd supertonic-3
B=https://huggingface.co/Supertone/supertonic-3/resolve/724fb5abbf5502583fb520898d45929e62f02c0b
for f in onnx/tts.json onnx/unicode_indexer.json onnx/duration_predictor.onnx onnx/text_encoder.onnx \
         onnx/vector_estimator.onnx onnx/vocoder.onnx \
         voice_styles/F1.json voice_styles/F2.json voice_styles/F3.json voice_styles/F4.json voice_styles/F5.json \
         voice_styles/M1.json voice_styles/M2.json voice_styles/M3.json voice_styles/M4.json voice_styles/M5.json; do
  curl -L --create-dirs -o "$f" "$B/$f"
done
```

In 🤖 AI brains → 📱 Termux / PC, set *voices from* to
`http://127.0.0.1:8080/supertonic-3/` and tap ⬇. (Re-unzipping the game with
`unzip -o` keeps this folder.)

## Or: play on the website

You can also keep playing at https://akashbiswas92-sys.github.io/INDI-CITY/
with llama-server running (without `--path`). Chrome then has to let a website
reach your phone itself: if it asks whether the site may use **devices on your
local network**, choose **Allow**. If it never asks and 🧪 Test can't reach the
AI while 🩺 Check server shows `{"status":"ok"}`, Chrome is blocking it: use
step 3.

## Troubleshooting

| What you see | What to do |
|---|---|
| 🩺 Check server: *This site can't be reached* | llama-server isn't running: start it (step 4); keep Termux from being stopped (step 1.3). |
| 🩺 shows `{"status":"ok"}` but 🧪 Test can't reach it | You're on the website and Chrome blocks it: open http://127.0.0.1:8080 instead (steps 3 and 4). |
| *503 Loading model* | The model is still loading: wait for `server is listening`. |
| *The phone's AI stopped answering (nothing for 2 minutes)* | Termux was paused or closed: check step 1.3, then `indi-city` again. Or a smaller model, `-c 4096`, fewer other apps. |
| *getting to know …* for a long time | Look at the line next to it: *reading* and *writing* mean it's working. In Termux, llama-server prints its progress too. |
| *The model's answer wasn't readable* | Use the Instruct (non-thinking) model and keep `--jinja`. |
| The game stutters while someone talks | `-t 3`, or the E2B model. The phone's CPU is shared. |
| Voices fail to download | Use Wi-Fi; or the folder in step 6. |
