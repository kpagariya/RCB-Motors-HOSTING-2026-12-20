import { Calculator } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  emiForPrincipal,
  formatIndianNumber,
  formatPriceCompact,
  formatRupees
} from "../../lib/format";

const TENURE_OPTIONS = [1, 2, 3, 4, 5, 6, 7] as const;

/** Animates a number towards its target; instant under reduced motion. */
function useAnimatedValue(target: number): number {
  const [display, setDisplay] = useState(target);
  const previous = useRef(target);

  useEffect(() => {
    const from = previous.current;
    previous.current = target;
    if (from === target) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const duration = 450;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (target - from) * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  return display;
}

function remainingBalance(principal: number, monthly: number, annualRatePercent: number, month: number): number {
  if (month <= 0) return principal;
  const r = annualRatePercent / 1200;
  if (r <= 0) return Math.max(0, principal - monthly * month);
  const factor = Math.pow(1 + r, month);
  return Math.max(0, principal * factor - (monthly * (factor - 1)) / r);
}

/** Donut of loan principal vs total interest, with the EMI in the centre. */
function PrincipalDonut({ principal, interest, monthly }: { principal: number; interest: number; monthly: number }) {
  const total = principal + interest;
  const fraction = total > 0 ? principal / total : 1;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const goldLength = circumference * fraction;

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
      {/* Ring and its centre label share one relative box, so the text is
          truly centred on the circle and sized to fit inside the hole
          (inner diameter ~92px at this size) instead of being pulled over
          the ring with a negative margin. */}
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" role="img" aria-label={`Loan amount ${formatRupees(principal)} and total interest ${formatRupees(interest)}`}>
          <circle cx="70" cy="70" r={radius} fill="none" strokeWidth="14" style={{ stroke: "rgb(var(--muted) / 0.35)" }} />
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={`${goldLength} ${circumference - goldLength}`}
            style={{ stroke: "rgb(var(--gold))", transition: "stroke-dasharray 450ms ease-out" }}
          />
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <p className="text-[0.55rem] font-medium uppercase leading-tight tracking-[0.14em] text-muted">Monthly EMI</p>
          <p className="mt-1 whitespace-nowrap text-[0.9rem] font-semibold leading-tight tabular-nums text-foreground">{formatPriceCompact(monthly)}</p>
        </div>
      </div>
      <dl className="space-y-2 text-xs">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-gold" />
          <dt className="text-muted">Loan amount</dt>
          <dd className="tabular-nums text-foreground">{formatRupees(principal)}</dd>
        </div>
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-muted/50" />
          <dt className="text-muted">Total interest</dt>
          <dd className="tabular-nums text-foreground">{formatRupees(interest)}</dd>
        </div>
      </dl>
    </div>
  );
}

/** Outstanding loan balance over the tenure, sampled across the term. */
function BalanceCurve({ principal, monthly, rate, tenureMonths }: { principal: number; monthly: number; rate: number; tenureMonths: number }) {
  const width = 640;
  const height = 180;
  const padX = 12;
  const padTop = 14;
  const padBottom = 26;

  const path = useMemo(() => {
    if (principal <= 0 || tenureMonths <= 0) return "";
    const samples = 25;
    const points: Array<[number, number]> = [];
    for (let i = 0; i <= samples; i += 1) {
      const month = Math.round((i / samples) * tenureMonths);
      const balance = remainingBalance(principal, monthly, rate, month);
      const x = padX + (i / samples) * (width - padX * 2);
      const y = padTop + (1 - balance / principal) * (height - padTop - padBottom);
      points.push([x, y]);
    }
    const line = points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
    const area = `${line} L${(width - padX).toFixed(1)},${(height - padBottom).toFixed(1)} L${padX.toFixed(1)},${(height - padBottom).toFixed(1)} Z`;
    return { line, area };
  }, [principal, monthly, rate, tenureMonths]);

  if (!path || principal <= 0) return null;
  const midLabel = `${Math.round(tenureMonths / 12)} yrs`;

  return (
    <figure className="mt-6">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label={`Outstanding balance falls from ${formatRupees(principal)} to zero over ${tenureMonths} months`}>
        <path d={path.area} fill="rgb(var(--gold) / 0.10)" stroke="none" />
        <path d={path.line} fill="none" strokeWidth="3" strokeLinecap="round" style={{ stroke: "rgb(var(--gold))" }} />
        <line x1={padX} y1={height - padBottom} x2={width - padX} y2={height - padBottom} stroke="rgb(var(--line) / 0.2)" strokeWidth="1" />
        <text x={padX} y={height - 6} fontSize="13" style={{ fill: "rgb(var(--muted))" }}>Today · {formatPriceCompact(principal)}</text>
        <text x={width / 2} y={height - 6} fontSize="13" textAnchor="middle" style={{ fill: "rgb(var(--muted))" }}>{midLabel}</text>
        <text x={width - padX} y={height - 6} fontSize="13" textAnchor="end" style={{ fill: "rgb(var(--muted))" }}>Paid off</text>
      </svg>
      <figcaption className="mt-1 text-xs text-muted">Outstanding loan balance over the tenure, assuming every EMI is paid on time.</figcaption>
    </figure>
  );
}

export function EmiCalculator({
  price: fixedPrice,
  showPriceInput = false,
  defaultPrice = 5_000_000
}: {
  /** Fixed car price on a vehicle page; when set, the price input is hidden. */
  price?: number;
  /** Show an editable car-price field (the standalone /finance calculator). */
  showPriceInput?: boolean;
  defaultPrice?: number;
}) {
  const initialPrice = fixedPrice ?? defaultPrice;
  const [price, setPrice] = useState(initialPrice);
  const [downPayment, setDownPayment] = useState(() => Math.round(initialPrice * 0.2));
  const [rate, setRate] = useState(9.5);
  const [tenureYears, setTenureYears] = useState(5);

  // Keep the calculator in step when the vehicle (and its price) changes.
  useEffect(() => {
    if (fixedPrice !== undefined && fixedPrice !== price) {
      setPrice(fixedPrice);
      setDownPayment(Math.round(fixedPrice * 0.2));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixedPrice]);

  const result = useMemo(() => {
    const safePrice = Math.max(0, price || 0);
    const safeDownPayment = Math.min(Math.max(0, downPayment || 0), safePrice);
    const principal = Math.max(0, safePrice - safeDownPayment);
    const tenureMonths = tenureYears * 12;
    const monthly = Math.round(emiForPrincipal(principal, rate, tenureMonths));
    const totalPayable = monthly * tenureMonths;
    const totalInterest = Math.max(0, totalPayable - principal);
    return { price: safePrice, downPayment: safeDownPayment, principal, monthly, totalPayable, totalInterest, tenureMonths };
  }, [downPayment, price, rate, tenureYears]);

  const animatedMonthly = useAnimatedValue(result.monthly);

  const sliderClass = "w-full accent-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70";
  const numberClass = "mt-2 w-full rounded-lg border border-white/10 bg-surface-raised px-3 py-2 text-sm tabular-nums text-foreground outline-none focus:border-gold/40";

  return (
    <section aria-labelledby="emi-heading" className="mt-10">
      <h2 id="emi-heading" className="flex items-center gap-2 font-serif text-2xl">
        <Calculator aria-hidden="true" className="h-5 w-5 text-gold" />
        EMI calculator
      </h2>
      <div className="mt-4 rounded-2xl border border-white/10 bg-surface p-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-muted">Estimated monthly EMI</p>
            <p className="mt-1 text-3xl font-medium tabular-nums text-gold" aria-live="off">
              {formatRupees(animatedMonthly)}
              <span className="ml-1 text-sm font-normal text-muted">/ month</span>
            </p>
          </div>
          <p className="text-sm tabular-nums text-muted">
            {formatPriceCompact(result.monthly)} per month
          </p>
        </div>

        <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {showPriceInput ? (
            <div>
              <label htmlFor="emi-price" className="text-xs text-muted">
                Car price —{" "}
                <span className="font-medium tabular-nums text-foreground">{formatRupees(result.price)}</span>
              </label>
              <input
                id="emi-price"
                type="range"
                min={100_000}
                max={30_000_000}
                step={50_000}
                value={result.price}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setPrice(next);
                  setDownPayment((current) => Math.min(current, next));
                }}
                className={sliderClass}
              />
              <input
                type="number"
                inputMode="numeric"
                min={0}
                aria-label="Car price in rupees"
                value={result.price || ""}
                onChange={(event) => setPrice(Number(event.target.value))}
                className={numberClass}
              />
            </div>
          ) : null}

          <div>
            <label htmlFor="emi-down-payment" className="text-xs text-muted">
              Down payment —{" "}
              <span className="font-medium tabular-nums text-foreground">
                {formatRupees(result.downPayment)}
              </span>{" "}
              ({result.price > 0 ? Math.round((result.downPayment / result.price) * 100) : 0}%)
            </label>
            <input
              id="emi-down-payment"
              type="range"
              min={0}
              max={result.price}
              step={10000}
              value={result.downPayment}
              onChange={(event) => setDownPayment(Number(event.target.value))}
              className={sliderClass}
            />
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={result.price}
              aria-label="Down payment amount in rupees"
              value={result.downPayment}
              onChange={(event) => setDownPayment(Number(event.target.value))}
              className={numberClass}
            />
          </div>

          <div>
            <label htmlFor="emi-rate" className="text-xs text-muted">
              Interest rate —{" "}
              <span className="font-medium tabular-nums text-foreground">{rate.toFixed(1)}% p.a.</span>
            </label>
            <input
              id="emi-rate"
              type="range"
              min={5}
              max={18}
              step={0.1}
              value={rate}
              onChange={(event) => setRate(Number(event.target.value))}
              className={sliderClass}
            />
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step={0.1}
              aria-label="Interest rate percent per annum"
              value={rate}
              onChange={(event) => setRate(Number(event.target.value))}
              className={numberClass}
            />
          </div>

          <div>
            <label htmlFor="emi-tenure" className="text-xs text-muted">
              Tenure
            </label>
            <select
              id="emi-tenure"
              value={tenureYears}
              onChange={(event) => setTenureYears(Number(event.target.value))}
              className="mt-1 h-11 w-full cursor-pointer rounded-xl border border-line/15 bg-surface-raised/70 pl-3 pr-11 text-sm font-medium tabular-nums text-foreground shadow-sm outline-none transition-[border-color,box-shadow] duration-200 hover:border-gold/50 hover:shadow-md focus:border-gold/70 focus:ring-2 focus:ring-gold/25"
            >
              {TENURE_OPTIONS.map((years) => (
                <option key={years} value={years}>
                  {years} {years === 1 ? "year" : "years"} ({years * 12} months)
                </option>
              ))}
            </select>
          </div>
        </div>

        <dl className="mt-6 grid gap-x-8 gap-y-3 border-t border-white/10 pt-5 text-sm sm:grid-cols-3">
          <div className="flex justify-between gap-3 sm:block">
            <dt className="text-xs uppercase tracking-[0.1em] text-muted">Loan amount</dt>
            <dd className="mt-1 tabular-nums text-foreground">{formatRupees(result.principal)}</dd>
          </div>
          <div className="flex justify-between gap-3 sm:block">
            <dt className="text-xs uppercase tracking-[0.1em] text-muted">Total interest</dt>
            <dd className="mt-1 tabular-nums text-foreground">{formatRupees(result.totalInterest)}</dd>
          </div>
          <div className="flex justify-between gap-3 sm:block">
            <dt className="text-xs uppercase tracking-[0.1em] text-muted">Total payable</dt>
            <dd className="mt-1 tabular-nums text-foreground">
              {formatRupees(result.totalPayable + result.downPayment)}
              <span className="block text-xs tabular-nums text-muted">
                incl. down payment · {formatIndianNumber(result.totalPayable)} in EMIs
              </span>
            </dd>
          </div>
        </dl>

        <div className="mt-6 border-t border-white/10 pt-6">
          <PrincipalDonut principal={result.principal} interest={result.totalInterest} monthly={result.monthly} />
          <BalanceCurve principal={result.principal} monthly={result.monthly} rate={rate} tenureMonths={result.tenureMonths} />
        </div>

        <p className="mt-4 text-xs leading-relaxed text-muted">
          Indicative only, calculated on the listed price. The final EMI depends on lender
          approval, the agreed down payment and the rate at the time of financing.
        </p>
      </div>
    </section>
  );
}
