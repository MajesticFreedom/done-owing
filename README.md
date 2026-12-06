# Done Owing

Done Owing is a credit card payoff planner built with Grok. You enter each card and a monthly amount. The app compares avalanche and snowball, shows months to debt-free, interest avoided versus paying only the minimums, a month-by-month schedule, a per-card timeline, and a balance chart. Grok writes a plain-English game plan from those results. You can print the plan or save it as a PDF. There is no account. The payoff math runs in the browser. If you ask for a game plan, only a calculated summary is sent to the Grok API — nicknames, balances, APRs, minimums, and payoff figures, not a name, email, or account numbers. It is an educational tool, not financial advice.

The planner was built with Grok Build. The written game plan is powered by Grok, from xAI. I am an Estage developer and founding member. Done Owing is a Majestic Freedom project. Next I want to add an Estage front end and community around the app.

Live app: https://done-owing.majesticfreedom.com
Brand page: https://majesticfreedom.com/done-owing
Source: https://github.com/MajesticFreedom/done-owing

## What you can do

- Add cards with a nickname, balance, APR, and minimum payment. If you don't know the minimum, Done Owing estimates the greater of $25 or one month of interest plus 1% of the balance, and never more than the balance.
- Enter the total you can put toward the cards each month. If that amount is below the sum of the minimums, Done Owing says so and still shows the math. Paying under a minimum can trigger fees and a penalty APR that this model does not include.
- Compare avalanche (highest APR first) and snowball (lowest balance first). Done Owing recommends the path with the least interest, then the shortest time.
- See months to debt-free, the debt-free date, total interest, and interest saved compared with paying only the minimums.
- Read a month-by-month schedule, a per-card payoff timeline, and a balance-over-time chart.
- Ask Grok for a game plan: order of attack, monthly targets, milestones, questions to ask the card issuer (including balance-transfer and hardship programs), and a note on staying with it.
- Print the plan or save it as a PDF. The last section, "Take it further," is optional. If you have your own X Money account, you can type the monthly payment target, payoff order, and debt-free date in yourself. Done Owing does not connect to X Money or to any bank, and it never asks for those credentials.
- Keep the cards in this browser, and clear them with **Reset**.

## How Grok is used

Two different things are true:

1. **The Grok API powers the plan.** When you choose "Write my game plan," the server sends the calculated summary to the xAI API at `https://api.x.ai/v1/chat/completions`, using the current Grok model, `grok-4.7`. The summary is nicknames, balances, APRs, minimums, and payoff figures. It is not your name, email, or account numbers. Long digit runs and email-shaped text are stripped from nicknames before the call.
2. **The app was built with Grok Build.** The planner, the payoff engine, and this repository were written with Grok in Cursor's Grok Build.

If `XAI_API_KEY` is not set, the game plan section says so in plain language. Every chart, date, and interest figure still works. The key is read only on the server. It is never sent to the browser and it is not prefixed with `NEXT_PUBLIC_`.

## Privacy

Calculations stay in the browser. The only network call that carries your figures is `POST /api/plan`, and only after you ask for a game plan. That route does not write a database, a file, or a log of the summary. Optional `localStorage` keeps the form on this device until you press **Reset**.

## How the payoff math works

Each month, in order:

1. Interest accrues at APR ÷ 12, rounded to the nearest cent.
2. Minimums are paid on every card that still has a balance.
3. Whatever is left goes to the target card, then spills to the next card in the same month.

Avalanche locks onto the highest APR first. Snowball locks onto the lowest starting balance first. The order does not reshuffle. When a card hits zero, later months stop reserving its minimum, so that money joins the extra payment. The minimums-only path ignores your budget and pays each stated minimum. It is the baseline for "interest saved."

The model does not include fees, penalty rates, or promotional expirations.

## Run locally

You need Node.js 20 or newer.

```bash
cd done-owing
npm install
cp .env.example .env.local
npm test
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). **Try sample cards** loads three cards and a $500 monthly amount so you can see a full plan immediately.

## Environment variables

| Variable | Required | What it does |
| --- | --- | --- |
| `XAI_API_KEY` | No | Server-only key for the Grok game plan. Leave it unset and the math still runs. |
| `NEXT_PUBLIC_COMMUNITY_URL` | No | Public http(s) URL for **Learn more and join the community**. The link is shown in the header, the footer, and at the end of the results and the printable report. Leave it unset, or set anything that is not an http(s) URL, and the link is hidden. |

`NEXT_PUBLIC_COMMUNITY_URL` is read when the app is built, and when `next dev` starts. Change it, then restart the dev server or rebuild. The community site itself (educational pages and the community) can live on a separate Estage site later. Done Owing only links there.

Copy `.env.example` to `.env.local` for local work. Do not commit `.env.local` or a real key.

## Tests

```bash
npm test
```

The unit tests cover the payoff engine and the pieces around it:

- Avalanche and snowball send the extra payment to different cards, and avalanche is recommended when it costs less interest.
- A paid-off card's minimum rolls into the next month.
- A budget below the minimums is flagged. If interest outruns the payment, the balance grows and there is no debt-free date. If the short budget still exceeds interest, the projection continues and still warns you.
- A zero-APR card accrues no interest, and avalanche will pass over a smaller zero-APR card to attack a higher APR.

## Deploy

Done Owing is a Next.js app. A typical deploy is Vercel or any Node host that can run `next build` and `next start`.

- Set `XAI_API_KEY` in the host's server environment. Do not expose it as `NEXT_PUBLIC_`.
- Set `NEXT_PUBLIC_COMMUNITY_URL` at **build** time if you want the community link. Omit it and the link stays hidden.
- There is no database and no account linking.
- The only outbound call is from `/api/plan` to `https://api.x.ai`.
- Restart or rebuild after changing environment variables. `NEXT_PUBLIC_` values are fixed at build time.

## Screenshots

Sample cards, $500 a month. The community link points at a placeholder URL set for these shots. The Grok section shows the message you get when `XAI_API_KEY` is not configured. The payoff figures do not depend on it.

The sample plan recommends avalanche: 21 months, debt-free September 6, 2028, $1,758.15 of interest, and $3,587.87 saved versus paying only the minimums. Snowball takes the same 21 months and costs $1,948.88 in interest.

![Cards and the recommended payoff plan](docs/screenshots/cards-and-plan.png)

![Avalanche and snowball, the balance chart, and the payoff timeline](docs/screenshots/comparison-and-chart.png)

![Month-by-month schedule](docs/screenshots/schedule.png)

![The Grok game plan when no API key is set, then the community link](docs/screenshots/grok-game-plan.png)

![The same plan on a phone](docs/screenshots/mobile.png)

![The print-friendly report](docs/screenshots/print-report.png)

![A monthly amount below the minimums](docs/screenshots/below-minimums.png)
