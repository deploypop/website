"""Create one reproducible website.zip for the managed platform builder."""
import argparse
import os
from pathlib import Path
import subprocess
import tempfile
import zipfile


def archive(output):
    os.umask(0o077)
    # package-service copies individual runtime files and public assets only.
    with tempfile.TemporaryDirectory() as tmp:
        service = Path(tmp) / "service"
        script = Path(__file__).resolve().with_name("package-service.mjs")
        subprocess.run(["node", script, service], check=True)
        with zipfile.ZipFile(output, "x") as bundle:
            for item in sorted(service.rglob("*")):
                if item.is_symlink():
                    raise ValueError("Unexpected link in service")
                if item.is_file():
                    name = item.relative_to(service).as_posix()
                    bundle.writestr(zipfile.ZipInfo(name), item.read_bytes(), zipfile.ZIP_DEFLATED)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    archive(parser.parse_args().output)
