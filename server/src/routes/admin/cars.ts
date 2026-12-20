import { Router, type Request } from "express";
import { Prisma } from "@prisma/client";
import {
  CAR_STATUS_LABELS,
  carBulkStatusSchema,
  carCreateSchema,
  carFeaturedSchema,
  carImageReorderSchema,
  carListQuerySchema,
  carPriceChangeSchema,
  carReserveSchema,
  carSoldSchema,
  carStatusChangeSchema,
  carUpdateSchema,
  type CarBulkStatusInput,
  type CarCreateInput,
  type CarFeaturedInput,
  type CarImageReorderInput,
  type CarListQuery,
  type CarPriceChangeInput,
  type CarReserveInput,
  type CarSoldInput,
  type CarStatusChangeInput,
  type CarUpdateInput
} from "@rcbmotors/shared";
import { asyncHandler } from "../../lib/async-handler.js";
import { requestIp, writeAuditLog } from "../../lib/audit.js";
import {
  adminCarAuditSnapshot,
  buildCarTitle,
  carDetailInclude,
  carListInclude,
  defaultSeoDescription,
  defaultSeoTitle,
  nextStockId,
  serializeAdminCarDetail,
  serializeAdminCarListItem,
  uniqueSlug,
  type CarDetailRecord
} from "../../lib/cars.js";
import { AppError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { carImageUpload, processCarImage, removeStoredFile } from "../../lib/uploads.js";
import { requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";

export const adminCarsRouter = Router();

const canEdit = requireRole("OWNER");
const canViewHistory = requireRole("OWNER");

function actor(req: Request) {
  if (!req.user) throw AppError.unauthorized("Sign in to continue.");
  return req.user;
}

function param(req: Request, name: string): string {
  const value = req.params[name];
  if (!value) throw AppError.badRequest(`Missing ${name}.`);
  return value;
}

async function findCar(id: string): Promise<CarDetailRecord> {
  const car = await prisma.car.findUnique({
    where: { id },
    include: carDetailInclude
  });
  if (!car) throw AppError.notFound("That vehicle was not found.");
  return car;
}

async function assertShowroom(showroomId: string): Promise<void> {
  const showroom = await prisma.showroom.findUnique({
    where: { id: showroomId },
    select: { id: true }
  });
  if (!showroom) throw AppError.badRequest("Choose a valid showroom.");
}

function jsonSpecs(value: Record<string, string> | null | undefined) {
  if (value === undefined) return undefined;
  if (value === null || Object.keys(value).length === 0) return Prisma.JsonNull;
  return value as Prisma.InputJsonValue;
}

function inputDate(value: string): Date {
  return new Date(value);
}

function inputDateOrNull(value: string | null | undefined): Date | null {
  return value ? new Date(value) : null;
}

function inspectionRows(input: CarCreateInput["inspectionItems"]) {
  return input.map((item, index) => ({
    name: item.name,
    result: item.result,
    note: item.note ?? null,
    order: item.order ?? index
  }));
}

function expenseRows(input: CarCreateInput["expenses"]) {
  return input.map((expense) => ({
    label: expense.label,
    amount: expense.amount,
    date: inputDate(expense.date)
  }));
}

function carScalarCreateData(input: CarCreateInput, title: string) {
  return {
    make: input.make,
    model: input.model,
    variant: input.variant,
    title,
    yearOfManufacture: input.yearOfManufacture,
    yearOfRegistration: input.yearOfRegistration ?? input.yearOfManufacture,
    ownerCount: input.ownerCount,
    fuelType: input.fuelType,
    bsNorm: input.bsNorm,
    transmission: input.transmission,
    bodyType: input.bodyType,
    colour: input.colour,
    kmsDriven: input.kmsDriven,
    registrationCode: input.registrationCode,
    insuranceType: input.insuranceType,
    insuranceValidTill: inputDate(input.insuranceValidTill),
    servicePackage: input.servicePackage ?? null,
    servicePackageValidTill: inputDateOrNull(input.servicePackageValidTill),
    warrantyText: input.warrantyText ?? null,
    engineCc: input.engineCc,
    powerBhp: input.powerBhp,
    seats: input.seats,
    price: input.price,
    nonAccidental: input.nonAccidental,
    nonFlooded: input.nonFlooded,
    genuineKms: input.genuineKms,
    serviceHistory: input.serviceHistory,
    cleanPaperwork: input.cleanPaperwork,
    features: input.features,
    customSpecs: jsonSpecs(input.customSpecs) ?? Prisma.JsonNull,
    description: input.description,
    documents: input.documents,
    status: input.status,
    isFeatured: input.isFeatured,
    featuredOrder: input.featuredOrder ?? null,
    seoTitle: input.seoTitle?.trim() || defaultSeoTitle(title),
    seoDescription:
      input.seoDescription?.trim() ||
      defaultSeoDescription({
        title,
        kmsDriven: input.kmsDriven,
        fuelType: input.fuelType,
        transmission: input.transmission,
        ownerCount: input.ownerCount
      }),
    ogImage: input.ogImage ?? null,
    purchaseDate: inputDateOrNull(input.purchaseDate),
    purchasePrice: input.purchasePrice ?? null,
    floorPrice: input.floorPrice ?? null,
    soldPrice: input.soldPrice ?? null,
    soldDate: inputDateOrNull(input.soldDate),
    buyerName: input.buyerName ?? null,
    buyerPhone: input.buyerPhone ?? null,
    reservedUntil: inputDateOrNull(input.reservedUntil),
    tokenAmount: input.tokenAmount ?? null
  } satisfies Omit<Prisma.CarUncheckedCreateInput, "stockId" | "slug" | "showroomId">;
}

adminCarsRouter.get(
  "/",
  validate({ query: carListQuerySchema }),
  asyncHandler(async (req, res) => {
    const query = req.validatedQuery as CarListQuery;
    const and: Prisma.CarWhereInput[] = [];

    if (query.q) {
      and.push({
        OR: [
          { title: { contains: query.q, mode: "insensitive" } },
          { stockId: { contains: query.q, mode: "insensitive" } },
          { make: { contains: query.q, mode: "insensitive" } },
          { model: { contains: query.q, mode: "insensitive" } },
          { variant: { contains: query.q, mode: "insensitive" } },
          { registrationCode: { contains: query.q, mode: "insensitive" } },
          { slug: { contains: query.q, mode: "insensitive" } }
        ]
      });
    }
    if (query.status) and.push({ status: query.status });
    if (query.make) and.push({ make: { contains: query.make, mode: "insensitive" } });
    if (query.bodyType) and.push({ bodyType: query.bodyType });
    if (query.fuelType) and.push({ fuelType: query.fuelType });
    if (query.transmission) and.push({ transmission: query.transmission });
    if (query.featured) and.push({ isFeatured: query.featured === "true" });
    if (query.yearMin !== undefined) and.push({ yearOfManufacture: { gte: query.yearMin } });
    if (query.yearMax !== undefined) and.push({ yearOfManufacture: { lte: query.yearMax } });
    if (query.priceMin !== undefined) and.push({ price: { gte: query.priceMin } });
    if (query.priceMax !== undefined) and.push({ price: { lte: query.priceMax } });

    const where: Prisma.CarWhereInput = and.length > 0 ? { AND: and } : {};
    const orderBy: Prisma.CarOrderByWithRelationInput[] = [];

    if (query.sort === "featuredOrder") {
      orderBy.push({ featuredOrder: { sort: query.order, nulls: "last" } });
    } else {
      orderBy.push({ [query.sort]: query.order } as Prisma.CarOrderByWithRelationInput);
    }
    orderBy.push({ createdAt: "desc" });

    const [total, cars] = await Promise.all([
      prisma.car.count({ where }),
      prisma.car.findMany({
        where,
        include: carListInclude,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize
      })
    ]);

    res.json({
      data: {
        items: cars.map((car) => serializeAdminCarListItem(car)),
        total,
        page: query.page,
        pageSize: query.pageSize,
        totalPages: Math.ceil(total / query.pageSize)
      }
    });
  })
);

adminCarsRouter.post(
  "/",
  canEdit,
  validate({ body: carCreateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const input = req.body as CarCreateInput;
    await assertShowroom(input.showroomId);

    const title = buildCarTitle(
      input.yearOfManufacture,
      input.make,
      input.model,
      input.variant
    );

    let created: CarDetailRecord | null = null;
    let lastError: unknown = null;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const stockId = await nextStockId();
      const slug = await uniqueSlug(
        `${input.yearOfManufacture} ${input.make} ${input.model} ${input.variant}`
      );

      try {
        created = await prisma.car.create({
          data: {
            ...carScalarCreateData(input, title),
            stockId,
            slug,
            showroom: { connect: { id: input.showroomId } },
            inspectionItems: { create: inspectionRows(input.inspectionItems) },
            expenses: { create: expenseRows(input.expenses) },
            priceHistory: {
              create: { price: input.price, note: "Initial list price" }
            },
            statusHistory: {
              create: {
                status: input.status,
                note:
                  input.status === "DRAFT"
                    ? "Draft created"
                    : `Listing created as ${CAR_STATUS_LABELS[input.status].toLowerCase()}`
              }
            }
          },
          include: carDetailInclude
        });
        break;
      } catch (error) {
        lastError = error;
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        ) {
          continue;
        }
        throw error;
      }
    }

    if (!created) {
      throw AppError.conflict("Could not allocate a unique stock ID and slug. Try again.", {
        cause: lastError instanceof Error ? lastError.message : undefined
      });
    }

    await writeAuditLog({
      userId: user.id,
      action: "CREATE",
      entity: "Car",
      entityId: created.id,
      after: adminCarAuditSnapshot(created),
      ip: requestIp(req)
    });

    res.status(201).json({ data: serializeAdminCarDetail(created) });
  })
);

