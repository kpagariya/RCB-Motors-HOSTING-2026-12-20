import { Router } from "express";
import type { Prisma } from "@prisma/client";
import {
  carFiltersQuerySchema,
  carFiltersSchema,
  carListQuerySchema,
  carPublicDetailSchema,
  carPublicListResponseSchema,
  type CarFiltersQuery,
  type CarListQuery
} from "@rcbmotors/shared";
import { asyncHandler } from "../lib/async-handler.js";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import {
  derivePriceDrop,
  publicListSelect,
  publicStatusFilter,
  serializePublicListItem
} from "../lib/publicCars.js";
import { readSettings } from "../lib/settings.js";
import { validate } from "../middleware/validate.js";

export const carsRouter = Router();

/** Public detail select — admin-only fields (purchase/sale/buyer/audit) are never fetched. */
const publicDetailSelect = {
  id: true,
  stockId: true,
  slug: true,
  make: true,
  model: true,
  variant: true,
  title: true,
  yearOfManufacture: true,
  yearOfRegistration: true,
  ownerCount: true,
  fuelType: true,
  bsNorm: true,
  transmission: true,
  bodyType: true,
  colour: true,
  kmsDriven: true,
  registrationCode: true,
  insuranceType: true,
  insuranceValidTill: true,
  servicePackage: true,
  servicePackageValidTill: true,
  warrantyText: true,
  engineCc: true,
  powerBhp: true,
  seats: true,
  price: true,
  nonAccidental: true,
  nonFlooded: true,
  genuineKms: true,
  serviceHistory: true,
  cleanPaperwork: true,
  features: true,
  customSpecs: true,
  description: true,
  documents: true,
  status: true,
  isFeatured: true,
  featuredOrder: true,
  seoTitle: true,
  seoDescription: true,
  ogImage: true,
  createdAt: true,
  updatedAt: true,
  showroom: true,
  images: { orderBy: [{ isCover: "desc" }, { order: "asc" }] },
  inspectionItems: { orderBy: { order: "asc" } },
  priceHistory: {
    select: { price: true },
    orderBy: { createdAt: "desc" },
    take: 5
  }
} satisfies Prisma.CarSelect;

