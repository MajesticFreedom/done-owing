import { formatMoney } from "@/lib/money";

/** The two orders a person can select. Minimums-only is a baseline, not a choice. */
export type ChoosableStrategy = "avalanche" | "snowball";

export type StrategyBlurb = {
  title: string;
  detail: string;
  meaning: string;
  pros: readonly string[];
  cons: readonly string[];
};

export const strategyCopy: Record<ChoosableStrategy, StrategyBlurb> = {
  avalanche: {
    title: "Avalanche",
    detail: "Highest APR first",
    meaning: "After the minimums, extra money goes to the highest APR.",
    pros: [
      "Usually the lower interest total.",
      "The extra hits the balance that adds interest fastest.",
      "Often the same number of months, or fewer.",
    ],
    cons: [
      "The first card to reach zero can take longer.",
      "Fewer cards paid off early.",
      "A large high-APR balance stays the focus until it is gone.",
    ],
  },
  snowball: {
    title: "Snowball",
    detail: "Lowest balance first",
    meaning: "After the minimums, extra money goes to the smallest balance.",
    pros: [
      "The smallest balance is usually paid off first.",
      "Each paid-off card comes sooner.",
      "Progress shows up before the large balances are gone.",
    ],
    cons: [
      "Usually costs more interest than avalanche.",
      "Can take more months than avalanche.",
      "A higher APR keeps adding interest while smaller cards are cleared.",
    ],
  },
};

type Outcome = {
  payoffMonths: number | null;
  totalInterestCents: number;
};

function months(count: number): string {
  return `${count} ${count === 1 ? "month" : "months"}`;
}

/**
 * Factual difference between the two selectable results. Does not recommend one.
 */
export function strategyComparison(avalanche: Outcome, snowball: Outcome): string {
  const avalancheDone = avalanche.payoffMonths != null;
  const snowballDone = snowball.payoffMonths != null;

  if (!avalancheDone && !snowballDone) {
    return "On these numbers, neither method reaches a debt-free date in this projection.";
  }
  if (avalancheDone && !snowballDone) {
    return `On these numbers, avalanche reaches zero in ${months(avalanche.payoffMonths ?? 0)} and snowball does not. Interest over the avalanche projection is ${formatMoney(avalanche.totalInterestCents)}.`;
  }
  if (!avalancheDone && snowballDone) {
    return `On these numbers, snowball reaches zero in ${months(snowball.payoffMonths ?? 0)} and avalanche does not. Interest over the snowball projection is ${formatMoney(snowball.totalInterestCents)}.`;
  }

  const avalancheMonths = avalanche.payoffMonths ?? 0;
  const snowballMonths = snowball.payoffMonths ?? 0;
  const interestDelta = avalanche.totalInterestCents - snowball.totalInterestCents;
  const monthDelta = avalancheMonths - snowballMonths;

  const interest =
    interestDelta === 0
      ? "both methods cost the same interest"
      : interestDelta < 0
        ? `avalanche costs ${formatMoney(-interestDelta)} less in interest`
        : `snowball costs ${formatMoney(interestDelta)} less in interest`;

  if (monthDelta === 0) {
    return `On these numbers, ${interest}, and they take the same number of months.`;
  }

  const sooner = monthDelta < 0 ? "Avalanche" : "Snowball";
  const gap = Math.abs(monthDelta);
  return `On these numbers, ${interest}. ${sooner} finishes ${months(gap)} sooner.`;
}
