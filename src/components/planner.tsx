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
  "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base text-ink outline-none placeholder:text-muted/60 focus:border-pine focus:ring-2 focus:ring-pine/20";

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
    <div className="min-h-full bg-paper text-ink">
      <a
        href="#planner"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-20 focus:rounded-full focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to your cards
      </a>
      <header className="no-print bg-pine text-paper">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex items-center gap-3">
            <Mark />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#d7c4a4]">Credit card payoff</p>
              <p className="font-display text-4xl leading-none">Done Owing</p>
            </div>
          </div>
          <div className="flex flex-col items-start gap-2 lg:items-end">
            <p className="rounded-full border border-white/25 px-3 py-1 text-sm">Educational tool, not financial advice</p>
            <CommunityLink
              href={communityUrl}
              className="text-sm text-[#f3e6d4] underline decoration-white/30 underline-offset-4"
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <section className="no-print max-w-2xl">
          <h1 className="font-display text-4xl leading-tight text-ink sm:text-5xl">
            A month-by-month plan out of credit card debt.
          </h1>
          <p className="mt-4 text-lg leading-8 text-muted">
            Enter each card and the total you can pay every month. Done Owing compares avalanche and snowball, shows
            the interest you can avoid, and Grok writes a plain-English game plan from those results.
          </p>
          <p className="mt-3 text-sm leading-6 text-ink">
            Educational tool, not financial advice. The math stays in this browser. Nothing is stored on a server.
          </p>
        </section>

        <div className="mt-8 grid min-w-0 items-start gap-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] print:mt-0 print:block">
          <form id="planner" onSubmit={onSubmit} className="no-print min-w-0 space-y-4 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:overflow-auto lg:pr-1">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-3xl">Your cards</h2>
              <div className="flex gap-2">
                <button type="button" onClick={loadSample} className="rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold hover:border-pine">
                  Try sample cards
                </button>
                <button type="button" onClick={reset} className="rounded-full px-3 py-1.5 text-sm font-semibold text-muted hover:text-ink">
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
                <fieldset key={card.id} className="rounded-2xl border border-line bg-card p-4 sm:p-5">
                  <legend className="px-1 text-xs font-semibold uppercase tracking-[0.16em] text-gold">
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
                          className="mt-1 size-4 accent-pine"
                          checked={card.estimateMinimum}
                          onChange={(event) => update(card.id, { estimateMinimum: event.target.checked })}
                        />
                        <span>
                          I don&apos;t know the minimum. Estimate it as the greater of $25 or this month&apos;s
                          interest plus 1% of the balance.
                        </span>
                      </label>
                      {estimate != null ? (
                        <p className="mt-2 text-sm text-pine">Estimated minimum {formatMoney(estimate)}</p>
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
                    className="mt-3 text-sm font-semibold text-muted hover:text-clay"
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
              className="w-full rounded-2xl border border-dashed border-pine/40 bg-foam/60 px-4 py-3 text-sm font-semibold text-pine hover:border-pine"
            >
              Add another card
            </button>

            <div className="rounded-2xl bg-foam px-4 py-4 sm:px-5">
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
                <p className="mt-2 text-sm leading-6 text-clay" role="status">
                  Minimums add up to {formatMoney(plan.minimumsDueCents)}. This amount is short by{" "}
                  {formatMoney(plan.shortfallCents)}. Paying under the minimum can trigger fees this planner does
                  not include.
                </p>
              ) : null}
              {plan && !plan.belowMinimums ? (
                <p className="mt-2 text-sm leading-6 text-pine">
                  Minimums add up to {formatMoney(plan.minimumsDueCents)}. This covers them, and the rest goes to
                  one card at a time.
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              className="w-full rounded-full bg-pine px-5 py-3 text-sm font-semibold text-paper hover:bg-pine-bright"
            >
              See my payoff plan
            </button>

            <details className="rounded-2xl border border-line bg-card px-4 py-3 text-sm leading-6 text-muted">
              <summary className="cursor-pointer font-semibold text-ink">How the math works</summary>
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
              <aside className="rounded-3xl border border-dashed border-line bg-card px-5 py-8 text-muted">
                <h2 className="font-display text-3xl text-ink">The comparison will land here.</h2>
                <p className="mt-3 max-w-md text-sm leading-6">
                  Add a balance, an APR, and a monthly amount. You&apos;ll see months to debt-free, a chart, the
                  schedule, and a place for your Grok game plan.
                </p>
              </aside>
            )}
          </div>
        </div>
      </main>

      <footer className="no-print border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-muted sm:px-6">
          <p>Educational tool, not financial advice. Your numbers stay in this browser unless you ask Grok for a plan.</p>
          <p>
            The game plan is written by Grok. Done Owing was built with Grok Build. Payoff math does not leave this page
            except as the calculated summary sent for that plan.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <CommunityLink href={communityUrl} className="font-semibold text-pine underline decoration-pine/30 underline-offset-4" />
            <button type="button" onClick={reset} className="font-semibold text-ink">
              Reset saved cards
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FieldError({ children }: { children: string }) {
  return <span className="mt-1 block text-sm text-clay">{children}</span>;
}

function Mark() {
  return (
    <svg width="42" height="42" viewBox="0 0 42 42" aria-hidden="true" className="shrink-0">
      <rect width="42" height="42" rx="13" fill="#1f5c4e" />
      <path d="M8 28c5.5-9 20.5-9 26 0" fill="none" stroke="#f4efe6" strokeWidth="2" />
      <circle cx="21" cy="15" r="2.4" fill="#e6c48a" />
    </svg>
  );
}
