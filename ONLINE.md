# ☁️ INDI CITY online: accounts, cloud saves and the 🌐 online AI

Until this is set up, the game works as before: everything stays in the
player's browser, and the AI is ☁️ Gemini with their own key or 📱 their phone.
Once it is set up:

- **☁️ Account** (👥 Cast panel): players sign up with an email and password,
  or get an email link.
  - **☁️ Save to cloud** keeps their outfits, actions, keyframe animations,
    citizens, looks, the world they built and their loaded 3D models online.
  - **⬇ Load from cloud** brings all of that to another phone or computer.
- **🌐 Online** (🤖 AI brains): residents think with the game's own AI server.
  - Players don't need a Gemini key, so the game can be public.
  - The server limits how much each player asks.
  - It checks every answer for children's safety, as the game does.
  - The model behind it can change without changing the game.
  - ☁️ Gemini (your own key), 📱 Termux / PC and 🧩 Your model are still there.

```
 the game (GitHub Pages)  ──sign in, saves──▶  Supabase (accounts, database, file storage)
          │
          └──talks, with the player's sign-in──▶  the AI server (server/: Docker on a machine you rent)
                                                    ├─ checks the sign-in with Supabase
                                                    ├─ per-player limits, a queue
                                                    ├─ 🛡 the child-safety check
                                                    └─▶ Qwen in llama-server (or Gemini, or any OpenAI-style API)
```

| Part | Where | What deploys it |
|---|---|---|
| Tables, file buckets, access rules | `supabase/migrations/` | GitHub: `.github/workflows/supabase.yml` on every change on main |
| The AI server | `server/` | GitHub tests it and builds `ghcr.io/<owner>/indi-city-ai-server`; your machine runs `docker compose` |
| The game | `game/` | GitHub Pages, as before (`pages.yml`), now with the three variables below |

## 1. The Supabase project (once)

1. Make a free project at <https://supabase.com>: **New project**.
   - Choose a region near your players (for India: Mumbai).
   - Keep the **database password** it asks for.
2. Write down three things from the project:
   - **Project ref**: Project Settings → General → Project ID (like `abcdefghijklmnop`).
   - **Project URL**: Project Settings → Data API (like `https://abcdefghijklmnop.supabase.co`).
   - **Anon / publishable key**: Project Settings → API Keys.
     - It is a public key: it is meant to be in the game, and the access rules
       in the database are what protect each player's data.
     - Never use the `service_role` / secret key in the game.
3. Authentication → **URL Configuration**:
   - **Site URL**: `https://akashbiswas92-sys.github.io/INDI-CITY/`
   - **Redirect URLs**: add the same address, and `http://127.0.0.1:8080/` if
     players open the game from Termux.
   - This is where the sign-up and email-link emails send people back to.
4. Authentication → **Sign In / Providers** → Email: on.
   - "Confirm email" decides whether new players must click a link before
     they can sign in. The game handles both.
   - Supabase's built-in email sender only sends a few emails an hour, so it
     is for testing. For a public game, set your own SMTP under
     Authentication → Emails.

## 2. GitHub → Supabase (the database, automatically)

In the repository: **Settings → Secrets and variables → Actions**.

| Name | Kind | Value |
|---|---|---|
| `SUPABASE_PROJECT_REF` | Variable | the project ref |
| `SUPABASE_ACCESS_TOKEN` | **Secret** | supabase.com → your avatar → Account → **Access Tokens** → Generate |
| `SUPABASE_DB_PASSWORD` | **Secret** | the database password from step 1 |

Then open **Actions → "Deploy the database to Supabase" → Run workflow**.

- It links the project, shows what will change (`db push --remote --dry-run`) and
  applies `supabase/migrations/`.
- After that it runs by itself whenever `supabase/` changes on main.
- Until `SUPABASE_PROJECT_REF` is set it does nothing.

What it makes (`supabase/migrations/20261218120000_saves_and_sharing.sql`):

| What | Who can use it |
|---|---|
| table `saves`: one row per player, saying when and how big their save is | only that player |
| bucket `saves` (private): `<player id>/save.json` and the player's files, named by their SHA-256 | only that player's own folder |
| table `shared` and bucket `shared`: the gallery of shared creations, for the next step | every signed-in player can see; only the owner can change or remove |

A changed database is a new file in `supabase/migrations/`
(`supabase migration new <name>`), never an edit of an old one.

## 3. The AI server (a machine you rent)

Supabase can't run Qwen: it has no graphics card, and its functions only run
for a few seconds. So the AI runs on a small Linux machine (a VPS).

**Size.**

