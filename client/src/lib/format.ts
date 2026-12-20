const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0
});

const numberInr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** ₹51,75,000 — full Indian-grouped rupee amount. */
export function formatRupees(value: number): string {
  return inr.format(Math.round(value));
}

/** ₹51,75,000 without the currency symbol. */
export function formatIndianNumber(value: number): string {
  return numberInr.format(Math.round(value));
}

/** ₹51.75 Lakh / ₹1.59 Cr — compact headline price. */
export function formatPriceCompact(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "₹0";

  if (value >= 10_000_000) {
    return `₹${trimDecimal(value / 10_000_000)} Cr`;
  }
  if (value >= 100_000) {
    return `₹${trimDecimal(value / 100_000)} Lakh`;
  }
  return formatRupees(value);
}

/**
 * Price pair used across the site:
 * headline "₹51.75 Lakh", full "₹51,75,000".
 */
export function formatPrice(value: number): { headline: string; full: string } {
  return {
    headline: formatPriceCompact(value),
    full: formatRupees(value)
  };
}

function trimDecimal(value: number): string {
  const fixed = value.toFixed(2);
  return fixed.replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
}

/** 12,400 km; under 1,000 km shows metres-free "640 km". */
export function formatKms(value: number): string {
  return `${numberInr.format(Math.round(value))} km`;
}

/**
 * Monthly EMI for a loan principal (standard amortisation formula).
 * `annualRatePercent` is the nominal yearly rate, tenure in months.
 */
export function emiForPrincipal(
  principal: number,
  annualRatePercent: number,
  tenureMonths: number
): number {
  if (!Number.isFinite(principal) || principal <= 0 || tenureMonths <= 0) return 0;
  const r = annualRatePercent / 1200;
  if (r <= 0) return principal / tenureMonths;
  return (principal * r) / (1 - Math.pow(1 + r, -tenureMonths));
}

/**
 * Price ceiling a buyer can afford: down payment plus the loan principal
 * their monthly EMI supports. Inverse of {@link emiForPrincipal}; the result
 * is floored to whole rupees so it is safe to send as `priceMax`.
 */
export function priceCeilingFromEmi(input: {
  monthlyEmi: number;
  downPayment: number;
  annualRatePercent: number;
  tenureMonths: number;
}): number {
  const { monthlyEmi, downPayment, annualRatePercent, tenureMonths } = input;
  if (!Number.isFinite(monthlyEmi) || monthlyEmi <= 0 || tenureMonths <= 0) return 0;
  const r = annualRatePercent / 1200;
  const principal =
    r <= 0
      ? monthlyEmi * tenureMonths
      : (monthlyEmi * (1 - Math.pow(1 + r, -tenureMonths))) / r;
  return Math.max(0, Math.floor(principal + Math.max(0, downPayment || 0)));
}

/** Indicative EMI for a car price with a down payment (home teaser only). */
export function emiForPrice(
  price: number,
  downPayment: number,
  annualRatePercent: number,
  tenureMonths: number
): number {
  return Math.round(
    emiForPrincipal(Math.max(0, price - downPayment), annualRatePercent, tenureMonths)
  );
}

/** "14:00" -> "2:00 PM" for test-drive time slots. */
export function formatTimeSlot(slot: string): string {
  const [hourText, minuteText] = slot.split(":");
  const hour = Number(hourText ?? 0);
  const suffix = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${minuteText ?? "00"} ${suffix}`;
}

/** All dates/times on the site are shown in Indian Standard Time. */
export const INDIAN_TIME_ZONE = "Asia/Kolkata";

export function formatDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: INDIAN_TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric"
  }).format(date);
}

/** Current hour (0–23) in Indian Standard Time, whatever the visitor's timezone. */
export function indianHour(date: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: INDIAN_TIME_ZONE,
    hour: "numeric",
    hourCycle: "h23"
  }).formatToParts(date);
  return Number(parts.find((part) => part.type === "hour")?.value ?? 0);
}

/** Wall-clock parts of an instant in Indian Standard Time (for form inputs). */
export function indianDateTimeParts(date: Date): {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
} {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: INDIAN_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute")
  };
}
