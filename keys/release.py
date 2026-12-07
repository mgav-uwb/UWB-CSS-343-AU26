#!/usr/bin/env python3
"""CSS 343 AU26: which answer keys are open, and their pages.

Run by .github/workflows/pages.yml in the public repository, which builds the site
on every push and every 15 minutes. keys/release.json lists every key: its
encrypted file (keys/enc/), the page it becomes (keys/released/), and the times it
opens and closes, in UTC. A key is open from its release time until its close time
(one week after the final). Open keys are decrypted into the built site only;
nothing decrypted is ever committed, so a key that closes is simply left out of
the next build.

    python3 keys/release.py --due [--now 2026-12-08T00:00:00Z]
        print the ids of the open keys, space-separated (no passphrase needed)
    QUIZ_KEYS_PASSPHRASE=... python3 keys/release.py --out DIR [--now ...]
        decrypt the open keys into DIR/<id>.html and write DIR/manifest.json

Built by tools/build-student-keys.py in the private repository; the parameters
below must match its encryption.
"""
import datetime
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CIPHER = ["-aes-256-cbc", "-pbkdf2", "-iter", "600000", "-md", "sha256", "-a"]
MARK = "<!-- css343 student answer key -->"


def utc(text):
    return datetime.datetime.strptime(text, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=datetime.timezone.utc)


def arg(name):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else None


def main():
    now = utc(arg("--now")) if arg("--now") else datetime.datetime.now(datetime.timezone.utc)
    keys = json.load(open(os.path.join(HERE, "release.json"), encoding="utf-8"))["keys"]
    due = [k for k in keys if utc(k["release_utc"]) <= now < utc(k["close_utc"])]
    if "--due" in sys.argv:
        print(" ".join(k["id"] for k in due))
        return
    out = arg("--out")
    if not out:
        sys.exit(__doc__)
    if due and not os.environ.get("QUIZ_KEYS_PASSPHRASE"):
        sys.exit("QUIZ_KEYS_PASSPHRASE is not set: add it as a repository secret")
    os.makedirs(out, exist_ok=True)
    for k in due:
        run = subprocess.run(["openssl", "enc", "-d", *CIPHER, "-pass", "env:QUIZ_KEYS_PASSPHRASE",
                              "-in", os.path.join(ROOT, k["enc"])], capture_output=True)
        page = run.stdout.decode("utf-8", "replace") if run.returncode == 0 else ""
        if MARK not in page:
            sys.exit(f"{k['id']}: did not decrypt to an answer key page (wrong passphrase?)")
        open(os.path.join(out, os.path.basename(k["page"])), "w", encoding="utf-8").write(page)
        print(f"  {k['id']}: open until {k['close_utc']}")
    for k in keys:
        if k not in due:
            print(f"  {k['id']}: closed (opens {k['release_utc']}, closes {k['close_utc']})")
    json.dump({"released": [k["id"] for k in due]}, open(os.path.join(out, "manifest.json"), "w"))


if __name__ == "__main__":
    main()
