#!/usr/bin/env python3
"""Is this the same signing key as before? Run before anything is signed.

Android refuses an update that is signed with another key, so a build made with
the wrong key must never be published. The key's public fingerprint (the SHA-256
of its certificate, printed by signing_key.py) is checked against:

  1. android/signing/cert-sha256.txt, when that file exists: it must match.
  2. Otherwise the newest published app (GitHub Release "app-v<number>"): the
     "certSha256" in its version.json must match.
  3. Otherwise, when no app was ever published: this is the first build, accepted.

Use:
  python3 check_pin.py --cert <64 hex> --repo owner/name [--pin-file FILE]
  python3 check_pin.py --self-test

It asks GitHub through the "gh" command (GH_TOKEN in the environment; reading
releases needs no special permission). Exit 0: go on. Exit 1: stop, with the
reason in plain words. Nothing here is secret: a certificate fingerprint is
inside every copy of the app.

Only the Python standard library is used.
"""

import argparse
import json
import os
import re
import subprocess
import sys

TAG_PATTERN = re.compile(r"^app-v([0-9]{1,9})$")
HEX64 = re.compile(r"^[0-9a-f]{64}$")
APK_NAME = "indi-city.apk"
JSON_NAME = "version.json"
PIN_FILE_SHOWN = "android/signing/cert-sha256.txt"
MAX_JSON_BYTES = 64 * 1024


class Stop(Exception):
    """The build must not go on; the text says why in plain words."""


def clean_fingerprint(text):
    """'AB:CD:…' or 'abcd…' as 64 lower-case hex characters, or None."""
    if not isinstance(text, str):
        return None
    value = re.sub(r"[\s:]", "", text).lower()
    return value if HEX64.match(value) else None


def read_pin(path):
    """The pinned fingerprint, None when there is no pin file. Stop when the file is unusable."""
    if not path or not os.path.exists(path):
        return None
    try:
        with open(path, "r", encoding="utf-8") as handle:
            lines = handle.read().splitlines()
    except (OSError, UnicodeDecodeError) as error:
        raise Stop("%s could not be read (%s)." % (PIN_FILE_SHOWN, type(error).__name__))
    values = [line.strip() for line in lines if line.strip() and not line.strip().startswith("#")]
    if len(values) != 1 or clean_fingerprint(values[0]) is None:
        raise Stop(
            "%s must hold exactly one fingerprint: 64 characters, 0-9 and a-f, on one line. "
            "Lines that start with # are notes. Fix the file or remove it." % PIN_FILE_SHOWN
        )
    return clean_fingerprint(values[0])


def newest_app_release(releases):
    """The published app release with the highest number, or None."""
    best = None
    for release in releases if isinstance(releases, list) else []:
        if not isinstance(release, dict) or release.get("draft"):
            continue
        match = TAG_PATTERN.match(str(release.get("tag_name", "")))
        if not match:
            continue
        code = int(match.group(1))
        if best is None or code > best[0]:
            best = (code, release)
    return best[1] if best else None


def asset_named(release, name):
    for asset in release.get("assets") or []:
        if isinstance(asset, dict) and asset.get("name") == name:
            return asset
    return None


