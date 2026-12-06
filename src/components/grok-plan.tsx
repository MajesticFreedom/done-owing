"use client";

import { useEffect, useState } from "react";
import { GROK_MODEL, type GamePlan, type GrokSummary } from "@/lib/grok";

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
  const missingKey =
    configured === false ||
    (status === "error" && message?.includes("XAI_API_KEY"));

  return (
    <section id="grok-plan" className="rounded-2xl border border-gold/40 bg-[#fbf6ee] p-5 sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">Powered by Grok</p>
      <h3 className="mt-2 font-display text-3xl text-ink">Your Grok game plan</h3>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
        Grok {GROK_MODEL} writes this from the calculated summary only: nicknames, balances, APRs, minimums,
        and payoff figures. It never receives your name or account numbers.
      </p>

      {configured === null && status === "idle" ? (
        <p className="mt-4 text-sm text-muted">Checking whether Grok is configured…</p>
      ) : null}

      {missingKey ? (
        <p className="mt-4 rounded-xl border border-gold/30 bg-white px-4 py-3 text-sm leading-6 text-ink" role="status">
          XAI_API_KEY is not set on the server, so there is no written game plan yet. Add the key to the
          environment and restart, then ask again. Every payoff figure on this page is still calculated in
          your browser and does not depend on Grok.
        </p>
      ) : null}

      {configured && !missingKey ? (
        <button
          type="button"
          onClick={writePlan}
          disabled={status === "loading"}
          className="mt-4 inline-flex items-center justify-center rounded-full bg-pine px-5 py-2.5 text-sm font-semibold text-paper transition hover:bg-pine-bright disabled:cursor-wait disabled:opacity-70"
        >
          {status === "loading" ? "Writing your plan…" : plan ? "Write an updated plan" : "Write my game plan"}
        </button>
      ) : null}

      {stale ? (
        <p className="mt-3 text-sm text-gold">The numbers changed. This plan is for the previous figures.</p>
      ) : null}

      {status === "error" && message && !missingKey ? (
        <p className="mt-4 text-sm leading-6 text-clay" role="status">
          {message}
        </p>
      ) : null}

      {plan ? <PlanBody plan={plan} /> : null}
    </section>
  );
}

function PlanBody({ plan }: { plan: GamePlan }) {
  return (
    <div className="mt-5 space-y-5 text-[15px] leading-7 text-ink">
      <p className="font-display text-2xl leading-snug">{plan.headline}</p>
      {plan.orderOfAttack ? (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Order of attack</h4>
          <p className="mt-1">{plan.orderOfAttack}</p>
        </div>
      ) : null}
      <PlanList title="This month" items={plan.monthlyTargets} />
      <PlanList title="Milestones" items={plan.milestones} />
      <PlanList title="Questions to ask the issuer" items={plan.issuerQuestions} />
      {plan.stayingMotivated ? (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Staying with it</h4>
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
      <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{title}</h4>
      <ul className="mt-2 space-y-2">
        {items.map((item, index) => (
          <li key={`${title}-${index}`} className="border-l-2 border-pine/30 pl-3">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
