"use client";

import { useMemo, useSyncExternalStore } from "react";
import { emptyCard, type CardDraft } from "./draft";

const KEY = "done-owing-payoff-v1";
const CHANGE = "done-owing-draft-change";

export type SavedDraft = {
  cards: CardDraft[];
  budget: string;
};

function emptyDraft(): SavedDraft {
  return { cards: [emptyCard("card-1")], budget: "" };
}

function isDraft(value: unknown): value is CardDraft {
  if (!value || typeof value !== "object") return false;
  const card = value as Record<string, unknown>;
  return (
    typeof card.id === "string" &&
    typeof card.name === "string" &&
    typeof card.balance === "string" &&
    typeof card.apr === "string" &&
    typeof card.minimum === "string" &&
    typeof card.estimateMinimum === "boolean"
  );
}

function parseDraft(raw: string): SavedDraft {
  if (!raw) return emptyDraft();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return emptyDraft();
    const record = parsed as Record<string, unknown>;
    if (!Array.isArray(record.cards) || typeof record.budget !== "string") return emptyDraft();
    const cards = record.cards.filter(isDraft).slice(0, 15);
    return { cards, budget: record.budget };
  } catch {
    return emptyDraft();
  }
}

let fallback: string | null = null;

function readStorage(): string {
  if (fallback != null) return fallback;
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

function subscribe(onStoreChange: () => void) {
  window.addEventListener(CHANGE, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(CHANGE, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function publish(raw: string) {
  try {
    if (raw) localStorage.setItem(KEY, raw);
    else localStorage.removeItem(KEY);
    fallback = null;
  } catch {
    fallback = raw;
  }
  window.dispatchEvent(new Event(CHANGE));
}

export function useDoneOwingDraft(): [SavedDraft, (next: SavedDraft) => void, () => void] {
  const raw = useSyncExternalStore(subscribe, readStorage, () => "");
  const draft = useMemo(() => parseDraft(raw), [raw]);
  const save = (next: SavedDraft) => publish(JSON.stringify(next));
  const reset = () => publish("");
  return [draft, save, reset];
}
