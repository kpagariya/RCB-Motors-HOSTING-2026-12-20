import type { Prisma } from "@prisma/client";
import {
  LEAD_TYPE_STATUSES,
  type LeadItem,
  type LeadListQuery,
  type LeadType
} from "@rcbmotors/shared";
import { AppError } from "./errors.js";
import { prisma } from "./prisma.js";

export const leadCarSelect = {
  id: true,
  stockId: true,
  title: true,
  slug: true
} satisfies Prisma.CarSelect;

const enquiryInclude = { car: { select: leadCarSelect } } satisfies Prisma.EnquiryInclude;
const testDriveInclude = {
  car: { select: leadCarSelect },
  showroom: { select: { name: true } }
} satisfies Prisma.TestDriveBookingInclude;
const notifyInclude = { car: { select: leadCarSelect } } satisfies Prisma.NotifyRequestInclude;

type EnquiryRecord = Prisma.EnquiryGetPayload<{ include: typeof enquiryInclude }>;
type SellRecord = Prisma.SellLeadGetPayload<Record<string, never>>;
type TestDriveRecord = Prisma.TestDriveBookingGetPayload<{ include: typeof testDriveInclude }>;
type NotifyRecord = Prisma.NotifyRequestGetPayload<{ include: typeof notifyInclude }>;

export function startOfToday(now = new Date()): Date {
  const value = new Date(now);
  value.setHours(0, 0, 0, 0);
  return value;
}

export function startOfTomorrow(now = new Date()): Date {
  const value = startOfToday(now);
  value.setDate(value.getDate() + 1);
  return value;
}

export function endOfToday(now = new Date()): Date {
  return new Date(startOfTomorrow(now).getTime() - 1);
}

export function statusesFor(type: LeadType): readonly string[] {
  return LEAD_TYPE_STATUSES[type];
}

export function assertStatus(type: LeadType, status: string | undefined): void {
  if (status === undefined) return;
  if (!statusesFor(type).includes(status)) {
    throw AppError.badRequest(`That status is not valid for a ${type.toLowerCase().replace("_", " ")}.`);
  }
}

export function serializeEnquiry(row: EnquiryRecord): LeadItem {
  return {
    id: row.id,
    type: "ENQUIRY",
    name: row.name,
    phone: row.phone,
    email: row.email,
    message: row.message,
    source: row.source,
    status: row.status,
    car: row.car,
    sellCar: null,
    preferredDate: null,
    preferredTime: null,
    visitType: null,
    showroomName: null,
    isRead: row.isRead,
    adminNotes: row.adminNotes,
    followUpAt: row.followUpAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  };
}

export function serializeSellLead(row: SellRecord): LeadItem {
  return {
    id: row.id,
    type: "SELL",
    name: row.name,
    phone: row.phone,
    email: row.email,
    message: row.message,
    source: "SELL",
    status: row.status,
    car: null,
    sellCar: {
      make: row.make,
      model: row.model,
      year: row.year,
      kmsDriven: row.kmsDriven,
      ownerCount: row.ownerCount,
      expectedPrice: row.expectedPrice,
      city: row.city,
      photos: row.photos
    },
    preferredDate: null,
    preferredTime: null,
    visitType: null,
    showroomName: null,
    isRead: row.isRead,
    adminNotes: row.adminNotes,
    followUpAt: row.followUpAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  };
}

export function serializeTestDrive(row: TestDriveRecord): LeadItem {
  return {
    id: row.id,
    type: "TEST_DRIVE",
    name: row.name,
    phone: row.phone,
    email: row.email,
    message: row.notes,
    source: "TEST_DRIVE",
    status: row.status,
    car: row.car,
    sellCar: null,
    preferredDate: row.preferredDate.toISOString(),
    preferredTime: row.preferredTime,
    visitType: row.visitType,
    showroomName: row.showroom?.name ?? null,
    isRead: row.isRead,
    adminNotes: row.adminNotes,
    followUpAt: row.followUpAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  };
}

export function serializeNotify(row: NotifyRecord): LeadItem {
  return {
    id: row.id,
    type: "NOTIFY",
    name: row.name,
    phone: row.phone,
    email: row.email,
    message: row.message,
    source: "NOTIFY",
    status: row.status,
    car: row.car,
    sellCar: null,
    preferredDate: null,
    preferredTime: null,
    visitType: null,
    showroomName: null,
    isRead: row.isRead,
    adminNotes: row.adminNotes,
    followUpAt: row.followUpAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.createdAt.toISOString()
  };
}

function dueWhere(due: LeadListQuery["due"]): Prisma.DateTimeNullableFilter | undefined {
  if (!due || due === "any") return undefined;
  const today = startOfToday();
  const tomorrow = startOfTomorrow();
  if (due === "today") return { gte: today, lt: tomorrow };
  if (due === "overdue") return { lt: today };
  return { gte: tomorrow };
}

