import assert from "node:assert/strict";
import { describe, it } from "node:test";
import nextConfig from "../../next.config";

const DESTINATION = "https://majesticfreedom.com/done-owing";

// Same host check Next.js uses in matchHas: drop the port, lowercase, then ^value$.
function hostMatches(pattern: string, hostHeader: string) {
  const hostname = (hostHeader.split(":", 1)[0] ?? "").toLowerCase();
  return new RegExp(`^${pattern}$`).test(hostname);
}

describe("legacy doneowing.com host redirect", () => {
  it("sends only doneowing.com and www.doneowing.com to majesticfreedom, permanently", async () => {
    const loadRedirects = nextConfig.redirects;
    if (typeof loadRedirects !== "function") {
      assert.fail("next.config redirects() is required");
    }
    const rules = await loadRedirects();

    assert.equal(rules.length, 2);
    const patterns = rules.map((rule) => {
      assert.equal(rule.source, "/:path*");
      assert.equal(rule.destination, DESTINATION);
      assert.equal(rule.permanent, true);
      assert.equal(rule.has?.length, 1);
      const condition = rule.has?.[0];
      if (!condition || condition.type !== "host") {
        assert.fail("expected a host condition");
      }
      return condition.value;
    });

    assert.deepEqual(patterns, ["doneowing\\.com", "www\\.doneowing\\.com"]);

    for (const host of ["doneowing.com", "www.doneowing.com", "DoneOwing.com:443", "WWW.DONEOWING.COM"]) {
      assert.equal(
        patterns.some((pattern) => hostMatches(pattern, host)),
        true,
        host,
      );
    }

    for (const host of [
      "done-owing.majesticfreedom.com",
      "done-owing.vercel.app",
      "localhost",
      "preview-done-owing.vercel.app",
      "doneowingXcom",
      "notdoneowing.com",
      "doneowing.com.evil.example",
    ]) {
      assert.equal(
        patterns.some((pattern) => hostMatches(pattern, host)),
        false,
        host,
      );
    }
  });
});
