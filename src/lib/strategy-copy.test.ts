import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { strategyComparison, strategyCopy } from "./strategy-copy";

describe("strategy copy", () => {
  it("describes only the two methods a person can select", () => {
    assert.deepEqual(Object.keys(strategyCopy), ["avalanche", "snowball"]);
    for (const blurb of Object.values(strategyCopy)) {
      assert.ok(blurb.meaning.length > 0);
      assert.ok(blurb.pros.length >= 2 && blurb.pros.length <= 3);
      assert.ok(blurb.cons.length >= 2 && blurb.cons.length <= 3);
    }
  });
});

describe("strategyComparison", () => {
  it("says when neither method finishes", () => {
    assert.equal(
      strategyComparison(
        { payoffMonths: null, totalInterestCents: 100 },
        { payoffMonths: null, totalInterestCents: 200 },
      ),
      "On these numbers, neither method reaches a debt-free date in this projection.",
    );
  });

  it("says when only one method finishes", () => {
    assert.match(
      strategyComparison(
        { payoffMonths: 8, totalInterestCents: 4_000 },
        { payoffMonths: null, totalInterestCents: 9_000 },
      ),
      /avalanche reaches zero in 8 months and snowball does not/,
    );
    assert.match(
      strategyComparison(
        { payoffMonths: null, totalInterestCents: 9_000 },
        { payoffMonths: 1, totalInterestCents: 250 },
      ),
      /snowball reaches zero in 1 month and avalanche does not/,
    );
  });

  it("states a shared timeline and an interest gap", () => {
    assert.equal(
      strategyComparison(
        { payoffMonths: 21, totalInterestCents: 175_815 },
        { payoffMonths: 21, totalInterestCents: 194_888 },
      ),
      "On these numbers, avalanche costs $190.73 less in interest, and they take the same number of months.",
    );
  });

  it("states when one method is both cheaper and faster", () => {
    assert.equal(
      strategyComparison(
        { payoffMonths: 10, totalInterestCents: 5_000 },
        { payoffMonths: 12, totalInterestCents: 8_050 },
      ),
      "On these numbers, avalanche costs $30.50 less in interest. Avalanche finishes 2 months sooner.",
    );
  });

  it("states when interest matches but the time does not", () => {
    assert.equal(
      strategyComparison(
        { payoffMonths: 6, totalInterestCents: 1_000 },
        { payoffMonths: 5, totalInterestCents: 1_000 },
      ),
      "On these numbers, both methods cost the same interest. Snowball finishes 1 month sooner.",
    );
  });

  it("allows snowball to be the lower interest", () => {
    assert.equal(
      strategyComparison(
        { payoffMonths: 9, totalInterestCents: 2_000 },
        { payoffMonths: 9, totalInterestCents: 1_500 },
      ),
      "On these numbers, snowball costs $5.00 less in interest, and they take the same number of months.",
    );
  });
});
