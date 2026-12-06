import { connection } from "next/server";
import {
  GROK_API_URL,
  GROK_MODEL,
  buildGamePlanMessages,
  isGrokSummary,
  parseGamePlan,
  sanitizeLabel,
  type GrokSummary,
} from "@/lib/grok";

function apiKey(): string {
  return process.env["XAI_API_KEY"]?.trim() ?? "";
}

export async function GET() {
  await connection();
  return Response.json({ configured: apiKey().length > 0 });
}

function upstreamMessage(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const error = (payload as { error?: unknown }).error;
  if (!error || typeof error !== "object") return null;
  const message = (error as { message?: unknown }).message;
  return typeof message === "string" ? message : null;
}

function messageContent(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== "object") return null;
  const message = (choices[0] as { message?: unknown }).message;
  if (!message || typeof message !== "object") return null;
  const content = (message as { content?: unknown }).content;
  return typeof content === "string" ? content : null;
}

function scrub(summary: GrokSummary): GrokSummary {
  return {
    ...summary,
    payoffOrder: summary.payoffOrder.map((card) => ({
      ...card,
      label: sanitizeLabel(card.label),
    })),
  };
}

export async function POST(request: Request) {
  await connection();
  const key = apiKey();
  if (!key) {
    return Response.json({
      ok: false,
      configured: false,
      message:
        "XAI_API_KEY is not set on the server. Add it to the environment to generate a Grok game plan. The payoff math above does not use the key and is still complete.",
    });
  }

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > 20_000) {
      return Response.json(
        { ok: false, configured: true, message: "That plan summary is too large to send." },
        { status: 400 },
      );
    }
    body = JSON.parse(text) as unknown;
  } catch {
    return Response.json(
      { ok: false, configured: true, message: "The plan summary could not be read." },
      { status: 400 },
    );
  }

  if (!isGrokSummary(body)) {
    return Response.json(
      { ok: false, configured: true, message: "The plan summary was incomplete, so Grok was not called." },
      { status: 400 },
    );
  }

  let response: Response;
  try {
    response = await fetch(GROK_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: GROK_MODEL,
        messages: buildGamePlanMessages(scrub(body)),
      }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch {
    return Response.json({
      ok: false,
      configured: true,
      message: "Grok didn't respond in time. Your numbers are still here. Try again in a moment.",
    });
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = upstreamMessage(payload);
    return Response.json({
      ok: false,
      configured: true,
      message: detail
        ? `Grok couldn't write the plan (${response.status}): ${detail.slice(0, 180)}`
        : `Grok couldn't write the plan (status ${response.status}). Your numbers are still here.`,
    });
  }

  const content = messageContent(payload);
  const plan = content ? parseGamePlan(content) : null;
  if (!plan) {
    return Response.json({
      ok: false,
      configured: true,
      message: "Grok replied in an unexpected format. Your numbers are still here. Try again.",
    });
  }

  return Response.json({ ok: true, configured: true, plan });
}
