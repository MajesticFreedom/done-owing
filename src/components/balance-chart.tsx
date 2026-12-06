import { formatMoney } from "@/lib/money";
import type { Simulation } from "@/lib/payoff";

type Point = { month: number; balance: number | null };

function series(sim: Simulation, months: number): Point[] {
  const points: Point[] = [{ month: 0, balance: sim.startingBalanceCents }];
  for (let month = 1; month <= months; month += 1) {
    const row = sim.months[month - 1];
    if (row) {
      points.push({ month, balance: row.endingBalanceCents });
    } else if (sim.payoffMonths != null) {
      points.push({ month, balance: 0 });
    } else {
      points.push({ month, balance: null });
    }
  }
  return points;
}

function compactMoney(cents: number): string {
  const dollars = cents / 100;
  if (dollars >= 10_000) return `$${Math.round(dollars / 1000)}k`;
  if (dollars >= 1000) {
    const thousands = dollars / 1000;
    const rounded = Math.round(thousands * 10) / 10;
    return `$${rounded}k`;
  }
  return formatMoney(cents).replace(/\.00$/, "");
}

function polyline(points: Point[], xAt: (month: number) => number, yAt: (cents: number) => number): string {
  return points
    .filter((point): point is Point & { balance: number } => point.balance != null)
    .map((point) => `${xAt(point.month).toFixed(1)},${yAt(point.balance).toFixed(1)}`)
    .join(" ");
}

export function BalanceChart({
  avalanche,
  snowball,
}: {
  avalanche: Simulation;
  snowball: Simulation;
}) {
  const full = Math.max(avalanche.months.length, snowball.months.length, 1);
  const months = Math.min(120, full);
  const avalanchePoints = series(avalanche, months);
  const snowballPoints = series(snowball, months);
  const peak = Math.max(
    1,
    ...[...avalanchePoints, ...snowballPoints].map((point) => point.balance ?? 0),
  );

  const width = 640;
  const height = 280;
  const pad = { left: 58, right: 16, top: 16, bottom: 32 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const xAt = (month: number) => pad.left + (months === 0 ? 0 : (month / months) * innerW);
  const yAt = (cents: number) => pad.top + (1 - cents / peak) * innerH;

  const midMonth = Math.round(months / 2);
  const description = `Avalanche ${
    avalanche.payoffMonths ? `reaches zero in ${avalanche.payoffMonths} months` : "does not reach zero in this projection"
  }. Snowball ${
    snowball.payoffMonths ? `reaches zero in ${snowball.payoffMonths} months` : "does not reach zero in this projection"
  }.`;

  return (
    <figure className="rounded-2xl border border-line bg-card p-4 sm:p-5">
      <figcaption className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-2xl text-ink">Balance over time</h3>
          <p className="mt-1 text-sm text-muted">Both methods, from this month to the end of the projection.</p>
        </div>
        <div className="flex gap-4 text-sm">
          <span className="inline-flex items-center gap-2">
            <span className="h-0.5 w-6 bg-pine" />
            Avalanche
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-0.5 w-6 border-t-2 border-dashed border-gold" />
            Snowball
          </span>
        </div>
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="mt-4 h-auto w-full"
        role="img"
        aria-label={description}
      >
        {[0, 0.5, 1].map((tick) => {
          const value = peak * (1 - tick);
          const y = yAt(value);
          return (
            <g key={tick}>
              <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="#e3dacb" strokeWidth="1" />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" fontSize="12" fill="#5c675f">
                {compactMoney(value)}
              </text>
            </g>
          );
        })}
        <polyline
          fill="none"
          stroke="#12352e"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline(avalanchePoints, xAt, yAt)}
        />
        <polyline
          fill="none"
          stroke="#8d6230"
          strokeWidth="2.5"
          strokeDasharray="7 5"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline(snowballPoints, xAt, yAt)}
        />
        <text x={pad.left} y={height - 8} fontSize="12" fill="#5c675f">
          Start
        </text>
        <text x={xAt(midMonth)} y={height - 8} textAnchor="middle" fontSize="12" fill="#5c675f">
          Month {midMonth}
        </text>
        <text x={width - pad.right} y={height - 8} textAnchor="end" fontSize="12" fill="#5c675f">
          Month {months}
        </text>
      </svg>
      {full > months ? (
        <p className="mt-2 text-sm text-muted">Showing the first {months} months of a longer projection.</p>
      ) : null}
    </figure>
  );
}
