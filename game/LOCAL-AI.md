# 📱 The AI on your phone: free and offline

The residents' 🤖 AI minds can run on your phone instead of Google's Gemini.
No API key is needed, nothing is sent to Google, and it costs nothing.

- **Chat:** a language model runs in **Termux** with `llama-server`
  (llama.cpp), as a separate Android app, so it can't crash the 3D world.
- **Voices:** Supertonic 3 (31 languages, Hindi too) runs inside Chrome in a
  Web Worker (`src/tts-worker.js`), off the game's main thread. It downloads
  once (about 145 MB) and is then kept on the phone.

The game sends its usual requests to `http://127.0.0.1:8080/v1/chat/completions`
(the API llama-server speaks), asks for JSON answers, and puts the part of the
prompt that is the same for everyone first, so llama-server reuses it and only
reads what's new each turn.

Written for a Samsung Galaxy S23 Ultra (12 GB). Any recent Android phone with
8 GB or more works with the lighter model.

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

## 3. Start the AI

```sh
termux-wake-lock
llama-server -m ~/models/chat.gguf --host 127.0.0.1 --port 8080 -c 6144 -t 4 --jinja
```

- `-c 6144`: room for the city, the person's mind and the conversation. If
  the phone runs short of memory, use `-c 4096`.
- `-t 4`: four CPU threads leave the rest for the 3D world.
- Wait for `server is listening on http://127.0.0.1:8080`. Leave Termux
  running and switch to Chrome.

## 4. In the game

1. Open the game in Chrome: https://akashbiswas92-sys.github.io/INDI-CITY/
2. **👥 Cast → 🤖 AI brains → 📱 This phone**, then **🧪 Test**. It should say
   *✅ The phone's AI answered in … s*.
   - If Chrome asks whether the site may use **devices on your local
     network**, choose **Allow**: that's llama-server on your phone.
   - If it says *Can't reach the AI on this phone*, check that Termux is still
     running, or use the offline copy (step 6), which avoids that question.
3. **⬇ Download voices** (about 145 MB, use Wi-Fi), then **🗣 Try a voice**.
   Until they are downloaded the browser's own voices speak.
4. Talk to anyone (T). The first answer of a session takes longest (the
   phone reads the whole city once); after that, roughly 10 to 30 seconds
   a line.

How it shares the phone:
- The person you're talking to always comes first.
- Background thoughts (a resident reacting to a fight or a car) run only when
  the phone has been idle for 20 seconds, else that resident uses the game's
  scripted lines. Residents don't ask for day plans on the phone.
- Supertonic has 5 women's and 5 men's voices (F1–F5, M1–M5); each resident
  keeps one, at their own pace. It has no children's voices: children get a
  woman's voice, a little faster.

## 5. Offline

Once the game has been opened online, Chrome keeps it, and the voices are
kept after their download. With Termux running, it then plays without a
connection.

## 6. Fully offline copy (also avoids Chrome's local-network question)

Every deploy also publishes the built game as one zip. In Termux:

```sh
pkg install -y python unzip
cd ~ && curl -LO https://akashbiswas92-sys.github.io/INDI-CITY/indi-city-offline.zip
unzip -o indi-city-offline.zip -d ~/indi-city
```

The voices, into the same folder (optional: otherwise the game downloads them
from Hugging Face the first time):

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

Then, each time you play, in two Termux sessions (swipe from the left edge →
*New session*):

```sh
# session 1: the AI
termux-wake-lock
llama-server -m ~/models/chat.gguf --host 127.0.0.1 --port 8080 -c 6144 -t 4 --jinja
```

```sh
# session 2: the game
cd ~/indi-city && python -m http.server 8000 --bind 127.0.0.1
```

Open **http://127.0.0.1:8000** in Chrome. In 🤖 AI brains → 📱 This phone, set
*voices from* to `http://127.0.0.1:8000/supertonic-3/` and tap ⬇.

## Troubleshooting

| What you see | What to do |
|---|---|
| *Can't reach the AI on this phone* | Termux stopped (step 1.3), or Chrome blocked the local network (allow it, or use step 6). |
| *The phone's AI took more than 3 minutes* | A smaller model, or `-c 4096`; close other apps. |
| *The model's answer wasn't readable* | Use the Instruct (non-thinking) model and keep `--jinja`. |
| The game stutters while someone talks | `-t 3`, or the E2B model. The phone's CPU is shared. |
| Voices fail to download | Use Wi-Fi; or the folder in step 6. |
