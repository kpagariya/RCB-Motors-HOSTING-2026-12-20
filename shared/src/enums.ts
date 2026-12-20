/** Admin-only access: every panel account is an OWNER (full admin). */
export const USER_ROLES = ["OWNER"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const CAR_STATUSES = [
  "AVAILABLE",
  "RESERVED",
  "SOLD",
  "COMING_SOON",
  "DRAFT"
] as const;
export type CarStatus = (typeof CAR_STATUSES)[number];

export const FUEL_TYPES = ["PETROL", "DIESEL", "CNG", "ELECTRIC", "HYBRID"] as const;
export type FuelType = (typeof FUEL_TYPES)[number];

export const TRANSMISSIONS = ["MANUAL", "AUTOMATIC"] as const;
export type Transmission = (typeof TRANSMISSIONS)[number];

export const BODY_TYPES = [
  "SUV",
  "SEDAN",
  "HATCHBACK",
  "LUXURY",
  "COUPE",
  "CONVERTIBLE",
  "MUV",
  "PICKUP",
  "SPORTS"
] as const;
export type BodyType = (typeof BODY_TYPES)[number];

export const INSURANCE_TYPES = ["COMPREHENSIVE", "ZERO_DEP", "THIRD_PARTY"] as const;
export type InsuranceType = (typeof INSURANCE_TYPES)[number];

export const INSPECTION_RESULTS = ["PASS", "FAIL"] as const;
export type InspectionResult = (typeof INSPECTION_RESULTS)[number];

/** Shared pipeline for enquiries and sell requests. */
export const LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "TEST_DRIVE",
  "NEGOTIATION",
  "WON",
  "LOST"
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const ENQUIRY_STATUSES = LEAD_STATUSES;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const SELL_LEAD_STATUSES = LEAD_STATUSES;
export type SellLeadStatus = (typeof SELL_LEAD_STATUSES)[number];

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  TEST_DRIVE: "Test Drive",
  NEGOTIATION: "Negotiation",
  WON: "Won",
  LOST: "Lost"
};

export const LEAD_TYPE_LABELS = {
  ENQUIRY: "Enquiry",
  SELL: "Sell request",
  TEST_DRIVE: "Test drive",
  NOTIFY: "Notify request"
} as const;

export const TEST_DRIVE_STATUSES = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"] as const;
export type TestDriveStatus = (typeof TEST_DRIVE_STATUSES)[number];

export const NOTIFY_STATUSES = ["PENDING", "NOTIFIED"] as const;
export type NotifyStatus = (typeof NOTIFY_STATUSES)[number];

export const TEST_DRIVE_STATUS_LABELS: Record<TestDriveStatus, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled"
};

export const NOTIFY_STATUS_LABELS: Record<NotifyStatus, string> = {
  PENDING: "Pending",
  NOTIFIED: "Notified"
};

export const ENQUIRY_SOURCE_LABELS: Record<EnquirySource, string> = {
  CAR_DETAIL: "Car detail",
  CONTACT_PAGE: "Contact form",
  HOME_HERO: "Home form",
  TEST_DRIVE: "Test drive",
  WHATSAPP: "WhatsApp",
  PHONE: "Phone",
  FINANCE_PAGE: "Finance page"
};

export const BANNER_PLACEMENTS = ["HOME_HERO", "HOME_SECONDARY", "FINANCE", "ABOUT_HERO"] as const;
export type BannerPlacement = (typeof BANNER_PLACEMENTS)[number];

export const FOLLOW_UP_CHANNELS = ["CALL", "WHATSAPP", "EMAIL", "VISIT"] as const;
export type FollowUpChannel = (typeof FOLLOW_UP_CHANNELS)[number];

export const ENQUIRY_SOURCES = [
  "CAR_DETAIL",
  "CONTACT_PAGE",
  "HOME_HERO",
  "TEST_DRIVE",
  "WHATSAPP",
  "PHONE",
  "FINANCE_PAGE"
] as const;
export type EnquirySource = (typeof ENQUIRY_SOURCES)[number];

/** Where a test drive should happen: at a showroom, or a home visit. */
export const TEST_DRIVE_VISIT_TYPES = ["SHOWROOM", "HOME"] as const;
export type TestDriveVisitType = (typeof TEST_DRIVE_VISIT_TYPES)[number];

export const TEST_DRIVE_VISIT_TYPE_LABELS: Record<TestDriveVisitType, string> = {
  SHOWROOM: "At a showroom",
  HOME: "Home visit"
};

/** Where a review came from: synced from Google, or entered manually in admin. */
export const REVIEW_SOURCES = ["GOOGLE", "MANUAL"] as const;
export type ReviewSource = (typeof REVIEW_SOURCES)[number];

export const REVIEW_SOURCE_LABELS: Record<ReviewSource, string> = {
  GOOGLE: "Google",
  MANUAL: "Manual"
};

export const BODY_TYPE_LABELS: Record<BodyType, string> = {
  SUV: "SUV",
  SEDAN: "Sedan",
  HATCHBACK: "Hatchback",
  LUXURY: "Luxury",
  COUPE: "Coupe",
  CONVERTIBLE: "Convertible",
  MUV: "MUV",
  PICKUP: "Pickup",
  SPORTS: "Sports"
};

export const FUEL_TYPE_LABELS: Record<FuelType, string> = {
  PETROL: "Petrol",
  DIESEL: "Diesel",
  CNG: "CNG",
  ELECTRIC: "Electric",
  HYBRID: "Hybrid"
};

export const TRANSMISSION_LABELS: Record<Transmission, string> = {
  MANUAL: "Manual",
  AUTOMATIC: "Automatic"
};

export const INSURANCE_TYPE_LABELS: Record<InsuranceType, string> = {
  COMPREHENSIVE: "Comprehensive",
  ZERO_DEP: "Zero Dep",
  THIRD_PARTY: "Third Party"
};

export const CAR_STATUS_LABELS: Record<CarStatus, string> = {
  AVAILABLE: "Available",
  RESERVED: "Reserved",
  SOLD: "Sold",
  COMING_SOON: "Coming Soon",
  DRAFT: "Draft"
};

/** 1 -> "1st owner", 2 -> "2nd owner", 3+ -> "3rd owner or more". */
export function formatOwnerCount(count: number): string {
  if (count <= 1) return "1st owner";
  if (count === 2) return "2nd owner";
  return "3rd owner or more";
}

/** The twelve inspection points used on every RCB Motors car. */
export const INSPECTION_ITEMS = [
  "Engine & drivetrain",
  "Transmission & clutch",
  "Suspension & steering",
  "Brakes & tyres",
  "Electricals & electronics",
  "Air conditioning",
  "Interior condition",
  "Exterior paint & panels",
  "Chassis & underbody",
  "Service history & odometer",
  "Documents & RC",
  "Road test"
] as const;
