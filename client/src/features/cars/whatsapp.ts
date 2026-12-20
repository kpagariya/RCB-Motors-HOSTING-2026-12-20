import {
  BODY_TYPES,
  INSURANCE_TYPE_LABELS,
  formatOwnerCount,
  lakhString,
  type BodyType,
  type FuelType,
  type InsuranceType,
  type Transmission
} from "@rcbmotors/shared";
import { formatDate, formatIndianNumber } from "../../lib/format";

export interface WhatsAppListingInput {
  title: string;
  price: number;
  make: string;
  variant: string;
  ownerCount: number;
  yearOfManufacture: number;
  yearOfRegistration: number;
  fuelType: FuelType;
  registrationCode: string;
  kmsDriven: number;
  insuranceType: InsuranceType;
  insuranceValidTill: string;
  servicePackage: string | null;
  servicePackageValidTill: string | null;
  slug: string;
}

/**
 * Plain-text listing for WhatsApp. Uses only real data, keeps the agreed field
 * order and skips anything the record does not have.
 */
export function buildWhatsAppListing(car: WhatsAppListingInput, origin?: string): string {
  const base = origin ?? (typeof window === "undefined" ? "" : window.location.origin);
  const lines: string[] = [car.title];

  lines.push(`Price: ₹${lakhString(car.price)} Lakh`);
  if (car.make.trim()) lines.push(`Make: ${car.make}`);
  if (car.variant.trim()) lines.push(`Variant: ${car.variant}`);
  lines.push(`Owner: ${formatOwnerCount(car.ownerCount)}`);
  lines.push(`Year of manufacture: ${car.yearOfManufacture}`);
  lines.push(`Year of registration: ${car.yearOfRegistration}`);
  if (car.fuelType) lines.push(`Fuel: ${labelFromEnum(car.fuelType)}`);
  if (car.registrationCode.trim()) lines.push(`Registration: ${car.registrationCode}`);

  const kms = formatIndianNumber(car.kmsDriven);
  if (kms) lines.push(`Kms: ${kms} km`);

  const insurance = INSURANCE_TYPE_LABELS[car.insuranceType];
  lines.push(
    car.insuranceValidTill
      ? `Insurance: ${insurance} · valid till ${formatDate(car.insuranceValidTill)}`
      : `Insurance: ${insurance}`
  );

  if (car.servicePackage) {
    const packageName = car.servicePackageValidTill
      ? car.servicePackage
          .replace(/\s*(?:valid\s*)?(?:till|until|upto|up to)\s+.*$/i, "")
          .trim() || car.servicePackage
      : car.servicePackage;
    lines.push(
      car.servicePackageValidTill
        ? `Service package: ${packageName} · valid till ${formatDate(car.servicePackageValidTill)}`
        : `Service package: ${packageName}`
    );
  }

  lines.push(`${base.replace(/\/$/, "")}/cars/${car.slug}`);
  return lines.filter((line) => line.trim().length > 0).join("\n");
}

