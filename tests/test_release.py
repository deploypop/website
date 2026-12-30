"""No real SSH, API, DNS, Docker or release credentials."""
import contextlib
import http.client
import io
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/"scripts"))
import release


class ClientTest(unittest.TestCase):
    def test_private_transport(self):
        with TemporaryDirectory() as tmp, patch("subprocess.run") as launch:
            config = Path(tmp)/"operator"
            config.touch(mode=0o600)
            with patch.dict(os.environ, DEPLOYPOP_OPERATOR_SSH_CONFIG=str(config)):
                for value in ("-V", "web;echo", "x-rescue", "a"*49, "../other"):
                    with self.assertRaises(ValueError):
                        release.remote("deploy-web", value)
                config.chmod(0o644)
                with self.assertRaises(ValueError):
                    release.remote("check")
                launch.assert_not_called()

    def test_reject_changed_review(self):
        with patch.object(release, "remote", return_value={"document": "e30=", "digest": "0"*64}):
            with self.assertRaises(ValueError):
                release.review({"version": "two", "digest": "1"*64})

    def test_no_review_in_checkout(self):
        with self.assertRaises(ValueError):
            release.prepare("two", release.ROOT/"dist"/"review")

    @unittest.skipUnless(os.getenv("DEPLOYPOP_SERVER_SOURCE"), "optional paired publisher test")
    def test_paired_release(self):
        sys.path.insert(0, str(Path(os.environ["DEPLOYPOP_SERVER_SOURCE"])/"deploy/platform"))
        from test_website_release import WebsiteRelease
        fixture = WebsiteRelease()
        self.addCleanup(fixture.doCleanups)
        fixture.setUp()
        original = subprocess.run
        config = fixture.root/"operator"
        config.touch(mode=0o600)
        review = fixture.root/"review"

        def transport(args, **options):
            if args[0] != "/usr/bin/ssh":
                return original(args, **options)
            self.assertIn("-oStrictHostKeyChecking=yes", args)
            action, *name = args[args.index("/usr/local/sbin/deploypop-release")+1:]
            with contextlib.redirect_stdout(io.StringIO()):
                result = fixture.command(action, *name, data=options["input"])
            return subprocess.CompletedProcess(args, 0, stdout=json.dumps(result).encode())

        def command(*args):
            out = io.StringIO()
            with patch.object(sys, "argv", ["release.py", *args]), contextlib.redirect_stdout(out):
                release.main()
            return json.loads(out.getvalue())["status"]

        with patch.dict(os.environ, DEPLOYPOP_OPERATOR_SSH_CONFIG=str(config)), \
                patch("subprocess.run", side_effect=transport):
            self.assertEqual(command("prepare", "two", str(review)), "prepared")
            self.assertEqual(fixture.host.built, ["website"])
            signature = review/"candidate.sig"
            original(["openssl", "pkeyutl", "-sign", "-rawin", "-inkey", fixture.root/"key",
                      "-in", review/"candidate.json", "-out", signature], check=True)
            self.assertEqual(command("verify", "two", str(signature)), "previewed")
            self.assertFalse(fixture.host.switched)
            self.check_pages(review)
            self.assertEqual(command("deploy", "two"), "deployed")
            self.assertEqual(command("rollback", "one"), "restored")
            self.assertEqual(fixture.host.switched, ["two", "one"])

    def check_pages(self, review):
        plan = json.loads((review/"candidate.json").read_bytes())
        with zipfile.ZipFile(review/"website.zip") as z:
            z.extractall(review/"service")
        script = """
            process.env.DEPLOYPOP_WEB_ASSETS=process.cwd()+'/public/'
            const {website}=await import('./serve.mjs')
            const s=website({origin:'https://hello.apps.deploypop.com',api:'http://127.0.0.1:1'})
            s.listen(0,'127.0.0.1',()=>console.log(s.address().port))
        """
        with subprocess.Popen(["node", "--input-type=module", "-e", script], cwd=review/"service",
                              stdout=subprocess.PIPE, env={"PATH": os.environ["PATH"]}) as proc:
            try:
                port = int(proc.stdout.readline())
                for host in ("hello.apps.deploypop.com", "deploypop.com"):
                    for path, mime, expected in (("/", "text/html", plan["homepage"]),
                            ("/deploy", "text/markdown", plan["website_only"]["guide"])):
                        conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
                        try:
                            conn.request("GET", path, headers={"Host": host})
                            response = conn.getresponse()
                            self.assertEqual(response.status, 200)
                            self.assertEqual(response.headers.get_content_type(), mime)
                            self.assertEqual(release.sha(response.read()), expected)
                        finally:
                            conn.close()
            finally:
                proc.terminate()
