// Run through a test overlay in the server checkout. No container, registry or deployment.
package agent

import (
	"archive/tar"
	"bytes"
	"os"
	"path/filepath"
	"testing"
)

func TestWebsiteStaticBuild(t *testing.T) {
	root := os.Getenv("TEST_WEBSITE_PATH")
	entries, err := os.ReadDir(root)
	if err != nil {
		t.Fatal(err)
	}
	var src, out bytes.Buffer
	tw := tar.NewWriter(&src)
	for _, e := range entries {
		b, err := os.ReadFile(filepath.Join(root, e.Name()))
		if err != nil {
			t.Fatal(err)
		}
		if err := writeFile(tw, e.Name(), b); err != nil {
			t.Fatal(err)
		}
	}
	if err := tw.Close(); err != nil {
		t.Fatal(err)
	}
	if err := sanitize(&src, &out, "static", true); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(os.Getenv("TEST_WEBSITE_ARCHIVE"), out.Bytes(), 0600); err != nil {
		t.Fatal(err)
	}
}