function labelFromEnum(value: string): string {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

const MAKES = [
  "Maruti Suzuki",
  "Range Rover",
  "Land Rover",
  "Mercedes-Benz",
  "Mercedes",
  "Rolls-Royce",
  "Lamborghini",
  "Volkswagen",
  "Aston Martin",
  "McLaren",
  "Porsche",
  "Bentley",
  "Maserati",
  "Ferrari",
  "Jaguar",
  "Lexus",
  "Volvo",
  "Toyota",
  "Honda",
  "Hyundai",
  "Mahindra",
  "Skoda",
  "Renault",
  "Nissan",
  "Isuzu",
  "Jeep",
  "Ford",
  "Tata",
  "Kia",
  "MINI",
  "BMW",
  "Audi",
  "MG",
  "BYD"
] as const;

const FUEL_WORDS: Array<[RegExp, FuelType]> = [
  [/\bpetrol\b/i, "PETROL"],
  [/\bdiesel\b/i, "DIESEL"],
  [/\bcng\b/i, "CNG"],
  [/\belectric\b|\bev\b/i, "ELECTRIC"],
  [/\bhybrid\b/i, "HYBRID"]
];

const TRANSMISSION_WORDS: Array<[RegExp, Transmission]> = [
  [/\bautomatic\b|\bauto\b|\bat\b|\bdct\b|\bcvt\b|\bivt\b/i, "AUTOMATIC"],
  [/\bmanual\b|\bmt\b/i, "MANUAL"]
];

const BODY_WORDS: Array<[RegExp, BodyType]> = [
  [/\bsuv\b/i, "SUV"],
  [/\bsedan\b/i, "SEDAN"],
  [/\bhatchback\b/i, "HATCHBACK"],
  [/\bluxury\b/i, "LUXURY"],
  [/\bcoupe\b|\bcoupé\b/i, "COUPE"],
  [/\bconvertible\b|\bcabriolet\b/i, "CONVERTIBLE"],
  [/\bmuv\b/i, "MUV"],
  [/\bpickup\b/i, "PICKUP"],
  [/\bsports\b/i, "SPORTS"]
];

const INSURANCE_WORDS: Array<[RegExp, InsuranceType]> = [
  [/\bzero\s*dep/i, "ZERO_DEP"],
  [/\bthird\s*party\b/i, "THIRD_PARTY"],
  [/\bcomprehensive\b|\bcomp\b/i, "COMPREHENSIVE"]
];

const MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11
};

function cleanLine(line: string): string {
  return line.replace(/^[\s•*\-–—]+/, "").trim();
}

function parsePrice(raw: string): number | undefined {
  const lower = raw.toLowerCase().replace(/,/g, "").replace(/\s+/g, " ").trim();
  const match = lower.match(/(?:₹|rs\.?|inr)?\s*([\d.]+)\s*(cr|crore|lakh|lac|lakhs|lacs|l)?/i);
  if (!match?.[1]) return undefined;
  const number = Number(match[1]);
  if (!Number.isFinite(number)) return undefined;
  const unit = match[2]?.toLowerCase();
  if (unit === "cr" || unit === "crore") return Math.round(number * 10_000_000);
  if (unit?.startsWith("la")) return Math.round(number * 100_000);
  if (number < 1000) return Math.round(number * 100_000);
  return Math.round(number);
}

function parseKms(raw: string): number | undefined {
  const lower = raw.toLowerCase().replace(/,/g, "").trim();
  const match = lower.match(/([\d.]+)\s*(kms|km|kilometres|kilometers|k)?/);
  if (!match?.[1]) return undefined;
  let value = Number(match[1]);
  if (!Number.isFinite(value)) return undefined;
  if (match[2] === "k") value *= 1000;
  return Math.round(value);
}

function parseYear(raw: string): number | undefined {
  const match = raw.match(/\b(19\d{2}|20\d{2}|2100)\b/);
  return match ? Number(match[1]) : undefined;
}

/** Accepts ISO, 18 Mar 2027, Mar 2027, 18/03/2027 and just a year. */
export function parseDate(raw: string): string | undefined {
  const text = raw.trim().toLowerCase();
  const iso = text.match(/\b(19\d{2}|20\d{2}|2100)-(\d{2})-(\d{2})\b/);
  if (iso?.[1] && iso[2] && iso[3]) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const numeric = text.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](19\d{2}|20\d{2})\b/);
  if (numeric?.[1] && numeric[2] && numeric[3]) {
    const day = numeric[1].padStart(2, "0");
    const month = numeric[2].padStart(2, "0");
    return `${numeric[3]}-${month}-${day}`;
  }

  const dayMonthYear = text.match(/\b(\d{1,2})\s+([a-z]+)\.?\s+(19\d{2}|20\d{2})\b/);
  if (dayMonthYear?.[1] && dayMonthYear[2] && dayMonthYear[3]) {
    const month = MONTHS[dayMonthYear[2]];
    if (month !== undefined) {
      const day = dayMonthYear[1].padStart(2, "0");
      return `${dayMonthYear[3]}-${String(month + 1).padStart(2, "0")}-${day}`;
    }
  }

  const monthYear = text.match(/\b([a-z]+)\.?\s+(19\d{2}|20\d{2})\b/);
  if (monthYear?.[1] && monthYear[2]) {
    const month = MONTHS[monthYear[1]];
    if (month !== undefined) {
      const year = Number(monthYear[2]);
      const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
      return `${year}-${String(month + 1).padStart(2, "0")}-${String(lastDay).padStart(
        2,
        "0"
      )}`;
    }
  }

  const yearOnly = text.match(/\b(19\d{2}|20\d{2}|2100)\b/);
  if (yearOnly?.[1]) return `${yearOnly[1]}-12-31`;
  return undefined;
}