- 4 CPU cores and 8 GB of memory run Qwen3 4B (Q4_K_M, about 2.5 GB).
  - That gives about 10–20 words a second, one answer at a time.
  - The server queues the rest: `SLOTS=1`, `QUEUE_MAX=20`.
- For many players at once, use a machine with a graphics card (below), or
  set the server to use Gemini.

**Steps.**

1. Give the machine a name: a DNS **A record** such as `ai.yourdomain.com` →
   the machine's IP address.
   - The game on github.io can only call **https**.
   - Caddy (in the compose file) gets the certificate by itself, using ports
     80 and 443.
2. Install Docker, then get the server folder:
   ```sh
   curl -fsSL https://get.docker.com | sh
   git clone https://github.com/akashbiswas92-sys/INDI-CITY.git && cd INDI-CITY/server
   cp .env.example .env && nano .env
   ```
   In `.env`, set at least these (each setting is explained in the file):
   - `DOMAIN`
   - `ALLOW_ORIGINS`: the game's address
   - `SUPABASE_URL`
3. Start it:
   ```sh
   docker compose up -d            # the first start downloads the model (about 2.5 GB) into ./models
   docker compose logs -f ai       # "listening on 8787"
   ```
   - `https://ai.yourdomain.com/health` should show
     `{"status":"ok","ai":"ok",…}`.
   - `"ai":"down"` means llama-server is still downloading or loading the
     model: `docker compose logs -f llama`.
4. The image `ghcr.io/akashbiswas92-sys/indi-city-ai-server` is built by GitHub
   on every change to `server/`. GitHub makes new packages private, so do one
   of these:
   - In GitHub, open Packages → indi-city-ai-server → Package settings and
     make it **Public**.
   - Or `docker login ghcr.io` on the machine.
   - Or build it there: `docker compose up -d --build`.
5. Updating after a change on main:
   ```sh
   git pull
   docker compose pull
   docker compose up -d
   ```

**Changing the model.** Nothing in the game changes; only `.env`:

- **Another GGUF:** set `MODEL_REPO` and `MODEL_FILE`, then
  `docker compose up -d`.
- **Gemini for everyone, with one key (yours):** set these, then
  `docker compose up -d ai`:
  ```
  UPSTREAM=https://generativelanguage.googleapis.com/v1beta/openai
  UPSTREAM_KIND=openai
  UPSTREAM_KEY=…
  UPSTREAM_MODEL=gemini-2.5-flash
  ```
  The `llama` service can then be stopped.