function listWhere(query: CarListQuery, showSoldCars: boolean): Prisma.CarWhereInput {
  const makes = query.makes && query.makes.length > 0 ? query.makes : undefined;
  const models = query.models && query.models.length > 0 ? query.models : undefined;
  const colours = query.colours && query.colours.length > 0 ? query.colours : undefined;
  const bodyTypes = query.bodyTypes && query.bodyTypes.length > 0 ? query.bodyTypes : undefined;
  const fuelTypes = query.fuelTypes && query.fuelTypes.length > 0 ? query.fuelTypes : undefined;
  const transmissions =
    query.transmissions && query.transmissions.length > 0 ? query.transmissions : undefined;

  // An explicit public status narrows (never widens) the public set: DRAFT is
  // never visible and SOLD only when the setting allows it.
  let status: Prisma.EnumCarStatusFilter = publicStatusFilter(showSoldCars);
  if (query.status) {
    const allowed =
      query.status === "AVAILABLE" ||
      query.status === "RESERVED" ||
      query.status === "COMING_SOON" ||
      (query.status === "SOLD" && showSoldCars);
    status = allowed ? { equals: query.status } : { in: [] };
  }

  const kmsFilter: Prisma.IntFilter | undefined =
    query.kmsMin !== undefined || query.kmsMax !== undefined
      ? {
          ...(query.kmsMin !== undefined ? { gte: query.kmsMin } : {}),
          ...(query.kmsMax !== undefined ? { lte: query.kmsMax } : {})
        }
      : undefined;

  // Owner counts: exact matches, with 3 meaning "three or more".
  const ownerCounts =
    query.ownerCounts && query.ownerCounts.length > 0
      ? query.ownerCounts
      : query.ownerCount !== undefined
        ? [query.ownerCount]
        : undefined;
  const ownerAnd: Prisma.CarWhereInput[] = [];
  if (ownerCounts) {
    const exact = ownerCounts.filter((value) => value < 3);
    if (exact.length > 0) ownerAnd.push({ ownerCount: { in: exact } });
    if (ownerCounts.includes(3)) ownerAnd.push({ ownerCount: { gte: 3 } });
  }

  return {
    status,
    ...(query.q
      ? {
          OR: [
            { make: { contains: query.q, mode: "insensitive" } },
            { model: { contains: query.q, mode: "insensitive" } },
            { variant: { contains: query.q, mode: "insensitive" } },
            { title: { contains: query.q, mode: "insensitive" } },
            { stockId: { contains: query.q, mode: "insensitive" } }
          ]
        }
      : {}),
    ...(makes
      ? { make: { in: makes } }
      : query.make
        ? { make: query.make }
        : {}),
    ...(models
      ? { model: { in: models } }
      : query.model
        ? { model: query.model }
        : {}),
    ...(colours
      ? { colour: { in: colours } }
      : query.colour
        ? { colour: query.colour }
        : {}),
    ...(query.ids && query.ids.length > 0 ? { id: { in: query.ids } } : {}),
    ...(bodyTypes
      ? { bodyType: { in: bodyTypes as Prisma.EnumBodyTypeFilter["in"] } }
      : query.bodyType
        ? { bodyType: query.bodyType }
        : {}),
    ...(fuelTypes
      ? { fuelType: { in: fuelTypes as Prisma.EnumFuelTypeFilter["in"] } }
      : query.fuelType
        ? { fuelType: query.fuelType }
        : {}),
    ...(transmissions
      ? { transmission: { in: transmissions as Prisma.EnumTransmissionFilter["in"] } }
      : query.transmission
        ? { transmission: query.transmission }
        : {}),
    ...(query.yearMin !== undefined || query.yearMax !== undefined
      ? {
          yearOfManufacture: {
            ...(query.yearMin !== undefined ? { gte: query.yearMin } : {}),
            ...(query.yearMax !== undefined ? { lte: query.yearMax } : {})
          }
        }
      : {}),
    ...(query.priceMin !== undefined || query.priceMax !== undefined
      ? {
          price: {
            ...(query.priceMin !== undefined ? { gte: query.priceMin } : {}),
            ...(query.priceMax !== undefined ? { lte: query.priceMax } : {})
          }
        }
      : {}),
    ...(kmsFilter ? { kmsDriven: kmsFilter } : {}),
    ...(query.featured ? { isFeatured: query.featured === "true" } : {}),
    ...(ownerAnd.length > 0 ? { AND: ownerAnd } : {})
  };
}

carsRouter.get(
  "/",
  validate({ query: carListQuerySchema }),
  asyncHandler(async (req, res) => {
    const query = req.validatedQuery as CarListQuery;
    const settings = await readSettings();
    const where = listWhere(query, settings.showSoldCars);

    // Default (newest) listing groups by status — Available, Coming Soon,
    // Reserved, Sold — then newest first. PostgreSQL enum order (declaration
    // order in the schema) would put Coming Soon after Sold, so the rank is
    // applied explicitly over lightweight rows, then the page is hydrated.
    // Explicit sorts stay primary with status only as a tie-breaker.
    const isDefaultSort = query.sort === "createdAt" && query.order === "desc";
    const orderBy: Prisma.CarOrderByWithRelationInput[] =
      query.sort === "status"
        ? [{ status: query.order }, { createdAt: "desc" }]
        : [
            { [query.sort]: query.order } as Prisma.CarOrderByWithRelationInput,
            { status: "asc" },
            { createdAt: "desc" }
          ];

    const [total, makeGroups] = await Promise.all([
      prisma.car.count({ where }),
      prisma.car.groupBy({
        by: ["make"],
        where,
        _count: { _all: true },
        orderBy: { make: "asc" }
      })
    ]);

    let rows: Array<Prisma.CarGetPayload<{ select: typeof publicListSelect }>>;
    if (isDefaultSort) {
      const rank: Record<string, number> = {
        AVAILABLE: 0,
        COMING_SOON: 1,
        RESERVED: 2,
        SOLD: 3,
        DRAFT: 4
      };
      const light = await prisma.car.findMany({
        where,
        select: { id: true, status: true, createdAt: true }
      });
      light.sort(
        (a, b) =>
          (rank[a.status] ?? 99) - (rank[b.status] ?? 99) ||
          b.createdAt.getTime() - a.createdAt.getTime()
      );
      const pageIds = light
        .slice((query.page - 1) * query.pageSize, query.page * query.pageSize)
        .map((row) => row.id);
      const pageRows = await prisma.car.findMany({
        where: { id: { in: pageIds } },
        select: publicListSelect
      });
      const byId = new Map(pageRows.map((row) => [row.id, row]));
      rows = pageIds.flatMap((id) => {
        const row = byId.get(id);
        return row ? [row] : [];
      });
    } else {
      rows = await prisma.car.findMany({
        where,
        select: publicListSelect,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize
      });
    }

    const payload = carPublicListResponseSchema.parse({
      items: rows.map(serializePublicListItem),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.ceil(total / query.pageSize),
      makes: makeGroups.map((group) => ({ make: group.make, count: group._count._all }))
    });

    res.json({ data: payload });
  })
);