function parseOwner(raw: string): number | undefined {
  const match = raw.toLowerCase().match(/(\d)\s*(?:st|nd|rd|th)?\s*owner|\b(\d)\b/);
  if (!match) return undefined;
  const value = Number(match[1] ?? match[2]);
  if (!Number.isFinite(value)) return undefined;
  return Math.min(10, Math.max(1, value));
}

function findEnum<T>(words: Array<[RegExp, T]>, raw: string): T | undefined {
  for (const [pattern, value] of words) {
    if (pattern.test(raw)) return value;
  }
  return undefined;
}

function normaliseRegistration(raw: string): string | undefined {
  const text = raw.trim().toUpperCase().replace(/\s+/g, " ");
  if (!text) return undefined;
  const match = text.match(/^([A-Z]{2})\s*-?\s*(\d{1,2})$/);
  if (match?.[1] && match[2]) return `${match[1]}-${match[2].padStart(2, "0")}`;
  return text;
}

function splitServicePackage(raw: string): { text: string; date?: string } {
  const match = raw.match(/^(.*?)(?:\s*(?:valid\s*)?(?:till|until|upto|up to)\s+(.+))$/i);
  if (match?.[1] && match[2]) {
    return { text: match[1].trim() || raw.trim(), date: parseDate(match[2]) };
  }
  return { text: raw.trim() };
}

export interface ParsedCarListing {
  make?: string;
  model?: string;
  variant?: string;
  yearOfManufacture?: number;
  yearOfRegistration?: number;
  price?: number;
  ownerCount?: number;
  fuelType?: FuelType;
  transmission?: Transmission;
  bodyType?: BodyType;
  colour?: string;
  kmsDriven?: number;
  registrationCode?: string;
  insuranceType?: InsuranceType;
  insuranceValidTill?: string;
  servicePackage?: string;
  servicePackageValidTill?: string;
  bsNorm?: string;
  engineCc?: number;
  powerBhp?: number;
  seats?: number;
  description: string;
  recognised: string[];
  unrecognised: string[];
}

function titleParts(line: string): { year?: number; make?: string; model?: string; variant?: string } | null {
  let working = line.trim();
  const year = parseYear(working);
  if (year) {
    working = working.replace(String(year), "").trim();
  }

  const make = MAKES.find(
    (candidate) =>
      working.toLowerCase() === candidate.toLowerCase() ||
      working.toLowerCase().startsWith(`${candidate.toLowerCase()} `)
  );
  if (!make) return null;

  const rest = working.slice(make.length).trim();
  if (!rest) return { year, make };

  const tokens = rest.split(/\s+/);
  const first = tokens[0];
  if (!first) return { year, make };

  const modelTokens = [first];
  const second = tokens[1];

  if (firstTokenIsSeries(first) && second && /^\d/.test(second)) {
    modelTokens.push(second);
  } else if (second && /^[A-Z][a-z]/.test(second) && !/^[A-Z][A-Z0-9+.-]*$/.test(second)) {
    modelTokens.push(second);
    const third = tokens[2];
    if (third && /^[A-Z]$/.test(third)) modelTokens.push(third);
  }

  return {
    year,
    make,
    model: modelTokens.join(" "),
    variant: tokens.slice(modelTokens.length).join(" ") || undefined
  };
}