adminCarsRouter.post(
  "/bulk-status",
  canEdit,
  validate({ body: carBulkStatusSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const input = req.body as CarBulkStatusInput;
    const ids = [...new Set(input.ids)];

    const cars = await prisma.car.findMany({
      where: { id: { in: ids } },
      select: { id: true, stockId: true, title: true, status: true }
    });

    if (cars.length !== ids.length) {
      throw AppError.notFound("One or more selected vehicles no longer exist.");
    }

    const note = input.note ?? `Bulk status change to ${CAR_STATUS_LABELS[input.status]}`;

    await prisma.$transaction(
      cars.map((car) =>
        prisma.car.update({
          where: { id: car.id },
          data: {
            status: input.status,
            ...(input.status !== "RESERVED"
              ? { reservedUntil: null, tokenAmount: null }
              : {}),
            statusHistory: {
              create: {
                status: input.status,
                note
              }
            }
          }
        })
      )
    );

    await writeAuditLog({
      userId: user.id,
      action: "BULK_UPDATE_STATUS",
      entity: "Car",
      meta: {
        ids: cars.map((car) => car.id),
        stockIds: cars.map((car) => car.stockId),
        status: input.status,
        note
      },
      ip: requestIp(req)
    });

    res.json({ data: { updated: cars.length } });
  })
);

adminCarsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const car = await findCar(param(req, "id"));
    res.json({ data: serializeAdminCarDetail(car) });
  })
);

adminCarsRouter.get(
  "/:id/status-history",
  canViewHistory,
  asyncHandler(async (req, res) => {
    const car = await findCar(param(req, "id"));
    const items = await prisma.statusHistory.findMany({
      where: { carId: car.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, status: true, note: true, createdAt: true }
    });
    res.json({
      data: items.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() }))
    });
  })
);

adminCarsRouter.get(
  "/:id/price-history",
  canViewHistory,
  asyncHandler(async (req, res) => {
    const car = await findCar(param(req, "id"));
    const items = await prisma.priceHistory.findMany({
      where: { carId: car.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, price: true, note: true, createdAt: true }
    });
    res.json({
      data: items.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() }))
    });
  })
);

adminCarsRouter.patch(
  "/:id",
  canEdit,
  validate({ body: carUpdateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const current = await findCar(param(req, "id"));
    const input = req.body as CarUpdateInput;

    if (input.showroomId !== undefined) {
      await assertShowroom(input.showroomId);
    }

    const identityChanged =
      (input.yearOfManufacture !== undefined &&
        input.yearOfManufacture !== current.yearOfManufacture) ||
      (input.make !== undefined && input.make !== current.make) ||
      (input.model !== undefined && input.model !== current.model) ||
      (input.variant !== undefined && input.variant !== current.variant);

    const title = identityChanged
      ? buildCarTitle(
          input.yearOfManufacture ?? current.yearOfManufacture,
          input.make ?? current.make,
          input.model ?? current.model,
          input.variant ?? current.variant
        )
      : current.title;

    const statusChanged = input.status !== undefined && input.status !== current.status;
    const priceChanged = input.price !== undefined && input.price !== current.price;

    if (statusChanged && input.status === "SOLD") {
      const soldPrice = input.soldPrice ?? current.soldPrice;
      const buyerName = input.buyerName ?? current.buyerName;
      if (soldPrice === null || soldPrice === undefined) {
        throw AppError.badRequest("Add the sold price before marking this car sold.");
      }
      if (!buyerName) {
        throw AppError.badRequest("Add the buyer's name before marking this car sold.");
      }
    }

    const data: Prisma.CarUpdateInput = {};

    if (identityChanged) {
      data.title = title;
    }
    if (input.make !== undefined) data.make = input.make;
    if (input.model !== undefined) data.model = input.model;
    if (input.variant !== undefined) data.variant = input.variant;
    if (input.yearOfManufacture !== undefined) data.yearOfManufacture = input.yearOfManufacture;
    if (input.yearOfRegistration !== undefined) {
      data.yearOfRegistration = input.yearOfRegistration;
    }
    if (input.ownerCount !== undefined) data.ownerCount = input.ownerCount;
    if (input.fuelType !== undefined) data.fuelType = input.fuelType;
    if (input.bsNorm !== undefined) data.bsNorm = input.bsNorm;
    if (input.transmission !== undefined) data.transmission = input.transmission;
    if (input.bodyType !== undefined) data.bodyType = input.bodyType;
    if (input.colour !== undefined) data.colour = input.colour;
    if (input.kmsDriven !== undefined) data.kmsDriven = input.kmsDriven;
    if (input.registrationCode !== undefined) data.registrationCode = input.registrationCode;
    if (input.insuranceType !== undefined) data.insuranceType = input.insuranceType;
    if (input.insuranceValidTill !== undefined) {
      data.insuranceValidTill = inputDate(input.insuranceValidTill);
    }
    if (input.servicePackage !== undefined) data.servicePackage = input.servicePackage;
    if (input.servicePackageValidTill !== undefined) {
      data.servicePackageValidTill = inputDateOrNull(input.servicePackageValidTill);
    }
    if (input.warrantyText !== undefined) data.warrantyText = input.warrantyText;
    if (input.engineCc !== undefined) data.engineCc = input.engineCc;
    if (input.powerBhp !== undefined) data.powerBhp = input.powerBhp;
    if (input.seats !== undefined) data.seats = input.seats;
    if (input.nonAccidental !== undefined) data.nonAccidental = input.nonAccidental;
    if (input.nonFlooded !== undefined) data.nonFlooded = input.nonFlooded;
    if (input.genuineKms !== undefined) data.genuineKms = input.genuineKms;
    if (input.serviceHistory !== undefined) data.serviceHistory = input.serviceHistory;
    if (input.cleanPaperwork !== undefined) data.cleanPaperwork = input.cleanPaperwork;
    if (input.features !== undefined) data.features = input.features;
    if (input.customSpecs !== undefined) data.customSpecs = jsonSpecs(input.customSpecs);
    if (input.description !== undefined) data.description = input.description;
    if (input.documents !== undefined) data.documents = input.documents;
    if (input.showroomId !== undefined) {
      data.showroom = { connect: { id: input.showroomId } };
    }
    if (input.seoTitle !== undefined) {
      data.seoTitle = input.seoTitle.trim() || defaultSeoTitle(title);
    }
    if (input.seoDescription !== undefined) {
      data.seoDescription =
        input.seoDescription.trim() ||
        defaultSeoDescription({
          title,
          kmsDriven: input.kmsDriven ?? current.kmsDriven,
          fuelType: input.fuelType ?? current.fuelType,
          transmission: input.transmission ?? current.transmission,
          ownerCount: input.ownerCount ?? current.ownerCount
        });
    }
    if (input.ogImage !== undefined) data.ogImage = input.ogImage;

    if (input.inspectionItems !== undefined) {
      data.inspectionItems = {
        deleteMany: {},
        create: inspectionRows(input.inspectionItems)
      };
    }
    if (input.expenses !== undefined) {
      data.expenses = {
        deleteMany: {},
        create: expenseRows(input.expenses)
      };
    }

    if (input.purchaseDate !== undefined) {
      data.purchaseDate = inputDateOrNull(input.purchaseDate);
    }
    if (input.purchasePrice !== undefined) data.purchasePrice = input.purchasePrice;
    if (input.floorPrice !== undefined) data.floorPrice = input.floorPrice;

    if (priceChanged) {
      data.price = input.price;
      data.priceHistory = {
        create: {
          price: input.price as number,
          note: "Price updated from the car editor"
        }
      };
    }

    if (statusChanged && input.status) {
      data.status = input.status;
      data.statusHistory = {
        create: {
          status: input.status,
          note: `Status changed from ${CAR_STATUS_LABELS[current.status]} to ${CAR_STATUS_LABELS[input.status]}`
        }
      };

      if (input.status === "SOLD") {
        data.soldPrice = input.soldPrice ?? current.soldPrice;
        data.buyerName = input.buyerName ?? current.buyerName;
        data.buyerPhone = input.buyerPhone ?? current.buyerPhone;
        data.soldDate = input.soldDate
          ? inputDate(input.soldDate)
          : (current.soldDate ?? new Date());
      } else if (current.status === "SOLD") {
        data.soldPrice = null;
        data.soldDate = null;
        data.buyerName = null;
        data.buyerPhone = null;
      }

      if (input.status !== "RESERVED") {
        data.reservedUntil = null;
        data.tokenAmount = null;
      } else {
        if (input.reservedUntil !== undefined) {
          data.reservedUntil = inputDateOrNull(input.reservedUntil);
        }
        if (input.tokenAmount !== undefined) data.tokenAmount = input.tokenAmount;
      }
    } else {
      if (input.soldPrice !== undefined) data.soldPrice = input.soldPrice;
      if (input.soldDate !== undefined) data.soldDate = inputDateOrNull(input.soldDate);
      if (input.buyerName !== undefined) data.buyerName = input.buyerName;
      if (input.buyerPhone !== undefined) data.buyerPhone = input.buyerPhone;
      if (input.reservedUntil !== undefined) {
        data.reservedUntil = inputDateOrNull(input.reservedUntil);
      }
      if (input.tokenAmount !== undefined) data.tokenAmount = input.tokenAmount;
    }

    if (input.isFeatured !== undefined) data.isFeatured = input.isFeatured;
    if (input.featuredOrder !== undefined) data.featuredOrder = input.featuredOrder;

    const updated = await prisma.car.update({
      where: { id: current.id },
      data,
      include: carDetailInclude
    });

    await writeAuditLog({
      userId: user.id,
      action: statusChanged ? "UPDATE_STATUS" : priceChanged ? "UPDATE_PRICE" : "UPDATE",
      entity: "Car",
      entityId: updated.id,
      before: adminCarAuditSnapshot(current),
      after: adminCarAuditSnapshot(updated),
      ...(priceChanged
        ? { meta: { priceFrom: current.price, priceTo: updated.price } }
        : {}),
      ip: requestIp(req)
    });

    res.json({ data: serializeAdminCarDetail(updated) });
  })
);