/**
 * Facet counts and ranges over the public set. Registered before `/:slug`
 * so "filters" is never treated as a slug. `?makes=BMW,Audi` (or `?make=BMW`)
 * scopes every facet — used for the dependent brand → model list.
 */
carsRouter.get(
  "/filters",
  validate({ query: carFiltersQuerySchema }),
  asyncHandler(async (req, res) => {
    const query = req.validatedQuery as CarFiltersQuery;
    const settings = await readSettings();

    const makes =
      query.makes && query.makes.length > 0
        ? query.makes
        : query.make
          ? [query.make]
          : undefined;

    const where: Prisma.CarWhereInput = {
      status: publicStatusFilter(settings.showSoldCars),
      ...(makes ? { make: { in: makes } } : {})
    };

    const [
      total,
      makesGroups,
      modelGroups,
      bodyTypeGroups,
      fuelTypeGroups,
      transmissionGroups,
      colourGroups,
      ownerGroups,
      priceAgg,
      yearAgg,
      kmsAgg
    ] = await Promise.all([
      prisma.car.count({ where }),
      prisma.car.groupBy({
        by: ["make"],
        where,
        _count: { _all: true },
        orderBy: { make: "asc" }
      }),
      prisma.car.groupBy({
        by: ["make", "model"],
        where,
        _count: { _all: true },
        orderBy: [{ make: "asc" }, { model: "asc" }]
      }),
      prisma.car.groupBy({
        by: ["bodyType"],
        where,
        _count: { _all: true },
        orderBy: { bodyType: "asc" }
      }),
      prisma.car.groupBy({
        by: ["fuelType"],
        where,
        _count: { _all: true },
        orderBy: { fuelType: "asc" }
      }),
      prisma.car.groupBy({
        by: ["transmission"],
        where,
        _count: { _all: true },
        orderBy: { transmission: "asc" }
      }),
      prisma.car.groupBy({
        by: ["colour"],
        where,
        _count: { _all: true },
        orderBy: { colour: "asc" }
      }),
      prisma.car.groupBy({
        by: ["ownerCount"],
        where,
        _count: { _all: true },
        orderBy: { ownerCount: "asc" }
      }),
      prisma.car.aggregate({ where, _min: { price: true }, _max: { price: true } }),
      prisma.car.aggregate({
        where,
        _min: { yearOfManufacture: true },
        _max: { yearOfManufacture: true }
      }),
      prisma.car.aggregate({
        where,
        _min: { kmsDriven: true },
        _max: { kmsDriven: true }
      })
    ]);

    const payload = carFiltersSchema.parse({
      total,
      makes: makesGroups.map((group) => ({ make: group.make, count: group._count._all })),
      models: modelGroups.map((group) => ({
        make: group.make,
        model: group.model,
        count: group._count._all
      })),
      bodyTypes: bodyTypeGroups.map((group) => ({
        bodyType: group.bodyType,
        count: group._count._all
      })),
      fuelTypes: fuelTypeGroups.map((group) => ({
        fuelType: group.fuelType,
        count: group._count._all
      })),
      transmissions: transmissionGroups.map((group) => ({
        transmission: group.transmission,
        count: group._count._all
      })),
      colours: colourGroups.map((group) => ({
        colour: group.colour,
        count: group._count._all
      })),
      ownerCounts: ownerGroups.map((group) => ({
        ownerCount: group.ownerCount,
        count: group._count._all
      })),
      priceMin: priceAgg._min.price,
      priceMax: priceAgg._max.price,
      yearMin: yearAgg._min.yearOfManufacture,
      yearMax: yearAgg._max.yearOfManufacture,
      kmsMin: kmsAgg._min.kmsDriven,
      kmsMax: kmsAgg._max.kmsDriven
    });

    res.json({ data: payload });
  })
);