- **A graphics card:**
  - Use the image `ghcr.io/ggml-org/llama.cpp:server-cuda` and uncomment the
    `deploy:` lines in `docker-compose.yml`.
  - Raise `SLOTS` (llama-server's `-np` follows it) to answer several players
    at once.

**Limits** (in `.env`):

| Setting | Default | What it does |
|---|---|---|
| (fixed) | 1 | answers per player at a time |
| `LIMIT_PER_MIN` | 12 | questions per player per minute |
| `LIMIT_PER_DAY` | 400 | questions per player per day, in UTC |
| `MAX_TOKENS` | 700 | the longest answer |
| `MAX_INPUT_CHARS` | 40000 | the longest question |

The game shows the server's own message when a limit is reached.

**What the server keeps:** nothing anyone says. Its log has, for each answer:

- the first 8 letters of the player's id;
- whether it was answered, refused or blocked;
- how long it took and how long the answer was.

**🛡 The child-safety check** (`server/src/safety.mjs`) runs on the server
too, with the same word lists as the game. The server's tests fail if the two
lists drift apart.

- A conversation with a child, or one about a child, can't be romantic or
  sexual.
- Such a question is refused before the model sees it.
- Such an answer is blocked before the game sees it. The answer is held back
  until it has passed, so nothing of it is shown.

## 4. Tell the game (GitHub Pages)

Under **Settings → Secrets and variables → Actions → Variables**, add these.
They are public values, which end up in the game's code.

| Variable | Value |
|---|---|
| `SUPABASE_URL` | the Project URL |
| `SUPABASE_ANON_KEY` | the anon / publishable key |
| `AI_SERVER_URL` | `https://ai.yourdomain.com` (leave it out to have accounts and saves without the online AI) |

Then **Actions → the Pages workflow → Run workflow**. (Saving the variables changes no file, so
nothing deploys by itself; later, every push that changes something in `game/` deploys again.)

- Players with no Gemini key start on 🌐 Online by themselves.
- Anyone can point their own copy of the game at another project: ☁️ Account →
  ⚙ Server, kept in their browser.

## 5. Sign in first, and the 📲 app

When the game has an online server (section 4), the title card asks players to
**sign in first**. Only then does ▶ ENTER INDI CITY appear.

- A player who signed in before goes straight through.
- So does a player coming back from the email link.
- If Supabase can't be reached (no network), the card offers 📴 **Play offline**.
  Everything is then saved in that browser only.
- Copies of the game with no online server, such as the local dev server or a
  Termux copy built without the variables, skip the card.

The card is the way in, not the lock. What an account protects, the cloud saves
and the 🌐 online AI, is checked by Supabase (row-level security) and by the AI
server on every request.

**📲 Install as an app (Android):** open the game in Chrome, then use the title
card's **📲 Install app** button, or ⋮ → **Install app** / **Add to Home screen**.
It opens full-screen with its own icon. Updates arrive by themselves: every push
to main that changes the game updates it the next time it is opened. (This is still
Chrome. The real Android app, 📱 INDI CITY, is in ANDROID.md.)

## 6. Admin account (you, the developer)

The game has no built-in admin password. Anyone can read a website's code, so a
password kept there would not be secret. Your admin account is an ordinary
account that you mark as admin in Supabase. Only the project owner can do that.

1. **Make the account.** Do one of these:
   - In the game, use ✨ Create account and open the confirmation email.
   - Or in Supabase, go to **Authentication → Users → Add user → Create new user**.
     Type your email and a strong password, and tick **Auto Confirm User**.
2. **Mark it as admin.** In Supabase, open **SQL Editor**, paste this with your
   own email in it, and press **Run**:
   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
   where email = 'your-email@example.com';
   ```
   It should say `1 row affected`.
3. **Sign out and in again** in the game. A sign-in carries the admin mark from
   when it was made. The title card then shows **🛠 Admin**, and so does
   ☁️ Account.

What admin changes:
- The AI server skips the per-minute and per-day limits for you. It is still
  one question at a time.
- **The child-safety checks apply to admins exactly as to everyone else.**

`app_metadata` can only be changed with the SQL editor or the secret key, never
by a player. A player who writes `"role": "admin"` into their own profile
(`user_metadata`) gets nothing, and a test checks this.

To remove admin, run the same statement with `raw_app_meta_data - 'role'` in
place of the `coalesce(…) || …` part.

## What a cloud save holds

**Saved:**

- every `lvs-…` entry the game keeps in the browser: outfits, actions,
  keyframe animations, citizens and their minds, looks, the world, rigs,
  relations, the 🪞 Look Studio's faces, bodies and colours (`lvs-looks`) …;
- the IndexedDB stores where the studios keep files: `lvs-fashion`,
  `lvs-hair`, `lvs-cast` (3D characters), `lvs-world`, `lvs-model-info`
  (the ℹ Info `.txt` notes of each model, byte for byte) and `lvs-model-parts`
  (the 3D files added to models with 🦴 Rig Studio → ➕ Add object; where each
  one sits is the `lvs-parts` entry).

Their files (Blobs) are uploaded once each, named by their SHA-256. A file no
save uses any more is removed from the cloud the next time the player saves.

**Not saved (they stay on the device):**

- the Gemini key (`lvs-ai-key`);
- this device's AI settings (`lvs-ai`): which AI, the phone's address;
- graphics quality, reflections, the chosen voices;
- the downloaded phone voices;
- the sign-in itself.

**⬇ Load from cloud** replaces what the browser has, then restarts the game.
While it does, the running game can't write over what was just loaded.

## Troubleshooting

| You see | Why / what to do |
|---|---|
| "☁️ Account • this browser only" | The build has no `SUPABASE_URL` / `SUPABASE_ANON_KEY`: add the variables (step 4) and run the Pages workflow again |
| The email link opens the wrong page | Authentication → URL Configuration: the Site URL and Redirect URLs (step 1.3) |
| "Confirm your email first" | The project asks new players to confirm: open the link in the email |
| "Can't reach the online AI" | `https://…/health` in the browser; `docker compose ps`; DNS and ports 80/443 |
| A CORS error in the browser console | `ALLOW_ORIGINS` in `.env` must be the game's origin exactly, e.g. `https://akashbiswas92-sys.github.io` (no path) |
| "your sign-in has run out" | Sign out and in again; also check that `SUPABASE_URL` in `.env` is the same project as the game's |
| "The AI is very busy right now" | The queue is full (`QUEUE_MAX`): a bigger machine, a GPU, or Gemini as the upstream |
| The database workflow fails at "Link" | The token or the database password secret is wrong |

## Next

- 🌍 **The shared gallery**: share an outfit, action, animation, citizen or
  model, and take a copy of someone else's.
  - The table and bucket for it are already in the database.
  - The buttons in the studios are the next step.
- A machine with a graphics card, when there are many players.
