import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveDraft } from "./draft";
import { comparePlans, estimateMinimumPaymentCents, monthlyInterestCents, simulate } from "./payoff";
import { sampleDraft } from "./sample";

const asOf = new Date(2026, 0, 15);

const diverging = [
  { id: "a", name: "Rewards", balanceCents: 50_000, aprPercent: 20, minimumPaymentCents: 2_500 },
  { id: "b", name: "Store", balanceCents: 10_000, aprPercent: 10, minimumPaymentCents: 2_500 },
];

describe("estimateMinimumPaymentCents", () => {
  it("uses interest plus 1 percent when that is above $25", () => {
    assert.equal(estimateMinimumPaymentCents(100_000, 24), 3_000);
  });

  it("floors the estimate at $25", () => {
    assert.equal(estimateMinimumPaymentCents(50_000, 12), 2_500);
  });

  it("never estimates more than the balance", () => {
    assert.equal(estimateMinimumPaymentCents(1_000, 0), 1_000);
  });

  it("returns zero for an empty balance", () => {
    assert.equal(estimateMinimumPaymentCents(0, 19.99), 0);
  });
});

describe("monthly interest", () => {
  it("rounds half-up to the cent", () => {
    assert.equal(monthlyInterestCents(50_000, 2_000), 833);
    assert.equal(monthlyInterestCents(10_000, 1_000), 83);
  });

  it("charges nothing on a zero APR", () => {
    assert.equal(monthlyInterestCents(50_000, 0), 0);
  });
});

describe("avalanche versus snowball", () => {
  it("sends the first extra payment to different cards", () => {
    const avalanche = simulate(diverging, 10_000, "avalanche", asOf);
    const snowball = simulate(diverging, 10_000, "snowball", asOf);

    assert.deepEqual(avalanche.order, ["a", "b"]);
    assert.deepEqual(snowball.order, ["b", "a"]);

    const avalancheMonth = avalanche.months[0];
    const snowballMonth = snowball.months[0];
    assert.ok(avalancheMonth && snowballMonth);
    assert.equal(avalancheMonth.balancesCents.a, 43_333);
    assert.equal(avalancheMonth.balancesCents.b, 7_583);
    assert.equal(snowballMonth.balancesCents.a, 48_333);
    assert.equal(snowballMonth.balancesCents.b, 2_583);
    assert.equal(avalancheMonth.focusId, "a");
    assert.equal(snowballMonth.focusId, "b");
  });

  it("recommends the path with less interest", () => {
    const plan = comparePlans(diverging, 10_000, asOf);
    assert.equal(plan.belowMinimums, false);
    assert.equal(plan.recommended, "avalanche");
    assert.ok(plan.avalanche.payoffMonths);
    assert.ok(plan.snowball.payoffMonths);
    assert.ok(plan.avalanche.totalInterestCents < plan.snowball.totalInterestCents);
    assert.ok(plan.avalanche.totalInterestCents < plan.minimums.totalInterestCents);
    assert.equal(
      plan.interestSavedCents,
      plan.minimums.totalInterestCents - plan.avalanche.totalInterestCents,
    );
    assert.ok((plan.snowball.perCardPayoffMonth.b ?? 99) < (plan.avalanche.perCardPayoffMonth.b ?? 0));
  });
});

describe("minimum rollover", () => {
  it("adds a paid-off card's minimum to the next month", () => {
    const snowball = simulate(diverging, 10_000, "snowball", asOf);
    const month2 = snowball.months[1];
    const month3 = snowball.months[2];
    assert.ok(month2 && month3);
    assert.equal(month2.balancesCents.b, 0);
    assert.equal(month2.balancesCents.a, 41_744);
    assert.equal(snowball.perCardPayoffMonth.b, 2);
    assert.equal(month3.paymentCents, 10_000);
    assert.equal(month3.paymentsCents.a, 10_000);
    assert.equal(month3.balancesCents.a, 32_440);
  });
});

