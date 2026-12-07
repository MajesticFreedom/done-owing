"use client";

import { useMemo, useState, type FormEvent } from "react";
import { CommunityLink } from "@/components/community-link";
import { ResultsView } from "@/components/results-view";
import { emptyCard, resolveDraft, type CardDraft } from "@/lib/draft";
import { comparePlans, estimateMinimumPaymentCents } from "@/lib/payoff";
import { formatMoney, parseApr, parseMoneyToCents } from "@/lib/money";
import { sampleDraft } from "@/lib/sample";
import { useDoneOwingDraft } from "@/lib/storage";

const fieldClass =
  "mt-1 w-full rounded-md border border-border bg-background px-3 py-2.5 text-base text-foreground outline-none placeholder:text-muted-foreground focus:border-accent";

const primaryButtonClass =
  "lift inline-flex w-full items-center justify-center rounded-md bg-action px-5 py-3 text-sm font-semibold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-action-hover";

const secondaryButtonClass =
  "inline-flex items-center justify-center rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-semibold text-foreground transition duration-200 hover:border-primary hover:bg-surface-hover";

export function Planner({ communityUrl }: { communityUrl: string | null }) {
  const [draft, setDraft, resetDraft] = useDoneOwingDraft();
  const { cards, budget } = draft;
  const [showErrors, setShowErrors] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const resolved = useMemo(() => resolveDraft(cards, budget), [cards, budget]);
  const plan = useMemo(() => {
    if (!resolved.ok) return null;
    return comparePlans(resolved.cards, resolved.budgetCents, new Date());
  }, [resolved]);

  function update(id: string, patch: Partial<CardDraft>) {
    setDraft({
      budget,
      cards: cards.map((card) => (card.id === id ? { ...card, ...patch } : card)),
    });
  }

  function reset() {
    resetDraft();
    setShowErrors(false);
    setTouched({});
  }

  function loadSample() {
    setDraft({
      budget: sampleDraft.budget,
      cards: sampleDraft.cards.map((card) => ({ ...card })),
    });
    setShowErrors(false);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setShowErrors(true);
    if (plan) document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const visible = (key: string) => showErrors || touched[key];

  return (
    <div className="min-h-full bg-radial-glow text-foreground">
      <a
        href="#planner"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-20 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-foreground"
      >
        Skip to your cards
      </a>
      <header className="no-print border-b border-border/60 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <p className="font-heading text-lg font-semibold tracking-tight sm:text-xl">Done Owing</p>
          <CommunityLink
            href={communityUrl}
            className="text-sm font-semibold text-accent underline decoration-accent/40 underline-offset-4 hover:text-accent-hover"
          />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12 md:py-16">
        <section className="no-print mx-auto flex max-w-3xl flex-col items-center gap-5 text-center">
          <p className="font-heading text-xs font-semibold uppercase tracking-[0.28em] text-accent sm:tracking-[0.4em]">
            A Majestic Freedom project
          </p>
          <h1 className="font-heading text-4xl font-semibold leading-[1.08] tracking-tight md:text-6xl">
            A month-by-month plan out of credit card debt.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
            Enter each card and the total you can pay every month. Done Owing compares avalanche and snowball, shows
            the interest you can avoid, and Grok writes a plain-English game plan from those results.
          </p>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
            Educational tool, not financial advice. The math stays in this browser. Nothing is stored on a server.
          </p>
        </section>

        <div className="mt-12 grid min-w-0 items-start gap-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] print:mt-0 print:block">
          <form id="planner" onSubmit={onSubmit} className="no-print min-w-0 space-y-4 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:overflow-auto lg:pr-1">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-heading text-3xl font-semibold tracking-tight">Your cards</h2>
              <div className="flex gap-2">
                <button type="button" onClick={loadSample} className={secondaryButtonClass}>
                  Try sample cards
                </button>
                <button type="button" onClick={reset} className="rounded-md px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
                  Reset
                </button>
              </div>
            </div>

            {cards.map((card, index) => {
              const errors = resolved.ok ? {} : (resolved.cardErrors[card.id] ?? {});
              const warnings = resolved.ok ? (resolved.cardWarnings[card.id] ?? []) : [];
              const balanceCents = parseMoneyToCents(card.balance);
              const apr = parseApr(card.apr);
              const estimate =
                card.estimateMinimum && balanceCents != null && balanceCents > 0 && apr != null
                  ? estimateMinimumPaymentCents(balanceCents, apr)
                  : null;
              return (
                <fieldset key={card.id} className="rounded-xl border border-border bg-surface p-4 sm:p-6">
                  <legend className="px-1 font-heading text-xs font-semibold uppercase tracking-[0.2em] text-accent">
                    Card {index + 1}
                  </legend>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm font-medium sm:col-span-2">
                      Nickname
                      <input
                        className={fieldClass}
                        value={card.name}
                        maxLength={40}
                        placeholder="Store card"
                        onBlur={() => setTouched((current) => ({ ...current, [`${card.id}:name`]: true }))}
                        onChange={(event) => update(card.id, { name: event.target.value })}
                      />
                      {visible(`${card.id}:name`) && errors.name ? <FieldError>{errors.name}</FieldError> : null}
                    </label>
                    <label className="block text-sm font-medium">
                      Balance
                      <input
                        className={fieldClass}
                        inputMode="decimal"
                        value={card.balance}
                        placeholder="900"
                        onBlur={() => setTouched((current) => ({ ...current, [`${card.id}:balance`]: true }))}
                        onChange={(event) => update(card.id, { balance: event.target.value })}
                      />
                      {visible(`${card.id}:balance`) && errors.balance ? <FieldError>{errors.balance}</FieldError> : null}
                    </label>
                    <label className="block text-sm font-medium">
                      APR %
                      <input
                        className={fieldClass}
                        inputMode="decimal"
                        value={card.apr}
                        placeholder="29.99"
                        onBlur={() => setTouched((current) => ({ ...current, [`${card.id}:apr`]: true }))}
                        onChange={(event) => update(card.id, { apr: event.target.value })}
                      />
                      {visible(`${card.id}:apr`) && errors.apr ? <FieldError>{errors.apr}</FieldError> : null}
                    </label>
                    <div className="sm:col-span-2">
                      <label className="flex items-start gap-2 text-sm">
                        <input
                          type="checkbox"
                          className="mt-1 size-4 accent-primary"
                          checked={card.estimateMinimum}
                          onChange={(event) => update(card.id, { estimateMinimum: event.target.checked })}
                        />
                        <span>
                          I don&apos;t know the minimum. Estimate it as the greater of $25 or this month&apos;s
                          interest plus 1% of the balance.
                        </span>
                      </label>
                      {estimate != null ? (
                        <p className="mt-2 text-sm text-accent">Estimated minimum {formatMoney(estimate)}</p>
                      ) : null}
                      {card.estimateMinimum ? null : (
                        <label className="mt-3 block text-sm font-medium">
                          Minimum payment
                          <input
                            className={fieldClass}
                            inputMode="decimal"
                            value={card.minimum}
                            placeholder="35"
                            onBlur={() => setTouched((current) => ({ ...current, [`${card.id}:minimum`]: true }))}
                            onChange={(event) => update(card.id, { minimum: event.target.value })}
                          />
                          {visible(`${card.id}:minimum`) && errors.minimum ? <FieldError>{errors.minimum}</FieldError> : null}
                        </label>
                      )}
                      {warnings.map((warning) => (
                        <p key={warning} className="mt-2 text-sm text-gold">
                          {warning}
                        </p>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDraft({ budget, cards: cards.filter((item) => item.id !== card.id) })}
                    className="mt-3 text-sm font-semibold text-muted-foreground hover:text-danger"
                  >
                    Remove card
                  </button>
                </fieldset>
              );
            })}

            <button
              type="button"
              onClick={() => {
                if (cards.length >= 15) return;
                setDraft({ budget, cards: [...cards, emptyCard(crypto.randomUUID())] });
              }}
              className="w-full rounded-xl border border-dashed border-primary/40 bg-surface px-4 py-3 text-sm font-semibold text-accent transition duration-200 hover:border-primary hover:bg-surface-hover"
            >
              Add another card
            </button>

            <div className="rounded-xl border border-border bg-muted px-4 py-4 sm:px-5">
              <label className="block text-sm font-semibold" htmlFor="monthly-budget">
                Total you can put toward these cards each month
              </label>
              <input
                id="monthly-budget"
                className={fieldClass}
                inputMode="decimal"
                value={budget}
                placeholder="500"
                onBlur={() => setTouched((current) => ({ ...current, budget: true }))}
                onChange={(event) => setDraft({ cards, budget: event.target.value })}
              />
              {visible("budget") && !resolved.ok && resolved.budgetError ? (
                <FieldError>{resolved.budgetError}</FieldError>
              ) : null}
              {plan?.belowMinimums ? (
                <p className="mt-2 text-sm leading-relaxed text-danger" role="status">
                  Minimums add up to {formatMoney(plan.minimumsDueCents)}. This amount is short by{" "}
                  {formatMoney(plan.shortfallCents)}. Paying under the minimum can trigger fees this planner does
                  not include.
                </p>
              ) : null}
              {plan && !plan.belowMinimums ? (
                <p className="mt-2 text-sm leading-relaxed text-accent">
                  Minimums add up to {formatMoney(plan.minimumsDueCents)}. This covers them, and the rest goes to
                  one card at a time.
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              className={primaryButtonClass}
            >
              See my payoff plan
            </button>

            <details className="group rounded-xl border border-border bg-surface px-6 py-5 text-sm leading-relaxed text-muted-foreground">
              <summary className="flex cursor-pointer items-center justify-between gap-4 font-heading font-semibold text-foreground">
                How the math works
                <span aria-hidden="true" className="text-gold transition-transform duration-200 group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2">
                Each month, interest is the balance times the APR, divided by 12 and by 100, rounded to the cent. Minimums are paid on every card
                that still has a balance. Leftover money goes to the highest APR (avalanche) or the lowest starting
                balance (snowball). When a card hits zero, its minimum rolls into the extra payment the next month.
                Fees, penalty rates, and promo expirations are not included.
              </p>
            </details>
          </form>

          <div className="min-w-0">
            {plan ? (
              <ResultsView plan={plan} communityUrl={communityUrl} />
            ) : (
              <aside className="rounded-xl border border-dashed border-border bg-surface px-6 py-8 text-muted-foreground">
                <h2 className="font-heading text-3xl font-semibold tracking-tight text-foreground">The comparison will land here.</h2>
                <p className="mt-3 max-w-md text-sm leading-relaxed">
                  Add a balance, an APR, and a monthly amount. You&apos;ll see months to debt-free, a chart, the
                  schedule, and a place for your Grok game plan.
                </p>
              </aside>
            )}
          </div>
        </div>
      </main>

      <footer className="no-print border-t border-border bg-background">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 px-6 py-12 text-center text-sm">
          <p className="text-foreground">Done Owing is a Majestic Freedom project.</p>
          <p className="leading-relaxed text-muted-foreground">
            Educational tool, not financial advice. Your numbers stay in this browser unless you ask Grok for a plan.
          </p>
          <p className="leading-relaxed text-muted-foreground">
            The game plan is written by Grok. Done Owing was built with Grok Build. Payoff math does not leave this page
            except as the calculated summary sent for that plan.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <CommunityLink
              href={communityUrl}
              className="font-semibold text-accent underline decoration-accent/40 underline-offset-4 hover:text-accent-hover"
            />
            <button type="button" onClick={reset} className="font-semibold text-foreground">
              Reset saved cards
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FieldError({ children }: { children: string }) {
  return <span className="mt-1 block text-sm text-danger">{children}</span>;
}