function firstTokenIsSeries(token: string): boolean {
  return /^[A-Z]$/.test(token);
}

/**
 * Rule-based WhatsApp listing parser. It never calls an AI service: labelled
 * lines are read first, then common standalone lines (year, fuel, kms), and
 * anything left over becomes the description for the admin to review.
 */
export function parseWhatsAppListing(text: string): ParsedCarListing {
  const result: ParsedCarListing = {
    description: "",
    recognised: [],
    unrecognised: []
  };
  const descriptionLines: string[] = [];
  let titleSeen = false;

  const lines = text
    .split(/\r?\n/)
    .map(cleanLine)
    .filter((line) => line.length > 0);

  for (const line of lines) {
    if (/^https?:\/\//i.test(line) || /^www\./i.test(line)) {
      continue;
    }

    const labelled = line.match(/^([A-Za-z][A-Za-z0-9 /&._()-]{1,40})\s*[:\-–]\s*(.+)$/);

    if (labelled?.[1] && labelled[2]) {
      const key = labelled[1].trim().toLowerCase();
      const value = labelled[2].trim();
      let recognised = true;

      if (/^(price|asking price|expected price|selling price)$/.test(key)) {
        const price = parsePrice(value);
        if (price) result.price = price;
        else recognised = false;
      } else if (/^make|brand$/.test(key)) {
        result.make = value;
      } else if (/^model$/.test(key)) {
        result.model = value;
      } else if (/^variant|trim$/.test(key)) {
        result.variant = value;
      } else if (/^owner|ownership$/.test(key)) {
        const owner = parseOwner(value);
        if (owner) result.ownerCount = owner;
        else recognised = false;
      } else if (/year of manufacture|manufactur|model year|^year$/.test(key)) {
        const year = parseYear(value);
        if (year) result.yearOfManufacture = year;
        else recognised = false;
      } else if (/year of registration|registration year/.test(key)) {
        const year = parseYear(value);
        if (year) result.yearOfRegistration = year;
        else recognised = false;
      } else if (/fuel/.test(key)) {
        const fuel = findEnum(FUEL_WORDS, value);
        if (fuel) result.fuelType = fuel;
        else recognised = false;
      } else if (/transmission|gearbox/.test(key)) {
        const transmission = findEnum(TRANSMISSION_WORDS, value);
        if (transmission) result.transmission = transmission;
        else recognised = false;
      } else if (/body type|body/.test(key)) {
        const body = findEnum(BODY_WORDS, value);
        if (body) result.bodyType = body;
        else recognised = false;
      } else if (/colour|color/.test(key)) {
        result.colour = value;
      } else if (/^(kms|km|kilometres|kilometers|odometer|kms driven|driven)$/.test(key)) {
        const kms = parseKms(value);
        if (kms !== undefined) result.kmsDriven = kms;
        else recognised = false;
      } else if (/registration code|reg code|registration no|registration number|^registration$|^reg$/.test(key)) {
        const registration = normaliseRegistration(value);
        if (registration) result.registrationCode = registration;
        else recognised = false;
      } else if (/insurance/.test(key)) {
        const insurance = findEnum(INSURANCE_WORDS, value);
        if (insurance) result.insuranceType = insurance;
        const date = parseDate(value);
        if (date) result.insuranceValidTill = date;
        if (!insurance && !date) recognised = false;
      } else if (/service package|service plan|service/.test(key)) {
        const parsed = splitServicePackage(value);
        result.servicePackage = parsed.text;
        if (parsed.date) result.servicePackageValidTill = parsed.date;
      } else if (/bs ?norm|emission|bharat stage/.test(key)) {
        result.bsNorm = value;
      } else if (/engine|cc/.test(key)) {
        const cc = parseKms(value);
        if (cc !== undefined) result.engineCc = cc;
        else recognised = false;
      } else if (/power|bhp|horsepower/.test(key)) {
        const bhp = parseKms(value);
        if (bhp !== undefined) result.powerBhp = bhp;
        else recognised = false;
      } else if (/seats|seating/.test(key)) {
        const seats = parseKms(value);
        if (seats !== undefined) result.seats = seats;
        else recognised = false;
      } else if (/description|notes|remarks|condition/.test(key)) {
        descriptionLines.push(value);
      } else {
        recognised = false;
      }

      if (recognised) result.recognised.push(line);
      else {
        result.unrecognised.push(line);
        descriptionLines.push(line);
      }
      continue;
    }

    if (!titleSeen) {
      const title = titleParts(line);
      if (title?.make) {
        result.yearOfManufacture = result.yearOfManufacture ?? title.year;
        result.make = result.make ?? title.make;
        result.model = result.model ?? title.model;
        result.variant = result.variant ?? title.variant;
        result.recognised.push(line);
        titleSeen = true;
        continue;
      }
    }

    const year = parseYear(line);
    if (year && /^\s*(19|20)\d{2}\s*$/.test(line)) {
      result.yearOfManufacture = result.yearOfManufacture ?? year;
      result.recognised.push(line);
      continue;
    }

    const fuel = findEnum(FUEL_WORDS, line);
    if (fuel) {
      result.fuelType = result.fuelType ?? fuel;
      result.recognised.push(line);
      continue;
    }

    const transmission = findEnum(TRANSMISSION_WORDS, line);
    if (transmission) {
      result.transmission = result.transmission ?? transmission;
      result.recognised.push(line);
      continue;
    }

    const body = findEnum(BODY_WORDS, line);
    if (body) {
      result.bodyType = result.bodyType ?? body;
      result.recognised.push(line);
      continue;
    }

    if (/^\s*[\d,.]+\s*(km|kms|kilometres|kilometers)\b/i.test(line)) {
      const kms = parseKms(line);
      if (kms !== undefined) result.kmsDriven = result.kmsDriven ?? kms;
      result.recognised.push(line);
      continue;
    }

    const owner = line.match(/^\s*(\d(?:st|nd|rd|th)?)\s*owner\s*$/i);
    if (owner?.[1]) {
      const parsed = parseOwner(owner[1]);
      if (parsed) result.ownerCount = result.ownerCount ?? parsed;
      result.recognised.push(line);
      continue;
    }

    if (/^\s*(₹|rs\.?|inr)?\s*[\d,.]+\s*(lakh|lac|cr|crore)\s*$/i.test(line)) {
      const price = parsePrice(line);
      if (price) result.price = result.price ?? price;
      result.recognised.push(line);
      continue;
    }

    if (/^bs\s*(6|iv|vi|4)\b/i.test(line) || /bharat stage/i.test(line)) {
      result.bsNorm = result.bsNorm ?? line;
      result.recognised.push(line);
      continue;
    }

    result.unrecognised.push(line);
    descriptionLines.push(line);
  }

  result.description = descriptionLines.join("\n").trim();
  return result;
}

/** Used by the form to know whether a parsed field is worth showing. */
export const QUICK_ADD_FIELD_LABELS: Record<string, string> = {
  make: "Make",
  model: "Model",
  variant: "Variant",
  yearOfManufacture: "Year of manufacture",
  yearOfRegistration: "Year of registration",
  price: "Price",
  ownerCount: "Owner",
  fuelType: "Fuel",
  transmission: "Transmission",
  bodyType: "Body type",
  colour: "Colour",
  kmsDriven: "Kms",
  registrationCode: "Registration",
  insuranceType: "Insurance",
  insuranceValidTill: "Insurance validity",
  servicePackage: "Service package",
  servicePackageValidTill: "Service package validity",
  bsNorm: "BS norm",
  engineCc: "Engine",
  powerBhp: "Power",
  seats: "Seats"
};

export const BODY_TYPE_VALUES = BODY_TYPES;
