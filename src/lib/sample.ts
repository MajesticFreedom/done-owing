import type { CardDraft } from "./draft";

export const sampleDraft: { cards: CardDraft[]; budget: string } = {
  budget: "500",
  cards: [
    {
      id: "sample-store",
      name: "Store card",
      balance: "900",
      apr: "29.99",
      minimum: "",
      estimateMinimum: true,
    },
    {
      id: "sample-travel",
      name: "Travel card",
      balance: "6400",
      apr: "24.99",
      minimum: "",
      estimateMinimum: true,
    },
    {
      id: "sample-cu",
      name: "Credit union",
      balance: "1100",
      apr: "9.90",
      minimum: "",
      estimateMinimum: true,
    },
  ],
};
