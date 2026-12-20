#!/usr/bin/env python3
"""Tests for the small build tools in this folder. No secret and no network needed.

  python3 android/tools/test_tools.py

signing_key.py is run with made-up passphrases, check_pin.py with a pretend "gh"
command that answers from a file, write_version_json.py with a pretend APK.
The build runs this before anything is signed.
"""

import json
import os
import stat
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
SIGNING_KEY = os.path.join(HERE, "signing_key.py")
CHECK_PIN = os.path.join(HERE, "check_pin.py")
WRITE_JSON = os.path.join(HERE, "write_version_json.py")

A = "a" * 64
B = "b" * 64

# A pretend gh: "gh api repos/x/y/releases?per_page=100" prints $FAKE_GH/releases.json,
# "gh api -H … repos/x/y/releases/assets/<id>" prints $FAKE_GH/asset-<id>; a file
# $FAKE_GH/fail makes every call fail the way a network error would.
FAKE_GH = r"""#!/usr/bin/env python3
import os, sys
root = os.environ["FAKE_GH"]
with open(os.path.join(root, "calls.txt"), "a") as log:
    log.write(" ".join(sys.argv[1:]) + "\n")
if os.path.exists(os.path.join(root, "fail")):
    sys.stderr.write("HTTP 502: Bad Gateway\n"); sys.exit(1)
target = sys.argv[-1]
if target.endswith("/releases?per_page=100"):
    name = "releases.json"
elif "/releases/assets/" in target:
    name = "asset-" + target.rsplit("/", 1)[1]
else:
    sys.stderr.write("unexpected call\n"); sys.exit(2)
with open(os.path.join(root, name), "rb") as handle:
    sys.stdout.buffer.write(handle.read())
"""


def run(script, arguments, env=None, extra_path=None):
    full = {key: value for key, value in os.environ.items()
            if key not in ("ANDROID_KEY_PASSPHRASE", "ANDROID_KEYSTORE_PASSWORD", "GITHUB_ACTIONS",
                           "GITHUB_REPOSITORY", "APP_NOTES")}
    if extra_path:
        full["PATH"] = extra_path + os.pathsep + full.get("PATH", "")
    full.update(env or {})
    done = subprocess.run([sys.executable, script] + arguments, env=full,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
    return done.returncode, done.stdout.decode("utf-8"), done.stderr.decode("utf-8")


class SigningKey(unittest.TestCase):
    PASSPHRASE = "made-up passphrase for the tests 42"

    def test_self_test_passes(self):
        code, out, err = run(SIGNING_KEY, ["--self-test"])
        self.assertEqual(code, 0, err)
        self.assertEqual(out, "")

    def test_same_passphrase_same_fingerprint_and_only_that_on_stdout(self):
        with tempfile.TemporaryDirectory() as folder:
            prints = []
            for name, password in (("one.p12", "first-password-1"), ("two.p12", "second-password-2")):
                path = os.path.join(folder, name)
                code, out, err = run(SIGNING_KEY, ["--out", path], {
                    "ANDROID_KEY_PASSPHRASE": self.PASSPHRASE, "ANDROID_KEYSTORE_PASSWORD": password})
                self.assertEqual(code, 0, err)
                self.assertRegex(out, r"\A[0-9a-f]{64}\n\Z")
                self.assertEqual(err, "")
                self.assertEqual(stat.S_IMODE(os.stat(path).st_mode), 0o600)
                self.assertGreater(os.path.getsize(path), 500)
                prints.append(out)
            self.assertEqual(prints[0], prints[1])
            code, out, err = run(SIGNING_KEY, ["--fingerprint"], {"ANDROID_KEY_PASSPHRASE": self.PASSPHRASE})
            self.assertEqual((code, out), (0, prints[0]), err)
            self.assertEqual(sorted(os.listdir(folder)), ["one.p12", "two.p12"])

    def test_short_passphrase_is_refused_and_never_shown(self):
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "k.p12")
            code, out, err = run(SIGNING_KEY, ["--out", path], {
                "ANDROID_KEY_PASSPHRASE": "Sh0rt-Secret!", "ANDROID_KEYSTORE_PASSWORD": "some-password"})
            self.assertEqual(code, 2)
            self.assertEqual(out, "")
            self.assertIn("at least 16 characters", err)
            self.assertNotIn("Sh0rt-Secret!", err)
            self.assertEqual(os.listdir(folder), [])

    def test_other_refusals(self):
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "k.p12")
            cases = [
                ({}, "is missing"),
                ({"ANDROID_KEY_PASSPHRASE": self.PASSPHRASE + "\n", "ANDROID_KEYSTORE_PASSWORD": "some-password"},
                 "starts or ends"),
                ({"ANDROID_KEY_PASSPHRASE": self.PASSPHRASE}, "keystore password is missing"),
                ({"ANDROID_KEY_PASSPHRASE": self.PASSPHRASE, "ANDROID_KEYSTORE_PASSWORD": "abc"},
                 "at least 6"),
            ]
            for env, expected in cases:
                code, out, err = run(SIGNING_KEY, ["--out", path], env)
                self.assertEqual((code, out), (2, ""), err)
                self.assertIn(expected, err)
                self.assertNotIn(self.PASSPHRASE, err)
                self.assertEqual(os.listdir(folder), [])

    def test_secrets_are_not_taken_from_the_command_line(self):
        code, out, err = run(SIGNING_KEY, ["--fingerprint", self.PASSPHRASE])
        self.assertNotEqual(code, 0)
        self.assertEqual(out, "")