adminCarsRouter.delete(
  "/:id",
  requireRole("OWNER"),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const car = await findCar(param(req, "id"));
    const before = adminCarAuditSnapshot(car);
    const images = car.images;

    await prisma.car.delete({ where: { id: car.id } });

    for (const image of images) {
      await removeImageFilesIfUnused(image.url, image.thumbnailUrl);
    }

    await writeAuditLog({
      userId: user.id,
      action: "DELETE",
      entity: "Car",
      entityId: car.id,
      before,
      ip: requestIp(req)
    });

    res.json({ data: { success: true } });
  })
);

adminCarsRouter.post(
  "/:id/duplicate",
  canEdit,
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const source = await findCar(param(req, "id"));
    const slug = await uniqueSlug(`${source.slug}-copy`);
    const stockId = await nextStockId();

    const duplicated = await prisma.car.create({
      data: {
        stockId,
        slug,
        make: source.make,
        model: source.model,
        variant: source.variant,
        title: source.title,
        yearOfManufacture: source.yearOfManufacture,
        yearOfRegistration: source.yearOfRegistration,
        ownerCount: source.ownerCount,
        fuelType: source.fuelType,
        bsNorm: source.bsNorm,
        transmission: source.transmission,
        bodyType: source.bodyType,
        colour: source.colour,
        kmsDriven: source.kmsDriven,
        registrationCode: source.registrationCode,
        insuranceType: source.insuranceType,
        insuranceValidTill: source.insuranceValidTill,
        servicePackage: source.servicePackage,
        servicePackageValidTill: source.servicePackageValidTill,
        warrantyText: source.warrantyText,
        engineCc: source.engineCc,
        powerBhp: source.powerBhp,
        seats: source.seats,
        price: source.price,
        nonAccidental: source.nonAccidental,
        nonFlooded: source.nonFlooded,
        genuineKms: source.genuineKms,
        serviceHistory: source.serviceHistory,
        cleanPaperwork: source.cleanPaperwork,
        features: source.features,
        customSpecs: source.customSpecs ?? Prisma.JsonNull,
        description: source.description,
        documents: source.documents,
        status: "DRAFT",
        isFeatured: false,
        featuredOrder: null,
        showroom: { connect: { id: source.showroomId } },
        seoTitle: source.seoTitle,
        seoDescription: source.seoDescription,
        ogImage: source.ogImage,
        purchaseDate: source.purchaseDate,
        purchasePrice: source.purchasePrice,
        floorPrice: source.floorPrice,
        soldPrice: null,
        soldDate: null,
        buyerName: null,
        buyerPhone: null,
        reservedUntil: null,
        tokenAmount: null,
        viewCount: 0,
        images: {
          create: source.images.map((image) => ({
            url: image.url,
            thumbnailUrl: image.thumbnailUrl,
            alt: image.alt,
            order: image.order,
            isCover: image.isCover
          }))
        },
        inspectionItems: {
          create: source.inspectionItems.map((item) => ({
            name: item.name,
            result: item.result,
            note: item.note,
            order: item.order
          }))
        },
        expenses: {
          create: source.expenses.map((expense) => ({
            label: expense.label,
            amount: expense.amount,
            date: expense.date
          }))
        },
        priceHistory: {
          create: {
            price: source.price,
            note: `Duplicated from ${source.stockId}`
          }
        },
        statusHistory: {
          create: {
            status: "DRAFT",
            note: `Duplicated from ${source.stockId}`
          }
        }
      },
      include: carDetailInclude
    });

    await writeAuditLog({
      userId: user.id,
      action: "DUPLICATE",
      entity: "Car",
      entityId: duplicated.id,
      meta: {
        sourceId: source.id,
        sourceStockId: source.stockId,
        stockId: duplicated.stockId
      },
      ip: requestIp(req)
    });

    res.status(201).json({ data: serializeAdminCarDetail(duplicated) });
  })
);

