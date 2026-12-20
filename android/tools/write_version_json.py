#!/usr/bin/env python3
"""Writes version.json, the small file published next to indi-city.apk.

The installed app reads it to learn whether a newer app exists, how big it is
and what its SHA-256 must be before it is installed. The shape is fixed (the
app's updater reads exactly these names):

  {"versionCode": 12, "versionName": "1.0.12", "size": 123456,
   "sha256": "<hex of the apk>", "certSha256": "<hex of the signing certificate>",
   "minSdk": 29, "notes": "one plain line"}

Use:
  python3 write_version_json.py --apk indi-city.apk --out version.json \\
      --version-code 12 --version-name 1.0.12 --cert-sha256 <64 hex> \\
      [--aapt2 /path/to/aapt2] [--package com.indicity.game] [--min-sdk 29]

The notes line comes from the environment variable APP_NOTES (so that odd
characters in it can never be read as part of a command). With --aapt2 the APK
itself is asked for its package name, version and lowest Android version, and
the build stops if they are not the ones expected: a wrongly numbered app is
never published.

Only the Python standard library is used.
"""

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import unicodedata

HEX64 = re.compile(r"^[0-9a-f]{64}$")
MAX_NOTES_CHARS = 200
MAX_VERSION_CODE = 2100000000      # Android's limit


def fail(text):
    sys.stderr.write("write_version_json: " + text + "\n")
    sys.exit(1)


def one_plain_line(text, fallback):
    """One line, no control characters, not too long."""
    text = unicodedata.normalize("NFC", text or "")
    text = "".join(" " if unicodedata.category(ch) in ("Cc", "Cf", "Zl", "Zp") and ch != "\u200d" else ch
                   for ch in text)
    text = " ".join(text.split())
    if len(text) > MAX_NOTES_CHARS:
        text = text[: MAX_NOTES_CHARS - 1].rstrip() + "\u2026"
    return text or fallback


def file_facts(path):
    digest = hashlib.sha256()
    size = 0
    with open(path, "rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
            size += len(block)
    return size, digest.hexdigest()


def badging(aapt2, apk):
    """What the APK says about itself: package, versionCode, versionName, minSdk."""
    try:
        done = subprocess.run([aapt2, "dump", "badging", apk], stdout=subprocess.PIPE,
                              stderr=subprocess.PIPE, check=False, timeout=120)
    except (OSError, subprocess.TimeoutExpired) as error:
        fail("aapt2 could not be run (%s)." % type(error).__name__)
    text = done.stdout.decode("utf-8", "replace")
    if done.returncode != 0:
        fail("aapt2 could not read the APK (exit %d)." % done.returncode)
    package = re.search(r"^package: name='([^']*)' versionCode='([^']*)' versionName='([^']*)'", text, re.M)
    min_sdk = re.search(r"^(?:sdkVersion|minSdkVersion):'([0-9]+)'", text, re.M)
    if not package or not min_sdk:
        fail("the APK does not say its package name, version or lowest Android version.")
    return {
        "package": package.group(1),
        "versionCode": package.group(2),
        "versionName": package.group(3),
        "minSdk": int(min_sdk.group(1)),
    }


def main(argv):
    parser = argparse.ArgumentParser(prog="write_version_json.py", description=__doc__.splitlines()[0])
    parser.add_argument("--apk", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--version-code", required=True)
    parser.add_argument("--version-name", required=True)
    parser.add_argument("--cert-sha256", required=True)
    parser.add_argument("--min-sdk", type=int, default=29)
    parser.add_argument("--package", default="com.indicity.game")
    parser.add_argument("--aapt2", help="path to aapt2: check the APK against the numbers above")
    args = parser.parse_args(argv)

    if not re.match(r"^[1-9][0-9]{0,9}$", args.version_code) or int(args.version_code) > MAX_VERSION_CODE:
        fail("the version code must be a whole number from 1 to %d." % MAX_VERSION_CODE)
    version_code = int(args.version_code)
    version_name = args.version_name
    if not re.match(r"^[0-9A-Za-z][0-9A-Za-z._+-]{0,39}$", version_name):
        fail("the version name must be short and plain, for example 1.0.12.")
    cert = args.cert_sha256.strip().lower()
    if not HEX64.match(cert):
        fail("the certificate fingerprint must be 64 hex characters.")
    if not os.path.isfile(args.apk):
        fail("the APK was not found: " + args.apk)

    min_sdk = args.min_sdk
    if args.aapt2:
        facts = badging(args.aapt2, args.apk)
        if facts["package"] != args.package:
            fail("the APK is '%s', expected '%s'." % (facts["package"], args.package))
        if facts["versionCode"] != str(version_code):
            fail("the APK says version code %s, expected %d." % (facts["versionCode"], version_code))
        if facts["versionName"] != version_name:
            fail("the APK says version name '%s', expected '%s'." % (facts["versionName"], version_name))
        min_sdk = facts["minSdk"]
    if not 1 <= min_sdk <= 1000:
        fail("the lowest Android version (minSdk) is not a sensible number.")

    size, sha256 = file_facts(args.apk)
    if size <= 0:
        fail("the APK is empty.")
    data = {
        "versionCode": version_code,
        "versionName": version_name,
        "size": size,
        "sha256": sha256,
        "certSha256": cert,
        "minSdk": min_sdk,
        "notes": one_plain_line(os.environ.get("APP_NOTES", ""), "Version " + version_name),
    }
    # plain ASCII (other letters as \\uXXXX) so no reader can get the text encoding wrong
    text = json.dumps(data, ensure_ascii=True, separators=(", ", ": ")) + "\n"
    with open(args.out, "w", encoding="ascii", newline="\n") as handle:
        handle.write(text)
    sys.stdout.write(text)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