/**
 * Sold-cars archive. Unlike the collection listing, this always returns
 * `SOLD` cars (they are history, not stock for sale); admin-only sale fields
 * are never included. Registered before `/:slug`.
 */
carsRouter.get(
  "/archive/sold",
  validate({ query: carListQuerySchema }),
  asyncHandler(async (req, res) => {
    const query = req.validatedQuery as CarListQuery;
    const where: Prisma.CarWhereInput = {
      status: "SOLD",
      ...(query.q
        ? {
            OR: [
              { make: { contains: query.q, mode: "insensitive" } },
              { model: { contains: query.q, mode: "insensitive" } },
              { variant: { contains: query.q, mode: "insensitive" } },
              { title: { contains: query.q, mode: "insensitive" } },
              { stockId: { contains: query.q, mode: "insensitive" } }
            ]
          }
        : {})
    };

    const [total, makeGroups, rows] = await Promise.all([
      prisma.car.count({ where }),
      prisma.car.groupBy({
        by: ["make"],
        where,
        _count: { _all: true },
        orderBy: { make: "asc" }
      }),
      prisma.car.findMany({
        where,
        select: publicListSelect,
        orderBy: [{ soldDate: { sort: "desc", nulls: "last" } }, { updatedAt: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize
      })
    ]);

    const payload = carPublicListResponseSchema.parse({
      items: rows.map(serializePublicListItem),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.ceil(total / query.pageSize),
      makes: makeGroups.map((group) => ({ make: group.make, count: group._count._all }))
    });

    res.json({ data: payload });
  })
);

carsRouter.get(
  "/:slug",
  asyncHandler(async (req, res) => {
    const slug = req.params.slug;
    if (!slug) throw AppError.badRequest("Missing vehicle slug.");

    const car = await prisma.car.findUnique({
      where: { slug },
      select: publicDetailSelect
    });

    if (!car || car.status === "DRAFT") {
      throw AppError.notFound("That vehicle could not be found.");
    }

    const { priceHistory, ...detail } = car;

    const payload = carPublicDetailSchema.parse({
      ...detail,
      ...derivePriceDrop(car.price, priceHistory),
      insuranceValidTill: car.insuranceValidTill.toISOString(),
      servicePackageValidTill: car.servicePackageValidTill?.toISOString() ?? null,
      createdAt: car.createdAt.toISOString(),
      updatedAt: car.updatedAt.toISOString(),
      showroom: {
        ...car.showroom,
        createdAt: car.showroom.createdAt.toISOString(),
        updatedAt: car.showroom.updatedAt.toISOString()
      },
      images: car.images.map((image) => ({
        id: image.id,
        url: image.url,
        thumbnailUrl: image.thumbnailUrl,
        alt: image.alt,
        order: image.order,
        isCover: image.isCover
      })),
      inspectionItems: car.inspectionItems.map((item) => ({
        id: item.id,
        name: item.name,
        result: item.result,
        note: item.note,
        order: item.order
      }))
    });

    res.json({ data: payload });
  })
);

/**
 * Records one vehicle view. The public detail page calls this once per
 * browser session (guarded client-side with sessionStorage); `viewCount`
 * itself is admin-only and is never returned by public endpoints.
 */
carsRouter.post(
  "/:slug/view",
  asyncHandler(async (req, res) => {
    const slug = req.params.slug;
    if (!slug) throw AppError.badRequest("Missing vehicle slug.");

    const car = await prisma.car.findUnique({
      where: { slug },
      select: { id: true, status: true }
    });
    if (!car || car.status === "DRAFT") {
      throw AppError.notFound("That vehicle could not be found.");
    }

    await prisma.car.update({
      where: { id: car.id },
      data: { viewCount: { increment: 1 } }
    });

    res.json({ data: { success: true } });
  })
);