adminCarsRouter.post(
  "/:id/status",
  canEdit,
  validate({ body: carStatusChangeSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const current = await findCar(param(req, "id"));
    const input = req.body as CarStatusChangeInput;

    if (input.status === "SOLD" && current.status !== "SOLD") {
      // The schema already checks these; keep the guard for existing records.
      if (input.soldPrice === null || input.soldPrice === undefined) {
        throw AppError.badRequest("Enter the sold price.");
      }
      if (!input.buyerName) {
        throw AppError.badRequest("Enter the buyer's name.");
      }
    }

    const data: Prisma.CarUpdateInput = {
      status: input.status,
      statusHistory: {
        create: {
          status: input.status,
          note:
            input.note ??
            `Status changed from ${CAR_STATUS_LABELS[current.status]} to ${CAR_STATUS_LABELS[input.status]}`
        }
      }
    };

    if (input.status === "SOLD") {
      data.soldPrice = input.soldPrice ?? current.soldPrice;
      data.soldDate = input.soldDate ? inputDate(input.soldDate) : (current.soldDate ?? new Date());
      data.buyerName = input.buyerName ?? current.buyerName;
      data.buyerPhone = input.buyerPhone ?? current.buyerPhone;
      data.reservedUntil = null;
      data.tokenAmount = null;
    } else if (input.status === "RESERVED") {
      if (input.reservedUntil !== undefined) {
        data.reservedUntil = inputDateOrNull(input.reservedUntil);
      }
      if (input.tokenAmount !== undefined) data.tokenAmount = input.tokenAmount;
    } else {
      data.reservedUntil = null;
      data.tokenAmount = null;
      if (current.status === "SOLD") {
        data.soldPrice = null;
        data.soldDate = null;
        data.buyerName = null;
        data.buyerPhone = null;
      }
    }

    const updated = await prisma.car.update({
      where: { id: current.id },
      data,
      include: carDetailInclude
    });

    await writeAuditLog({
      userId: user.id,
      action: "UPDATE_STATUS",
      entity: "Car",
      entityId: updated.id,
      before: { status: current.status },
      after: {
        status: updated.status,
        reservedUntil: updated.reservedUntil,
        soldPrice: updated.soldPrice,
        tokenAmount: updated.tokenAmount
      },
      meta: input.note ? { note: input.note } : undefined,
      ip: requestIp(req)
    });

    res.json({ data: serializeAdminCarDetail(updated) });
  })
);