describe("budget below minimums", () => {
  it("flags the shortfall and stops when the balance keeps growing", () => {
    const cards = [
      { id: "only", name: "Main", balanceCents: 100_000, aprPercent: 36, minimumPaymentCents: 4_000 },
    ];
    const plan = comparePlans(cards, 1_000, asOf);
    assert.equal(plan.belowMinimums, true);
    assert.equal(plan.minimumsDueCents, 4_000);
    assert.equal(plan.shortfallCents, 3_000);
    assert.equal(plan.recommended, null);
    assert.equal(plan.avalanche.payoffMonths, null);
    assert.equal(plan.avalanche.unfinishedReason, "balance_not_falling");
    assert.equal(plan.avalanche.months[0]?.endingBalanceCents, 102_000);
    assert.ok(
      (plan.avalanche.months.at(-1)?.endingBalanceCents ?? 0) > plan.avalanche.startingBalanceCents,
    );
  });

  it("still projects a payoff when the short budget exceeds interest", () => {
    const cards = [
      { id: "a", name: "Larger", balanceCents: 20_000, aprPercent: 0, minimumPaymentCents: 5_000 },
      { id: "b", name: "Smaller", balanceCents: 10_000, aprPercent: 0, minimumPaymentCents: 5_000 },
    ];
    const plan = comparePlans(cards, 6_000, asOf);
    assert.equal(plan.belowMinimums, true);
    assert.equal(plan.avalanche.payoffMonths, 5);
    assert.equal(plan.avalanche.months[4]?.paymentsCents.b, 6_000);
    assert.equal(plan.avalanche.perCardPayoffMonth.a, 4);
    assert.equal(plan.avalanche.perCardPayoffMonth.b, 5);
  });
});

describe("zero APR", () => {
  it("pays the balance down with no interest", () => {
    const sim = simulate(
      [{ id: "z", name: "Promo", balanceCents: 30_000, aprPercent: 0, minimumPaymentCents: 5_000 }],
      10_000,
      "avalanche",
      asOf,
    );
    assert.equal(sim.totalInterestCents, 0);
    assert.equal(sim.payoffMonths, 3);
    assert.deepEqual(
      sim.months.map((month) => month.endingBalanceCents),
      [20_000, 10_000, 0],
    );
    assert.equal(sim.debtFreeDate, "2026-04-15");
  });

  it("lets avalanche pass over a smaller zero-APR card", () => {
    const plan = comparePlans(
      [
        { id: "z", name: "Promo", balanceCents: 20_000, aprPercent: 0, minimumPaymentCents: 2_500 },
        { id: "i", name: "Rewards", balanceCents: 80_000, aprPercent: 20, minimumPaymentCents: 2_500 },
      ],
      15_000,
      asOf,
    );
    assert.deepEqual(plan.avalanche.order, ["i", "z"]);
    assert.deepEqual(plan.snowball.order, ["z", "i"]);
    assert.equal(plan.avalanche.perCardInterestCents.z, 0);
    assert.equal(plan.recommended, "avalanche");
    assert.ok(plan.avalanche.totalInterestCents < plan.snowball.totalInterestCents);
  });
});

describe("sample cards", () => {
  it("estimates minimums and prefers avalanche", () => {
    const resolved = resolveDraft(sampleDraft.cards, sampleDraft.budget);
    assert.equal(resolved.ok, true);
    if (!resolved.ok) return;
    const byId = new Map(resolved.cards.map((card) => [card.id, card.minimumPaymentCents]));
    assert.equal(byId.get("sample-store"), 3_149);
    assert.equal(byId.get("sample-travel"), 19_728);
    assert.equal(byId.get("sample-cu"), 2_500);

    const plan = comparePlans(resolved.cards, resolved.budgetCents, asOf);
    assert.equal(plan.belowMinimums, false);
    assert.equal(plan.recommended, "avalanche");
    assert.deepEqual(plan.avalanche.order, ["sample-store", "sample-travel", "sample-cu"]);
    assert.deepEqual(plan.snowball.order, ["sample-store", "sample-cu", "sample-travel"]);
    assert.ok(plan.avalanche.payoffMonths);
    assert.ok(plan.interestSavedCents != null && plan.interestSavedCents > 0);
  });
});
