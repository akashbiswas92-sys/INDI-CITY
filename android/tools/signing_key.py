#!/usr/bin/env python3
"""The Android app's signing key, made from one passphrase.

Android installs an update only when it is signed with the same key as the app
that is already on the phone. This script makes that key again, the same every
time, from the passphrase kept in the repository secret ANDROID_KEY_PASSPHRASE.
So the passphrase IS the key: keep a copy somewhere safe and never change it.

How the key is made (this is the recipe; changing any of it changes the key):
  1. scrypt(passphrase as UTF-8, salt "indi-city-android-signing-key-v1",
     N=2^17, r=8, p=1) gives 48 bytes.
  2. Those bytes, as a number mod (n-1) plus 1, are a P-256 private key.
  3. A certificate signed by that key itself: CN=INDI CITY, serial 1, valid
     2026-01-01 to 2126-01-01, ECDSA with SHA-256, deterministic (RFC 6979).
The certificate is the same byte for byte on every run, so its SHA-256
fingerprint is the app's fixed identity (android/signing/README.md).

Use (the secrets come from the environment, never from the command line):

  python3 signing_key.py --self-test
      Checks that this Python and this "cryptography" still make the expected
      key from a public test passphrase. Run it before anything is signed.

  ANDROID_KEY_PASSPHRASE=... python3 signing_key.py --fingerprint
      Prints the certificate SHA-256 (64 lower-case hex characters). Writes nothing.

  ANDROID_KEY_PASSPHRASE=... ANDROID_KEYSTORE_PASSWORD=... \\
      python3 signing_key.py --out /some/private/place/release.p12
      Writes a PKCS12 keystore (alias "indicity") protected by the given
      password, and prints the certificate SHA-256. The password only protects
      that one file: a fresh random one per run is right.

Standard output carries the fingerprint and nothing else. Messages go to
standard error. The passphrase is never printed.

Needs Python 3 and the "cryptography" package. The build pins exact versions
(android/tools/requirements.txt); the self-test says so if another version
would make a different key.
"""

import argparse
import datetime
import hashlib
import os
import sys
import unicodedata

try:
    import cryptography
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives.serialization import pkcs12
    from cryptography.x509.oid import NameOID
except ImportError:  # pragma: no cover - plain message instead of a traceback
    sys.stderr.write(
        "signing_key: the Python package 'cryptography' is missing. "
        "Install it with: pip install -r android/tools/requirements.txt\n"
    )
    sys.exit(2)

PASSPHRASE_ENV = "ANDROID_KEY_PASSPHRASE"
STORE_PASSWORD_ENV = "ANDROID_KEYSTORE_PASSWORD"
MIN_PASSPHRASE_CHARS = 16

ALIAS = "indicity"
SALT = b"indi-city-android-signing-key-v1"
SCRYPT_N = 2 ** 17
SCRYPT_R = 8
SCRYPT_P = 1
# the order of the P-256 group
P256_N = 0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551
COMMON_NAME = "INDI CITY"
NOT_BEFORE = datetime.datetime(2026, 1, 1, tzinfo=datetime.timezone.utc)
NOT_AFTER = datetime.datetime(2126, 1, 1, tzinfo=datetime.timezone.utc)

# The self-test: a PUBLIC passphrase (not a secret, never use it for a real app)
# and the certificate fingerprint it must give. Worked out with Python 3.13 and
# cryptography 50.0.1. If a newer library gives another value, real keys would
# change too: do not sign with it, stay on the pinned versions.
SELF_TEST_PASSPHRASE = "indi-city self-test passphrase (public, not a secret)"
SELF_TEST_FINGERPRINT = "1ac94105a1918ce0cef1f4a8d9f0183ff8ccbf9e95d1e683d9b70b5dceae8e4b"


class Refused(Exception):
    """A plain message for the person running the build; nothing was made."""


def say(text):
    sys.stderr.write("signing_key: " + text + "\n")


