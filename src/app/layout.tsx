import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Done Owing — credit card payoff planner",
  description:
    "Compare avalanche and snowball payoff plans, see the interest you can avoid, and get a plain-English game plan from Grok. Educational tool, not financial advice.",
  openGraph: {
    title: "Done Owing — credit card payoff planner",
    description:
      "Compare avalanche and snowball payoff plans, see the interest you can avoid, and get a plain-English game plan from Grok. Educational tool, not financial advice.",
    siteName: "Done Owing",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${outfit.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
