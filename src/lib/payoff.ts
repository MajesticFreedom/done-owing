import { addMonths, toIsoDate } from "./dates";

/**
 * Month-by-month credit card payoff.
 *
 * Each month, in order:
 * 1. Interest accrues at APR/12, rounded to the nearest cent (half up).
 * 2. Minimums are paid on every card that still has a balance, in strategy order.
 * 3. Whatever budget remains goes to the target card, then spills to the next.
 *
 * Avalanche locks onto the highest APR first (ties: larger balance).
 * Snowball locks onto the lowest starting balance first (ties: higher APR).
 * The order does not reshuffle later. When a card reaches zero, later months
 * stop reserving its minimum, so that payment joins the extra on the next card.
 *
 * Minimums-only ignores the monthly budget and pays each stated minimum.
 * If a budget cannot cover every minimum, money is applied in strategy order
 * until it runs out. Paying under the minimum can cause fees and penalty APRs;
 * this model does not include those.
 */

export const HORIZON_MONTHS = 600;
const MINIMUM_FLOOR_CENTS = 2_500;

export type Strategy = "avalanche" | "snowball" | "minimums";

export type CardInput = {
  id: string;
  name: string;
  balanceCents: number;
  aprPercent: number;
  minimumPaymentCents: number;
  minimumWasEstimated?: boolean;
};

export type MonthSnapshot = {
  month: number;
  date: string;
  interestCents: number;
  paymentCents: number;
  principalCents: number;
  endingBalanceCents: number;
  focusId: string | null;
  balancesCents: Record<string, number>;
  paymentsCents: Record<string, number>;
};

export type UnfinishedReason = "horizon" | "balance_not_falling";

export type Simulation = {
  strategy: Strategy;
  order: string[];
  months: MonthSnapshot[];
  payoffMonths: number | null;
  debtFreeDate: string | null;
  totalInterestCents: number;
  totalPaidCents: number;
  startingBalanceCents: number;
  perCardPayoffMonth: Record<string, number | null>;
  perCardInterestCents: Record<string, number>;
  unfinishedReason: UnfinishedReason | null;
};

export type PlanComparison = {
  cards: CardInput[];
  budgetCents: number;
  asOf: string;
  minimumsDueCents: number;
  belowMinimums: boolean;
  shortfallCents: number;
  avalanche: Simulation;
  snowball: Simulation;
  minimums: Simulation;
  recommended: "avalanche" | "snowball" | null;
  interestSavedCents: number | null;
};

type WorkingCard = {
  id: string;
  name: string;
  balance: number;
  aprBps: number;
  min: number;
  index: number;
};

export function aprToBps(aprPercent: number): number {
  return Math.round(aprPercent * 100);
}

export function monthlyInterestCents(balanceCents: number, aprBps: number): number {
  if (balanceCents <= 0 || aprBps <= 0) return 0;
  return Math.round((balanceCents * aprBps) / 120_000);
}

/**
 * Greater of $25 or one month of interest plus 1% of the balance.
 * Never more than the balance itself.
 */
export function estimateMinimumPaymentCents(balanceCents: number, aprPercent: number): number {
  if (balanceCents <= 0) return 0;
  const interest = monthlyInterestCents(balanceCents, aprToBps(aprPercent));
  const onePercent = Math.round(balanceCents * 0.01);
  const estimated = Math.max(MINIMUM_FLOOR_CENTS, interest + onePercent);
  return Math.min(balanceCents, estimated);
}

export function minimumsDueCents(cards: CardInput[]): number {
  return cards.reduce((sum, card) => {
    if (card.balanceCents <= 0) return sum;
    return sum + Math.min(Math.max(0, card.minimumPaymentCents), card.balanceCents);
  }, 0);
}

function attackOrder(cards: WorkingCard[], strategy: Strategy): string[] {
  const sorted = [...cards];
  sorted.sort((a, b) => {
    if (strategy === "snowball") {
      return a.balance - b.balance || b.aprBps - a.aprBps || a.index - b.index;
    }
    if (strategy === "avalanche") {
      return b.aprBps - a.aprBps || b.balance - a.balance || a.index - b.index;
    }
    return a.index - b.index;
  });
  return sorted.map((card) => card.id);
}