def clean_passphrase(passphrase):
    """The passphrase exactly as it will be used, or Refused with plain words."""
    if passphrase is None or passphrase == "":
        raise Refused(
            "the passphrase is missing. It is read from the environment variable "
            + PASSPHRASE_ENV + " (in GitHub: the repository secret of that name)."
        )
    # the same letters typed on different keyboards must give the same key
    passphrase = unicodedata.normalize("NFC", passphrase)
    if passphrase != passphrase.strip():
        raise Refused(
            "the passphrase starts or ends with a space or a line break. "
            "Save the secret again without it."
        )
    if any(unicodedata.category(ch) in ("Cc", "Zl", "Zp") for ch in passphrase):
        raise Refused(
            "the passphrase has a line break or a tab inside it. "
            "Save the secret again as one line."
        )
    if len(passphrase) < MIN_PASSPHRASE_CHARS:
        raise Refused(
            "the passphrase is too short. It must be at least %d characters. "
            "Nothing was made." % MIN_PASSPHRASE_CHARS
        )
    return passphrase


def derive_key(passphrase):
    raw = hashlib.scrypt(
        passphrase.encode("utf-8"),
        salt=SALT,
        n=SCRYPT_N,
        r=SCRYPT_R,
        p=SCRYPT_P,
        maxmem=2 ** 28,
        dklen=48,
    )
    return ec.derive_private_key(int.from_bytes(raw, "big") % (P256_N - 1) + 1, ec.SECP256R1())


def make_certificate(key):
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, COMMON_NAME)])
    return (
        x509.CertificateBuilder()
        .subject_name(name)
        .issuer_name(name)
        .public_key(key.public_key())
        .serial_number(1)
        .not_valid_before(NOT_BEFORE)
        .not_valid_after(NOT_AFTER)
        .sign(key, hashes.SHA256(), ecdsa_deterministic=True)
    )


def fingerprint(certificate):
    return certificate.fingerprint(hashes.SHA256()).hex()


def keystore_bytes(key, certificate, store_password):
    return pkcs12.serialize_key_and_certificates(
        ALIAS.encode("ascii"),
        key,
        certificate,
        None,
        serialization.BestAvailableEncryption(store_password.encode("utf-8")),
    )


def write_private_file(path, data):
    """Write so that only this user can read it, and never leave half a file."""
    path = os.path.abspath(path)
    folder = os.path.dirname(path)
    if not os.path.isdir(folder):
        raise Refused("the folder for the keystore does not exist: " + folder)
    temp = path + ".part"
    fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    try:
        os.fchmod(fd, 0o600)
        with os.fdopen(fd, "wb") as handle:
            handle.write(data)
        os.replace(temp, path)
    except BaseException:
        try:
            os.unlink(temp)
        except OSError:
            pass
        raise