function orderBy(query: LeadListQuery): Prisma.EnquiryOrderByWithRelationInput[] {
  const primary: Prisma.EnquiryOrderByWithRelationInput =
    query.sort === "followUpAt"
      ? { followUpAt: { sort: query.order, nulls: "last" } }
      : query.sort === "name"
        ? { name: query.order }
        : { createdAt: query.order };
  return [primary, { createdAt: "desc" }];
}

function qWhere<
  T extends
    | Prisma.EnquiryWhereInput
    | Prisma.SellLeadWhereInput
    | Prisma.TestDriveBookingWhereInput
    | Prisma.NotifyRequestWhereInput
>(type: LeadType, q: string): T {
  const term = q;
  switch (type) {
    case "ENQUIRY":
      return {
        OR: [
          { name: { contains: term, mode: "insensitive" } },
          { phone: { contains: term, mode: "insensitive" } },
          { email: { contains: term, mode: "insensitive" } },
          { message: { contains: term, mode: "insensitive" } },
          { car: { title: { contains: term, mode: "insensitive" } } },
          { car: { stockId: { contains: term, mode: "insensitive" } } }
        ]
      } as T;
    case "SELL":
      return {
        OR: [
          { name: { contains: term, mode: "insensitive" } },
          { phone: { contains: term, mode: "insensitive" } },
          { email: { contains: term, mode: "insensitive" } },
          { make: { contains: term, mode: "insensitive" } },
          { model: { contains: term, mode: "insensitive" } },
          { message: { contains: term, mode: "insensitive" } }
        ]
      } as T;
    case "TEST_DRIVE":
      return {
        OR: [
          { name: { contains: term, mode: "insensitive" } },
          { phone: { contains: term, mode: "insensitive" } },
          { email: { contains: term, mode: "insensitive" } },
          { notes: { contains: term, mode: "insensitive" } },
          { car: { title: { contains: term, mode: "insensitive" } } },
          { car: { stockId: { contains: term, mode: "insensitive" } } }
        ]
      } as T;
    case "NOTIFY":
      return {
        OR: [
          { name: { contains: term, mode: "insensitive" } },
          { email: { contains: term, mode: "insensitive" } },
          { phone: { contains: term, mode: "insensitive" } },
          { message: { contains: term, mode: "insensitive" } },
          { car: { title: { contains: term, mode: "insensitive" } } },
          { car: { stockId: { contains: term, mode: "insensitive" } } }
        ]
      } as T;
  }
}

