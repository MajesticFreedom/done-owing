"use client";

import { useMemo, useState } from "react";
import { BalanceChart } from "@/components/balance-chart";
import { CommunityLink } from "@/components/community-link";
import { GrokPlan } from "@/components/grok-plan";
import { formatLongDate, formatMonthYear } from "@/lib/dates";
import { buildGrokSummary } from "@/lib/grok";
import { formatApr, formatMoney } from "@/lib/money";
import type { PlanComparison, Simulation } from "@/lib/payoff";
import { strategyComparison, strategyCopy, type ChoosableStrategy } from "@/lib/strategy-copy";

const PREVIEW_ROWS = 18;

export function ResultsView({
  plan,
  communityUrl,
}: {
  plan: PlanComparison;
  communityUrl: string | null;
}) {
  const [picked, setPicked] = useState<{ signature: string; strategy: "avalanche" | "snowball" } | null>(null);
  const [expanded, setExpanded] = useState(false);
  const summary = useMemo(() => buildGrokSummary(plan), [plan]);
  const signature = JSON.stringify(summary);
  const detail: "avalanche" | "snowball" =
    picked && picked.signature === signature ? picked.strategy : (plan.recommended ?? "avalanche");
  const simulation = detail === "snowball" ? plan.snowball : plan.avalanche;
  const names = new Map(plan.cards.map((card) => [card.id, card.name]));

  return (
    <div id="results" className="space-y-6">
      <div className="print-only">
        <p className="font-heading text-3xl font-semibold tracking-tight text-foreground">Done Owing payoff plan</p>
        <p className="mt-1 text-sm">Educational tool, not financial advice.</p>
        <p className="mt-1 text-sm text-muted-foreground">Figures as of {formatLongDate(plan.asOf)}.</p>
      </div>

      {plan.belowMinimums && plan.recommended ? (
        <p className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm leading-relaxed text-foreground" role="status">
          Your monthly amount is {formatMoney(plan.shortfallCents)} short of the minimums (
          {formatMoney(plan.minimumsDueCents)}). The dates below apply that amount anyway, in strategy order.
          Paying under a minimum can add fees and a penalty APR. Those are not in this math.
        </p>
      ) : null}

      <Recommendation plan={plan} />

      <section className="rounded-xl border border-border bg-surface p-4 sm:p-6">
        <h3 className="font-heading text-2xl font-semibold tracking-tight">Cards in this plan</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Monthly amount {formatMoney(plan.budgetCents)} · as of {formatLongDate(plan.asOf)}
        </p>
        <ul className="mt-4 divide-y divide-border">
          {plan.cards.map((card) => (
            <li key={card.id} className="py-3 text-sm">
              <p className="font-semibold">{card.name}</p>
              <p className="mt-1 text-muted-foreground">
                {formatMoney(card.balanceCents)} at {formatApr(card.aprPercent)} · minimum{" "}
                {formatMoney(card.minimumPaymentCents)}
                {card.minimumWasEstimated ? " (estimated)" : ""}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="method-choice">
        <h3 id="method-choice" className="font-heading text-2xl font-semibold tracking-tight">
          Choose a method
        </h3>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Both pay the minimum on every card that still has a balance. Whatever is left goes to one card. The
          notes below describe the math. They are not financial advice.
        </p>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-foreground">{strategyComparison(plan.avalanche, plan.snowball)}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <MethodCard plan={plan} strategy="avalanche" active={detail === "avalanche"} onSelect={() => setPicked({ signature, strategy: "avalanche" })} />
          <MethodCard plan={plan} strategy="snowball" active={detail === "snowball"} onSelect={() => setPicked({ signature, strategy: "snowball" })} />
        </div>
      </section>

      <BalanceChart avalanche={plan.avalanche} snowball={plan.snowball} />
      <Timeline plan={plan} simulation={simulation} />

      <section id="schedule" className="rounded-xl border border-border bg-surface p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="font-heading text-2xl font-semibold tracking-tight">Month by month</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {detail === "avalanche" ? "Avalanche" : "Snowball"} · minimums first, then extra on the focus card.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex items-center justify-center rounded-md border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground transition duration-200 hover:border-primary hover:bg-surface-hover"
          >
            Print or save as PDF
          </button>
        </div>
        <div className="mt-4 text-sm">
          <p className="sr-only">
            Monthly payment, interest, principal, and remaining balance for the {detail} method.
          </p>
          <div className="grid grid-cols-[3.2rem_1fr_1fr_1.15fr] gap-x-3 border-b border-border pb-2 font-heading text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <span>Month</span>
            <span>Payment</span>
            <span>Interest</span>
            <span>Balance</span>
          </div>
          <div className="divide-y divide-border/80">
            {simulation.months.map((row, index) => (
              <div
                key={row.month}
                className={`grid grid-cols-[3.2rem_1fr_1fr_1.15fr] gap-x-3 py-2 ${index >= PREVIEW_ROWS && !expanded ? "schedule-extra hidden" : ""}`}
              >
                <div>
                  <p className="font-semibold">{row.month}</p>
                  <p className="whitespace-nowrap text-xs leading-4 text-muted-foreground">{formatMonthYear(row.date)}</p>
                </div>
                <div>
                  <p>{formatMoney(row.paymentCents)}</p>
                  <p className={`text-xs leading-4 ${row.principalCents < 0 ? "text-danger" : "text-muted-foreground"}`}>
                    {formatMoney(row.principalCents)} to principal
                  </p>
                </div>
                <p className="pt-0.5">{formatMoney(row.interestCents)}</p>
                <div>
                  <p>{formatMoney(row.endingBalanceCents)}</p>
                  <p className="text-xs leading-4 text-muted-foreground">
                    {row.focusId ? `Extra to ${names.get(row.focusId) ?? "next card"}` : "Minimums only"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
        {simulation.months.length > PREVIEW_ROWS ? (
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            className="no-print mt-3 text-sm font-semibold text-accent underline decoration-accent/40 underline-offset-4 hover:text-accent-hover"
          >
            {expanded ? "Show fewer months" : `Show all ${simulation.months.length} months`}
          </button>
        ) : null}
        {simulation.payoffMonths == null ? (
          <p className="mt-3 text-sm text-muted-foreground">
            {simulation.unfinishedReason === "balance_not_falling"
              ? "The projection stops once the balance rises for three months in a row."
              : "The projection stops at 50 years."}
          </p>
        ) : null}
      </section>

      <GrokPlan summary={summary} signature={signature} />

      <CommunityLink
        href={communityUrl}
        className="inline-flex text-sm font-semibold text-accent underline decoration-accent/40 underline-offset-4 hover:text-accent-hover"
      />

      <TakeItFurther plan={plan} />
    </div>
  );
}

function Recommendation({ plan }: { plan: PlanComparison }) {
  if (!plan.recommended) {
    return (
      <section className="rounded-xl border border-danger/40 bg-surface px-6 py-8 sm:px-8">
        <p className="font-heading text-xs font-semibold uppercase tracking-[0.2em] text-gold">No debt-free date yet</p>
        <h2 className="mt-3 font-heading text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">The balance keeps growing</h2>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Minimums add up to {formatMoney(plan.minimumsDueCents)}. At {formatMoney(plan.budgetCents)}, interest
          outruns the payment. Add at least {formatMoney(plan.shortfallCents)} to cover every minimum. Until then,
          these cards do not have a payoff date in this model.
        </p>
      </section>
    );
  }

  const chosen = plan.recommended === "snowball" ? plan.snowball : plan.avalanche;
  const other = plan.recommended === "snowball" ? plan.avalanche : plan.snowball;
  const otherName = plan.recommended === "avalanche" ? "Snowball" : "Avalanche";
  const name = plan.recommended === "avalanche" ? "Avalanche" : "Snowball";
  const months = chosen.payoffMonths ?? 0;
  const interestGap =
    other.payoffMonths != null ? other.totalInterestCents - chosen.totalInterestCents : null;
  const monthGap = other.payoffMonths != null ? other.payoffMonths - months : null;

  let body = `${name} is the path with the least interest.`;
  if (interestGap != null && interestGap > 0 && monthGap != null) {
    const timing =
      monthGap > 0
        ? ` and finishes ${monthGap} ${monthGap === 1 ? "month" : "months"} sooner`
        : monthGap < 0
          ? `. ${otherName} finishes ${Math.abs(monthGap)} ${Math.abs(monthGap) === 1 ? "month" : "months"} sooner, and Done Owing still follows the lower interest`
          : " and takes the same number of months";
    body = `${name} costs ${formatMoney(interestGap)} less in interest than ${otherName.toLowerCase()}${timing}.`;
  } else if (interestGap === 0) {
    body = "Both methods cost the same interest and the same time here. Avalanche is the one to follow: extra money goes to the highest APR.";
  } else if (other.payoffMonths == null) {
    body = `${otherName} does not pay these cards off on this budget. ${name} does.`;
  }

  return (
    <section className="rounded-xl border border-primary/40 bg-surface px-6 py-8 sm:px-8">
      <p className="font-heading text-xs font-semibold uppercase tracking-[0.2em] text-accent">Recommended · {name}</p>
      <h2 className="mt-3 font-heading text-4xl font-semibold leading-none tracking-tight sm:text-5xl">
        {months} {months === 1 ? "month" : "months"}
      </h2>
      <p className="mt-3 text-lg text-foreground">
        Debt-free {chosen.debtFreeDate ? formatLongDate(chosen.debtFreeDate) : "—"}
      </p>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">{body}</p>
      <dl className="mt-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Total interest" value={formatMoney(chosen.totalInterestCents)} />
        <Stat
          label="Saved vs minimums"
          value={
            plan.interestSavedCents == null
              ? plan.minimums.payoffMonths == null
                ? "Minimums do not clear it"
                : "—"
              : formatMoney(plan.interestSavedCents)
          }
        />
        <Stat label="Each month" value={formatMoney(plan.budgetCents)} />
      </dl>
      {plan.interestSavedCents == null && plan.minimums.payoffMonths == null ? (
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-gold">
          Paying only the minimums does not clear this debt in the projection
          {plan.minimums.unfinishedReason === "balance_not_falling"
            ? " — the balance rises."
            : " within 50 years."}{" "}
          Interest on that path, for the months that were simulated, is{" "}
          {formatMoney(plan.minimums.totalInterestCents)}.
        </p>
      ) : null}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="min-h-10 font-heading text-xs font-semibold uppercase tracking-[0.14em] text-accent">{label}</dt>
      <dd className="mt-1 font-heading text-2xl font-semibold tracking-tight">{value}</dd>
    </div>
  );
}

function MethodCard({
  plan,
  strategy,
  active,
  onSelect,
}: {
  plan: PlanComparison;
  strategy: ChoosableStrategy;
  active: boolean;
  onSelect: () => void;
}) {
  const sim = strategy === "avalanche" ? plan.avalanche : plan.snowball;
  const copy = strategyCopy[strategy];
  const recommended = plan.recommended === strategy;
  return (
    <article
      className={`flex flex-col rounded-xl border p-6 transition duration-200 ${
        active ? "border-primary bg-background shadow-[0_0_0_1px_var(--color-primary)]" : "border-border bg-surface hover:border-primary/40"
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={active}
        className="w-full text-left"
      >
        <div>
          <p className="font-heading text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{copy.detail}</p>
          <p
            className={`mt-1 font-heading text-xs font-semibold uppercase tracking-[0.14em] text-accent ${recommended ? "" : "invisible"}`}
            aria-hidden={recommended ? undefined : true}
          >
            Least interest
          </p>
        </div>
        <p className="mt-3 font-heading text-2xl font-semibold tracking-tight">{copy.title}</p>
        <p className="mt-2 text-lg">{outcome(sim)}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {sim.debtFreeDate ? formatLongDate(sim.debtFreeDate) : "No debt-free date"}
        </p>
        <p className="mt-3 text-sm">
          {sim.payoffMonths == null ? "Interest while simulated" : "Total interest"}{" "}
          <span className="font-semibold">{formatMoney(sim.totalInterestCents)}</span>
        </p>
      </button>
      <div id={`${strategy}-notes`} className="mt-4 space-y-3 border-t border-border pt-4 text-sm leading-relaxed">
        <p>{copy.meaning}</p>
        <div>
          <p className="font-heading text-xs font-semibold uppercase tracking-[0.14em] text-accent">Pros</p>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-muted-foreground">
            {copy.pros.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="font-heading text-xs font-semibold uppercase tracking-[0.14em] text-gold">Cons</p>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-muted-foreground">
            {copy.cons.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </article>
  );
}

function outcome(sim: Simulation): string {
  if (sim.payoffMonths == null) {
    return sim.unfinishedReason === "balance_not_falling" ? "Balance keeps growing" : "Not within 50 years";
  }
  return `${sim.payoffMonths} ${sim.payoffMonths === 1 ? "month" : "months"}`;
}

function Timeline({ plan, simulation }: { plan: PlanComparison; simulation: Simulation }) {
  const scale = Math.max(simulation.payoffMonths ?? simulation.months.length, 1);
  const byId = new Map(plan.cards.map((card) => [card.id, card]));
  const title = simulation.strategy === "snowball" ? "Snowball" : "Avalanche";
  return (
    <section className="rounded-xl border border-border bg-surface p-4 sm:p-6">
      <h3 className="font-heading text-2xl font-semibold tracking-tight">When each card is paid off</h3>
      <p className="mt-1 text-sm text-muted-foreground">{title} order. The bar runs to the month that card hits zero.</p>
      <ol className="mt-5 space-y-4">
        {simulation.order.map((id, index) => {
          const card = byId.get(id);
          const month = simulation.perCardPayoffMonth[id];
          const width = month == null ? 100 : Math.max(8, Math.round((month / scale) * 100));
          const row = month == null ? null : simulation.months[month - 1];
          return (
            <li key={id}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-semibold">
                  {index + 1}. {card?.name ?? "Card"}
                </span>
                <span className="text-muted-foreground">
                  {month == null
                    ? "Not in this projection"
                    : `Month ${month}${row ? ` · ${formatLongDate(row.date)}` : ""}`}
                </span>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full ${simulation.strategy === "snowball" ? "bg-gold" : "bg-primary"}`}
                  style={{ width: `${width}%` }}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function TakeItFurther({ plan }: { plan: PlanComparison }) {
  const chosen = plan.recommended === "snowball" ? plan.snowball : plan.avalanche;
  const order = chosen.order
    .map((id) => plan.cards.find((card) => card.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  const debtFree = chosen.debtFreeDate ? formatLongDate(chosen.debtFreeDate) : "No debt-free date on this monthly amount";

  return (
    <section id="take-it-further" className="rounded-xl border border-dashed border-border px-4 py-5 sm:px-6">
      <h3 className="font-heading text-2xl font-semibold tracking-tight">Take it further</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Optional. If you have your own X Money account, you can type these figures in yourself. Done Owing does not
        connect to X Money or to any bank, and it never asks for those credentials.
      </p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="font-heading text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Monthly payment target</dt>
          <dd className="mt-1 font-semibold">{formatMoney(plan.budgetCents)}</dd>
        </div>
        <div>
          <dt className="font-heading text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Payoff order</dt>
          <dd className="mt-1 font-semibold">{order.join(", ") || "—"}</dd>
        </div>
        <div>
          <dt className="font-heading text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Debt-free date</dt>
          <dd className="mt-1 font-semibold">{debtFree}</dd>
        </div>
      </dl>
    </section>
  );
}
