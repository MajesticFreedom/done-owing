import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { communityHref } from "./community";
import { buildGamePlanMessages, buildGrokSummary, parseGamePlan, sanitizeLabel } from "./grok";
import { comparePlans } from "./payoff";

describe("communityHref", () => {
  it("accepts http and https urls", () => {
    assert.equal(communityHref("https://example.com/community"), "https://example.com/community");
    assert.equal(communityHref("  http://example.com/learn  "), "http://example.com/learn");
  });

  it("hides empty, unsafe, and unparseable values", () => {
    assert.equal(communityHref(undefined), null);
    assert.equal(communityHref("   "), null);
    assert.equal(communityHref("javascript:alert(1)"), null);
    assert.equal(communityHref("not a url"), null);
    assert.equal(communityHref("ftp://example.com/files"), null);
  });
});

describe("sanitizeLabel", () => {
  it("drops long digit runs and email addresses", () => {
    assert.equal(sanitizeLabel("Visa 4111111111111111"), "Visa");
    assert.equal(sanitizeLabel("note me@example.com please"), "note please");
    assert.equal(sanitizeLabel("   "), "Card");
  });

  it("keeps a short nickname", () => {
    assert.equal(sanitizeLabel("Store card"), "Store card");
  });
});

describe("parseGamePlan", () => {
  it("reads a JSON object, including one wrapped in extra text", () => {
    const plan = parseGamePlan(`Here you go:\n{"headline":"Start with the store card.","orderOfAttack":"Store card first.","monthlyTargets":["Pay $500"],"milestones":["Month 6"],"issuerQuestions":["Ask about a hardship program."],"stayingMotivated":"One month at a time. Educational, not advice."}`);
    assert.ok(plan);
    assert.equal(plan?.headline, "Start with the store card.");
    assert.deepEqual(plan?.monthlyTargets, ["Pay $500"]);
  });

  it("returns null when the text is not a plan", () => {
    assert.equal(parseGamePlan("not json"), null);
  });
});

describe("buildGrokSummary", () => {
  it("sends calculated figures and sanitized labels, not a raw card number", () => {
    const plan = comparePlans(
      [
        {
          id: "a",
          name: "Everyday 4111111111111111",
          balanceCents: 20_000,
          aprPercent: 0,
          minimumPaymentCents: 2_500,
        },
      ],
      5_000,
      new Date(2026, 0, 15),
    );
    const summary = buildGrokSummary(plan);
    assert.equal(summary.payoffOrder[0]?.label, "Everyday");
    assert.equal(summary.monthlyBudget, "50.00");
    assert.equal(summary.belowMinimums, false);
    const messages = buildGamePlanMessages(summary);
    assert.equal(messages[0]?.role, "system");
    assert.match(messages[1]?.content ?? "", /50\.00/);
    assert.doesNotMatch(messages[1]?.content ?? "", /4111111111111111/);
  });
});
