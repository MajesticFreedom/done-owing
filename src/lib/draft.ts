import { parseApr, parseMoneyToCents } from "./money";
import { aprToBps, estimateMinimumPaymentCents, monthlyInterestCents, type CardInput } from "./payoff";

export type CardDraft = {
  id: string;
  name: string;
  balance: string;
  apr: string;
  minimum: string;
  estimateMinimum: boolean;
};

export type CardError = {
  name?: string;
  balance?: string;
  apr?: string;
  minimum?: string;
};

const MAX_BALANCE_CENTS = 200_000_000;
const MAX_BUDGET_CENTS = 100_000_000;
const MAX_NAME = 40;

export type ResolveSuccess = {
  ok: true;
  cards: CardInput[];
  budgetCents: number;
  cardWarnings: Record<string, string[]>;
};

export type ResolveFailure = {
  ok: false;
  cardErrors: Record<string, CardError>;
  budgetError: string | null;
};

export function emptyCard(id: string): CardDraft {
  return {
    id,
    name: "",
    balance: "",
    apr: "",
    minimum: "",
    estimateMinimum: true,
  };
}

export function resolveDraft(cards: CardDraft[], budgetRaw: string): ResolveSuccess | ResolveFailure {
  const cardErrors: Record<string, CardError> = {};
  const cardWarnings: Record<string, string[]> = {};
  const resolved: CardInput[] = [];
  let valid = true;

  if (cards.length === 0) valid = false;

  for (const card of cards) {
    const errors: CardError = {};
    const name = card.name.trim();
    if (!name) errors.name = "Give this card a nickname so the plan can refer to it.";
    else if (name.length > MAX_NAME) errors.name = "Keep the nickname to 40 characters.";

    const balanceCents = parseMoneyToCents(card.balance);
    if (balanceCents == null) errors.balance = "Enter the balance as a dollar amount.";
    else if (balanceCents <= 0) errors.balance = "Enter a balance greater than zero.";
    else if (balanceCents > MAX_BALANCE_CENTS) errors.balance = "That balance is larger than this planner handles.";

    const apr = parseApr(card.apr);
    if (apr == null) errors.apr = "Enter an APR from 0 to 99.99.";

    let minimumCents: number | null = null;
    if (card.estimateMinimum) {
      if (balanceCents != null && balanceCents > 0 && apr != null) {
        minimumCents = estimateMinimumPaymentCents(balanceCents, apr);
      }
    } else {
      minimumCents = parseMoneyToCents(card.minimum);
      if (minimumCents == null) errors.minimum = "Enter the minimum, or use the estimate.";
      else if (minimumCents <= 0) errors.minimum = "Enter a minimum greater than zero, or use the estimate.";
      else if (minimumCents > MAX_BUDGET_CENTS) errors.minimum = "That minimum is larger than this planner handles.";
    }

    if (Object.keys(errors).length > 0 || balanceCents == null || apr == null || minimumCents == null) {
      valid = false;
      if (Object.keys(errors).length > 0) cardErrors[card.id] = errors;
      continue;
    }

    const warnings: string[] = [];
    if (minimumCents > balanceCents) {
      warnings.push("This minimum is higher than the balance, so the card can clear as soon as that payment is made.");
    } else {
      const interest = monthlyInterestCents(balanceCents, aprToBps(apr));
      if (interest > 0 && minimumCents <= interest) {
        warnings.push("This minimum does not cover a month of interest, so the balance can grow if you only pay the minimum.");
      }
    }
    if (warnings.length > 0) cardWarnings[card.id] = warnings;

    resolved.push({
      id: card.id,
      name,
      balanceCents,
      aprPercent: apr,
      minimumPaymentCents: minimumCents,
      minimumWasEstimated: card.estimateMinimum,
    });
  }

  const budgetCents = parseMoneyToCents(budgetRaw);
  let budgetError: string | null = null;
  if (budgetCents == null) budgetError = "Enter the total you can put toward these cards each month.";
  else if (budgetCents <= 0) budgetError = "Enter an amount greater than zero.";
  else if (budgetCents > MAX_BUDGET_CENTS) budgetError = "That monthly amount is larger than this planner handles.";

  if (!valid || budgetError || budgetCents == null) {
    return { ok: false, cardErrors, budgetError };
  }

  return { ok: true, cards: resolved, budgetCents, cardWarnings };
}