def self_test():
    say("self-test with Python %s and cryptography %s"
        % (sys.version.split()[0], cryptography.__version__))
    problems = []

    # the refusals
    for bad, why in (
        (None, "a missing passphrase"),
        ("", "an empty passphrase"),
        ("fifteen chars!!", "a passphrase of 15 characters"),
        (" " + SELF_TEST_PASSPHRASE, "a passphrase that starts with a space"),
        (SELF_TEST_PASSPHRASE + "\n", "a passphrase that ends with a line break"),
        ("line one of two\nline two of two", "a passphrase of two lines"),
    ):
        try:
            clean_passphrase(bad)
            problems.append("it accepted " + why)
        except Refused:
            pass
    if clean_passphrase("sixteen chars!!!") != "sixteen chars!!!":
        problems.append("it changed a plain passphrase of 16 characters")
    # "é" typed as one character or as e + accent is the same passphrase
    if clean_passphrase("cafe\u0301 with a long tail") != clean_passphrase("caf\u00e9 with a long tail"):
        problems.append("the same letters typed two ways gave two passphrases")

    # the key and the certificate: the same every time, and the expected ones
    passphrase = clean_passphrase(SELF_TEST_PASSPHRASE)
    key_a = derive_key(passphrase)
    key_b = derive_key(passphrase)
    cert_a = make_certificate(key_a)
    cert_b = make_certificate(key_b)
    der_a = cert_a.public_bytes(serialization.Encoding.DER)
    if der_a != cert_b.public_bytes(serialization.Encoding.DER):
        problems.append("two runs gave two different certificates")
    got = fingerprint(cert_a)
    if got != hashlib.sha256(der_a).hexdigest():
        problems.append("the fingerprint is not the SHA-256 of the certificate")
    if got != SELF_TEST_FINGERPRINT:
        problems.append(
            "the test passphrase gave certificate %s, expected %s: this Python or "
            "this 'cryptography' makes a different key than the pinned versions"
            % (got, SELF_TEST_FINGERPRINT)
        )
    other = fingerprint(make_certificate(derive_key(passphrase + "x")))
    if other == got:
        problems.append("a different passphrase gave the same certificate")

    # the certificate says what it should and is really signed by its own key
    try:
        cert_a.public_key().verify(
            cert_a.signature, cert_a.tbs_certificate_bytes, ec.ECDSA(hashes.SHA256())
        )
    except Exception as error:  # noqa: BLE001 - any failure is a failed test
        problems.append("the certificate's own signature does not check: %s"
                        % type(error).__name__)
    if cert_a.subject.rfc4514_string() != "CN=" + COMMON_NAME or cert_a.subject != cert_a.issuer:
        problems.append("the certificate's name is wrong")
    if cert_a.serial_number != 1:
        problems.append("the certificate's serial number is wrong")
    if (cert_a.not_valid_before_utc, cert_a.not_valid_after_utc) != (NOT_BEFORE, NOT_AFTER):
        problems.append("the certificate's dates are wrong")

    # the keystore can be read back with its password and holds the same key
    try:
        stored = pkcs12.load_pkcs12(
            keystore_bytes(key_a, cert_a, "self-test store password"),
            b"self-test store password",
        )
        if stored.cert is None or stored.cert.friendly_name != ALIAS.encode("ascii"):
            problems.append("the keystore entry is not called '%s'" % ALIAS)
        elif fingerprint(stored.cert.certificate) != got:
            problems.append("the keystore holds a different certificate")
        if stored.key is None or (
            stored.key.private_numbers().private_value
            != key_a.private_numbers().private_value
        ):
            problems.append("the keystore holds a different key")
    except Exception as error:  # noqa: BLE001
        problems.append("the keystore could not be read back: %s" % type(error).__name__)

    if problems:
        for problem in problems:
            say("SELF-TEST FAILED: " + problem)
        say("Do not sign anything with this setup.")
        return 1
    say("self-test passed: the test passphrase gives certificate " + got)
    return 0


def main(argv):
    parser = argparse.ArgumentParser(
        prog="signing_key.py",
        description="Makes the app's signing key from the passphrase in the environment "
                    "variable %s. Prints only the certificate SHA-256." % PASSPHRASE_ENV,
    )
    what = parser.add_mutually_exclusive_group(required=True)
    what.add_argument("--self-test", action="store_true",
                      help="check that this setup makes the expected key (needs no secret)")
    what.add_argument("--fingerprint", action="store_true",
                      help="print the certificate SHA-256 and write nothing")
    what.add_argument("--out", metavar="FILE",
                      help="write a PKCS12 keystore here, protected by the password in the "
                           "environment variable %s" % STORE_PASSWORD_ENV)
    args = parser.parse_args(argv)

    if args.self_test:
        return self_test()

    # take the secrets out of the environment so nothing started later inherits them
    passphrase = os.environ.pop(PASSPHRASE_ENV, None)
    store_password = os.environ.pop(STORE_PASSWORD_ENV, None)
    try:
        passphrase = clean_passphrase(passphrase)
        if args.out:
            if not store_password:
                raise Refused(
                    "the keystore password is missing. It is read from the environment "
                    "variable " + STORE_PASSWORD_ENV + " (any fresh random text)."
                )
            if len(store_password) < 6 or not store_password.isascii() or not store_password.isprintable():
                raise Refused(
                    "the keystore password must be at least 6 plain characters "
                    "(letters and digits are best)."
                )
        key = derive_key(passphrase)
        certificate = make_certificate(key)
        if args.out:
            write_private_file(args.out, keystore_bytes(key, certificate, store_password))
        sys.stdout.write(fingerprint(certificate) + "\n")
        sys.stdout.flush()
        return 0
    except Refused as refusal:
        say(str(refusal))
        return 2
    except Exception as error:  # noqa: BLE001 - no traceback: it could show more than we want
        text = "%s: %s" % (type(error).__name__, error)
        for secret in (passphrase, store_password):
            if secret:
                text = text.replace(secret, "***")
        say("could not make the key (" + text + ")")
        return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