adminCarsRouter.post(
  "/:id/reserve",
  canEdit,
  validate({ body: carReserveSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const current = await findCar(param(req, "id"));
    const input = req.body as CarReserveInput;

    if (current.status === "SOLD") {
      throw AppError.badRequest("A sold vehicle cannot be reserved.");
    }

    const reservedUntil = inputDate(input.reservedUntil);
    const updated = await prisma.car.update({
      where: { id: current.id },
      data: {
        status: "RESERVED",
        reservedUntil,
        tokenAmount: input.tokenAmount,
        statusHistory: {
          create: {
            status: "RESERVED",
            note:
              input.note ??
              `Reserved with a token of ₹${input.tokenAmount.toLocaleString("en-IN")} until ${reservedUntil.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}`
          }
        }
      },
      include: carDetailInclude
    });

    await writeAuditLog({
      userId: user.id,
      action: "RESERVE",
      entity: "Car",
      entityId: updated.id,
      before: { status: current.status, reservedUntil: current.reservedUntil },
      after: {
        status: updated.status,
        reservedUntil: updated.reservedUntil,
        tokenAmount: updated.tokenAmount
      },
      ip: requestIp(req)
    });

    res.json({ data: serializeAdminCarDetail(updated) });
  })
);

adminCarsRouter.post(
  "/:id/sold",
  canEdit,
  validate({ body: carSoldSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const current = await findCar(param(req, "id"));
    const input = req.body as CarSoldInput;
    const soldDate = input.soldDate ? inputDate(input.soldDate) : new Date();

    const updated = await prisma.car.update({
      where: { id: current.id },
      data: {
        status: "SOLD",
        soldPrice: input.soldPrice,
        soldDate,
        buyerName: input.buyerName,
        buyerPhone: input.buyerPhone ?? null,
        reservedUntil: null,
        tokenAmount: null,
        statusHistory: {
          create: {
            status: "SOLD",
            note:
              input.note ??
              `Sold to ${input.buyerName} for ₹${input.soldPrice.toLocaleString("en-IN")}`
          }
        }
      },
      include: carDetailInclude
    });

    await writeAuditLog({
      userId: user.id,
      action: "SOLD",
      entity: "Car",
      entityId: updated.id,
      before: { status: current.status, soldPrice: current.soldPrice },
      after: {
        status: updated.status,
        soldPrice: updated.soldPrice,
        soldDate: updated.soldDate,
        buyerName: updated.buyerName
      },
      ip: requestIp(req)
    });

    res.json({ data: serializeAdminCarDetail(updated) });
  })
);

