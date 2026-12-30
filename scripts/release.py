"""Operator client for signed website-only releases. No signing keys or platform checkout."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import zipfile

from archive import archive

ROOT = Path(__file__).resolve().parents[1]
PLATFORM = {"api", "gateway", "build-agent", "publisher", "migrate", "invite", "prewarm"}
STATUS = {"check": "verified", "review": "review", "prepare-web": "prepared",
          "submit": "signed", "verify-web": "previewed", "deploy-web": "deployed",
          "rollback-web": "restored", "recover-web": "recovered"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def version(name):
    require(re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,47}", name)
            and not name.endswith("-rescue"), "invalid release name")
    return name


def sha(data):
    return hashlib.sha256(data).hexdigest()


def remote(action, name=None, data=b""):
    config = Path(os.environ.get("DEPLOYPOP_OPERATOR_SSH_CONFIG", ""))
    require(config.is_absolute(), "use an absolute DEPLOYPOP_OPERATOR_SSH_CONFIG")
    info = config.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_uid == os.getuid()
            and stat.S_IMODE(info.st_mode) == 0o600, "expected your private 0600 SSH config")
    require(action in STATUS, "invalid action")
    args = ["/usr/bin/ssh", "-F", config, "-T", "-oBatchMode=yes", "-oStrictHostKeyChecking=yes",
            "-oForwardAgent=no", "-oClearAllForwardings=yes", "-oConnectTimeout=10",
            "deploypop-release", "sudo", "-n", "/usr/local/sbin/deploypop-release", action]
    if name is not None:
        args.append(version(name))
    result = subprocess.run(args, input=data, stdout=subprocess.PIPE, check=True, timeout=1200)
    receipt = json.loads(result.stdout)
    require(receipt["status"] == STATUS[action] and (not name or receipt["version"] == name)
            and re.fullmatch("[0-9a-f]{64}", receipt["digest"]), "unexpected receipt")
    return receipt


def review(receipt):
    result = remote("review", version(receipt["version"]))
    raw = base64.b64decode(result["document"], validate=True)
    plan = json.loads(raw)
    require(sha(raw) == result["digest"] == receipt["digest"]
            and plan["version"] == receipt["version"]
            and plan["generation"] == receipt["generation"] == result["generation"]
            and plan["format"] == 1, "inconsistent review document")
    return raw, plan


def prepare(name, directory):
    directory = directory.resolve()
    require(not directory.is_relative_to(ROOT), "store review material outside the checkout")
    directory.mkdir(mode=0o700)
    bundle = directory/"website.zip"
    archive(bundle)
    source = bundle.read_bytes()
    require(len(source) <= 25 << 20, "website archive too large")
    current = remote("check")
    parent, old = review(current)
    receipt = remote("prepare-web", name, source)
    candidate, new = review(receipt)
    require(new["parent"] == sha(parent) and new["generation"] > old["generation"]
            and new["architecture"] == old["architecture"] and new["history"] == old["history"]
            and new["builder"] == old["roles"]["build-agent"]["sha256"]
            and "recovery_for" not in new, "unexpected parent, schema or builder")
    require(set(new["roles"]) == set(old["roles"]) == PLATFORM | {"website"}
            and all(new["roles"][r] == old["roles"][r] for r in PLATFORM), "platform change")
    web = new["roles"]["website"]
    require(web["Source"] == sha(source) and re.fullmatch("sha256:[0-9a-f]{64}", web["image_id"])
            and re.fullmatch("[0-9a-f]{64}", web["sha256"]), "wrong website artifact")
    with zipfile.ZipFile(bundle) as z:
        page = z.read("public/index.html").replace(
            b"<head>", b'<head><meta name="deploypop-web" content="enabled">', 1)
        require(new["homepage"] == sha(page)
                and new["website_only"] == {"guide": sha(z.read("public/deploy.md"))},
                "wrong website or guide")
    (directory/"parent.json").write_bytes(parent)
    (directory/"candidate.json").write_bytes(candidate)
    return receipt


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    for action in ("prepare", "verify", "deploy", "rollback", "recover", "check"):
        cmd = commands.add_parser(action)
        if action not in ("recover", "check"):
            cmd.add_argument("name", type=version)
        if action in ("prepare", "verify"):
            cmd.add_argument("path", type=Path, help="new review directory or detached signature file")
    args = parser.parse_args()
    if args.action == "prepare":
        result = prepare(args.name, args.path)
    elif args.action == "verify":
        signature = args.path.read_bytes()
        require(len(signature) == 64, "expected detached Ed25519 signature")
        signed = remote("submit", args.name, signature)
        result = remote("verify-web", args.name)
        require(result["digest"] == signed["digest"], "preview digest mismatch")
    elif args.action in ("check", "recover"):
        result = remote("check" if args.action == "check" else "recover-web")
    else:
        result = remote(args.action+"-web", args.name)
    print(json.dumps(result))


if __name__ == "__main__":
    try:
        main()
    except (OSError, KeyError, ValueError, subprocess.SubprocessError) as error:
        raise SystemExit(f"Release unverified ({type(error).__name__}). Check state before retrying.")