class CheckPin(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        root = self.folder.name
        self.bin = os.path.join(root, "bin")
        self.data = os.path.join(root, "data")
        os.makedirs(self.bin)
        os.makedirs(self.data)
        gh = os.path.join(self.bin, "gh")
        with open(gh, "w") as handle:
            handle.write(FAKE_GH.replace("#!/usr/bin/env python3", "#!" + sys.executable, 1))
        os.chmod(gh, 0o755)
        self.pin = os.path.join(root, "cert-sha256.txt")
        self.releases([])

    def releases(self, items):
        with open(os.path.join(self.data, "releases.json"), "w") as handle:
            json.dump(items, handle)

    def published(self, tag, cert, asset_id=77):
        body = json.dumps({"versionCode": 3, "certSha256": cert}).encode()
        with open(os.path.join(self.data, "asset-%d" % asset_id), "wb") as handle:
            handle.write(body)
        return {"tag_name": tag, "draft": False, "assets": [
            {"name": "indi-city.apk", "id": asset_id + 1, "size": 1000},
            {"name": "version.json", "id": asset_id, "size": len(body)}]}

    def check(self, cert=A, github=False):
        env = {"FAKE_GH": self.data}
        if github:
            env["GITHUB_ACTIONS"] = "true"
        return run(CHECK_PIN, ["--cert", cert, "--repo", "someone/some-repo", "--pin-file", self.pin],
                   env, extra_path=self.bin)

    def calls(self):
        path = os.path.join(self.data, "calls.txt")
        if not os.path.exists(path):
            return []
        with open(path) as handle:
            return handle.read().splitlines()

    def test_self_test_passes(self):
        code, out, err = run(CHECK_PIN, ["--self-test"])
        self.assertEqual(code, 0, err)

    def test_first_build_is_accepted(self):
        code, out, err = self.check()
        self.assertEqual(code, 0, out + err)
        self.assertIn("First build", out)
        self.assertIn(A, out)

    def test_matching_pin(self):
        with open(self.pin, "w") as handle:
            handle.write("# the app's key\n" + A.upper() + "\n")
        code, out, err = self.check()
        self.assertEqual(code, 0, out + err)
        self.assertIn("matches", out)

    def test_mismatching_pin_stops_without_asking_github(self):
        with open(self.pin, "w") as handle:
            handle.write(B + "\n")
        self.releases([self.published("app-v3", A)])
        code, out, err = self.check(github=True)
        self.assertEqual(code, 1)
        self.assertIn("::error title=Signing key::", out)
        self.assertIn("ANDROID_KEY_PASSPHRASE", out)
        self.assertEqual(self.calls(), [])

    def test_broken_pin_file_stops(self):
        for text in ("", "# only a note\n", "abc\n", A + "\n" + B + "\n"):
            with open(self.pin, "w") as handle:
                handle.write(text)
            code, out, err = self.check()
            self.assertEqual(code, 1, repr(text))
            self.assertIn("exactly one fingerprint", out)

    def test_previous_release_matches(self):
        self.releases([{"tag_name": "v1.0", "draft": False, "assets": []},
                       self.published("app-v2", B, asset_id=11),
                       self.published("app-v12", A, asset_id=22),
                       {"tag_name": "app-v13", "draft": True, "assets": []}])
        code, out, err = self.check()
        self.assertEqual(code, 0, out + err)
        self.assertIn("app-v12", out)
        self.assertTrue(self.calls()[-1].endswith("/releases/assets/22"))

    def test_previous_release_differs(self):
        self.releases([self.published("app-v12", B)])
        code, out, err = self.check()
        self.assertEqual(code, 1)
        self.assertIn("app-v12", out)
        self.assertIn("Nothing was signed", out)

    def test_previous_release_without_a_fingerprint_stops(self):
        self.releases([{"tag_name": "app-v4", "draft": False,
                        "assets": [{"name": "indi-city.apk", "id": 5, "size": 1000}]}])
        code, out, err = self.check()
        self.assertEqual(code, 1)
        self.assertIn("does not say which key", out)

    def test_pin_matches_but_another_key_was_published(self):
        with open(self.pin, "w") as handle:
            handle.write(A + "\n")
        self.releases([self.published("app-v12", B)])
        code, out, err = self.check()
        self.assertEqual(code, 0, out + err)
        self.assertIn("warning", out)

    def test_github_not_answering_stops_when_there_is_no_pin(self):
        open(os.path.join(self.data, "fail"), "w").close()
        code, out, err = self.check()
        self.assertEqual(code, 1)
        self.assertIn("could not be asked", out)

    def test_github_not_answering_is_only_a_warning_with_a_matching_pin(self):
        with open(self.pin, "w") as handle:
            handle.write(A + "\n")
        open(os.path.join(self.data, "fail"), "w").close()
        code, out, err = self.check()
        self.assertEqual(code, 0, out + err)
        self.assertIn("warning", out)

    def test_bad_fingerprint_argument(self):
        code, out, err = self.check(cert="1234")
        self.assertEqual(code, 1)


class WriteVersionJson(unittest.TestCase):
    def write(self, notes=None, extra=None, code="12", name="1.0.12"):
        with tempfile.TemporaryDirectory() as folder:
            apk = os.path.join(folder, "indi-city.apk")
            with open(apk, "wb") as handle:
                handle.write(b"abc")
            out_path = os.path.join(folder, "version.json")
            env = {} if notes is None else {"APP_NOTES": notes}
            result = run(WRITE_JSON, ["--apk", apk, "--out", out_path, "--version-code", code,
                                      "--version-name", name, "--cert-sha256", A] + (extra or []), env)
            data = None
            if os.path.exists(out_path):
                with open(out_path, "rb") as handle:
                    raw = handle.read()
                raw.decode("ascii")
                data = json.loads(raw)
            return result, data

    def test_shape(self):
        (code, out, err), data = self.write("  Voices\tfrom the phone\r\nsecond line \u2764  ")
        self.assertEqual(code, 0, err)
        self.assertEqual(list(data), ["versionCode", "versionName", "size", "sha256", "certSha256", "minSdk", "notes"])
        self.assertEqual(data["versionCode"], 12)
        self.assertEqual(data["versionName"], "1.0.12")
        self.assertEqual(data["size"], 3)
        self.assertEqual(data["sha256"], "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
        self.assertEqual(data["certSha256"], A)
        self.assertEqual(data["minSdk"], 29)
        self.assertEqual(data["notes"], "Voices from the phone second line \u2764")

    def test_notes_fallback_and_length(self):
        (code, out, err), data = self.write()
        self.assertEqual(data["notes"], "Version 1.0.12")
        (code, out, err), data = self.write("x" * 500)
        self.assertEqual(len(data["notes"]), 200)

    def test_bad_numbers_are_refused(self):
        for code_text in ("0", "-1", "1.5", "abc", "99999999999"):
            (code, out, err), data = self.write(code=code_text)
            self.assertEqual(code, 1, code_text)
            self.assertIsNone(data)
        (code, out, err), data = self.write(name="1.0 12; rm")
        self.assertEqual(code, 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
