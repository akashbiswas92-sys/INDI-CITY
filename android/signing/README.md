# 🔑 The app's signing key

Android installs an update only when it is signed with the same key as the app already
on the phone. This folder holds one small public file that keeps that key from changing
by accident. The key itself is never stored anywhere.

## Where the key comes from

There is no key file. The key is made again on every build from one passphrase, kept as
the repository secret **ANDROID_KEY_PASSPHRASE** (**Settings → Secrets and variables →
Actions**). The same passphrase always gives the same key (`android/tools/signing_key.py`
holds the exact recipe).

So the passphrase **is** the key:

- Choose one line of at least 16 characters, with no space at the start or the end.
  A few random words are fine.
- Keep a copy somewhere safe (a password manager, or on paper). GitHub never shows a
  secret again once it is saved.
- Never change it. A different passphrase gives a different key, and Android would then
  refuse every update: the app would have to be uninstalled and installed again, which
  removes what it has downloaded (online saves are kept).
- Never put it in the repository, in an issue or in chat.

## The pin file: `cert-sha256.txt`

Each key has a public fingerprint: 64 characters, the SHA-256 of the key's certificate.
It is not a secret (it is inside every copy of the app), but it changes completely when
the key changes. `cert-sha256.txt` in this folder holds the fingerprint of the app's
one true key.

The file is **not here yet**. Add it after the first signed build:

1. Open the first run of **Build the Android app** that signed the app (**Actions**).
   Its summary shows a line "Signing certificate SHA-256" with 64 characters. The same
   line is at the bottom of the release page.
2. Save exactly those 64 characters as one line in `android/signing/cert-sha256.txt`
   and commit the file.

The file looks like this (lines that start with `#` are notes and are skipped):

```
# INDI CITY for Android: the fingerprint of the signing key
0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef
```

## How each build checks the key

Before anything is signed, the build makes the key from the secret and compares its
fingerprint (`android/tools/check_pin.py`):

| What exists                              | What the build does                                   |
|------------------------------------------|-------------------------------------------------------|
| `cert-sha256.txt`                        | The fingerprint must be the same as in the file.      |
| No file, but an app was published before | It must be the same as in that release's `version.json` (`certSha256`). |
| No file and no release                   | First build: the key is accepted and its fingerprint is shown. |

If it is not the same, the build stops with a plain message and nothing is signed or
published. That almost always means the secret was changed or typed differently: put the
first passphrase back and run the build again.

After signing, the finished app is checked once more (`apksigner verify --print-certs`):
it must carry exactly that fingerprint.

## Checking a fingerprint yourself

- Of a downloaded app, with the Android build tools:
  `apksigner verify --print-certs indi-city.apk` (the line "Signer #1 certificate
  SHA-256 digest").
- Of the published app: open
  `https://github.com/akashbiswas92-sys/INDI-CITY/releases/latest/download/version.json`
  and read `certSha256`.
- Of a passphrase, on your own computer (Python 3 with `pip install cryptography==50.0.1`).
  Run the two lines in a terminal: the passphrase is typed unseen and is not kept.

  ```
  read -rs ANDROID_KEY_PASSPHRASE && export ANDROID_KEY_PASSPHRASE
  python3 android/tools/signing_key.py --fingerprint
  ```

  `python3 android/tools/signing_key.py --self-test` first tells you whether your
  computer makes the same keys as the build does.

## What never goes in this folder

Keystore files (`.p12`, `.jks`, `.keystore`), passwords and the passphrase. The
`.gitignore` files refuse the usual key files, and the build deletes its temporary
keystore as soon as the app is signed.