def cert_from_version_json(raw):
    """The certSha256 in a version.json (bytes), or None when it is not there or not readable."""
    try:
        data = json.loads(raw.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        return None
    if not isinstance(data, dict):
        return None
    return clean_fingerprint(data.get("certSha256"))


def decide(cert, pin, previous):
    """The decision, as (ok, lines).

    cert:     the fingerprint of the key about to be used (64 hex)
    pin:      the fingerprint in the pin file, or None when there is no pin file
    previous: None when no app was ever published, else {"tag": "app-v7", "cert": hex or None}
    lines:    [(kind, text)] with kind "notice", "warning" or "error"
    """
    lines = []
    previous_tag = previous["tag"] if previous else None
    previous_cert = previous["cert"] if previous else None

    if pin is not None:
        if pin != cert:
            lines.append(("error",
                "The signing key is not the app's key. %s says %s, but the secret "
                "ANDROID_KEY_PASSPHRASE now gives %s. The secret was probably changed or typed "
                "differently. Put the first passphrase back and run this again. "
                "Nothing was signed and nothing was published." % (PIN_FILE_SHOWN, pin, cert)))
            return False, lines
        lines.append(("notice", "The signing key matches %s." % PIN_FILE_SHOWN))
        if previous_cert is not None and previous_cert != cert:
            lines.append(("warning",
                "The key matches %s, but the app published as %s was signed with another key "
                "(%s). Phones that have that app cannot update: it must be uninstalled and "
                "installed again." % (PIN_FILE_SHOWN, previous_tag, previous_cert)))
        return True, lines

    if previous is None:
        lines.append(("notice",
            "First build: no app was published before, so this key becomes the app's key. "
            "Its fingerprint is %s. After this build, save that one line as %s so the key can "
            "never change by accident." % (cert, PIN_FILE_SHOWN)))
        return True, lines

    if previous_cert is None:
        lines.append(("error",
            "An app is already published as %s, but its version.json does not say which key "
            "signed it, so this key cannot be checked. Save the right fingerprint as %s "
            "(android/signing/README.md says how to read it from the app) and run this again. "
            "Nothing was signed and nothing was published." % (previous_tag, PIN_FILE_SHOWN)))
        return False, lines

    if previous_cert != cert:
        lines.append(("error",
            "The signing key is not the app's key. The app published as %s was signed with %s, "
            "but the secret ANDROID_KEY_PASSPHRASE now gives %s. The secret was probably changed "
            "or typed differently. Put the first passphrase back and run this again. "
            "Nothing was signed and nothing was published." % (previous_tag, previous_cert, cert)))
        return False, lines

    lines.append(("notice",
        "The signing key matches the app published as %s. Tip: save the line %s as %s so the "
        "check no longer depends on the releases." % (previous_tag, cert, PIN_FILE_SHOWN)))
    return True, lines


def gh(arguments, binary=False):
    """Run gh and give back what it printed. Stop when GitHub could not be asked."""
    try:
        done = subprocess.run(["gh"] + arguments, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                              check=False, timeout=120)
    except (OSError, subprocess.TimeoutExpired) as error:
        raise Stop("GitHub could not be asked about earlier releases (%s). Run this again."
                   % type(error).__name__)
    if done.returncode != 0:
        detail = done.stderr.decode("utf-8", "replace").strip().splitlines()
        raise Stop("GitHub could not be asked about earlier releases (%s). Run this again."
                   % (detail[-1] if detail else "gh exit %d" % done.returncode))
    return done.stdout if binary else done.stdout.decode("utf-8", "replace")


def find_previous(repo):
    """None when no app was ever published, else {"tag": …, "cert": hex or None}."""
    if not re.match(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$", repo or ""):
        raise Stop("The repository name is missing (--repo owner/name).")
    try:
        releases = json.loads(gh(["api", "repos/%s/releases?per_page=100" % repo]))
    except ValueError:
        raise Stop("GitHub's list of releases could not be read. Run this again.")
    release = newest_app_release(releases)
    if release is None:
        return None
    previous = {"tag": release["tag_name"], "cert": None}
    asset = asset_named(release, JSON_NAME)
    if asset and isinstance(asset.get("id"), int) and int(asset.get("size") or 0) <= MAX_JSON_BYTES:
        raw = gh(["api", "-H", "Accept: application/octet-stream",
                  "repos/%s/releases/assets/%d" % (repo, asset["id"])], binary=True)
        if len(raw) <= MAX_JSON_BYTES:
            previous["cert"] = cert_from_version_json(raw)
    return previous


def show(lines):
    on_github = os.environ.get("GITHUB_ACTIONS") == "true"
    for kind, text in lines:
        if on_github:
            # one line per message; % and line breaks are escaped as GitHub asks
            safe = text.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
            print("::%s title=Signing key::%s" % (kind, safe))
        else:
            print("%s: %s" % (kind, text))
    sys.stdout.flush()


def self_test():
    a, b = "a" * 64, "b" * 64
    cases = [
        # name, cert, pin, previous, expected ok, expected kinds
        ("first build", a, None, None, True, ["notice"]),
        ("pin matches, nothing published", a, a, None, True, ["notice"]),
        ("pin matches, same key published", a, a, {"tag": "app-v3", "cert": a}, True, ["notice"]),
        ("pin differs", a, b, None, False, ["error"]),
        ("pin differs although the release matches", a, b, {"tag": "app-v3", "cert": a}, False, ["error"]),
        ("pin matches, another key published", a, a, {"tag": "app-v3", "cert": b}, True, ["notice", "warning"]),
        ("no pin, release matches", a, None, {"tag": "app-v3", "cert": a}, True, ["notice"]),
        ("no pin, release differs", a, None, {"tag": "app-v3", "cert": b}, False, ["error"]),
        ("no pin, release does not say", a, None, {"tag": "app-v3", "cert": None}, False, ["error"]),
        ("pin matches, release does not say", a, a, {"tag": "app-v3", "cert": None}, True, ["notice"]),
    ]
    problems = []
    for name, cert, pin, previous, want_ok, want_kinds in cases:
        ok, lines = decide(cert, pin, previous)
        if ok != want_ok or [kind for kind, _ in lines] != want_kinds:
            problems.append("%s: got %s %s" % (name, ok, [kind for kind, _ in lines]))
    if clean_fingerprint("AB:" * 31 + "AB") != "ab" * 32 or clean_fingerprint("ab" * 31) is not None:
        problems.append("fingerprints are not read as expected")
    releases = [
        {"tag_name": "app-v9", "draft": True, "assets": []},
        {"tag_name": "app-v2", "draft": False, "assets": []},
        {"tag_name": "app-v10", "draft": False, "assets": [{"name": JSON_NAME, "id": 5, "size": 10}]},
        {"tag_name": "v99", "draft": False, "assets": []},
        {"tag_name": "app-v3x", "draft": False, "assets": []},
    ]
    newest = newest_app_release(releases)
    if not newest or newest["tag_name"] != "app-v10" or asset_named(newest, JSON_NAME)["id"] != 5:
        problems.append("the newest published app is not found as expected")
    if newest_app_release([]) is not None or newest_app_release([{"tag_name": "v1"}]) is not None:
        problems.append("a release that is not an app counted as one")
    if cert_from_version_json(json.dumps({"certSha256": a}).encode()) != a:
        problems.append("certSha256 is not read from version.json")
    for raw in (b"", b"not json", b"[]", b'{"certSha256": 5}', b'{"certSha256": "zz"}', b"\xff\xfe"):
        if cert_from_version_json(raw) is not None:
            problems.append("a broken version.json gave a fingerprint: %r" % raw)
    for problem in problems:
        print("check_pin SELF-TEST FAILED: " + problem, file=sys.stderr)
    if not problems:
        print("check_pin: self-test passed", file=sys.stderr)
    return 1 if problems else 0


def main(argv):
    parser = argparse.ArgumentParser(prog="check_pin.py", description=__doc__.splitlines()[0])
    parser.add_argument("--self-test", action="store_true", help="check the decision rules")
    parser.add_argument("--cert", help="the fingerprint printed by signing_key.py")
    parser.add_argument("--repo", default=os.environ.get("GITHUB_REPOSITORY", ""),
                        help="owner/name (default: GITHUB_REPOSITORY)")
    parser.add_argument("--pin-file", default=os.path.join(
        os.path.dirname(os.path.abspath(__file__)), "..", "signing", "cert-sha256.txt"))
    args = parser.parse_args(argv)
    if args.self_test:
        return self_test()
    try:
        cert = clean_fingerprint(args.cert or "")
        if cert is None:
            raise Stop("The key's fingerprint is missing or is not 64 hex characters (--cert).")
        pin = read_pin(args.pin_file)
        extra = []
        if pin is not None and pin != cert:
            previous = None          # the pin file already says no: no need to ask GitHub
        elif pin is not None:
            try:                     # the pin file decides; the releases are only looked at for a warning
                previous = find_previous(args.repo)
            except Stop as stop:
                previous = None
                extra.append(("warning", "The pin file was checked, the earlier releases were not: %s" % stop))
        else:
            previous = find_previous(args.repo)
        ok, lines = decide(cert, pin, previous)
        lines += extra
    except Stop as stop:
        ok, lines = False, [("error", str(stop))]
    show(lines)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