adminCarsRouter.post(
  "/:id/price",
  canEdit,
  validate({ body: carPriceChangeSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const current = await findCar(param(req, "id"));
    const input = req.body as CarPriceChangeInput;

    if (input.price === current.price) {
      throw AppError.badRequest("The new price matches the current price.");
    }

    const updated = await prisma.car.update({
      where: { id: current.id },
      data: {
        price: input.price,
        priceHistory: {
          create: {
            price: input.price,
            note: input.note ?? "Price revised"
          }
        }
      },
      include: carDetailInclude
    });

    await writeAuditLog({
      userId: user.id,
      action: "UPDATE_PRICE",
      entity: "Car",
      entityId: updated.id,
      before: { price: current.price },
      after: { price: updated.price },
      meta: input.note ? { note: input.note } : undefined,
      ip: requestIp(req)
    });

    res.json({ data: serializeAdminCarDetail(updated) });
  })
);

adminCarsRouter.post(
  "/:id/featured",
  canEdit,
  validate({ body: carFeaturedSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const current = await findCar(param(req, "id"));
    const input = req.body as CarFeaturedInput;

    let featuredOrder: number | null = null;
    if (input.isFeatured) {
      if (input.featuredOrder !== undefined && input.featuredOrder !== null) {
        featuredOrder = input.featuredOrder;
      } else if (current.featuredOrder !== null) {
        featuredOrder = current.featuredOrder;
      } else {
        const highest = await prisma.car.aggregate({
          where: { isFeatured: true, id: { not: current.id } },
          _max: { featuredOrder: true }
        });
        featuredOrder = (highest._max.featuredOrder ?? 0) + 1;
      }
    }

    const updated = await prisma.car.update({
      where: { id: current.id },
      data: { isFeatured: input.isFeatured, featuredOrder },
      include: carDetailInclude
    });

    await writeAuditLog({
      userId: user.id,
      action: "UPDATE_FEATURED",
      entity: "Car",
      entityId: updated.id,
      before: { isFeatured: current.isFeatured, featuredOrder: current.featuredOrder },
      after: { isFeatured: updated.isFeatured, featuredOrder: updated.featuredOrder },
      ip: requestIp(req)
    });

    res.json({ data: serializeAdminCarDetail(updated) });
  })
);

/* -------------------------------------------------------------------------- */
/* Images                                                                     */
/* -------------------------------------------------------------------------- */

async function removeImageFilesIfUnused(url: string, thumbnailUrl: string): Promise<void> {
  const [fullRefs, thumbRefs] = await Promise.all([
    prisma.carImage.count({ where: { OR: [{ url }, { thumbnailUrl: url }] } }),
    prisma.carImage.count({ where: { OR: [{ url: thumbnailUrl }, { thumbnailUrl }] } })
  ]);
  if (fullRefs === 0) await removeStoredFile(url);
  if (thumbRefs === 0) await removeStoredFile(thumbnailUrl);
}