export function simulate(
  cards: CardInput[],
  budgetCents: number,
  strategy: Strategy,
  asOf: Date,
  maxMonths = HORIZON_MONTHS,
): Simulation {
  const working: WorkingCard[] = cards.map((card, index) => ({
    id: card.id,
    name: card.name,
    balance: Math.max(0, Math.round(card.balanceCents)),
    aprBps: aprToBps(card.aprPercent),
    min: Math.max(0, Math.round(card.minimumPaymentCents)),
    index,
  }));
  const byId = new Map(working.map((card) => [card.id, card]));
  const order = attackOrder(working, strategy);
  const startingBalanceCents = working.reduce((sum, card) => sum + card.balance, 0);
  const perCardPayoffMonth: Record<string, number | null> = {};
  const perCardInterestCents: Record<string, number> = {};
  for (const card of working) {
    perCardPayoffMonth[card.id] = card.balance === 0 ? 0 : null;
    perCardInterestCents[card.id] = 0;
  }

  const months: MonthSnapshot[] = [];
  let totalInterestCents = 0;
  let totalPaidCents = 0;
  let payoffMonths: number | null = null;
  let unfinishedReason: UnfinishedReason | null = null;
  let previousBalance = startingBalanceCents;
  let risingMonths = 0;
  const budget = Math.max(0, Math.round(budgetCents));

  for (let month = 1; month <= maxMonths; month += 1) {
    if (working.every((card) => card.balance <= 0)) break;

    let interestCents = 0;
    for (const card of working) {
      if (card.balance <= 0) continue;
      const interest = monthlyInterestCents(card.balance, card.aprBps);
      card.balance += interest;
      interestCents += interest;
      perCardInterestCents[card.id] += interest;
    }
    totalInterestCents += interestCents;

    const payments = new Map<string, number>();
    for (const card of working) payments.set(card.id, 0);
    let focusId: string | null = null;

    if (strategy === "minimums") {
      for (const card of working) {
        if (card.balance <= 0) continue;
        const pay = Math.min(card.min, card.balance);
        card.balance -= pay;
        payments.set(card.id, pay);
      }
    } else {
      let remaining = budget;
      const ordered = order
        .map((id) => byId.get(id))
        .filter((card): card is WorkingCard => card != null && card.balance > 0);

      for (const card of ordered) {
        if (remaining <= 0) break;
        const due = Math.min(card.min, card.balance);
        const pay = Math.min(due, remaining);
        card.balance -= pay;
        remaining -= pay;
        payments.set(card.id, pay);
      }

      for (const card of ordered) {
        if (remaining <= 0) break;
        if (card.balance <= 0) continue;
        const pay = Math.min(card.balance, remaining);
        card.balance -= pay;
        remaining -= pay;
        payments.set(card.id, (payments.get(card.id) ?? 0) + pay);
        if (focusId == null) focusId = card.id;
      }
    }

    const paymentCents = [...payments.values()].reduce((sum, amount) => sum + amount, 0);
    totalPaidCents += paymentCents;
    const balancesCents: Record<string, number> = {};
    const paymentsCents: Record<string, number> = {};
    let endingBalanceCents = 0;
    for (const card of working) {
      balancesCents[card.id] = card.balance;
      paymentsCents[card.id] = payments.get(card.id) ?? 0;
      endingBalanceCents += card.balance;
      if (card.balance === 0 && perCardPayoffMonth[card.id] == null) {
        perCardPayoffMonth[card.id] = month;
      }
    }

    months.push({
      month,
      date: toIsoDate(addMonths(asOf, month)),
      interestCents,
      paymentCents,
      principalCents: paymentCents - interestCents,
      endingBalanceCents,
      focusId,
      balancesCents,
      paymentsCents,
    });

    if (endingBalanceCents === 0) {
      payoffMonths = month;
      break;
    }

    if (endingBalanceCents >= previousBalance) risingMonths += 1;
    else risingMonths = 0;
    previousBalance = endingBalanceCents;

    if (risingMonths >= 3) {
      unfinishedReason = "balance_not_falling";
      break;
    }
    if (month >= maxMonths) {
      unfinishedReason = "horizon";
    }
  }

  if (payoffMonths == null && unfinishedReason == null && months.length >= maxMonths) {
    unfinishedReason = "horizon";
  }

  return {
    strategy,
    order,
    months,
    payoffMonths,
    debtFreeDate: payoffMonths == null ? null : toIsoDate(addMonths(asOf, payoffMonths)),
    totalInterestCents,
    totalPaidCents,
    startingBalanceCents,
    perCardPayoffMonth,
    perCardInterestCents,
    unfinishedReason,
  };
}

function prefer(a: Simulation, b: Simulation): "avalanche" | "snowball" | null {
  const aDone = a.payoffMonths != null;
  const bDone = b.payoffMonths != null;
  if (!aDone && !bDone) return null;
  if (aDone && !bDone) return "avalanche";
  if (!aDone && bDone) return "snowball";
  if (a.totalInterestCents !== b.totalInterestCents) {
    return a.totalInterestCents < b.totalInterestCents ? "avalanche" : "snowball";
  }
  if (a.payoffMonths !== b.payoffMonths) {
    return (a.payoffMonths ?? 0) <= (b.payoffMonths ?? 0) ? "avalanche" : "snowball";
  }
  return "avalanche";
}

export function comparePlans(
  cards: CardInput[],
  budgetCents: number,
  asOf: Date,
  maxMonths = HORIZON_MONTHS,
): PlanComparison {
  const due = minimumsDueCents(cards);
  const budget = Math.max(0, Math.round(budgetCents));
  const avalanche = simulate(cards, budget, "avalanche", asOf, maxMonths);
  const snowball = simulate(cards, budget, "snowball", asOf, maxMonths);
  const minimums = simulate(cards, budget, "minimums", asOf, maxMonths);
  const recommended = prefer(avalanche, snowball);
  const chosen = recommended === "snowball" ? snowball : avalanche;
  const interestSavedCents =
    recommended != null && chosen.payoffMonths != null && minimums.payoffMonths != null
      ? minimums.totalInterestCents - chosen.totalInterestCents
      : null;

  return {
    cards,
    budgetCents: budget,
    asOf: toIsoDate(asOf),
    minimumsDueCents: due,
    belowMinimums: budget < due,
    shortfallCents: Math.max(0, due - budget),
    avalanche,
    snowball,
    minimums,
    recommended,
    interestSavedCents,
  };
}
