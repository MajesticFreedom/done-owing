import type { Metadata, Viewport } from "next";
import { Manrope, Sora } from "next/font/google";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const sora = Sora({
  subsets: ["latin"],
  variable: "--font-sora",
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

export const viewport: Viewport = {
  themeColor: "#05070d",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sora.variable} ${manrope.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