export interface LeadPage {
  items: LeadItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function pageResult(items: LeadItem[], total: number, query: LeadListQuery): LeadPage {
  return {
    items,
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.ceil(total / query.pageSize)
  };
}

function sourceMatches(type: LeadType, source: string | undefined): boolean {
  if (!source) return true;
  if (type === "ENQUIRY") return true;
  if (type === "SELL") return source === "SELL";
  if (type === "TEST_DRIVE") return source === "TEST_DRIVE";
  return source === "NOTIFY";
}

export async function listLeads(type: LeadType, query: LeadListQuery): Promise<LeadPage> {
  assertStatus(type, query.status);
  const skip = (query.page - 1) * query.pageSize;
  const take = query.pageSize;
  const due = dueWhere(query.due);

  if (type === "ENQUIRY") {
    const where: Prisma.EnquiryWhereInput = {
      ...(query.q ? qWhere<Prisma.EnquiryWhereInput>("ENQUIRY", query.q) : {}),
      ...(query.status ? { status: query.status as Prisma.EnumEnquiryStatusFilter } : {}),
      ...(query.source ? { source: query.source } : {}),
      ...(due ? { followUpAt: due } : {})
    };
    const [total, rows] = await Promise.all([
      prisma.enquiry.count({ where }),
      prisma.enquiry.findMany({
        where,
        include: enquiryInclude,
        orderBy: orderBy(query),
        skip,
        take
      })
    ]);
    return pageResult(rows.map(serializeEnquiry), total, query);
  }

  if (!sourceMatches(type, query.source)) {
    return pageResult([], 0, query);
  }

  if (type === "SELL") {
    const where: Prisma.SellLeadWhereInput = {
      ...(query.q ? qWhere<Prisma.SellLeadWhereInput>("SELL", query.q) : {}),
      ...(query.status ? { status: query.status as Prisma.EnumSellLeadStatusFilter } : {}),
      ...(due ? { followUpAt: due } : {})
    };
    const [total, rows] = await Promise.all([
      prisma.sellLead.count({ where }),
      prisma.sellLead.findMany({
        where,
        orderBy:
          query.sort === "followUpAt"
            ? [{ followUpAt: { sort: query.order, nulls: "last" } }, { createdAt: "desc" }]
            : query.sort === "name"
              ? [{ name: query.order }]
              : [{ createdAt: query.order }],
        skip,
        take
      })
    ]);
    return pageResult(rows.map(serializeSellLead), total, query);
  }

  if (type === "TEST_DRIVE") {
    const where: Prisma.TestDriveBookingWhereInput = {
      ...(query.q ? qWhere<Prisma.TestDriveBookingWhereInput>("TEST_DRIVE", query.q) : {}),
      ...(query.status ? { status: query.status as Prisma.EnumTestDriveStatusFilter } : {}),
      ...(due ? { followUpAt: due } : {})
    };
    const [total, rows] = await Promise.all([
      prisma.testDriveBooking.count({ where }),
      prisma.testDriveBooking.findMany({
        where,
        include: testDriveInclude,
        orderBy:
          query.sort === "followUpAt"
            ? [{ followUpAt: { sort: query.order, nulls: "last" } }, { preferredDate: "desc" }]
            : query.sort === "name"
              ? [{ name: query.order }]
              : [{ createdAt: query.order }],
        skip,
        take
      })
    ]);
    return pageResult(rows.map(serializeTestDrive), total, query);
  }

  const where: Prisma.NotifyRequestWhereInput = {
    ...(query.q ? qWhere<Prisma.NotifyRequestWhereInput>("NOTIFY", query.q) : {}),
    ...(query.status ? { status: query.status as Prisma.EnumNotifyStatusFilter } : {}),
    ...(due ? { followUpAt: due } : {})
  };
  const [total, rows] = await Promise.all([
    prisma.notifyRequest.count({ where }),
    prisma.notifyRequest.findMany({
      where,
      include: notifyInclude,
      orderBy:
        query.sort === "followUpAt"
          ? [{ followUpAt: { sort: query.order, nulls: "last" } }, { createdAt: "desc" }]
          : query.sort === "name"
            ? [{ name: query.order }]
            : [{ createdAt: query.order }],
      skip,
      take
    })
  ]);
  return pageResult(rows.map(serializeNotify), total, query);
}

export async function unreadCounts(): Promise<{
  ENQUIRY: number;
  SELL: number;
  TEST_DRIVE: number;
  NOTIFY: number;
}> {
  const [enquiry, sell, testDrive, notify] = await Promise.all([
    prisma.enquiry.count({ where: { isRead: false } }),
    prisma.sellLead.count({ where: { isRead: false } }),
    prisma.testDriveBooking.count({ where: { isRead: false } }),
    prisma.notifyRequest.count({ where: { isRead: false } })
  ]);
  return { ENQUIRY: enquiry, SELL: sell, TEST_DRIVE: testDrive, NOTIFY: notify };
}

export async function dueFollowUpCount(): Promise<number> {
  const due = { lte: endOfToday() };
  const [enquiry, sell, testDrive, notify] = await Promise.all([
    prisma.enquiry.count({
      where: { followUpAt: due, status: { notIn: ["WON", "LOST"] } }
    }),
    prisma.sellLead.count({
      where: { followUpAt: due, status: { notIn: ["WON", "LOST"] } }
    }),
    prisma.testDriveBooking.count({
      where: { followUpAt: due, status: { notIn: ["COMPLETED", "CANCELLED"] } }
    }),
    prisma.notifyRequest.count({
      where: { followUpAt: due, status: { not: "NOTIFIED" } }
    })
  ]);
  return enquiry + sell + testDrive + notify;
}

export async function dueFollowUps(limit = 100): Promise<LeadItem[]> {
  const due = { lte: endOfToday() };
  const [enquiries, sells, tests, notifications] = await Promise.all([
    prisma.enquiry.findMany({
      where: { followUpAt: due, status: { notIn: ["WON", "LOST"] } },
      include: enquiryInclude,
      orderBy: { followUpAt: "asc" },
      take: limit
    }),
    prisma.sellLead.findMany({
      where: { followUpAt: due, status: { notIn: ["WON", "LOST"] } },
      orderBy: { followUpAt: "asc" },
      take: limit
    }),
    prisma.testDriveBooking.findMany({
      where: { followUpAt: due, status: { notIn: ["COMPLETED", "CANCELLED"] } },
      include: testDriveInclude,
      orderBy: { followUpAt: "asc" },
      take: limit
    }),
    prisma.notifyRequest.findMany({
      where: { followUpAt: due, status: { not: "NOTIFIED" } },
      include: notifyInclude,
      orderBy: { followUpAt: "asc" },
      take: limit
    })
  ]);

  return [
    ...enquiries.map(serializeEnquiry),
    ...sells.map(serializeSellLead),
    ...tests.map(serializeTestDrive),
    ...notifications.map(serializeNotify)
  ]
    .sort((a, b) => {
      const left = a.followUpAt ? new Date(a.followUpAt).getTime() : 0;
      const right = b.followUpAt ? new Date(b.followUpAt).getTime() : 0;
      return left - right;
    })
    .slice(0, limit);
}
