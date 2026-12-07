"use client";

import { useEffect, useState } from "react";
import { type GamePlan, type GrokSummary } from "@/lib/grok";

type PlanResponse =
  | { ok: true; configured: true; plan: GamePlan }
  | { ok: false; configured?: boolean; message?: string };

export function GrokPlan({ summary, signature }: { summary: GrokSummary; signature: string }) {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [plan, setPlan] = useState<GamePlan | null>(null);
  const [planSignature, setPlanSignature] = useState<string | null>(null);

  useEffect(() => {
    let cancel = false;
    fetch("/api/plan")
      .then((response) => response.json())
      .then((data: { configured?: boolean }) => {
        if (!cancel) setConfigured(Boolean(data.configured));
      })
      .catch(() => {
        if (!cancel) setConfigured(null);
      });
    return () => {
      cancel = true;
    };
  }, []);

  async function writePlan() {
    setStatus("loading");
    setMessage(null);
    try {
      const response = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(summary),
      });
      const data = (await response.json()) as PlanResponse;
      if (data.ok) {
        setPlan(data.plan);
        setPlanSignature(signature);
        setStatus("done");
        setConfigured(true);
        return;
      }
      setStatus("error");
      setMessage(data.message ?? "Grok couldn't write the plan. Your numbers are still here.");
      if (data.configured === false) setConfigured(false);
    } catch {
      setStatus("error");
      setMessage("The game plan request didn't go through. Your numbers are still here.");
    }
  }

  const stale = plan != null && planSignature !== signature;
  const missingKey = configured === false;

  return (
    <section id="grok-plan" className="rounded-xl border border-gold/40 bg-surface p-5 sm:p-6">
      <p className="font-heading text-xs font-semibold uppercase tracking-[0.2em] text-gold">Powered by Grok</p>
      <h3 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-foreground">Your Grok game plan</h3>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Grok writes this from the calculated summary only: nicknames, balances, APRs, minimums, and payoff
        figures. It never receives your name or account numbers.
      </p>

      {configured === null && status === "idle" ? (
        <p className="mt-4 text-sm text-muted-foreground">Checking whether Grok is configured…</p>
      ) : null}

      {missingKey ? (
        <p className="mt-4 rounded-md border border-gold/40 bg-background px-4 py-3 text-sm leading-relaxed text-foreground" role="status">
          The written game plan needs a Grok API key on the server. All of the payoff math on this page still
          works in your browser.
        </p>
      ) : null}

      {configured && !missingKey ? (
        <button
          type="button"
          onClick={writePlan}
          disabled={status === "loading"}
          className="lift mt-4 inline-flex items-center justify-center rounded-md bg-action px-5 py-2.5 text-sm font-semibold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-action-hover disabled:cursor-wait disabled:opacity-70 disabled:hover:translate-y-0 disabled:hover:bg-action"
        >
          {status === "loading" ? "Writing your plan…" : plan ? "Write an updated plan" : "Write my game plan"}
        </button>
      ) : null}

      {stale ? (
        <p className="mt-3 text-sm text-gold">The numbers changed. This plan is for the previous figures.</p>
      ) : null}

      {status === "error" && message && !missingKey ? (
        <p className="mt-4 text-sm leading-relaxed text-danger" role="status">
          {message}
        </p>
      ) : null}

      {plan ? <PlanBody plan={plan} /> : null}
    </section>
  );
}

function PlanBody({ plan }: { plan: GamePlan }) {
  return (
    <div className="mt-5 space-y-5 text-[15px] leading-7 text-foreground">
      <p className="font-heading text-2xl font-semibold leading-snug tracking-tight">{plan.headline}</p>
      {plan.orderOfAttack ? (
        <div>
          <h4 className="font-heading text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Order of attack</h4>
          <p className="mt-1">{plan.orderOfAttack}</p>
        </div>
      ) : null}
      <PlanList title="This month" items={plan.monthlyTargets} />
      <PlanList title="Milestones" items={plan.milestones} />
      <PlanList title="Questions to ask the issuer" items={plan.issuerQuestions} />
      {plan.stayingMotivated ? (
        <div>
          <h4 className="font-heading text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Staying with it</h4>
          <p className="mt-1">{plan.stayingMotivated}</p>
        </div>
      ) : null}
    </div>
  );
}

function PlanList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h4 className="font-heading text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{title}</h4>
      <ul className="mt-2 space-y-2">
        {items.map((item, index) => (
          <li key={`${title}-${index}`} className="border-l-2 border-accent/40 pl-3">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