adminCarsRouter.post(
  "/:id/images",
  canEdit,
  carImageUpload.array("images", 20),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const car = await findCar(param(req, "id"));
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];

    if (files.length === 0) {
      throw AppError.badRequest("Choose at least one image to upload.");
    }

    const aggregate = await prisma.carImage.aggregate({
      where: { carId: car.id },
      _max: { order: true }
    });
    let nextOrder = (aggregate._max.order ?? -1) + 1;
    const hasCover = car.images.some((image) => image.isCover);
    const written: string[] = [];

    try {
      for (const [index, file] of files.entries()) {
        const stored = await processCarImage(file.buffer, file.originalname, car.slug);
        written.push(stored.url, stored.thumbnailUrl);

        await prisma.carImage.create({
          data: {
            carId: car.id,
            url: stored.url,
            thumbnailUrl: stored.thumbnailUrl,
            alt: `${car.title} — photo ${nextOrder + 1}`,
            order: nextOrder,
            isCover: !hasCover && index === 0
          }
        });
        nextOrder += 1;
      }
    } catch (error) {
      for (const url of written) {
        await removeStoredFile(url);
      }
      throw error;
    }

    const updated = await findCar(car.id);

    await writeAuditLog({
      userId: user.id,
      action: "UPLOAD_IMAGES",
      entity: "Car",
      entityId: car.id,
      meta: { uploaded: files.length, stockId: car.stockId },
      ip: requestIp(req)
    });

    res.status(201).json({ data: serializeAdminCarDetail(updated) });
  })
);

adminCarsRouter.patch(
  "/:id/images/reorder",
  canEdit,
  validate({ body: carImageReorderSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const car = await findCar(param(req, "id"));
    const input = req.body as CarImageReorderInput;
    const existing = new Set(car.images.map((image) => image.id));

    if (
      input.imageIds.length !== car.images.length ||
      new Set(input.imageIds).size !== input.imageIds.length ||
      input.imageIds.some((id) => !existing.has(id))
    ) {
      throw AppError.badRequest("Send every image for this vehicle exactly once.");
    }

    await prisma.$transaction(
      input.imageIds.map((id, index) =>
        prisma.carImage.update({ where: { id }, data: { order: index } })
      )
    );

    const updated = await findCar(car.id);

    await writeAuditLog({
      userId: user.id,
      action: "REORDER_IMAGES",
      entity: "Car",
      entityId: car.id,
      meta: { imageIds: input.imageIds },
      ip: requestIp(req)
    });

    res.json({ data: serializeAdminCarDetail(updated) });
  })
);

adminCarsRouter.patch(
  "/:id/images/:imageId/cover",
  canEdit,
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const car = await findCar(param(req, "id"));
    const target = car.images.find((image) => image.id === param(req, "imageId"));
    if (!target) throw AppError.notFound("That photo was not found on this vehicle.");

    const ordered = [target, ...car.images.filter((image) => image.id !== target.id)];

    await prisma.$transaction([
      prisma.carImage.updateMany({
        where: { carId: car.id },
        data: { isCover: false }
      }),
      ...ordered.map((image, index) =>
        prisma.carImage.update({
          where: { id: image.id },
          data: { isCover: index === 0, order: index }
        })
      )
    ]);

    const updated = await findCar(car.id);

    await writeAuditLog({
      userId: user.id,
      action: "SET_COVER_IMAGE",
      entity: "Car",
      entityId: car.id,
      meta: { imageId: target.id },
      ip: requestIp(req)
    });

    res.json({ data: serializeAdminCarDetail(updated) });
  })
);

adminCarsRouter.delete(
  "/:id/images/:imageId",
  canEdit,
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const car = await findCar(param(req, "id"));
    const target = car.images.find((image) => image.id === param(req, "imageId"));
    if (!target) throw AppError.notFound("That photo was not found on this vehicle.");

    await prisma.carImage.delete({ where: { id: target.id } });

    if (target.isCover) {
      const next = await prisma.carImage.findFirst({
        where: { carId: car.id },
        orderBy: { order: "asc" }
      });
      if (next) {
        await prisma.carImage.update({
          where: { id: next.id },
          data: { isCover: true }
        });
      }
    }

    await removeImageFilesIfUnused(target.url, target.thumbnailUrl);

    const updated = await findCar(car.id);

    await writeAuditLog({
      userId: user.id,
      action: "DELETE_IMAGE",
      entity: "Car",
      entityId: car.id,
      meta: { imageId: target.id, url: target.url },
      ip: requestIp(req)
    });

    res.json({ data: serializeAdminCarDetail(updated) });
  })
);
