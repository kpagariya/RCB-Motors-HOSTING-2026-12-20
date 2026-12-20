import { Prisma, PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { env } from "../src/env.js";
import { CARS, INSPECTION_ITEMS, SHOWROOMS, type SeedCar } from "./seed/data.js";
import {
  BANNERS,
  BLOG_POSTS,
  CLIENTS,
  FAQS,
  FOUNDERS,
  PAGE_SEO,
  SITE_SETTINGS,
  TESTIMONIALS
} from "./seed/content.js";
import { DEFAULT_ABOUT_CONTENT, DEFAULT_CLIENTS_CONTENT } from "../src/lib/settings.js";
import {
  generateCarImages,
  generateEditorialImage,
  prepareUploadDirectories,
  type GeneratedImage
} from "./seed/images.js";

const prisma = new PrismaClient();

function at(value: string): Date {
  return new Date(`${value}T09:00:00.000Z`);
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function daysAgo(days: number): Date {
  return addDays(new Date(), -days);
}

function titleFor(car: SeedCar): string {
  return `${car.yearOfManufacture} ${car.make} ${car.model} ${car.variant}`;
}

function stockIdFor(index: number): string {
  return `RCB-${String(index + 1).padStart(4, "0")}`;
}

function buildInspectionItems(car: SeedCar) {
  return INSPECTION_ITEMS.map((name, order) => ({
    name,
    order,
    result: car.failedInspections.includes(name) ? ("FAIL" as const) : ("PASS" as const),
    note: car.inspectionNotes[name] ?? null
  }));
}

function buildPriceHistory(car: SeedCar) {
  const entries: { price: number; note: string; createdAt: Date }[] = [
    {
      price: car.price + car.priceDrop,
      note: "Initial list price",
      createdAt: at(car.listedOn)
    }
  ];

  if (car.priceDrop > 0) {
    entries.push({
      price: car.price,
      note: "Price revised after market review",
      createdAt: at(car.priceRevisedOn)
    });
  } else {
    entries.push({
      price: car.price,
      note: "Price confirmed after detailing",
      createdAt: addDays(at(car.listedOn), 18)
    });
  }

  return entries;
}

function buildExpenses(car: SeedCar) {
  const purchased = at(car.purchaseDate);
  return [
    {
      label: "Inbound transport",
      amount: car.expenseAmounts.transport,
      date: addDays(purchased, 2)
    },
    {
      label: "Detailing & paint correction",
      amount: car.expenseAmounts.detailing,
      date: addDays(purchased, 5)
    },
    {
      label: "Workshop service & consumables",
      amount: car.expenseAmounts.service,
      date: addDays(purchased, 9)
    }
  ];
}

function buildStatusHistory(car: SeedCar) {
  const entries: { status: "AVAILABLE" | "RESERVED" | "SOLD" | "COMING_SOON"; note: string; createdAt: Date }[] = [];

  if (car.status === "COMING_SOON") {
    entries.push({
      status: "COMING_SOON",
      note: "Acquired and in final preparation before photography",
      createdAt: at(car.listedOn)
    });
    return entries;
  }

  entries.push({
    status: "AVAILABLE",
    note: "Listed for sale",
    createdAt: at(car.listedOn)
  });

  if (car.status === "RESERVED") {
    entries.push({
      status: "RESERVED",
      note: "Token received; reserved for a customer",
      createdAt: addDays(at(car.listedOn), 21)
    });
  }

  if (car.status === "SOLD" && car.soldDate) {
    entries.push({
      status: "SOLD",
      note: `Sold for ${car.soldPrice ? `₹${car.soldPrice.toLocaleString("en-IN")}` : "the agreed price"}`,
      createdAt: at(car.soldDate)
    });
  }

  return entries;
}

/**
 * WARNING: seeding is destructive. It deletes every table row (including all
 * uploaded car photos' database records) and, via prepareUploadDirectories,
 * wipes the uploads/cars, banners and blog folders before recreating seed
 * illustrations. Never run it against a database or uploads folder that
 * holds real content — back up `server/uploads` first.
 */
async function clearExistingData() {
  await prisma.auditLog.deleteMany();
  await prisma.followUp.deleteMany();
  await prisma.enquiry.deleteMany();
  await prisma.testDriveBooking.deleteMany();
  await prisma.notifyRequest.deleteMany();
  await prisma.carExpense.deleteMany();
  await prisma.priceHistory.deleteMany();
  await prisma.statusHistory.deleteMany();
  await prisma.inspectionItem.deleteMany();
  await prisma.carImage.deleteMany();
  await prisma.car.deleteMany();
  await prisma.sellLead.deleteMany();
  await prisma.banner.deleteMany();
  await prisma.founder.deleteMany();
  await prisma.client.deleteMany();
  await prisma.review.deleteMany();
  await prisma.testimonial.deleteMany();
  await prisma.faq.deleteMany();
  await prisma.blogPost.deleteMany();
  await prisma.pageSeo.deleteMany();
  await prisma.siteSetting.deleteMany();
  await prisma.showroom.deleteMany();
  await prisma.user.deleteMany();
}

async function main() {
  // Safety lock: seeding wipes every table and the uploads folders (see
  // clearExistingData), permanently erasing admin edits, photos and leads.
  // Refuse to run unless the operator confirms for this run only — set
  // CONFIRM_DESTRUCTIVE_SEED=1 in the shell command (not in .env), e.g.
  // PowerShell: $env:CONFIRM_DESTRUCTIVE_SEED=1; npm run seed
  if (process.env.CONFIRM_DESTRUCTIVE_SEED !== "1") {
    console.error(
      "Refusing to seed: this deletes ALL database records and uploaded images.\n" +
        "For a fresh first-time setup only, re-run with CONFIRM_DESTRUCTIVE_SEED=1 set in the shell."
    );
    process.exit(1);
  }
  console.log("Seeding RCB Motors…");
  await clearExistingData();
  await prepareUploadDirectories();

  const owner = await prisma.user.create({
    data: {
      username: env.OWNER_USERNAME,
      passwordHash: await bcrypt.hash(env.OWNER_PASSWORD, 10),
      name: "Showroom Owner",
      role: "OWNER",
      phone: env.PHONE,
      isActive: true
    }
  });

  const showroomIds: Record<string, string> = {};
  for (const [showroomIndex, showroom] of SHOWROOMS.entries()) {
    const created = await prisma.showroom.create({
      data: {
        name: showroom.name,
        slug: showroom.slug,
        addressLine1: showroom.addressLine1,
        addressLine2: showroom.addressLine2,
        city: showroom.city,
        state: showroom.state,
        pincode: showroom.pincode,
        phone: showroom.phone,
        email: showroom.email,
        mapUrl: showroom.mapUrl,
        openingHours: showroom.openingHours,
        isActive: true,
        order: showroomIndex
      }
    });
    showroomIds[showroom.key] = created.id;
  }

  const imagesBySlug = new Map<string, GeneratedImage[]>();
  for (const [index, car] of CARS.entries()) {
    imagesBySlug.set(
      car.slug,
      await generateCarImages(
        {
          title: titleFor(car),
          stockId: stockIdFor(index),
          slug: car.slug,
          kmsDriven: car.kmsDriven,
          bodyType: car.bodyType,
          colour: car.colour
        },
        index
      )
    );
    if ((index + 1) % 5 === 0) {
      console.log(`  generated photography for ${index + 1}/${CARS.length} cars`);
    }
  }

  const bannerImages = new Map<string, string>();
  for (const banner of BANNERS) {
    // A banner with a fixed bundled image (e.g. ABOUT_HERO) keeps it as-is
    // instead of a generated placeholder.
    if ("imageUrl" in banner && banner.imageUrl) {
      bannerImages.set(banner.key, banner.imageUrl);
      continue;
    }
    bannerImages.set(
      banner.key,
      await generateEditorialImage({
        key: banner.key,
        title: banner.title,
        label: "Placeholder banner",
        kicker: "Pre-owned luxury · Mumbai",
        folder: "banners",
        width: 1920,
        height: 720
      })
    );
  }

  const blogCovers = new Map<string, string>();
  for (const post of BLOG_POSTS) {
    blogCovers.set(
      post.coverKey,
      await generateEditorialImage({
        key: post.coverKey,
        title: post.title,
        label: "Editorial cover",
        kicker: "The RCB Motors journal",
        folder: "blog",
        width: 1600,
        height: 900
      })
    );
  }

  const carRecords = new Map<string, { id: string; title: string; price: number }>();
  for (const [index, car] of CARS.entries()) {
    const images = imagesBySlug.get(car.slug) ?? [];
    const title = titleFor(car);
    const created = await prisma.car.create({
      data: {
        stockId: stockIdFor(index),
        slug: car.slug,
        make: car.make,
        model: car.model,
        variant: car.variant,
        title,
        yearOfManufacture: car.yearOfManufacture,
        yearOfRegistration: car.yearOfRegistration,
        ownerCount: car.ownerCount,
        fuelType: car.fuelType,
        bsNorm: car.bsNorm,
        transmission: car.transmission,
        bodyType: car.bodyType,
        colour: car.colour,
        kmsDriven: car.kmsDriven,
        registrationCode: car.registrationCode,
        insuranceType: car.insuranceType,
        // One listing always carries a near-expiry policy so the dashboard
        // insurance alert has real seeded data to display.
        insuranceValidTill:
          car.slug === "2024-bmw-x3-20d-m-sport"
            ? addDays(new Date(), 12)
            : at(car.insuranceValidTill),
        servicePackage: car.servicePackage,
        servicePackageValidTill: car.servicePackageValidTill
          ? at(car.servicePackageValidTill)
          : null,
        warrantyText: car.warrantyText,
        engineCc: car.engineCc,
        powerBhp: car.powerBhp,
        seats: car.seats,
        price: car.price,
        features: car.features,
        customSpecs: car.customSpecs as Prisma.InputJsonValue,
        description: car.description,
        documents: car.documents,
        status: car.status,
        isFeatured: car.isFeatured,
        featuredOrder: car.featuredOrder,
        showroom: { connect: { id: showroomIds[car.showroomKey] } },
        seoTitle: `${title} for sale | RCB Motors`,
        seoDescription: car.seoDescription,
        ogImage: images[0]?.url ?? null,
        purchaseDate: at(car.purchaseDate),
        purchasePrice: car.purchasePrice,
        floorPrice: car.floorPrice,
        soldPrice: car.soldPrice,
        soldDate: car.soldDate ? at(car.soldDate) : null,
        buyerName: car.buyerName,
        buyerPhone: car.buyerPhone,
        reservedUntil:
          car.slug === "2024-range-rover-velar-r-dynamic-se"
            ? addDays(new Date(), 2)
            : car.reservedUntil
              ? at(car.reservedUntil)
              : null,
        tokenAmount: car.tokenAmount,
        viewCount: car.viewCount,
        createdAt: at(car.listedOn),
        images: { create: images },
        inspectionItems: { create: buildInspectionItems(car) },
        priceHistory: { create: buildPriceHistory(car) },
        expenses: { create: buildExpenses(car) },
        statusHistory: { create: buildStatusHistory(car) }
      }
    });

    carRecords.set(car.slug, { id: created.id, title, price: created.price });
  }

  const carId = (slug: string) => {
    const record = carRecords.get(slug);
    if (!record) throw new Error(`Seed car not found: ${slug}`);
    return record.id;
  };

  const enquiries = [
    {
      car: "2024-bmw-x3-20d-m-sport",
      name: "Aarav Mehta",
      phone: "+91 98200 11223",
      email: "aarav.mehta@example.com",
      message:
        "I would like to see the X3 this Saturday. Is the BSI package transferable, and can you share the inspection report beforehand?",
      source: "CAR_DETAIL",
      status: "NEW",
      daysAgo: 1,
      followUp: null
    },
    {
      car: "2023-mercedes-benz-c-300-cabriolet",
      name: "Nisha Kapoor",
      phone: "+91 98330 44556",
      email: "nisha.kapoor@example.com",
      message:
        "Interested in the C 300 Cabriolet. I am in Mumbai and would need help with an NOC for Maharashtra. Is the reservation still open?",
      source: "WHATSAPP",
      status: "CONTACTED",
      daysAgo: 3,
      followUp: {
        channel: "CALL",
        note: "Explained reservation status. Customer is arranging funds; asked for a call back on Monday.",
        nextFollowUpAt: addDays(new Date(), 2)
      }
    },
    {
      car: "2021-porsche-911-carrera-s",
      name: "Karan Malhotra",
      phone: "+91 99100 77889",
      email: "karan.malhotra@example.com",
      message:
        "Looking for a 992 Carrera S with Sport Chrono. Is the Porsche Approved warranty transferable to me, and has the car had any paintwork?",
      source: "PHONE",
      status: "NEGOTIATION",
      daysAgo: 5,
      followUp: {
        channel: "WHATSAPP",
        note: "Shared warranty transfer note and paint readings. Test drive pencilled in for 18 December.",
        nextFollowUpAt: at("2026-12-18")
      }
    },
    {
      car: "2024-volvo-xc60-ultimate-b5",
      name: "Sneha Iyer",
      phone: "+91 90040 22334",
      email: "sneha.iyer@example.com",
      message:
        "We are relocating to Hyderabad and need a family SUV. Does the XC60 have the Bowers & Wilkins system and is the service plan transferable?",
      source: "HOME_HERO",
      status: "CONTACTED",
      daysAgo: 2,
      followUp: {
        channel: "EMAIL",
        note: "Sent the full dossier and service plan details. Awaiting a preferred viewing slot.",
        nextFollowUpAt: addDays(new Date(), 0)
      }
    },
    {
      car: "2022-mercedes-benz-s-350d",
      name: "Vikram Rao",
      phone: "+91 98860 55667",
      email: "vikram.rao@example.com",
      message:
        "Would like to arrange a chauffeured viewing for the S 350d. Is the rear entertainment system working with Indian streaming apps?",
      source: "CAR_DETAIL",
      status: "WON",
      daysAgo: 12,
      followUp: {
        channel: "VISIT",
        note: "Viewed and purchased. Delivery completed on 6 December 2026.",
        nextFollowUpAt: null
      }
    },
    {
      car: "2022-mini-cooper-s-3-door",
      name: "Aditi Sharma",
      phone: "+91 98180 99887",
      email: "aditi.sharma@example.com",
      message:
        "First-time buyer here. Can I get a test drive on a weekday evening, and do you help with insurance transfer as well?",
      source: "TEST_DRIVE",
      status: "NEW",
      daysAgo: 1,
      followUp: null
    },
    {
      car: "2023-lexus-es-300h-luxury",
      name: "Rahul Nair",
      phone: "+91 97400 33445",
      email: "rahul.nair@example.com",
      message:
        "Considering the ES 300h as a family car. What is the real-world city mileage, and can you share the hybrid battery report?",
      source: "CONTACT_PAGE",
      status: "LOST",
      daysAgo: 18,
      followUp: {
        channel: "CALL",
        note: "Customer bought a new car elsewhere. Kept on the notify list for future sedans.",
        nextFollowUpAt: null
      }
    },
    {
      car: "2024-range-rover-velar-r-dynamic-se",
      name: "Farah Khan",
      phone: "+91 98100 66778",
      email: "farah.khan@example.com",
      message:
        "I have submitted finance documents through my bank. Could you hold the Velar until the approval comes through?",
      source: "CONTACT_PAGE",
      status: "NEGOTIATION",
      daysAgo: 4,
      followUp: {
        channel: "CALL",
        note: "Reservation placed with ₹2.5 lakh token. Bank approval expected this week.",
        nextFollowUpAt: addDays(new Date(), 3)
      }
    }
  ];

  for (const enquiry of enquiries) {
    await prisma.enquiry.create({
      data: {
        car: { connect: { id: carId(enquiry.car) } },
        name: enquiry.name,
        phone: enquiry.phone,
        email: enquiry.email,
        message: enquiry.message,
        source: enquiry.source,
        status: enquiry.status,
        assignedTo: enquiry.status === "NEW" ? undefined : { connect: { id: owner.id } },
        isRead: enquiry.status !== "NEW",
        adminNotes: enquiry.followUp?.note ?? null,
        followUpAt: enquiry.followUp?.nextFollowUpAt ?? null,
        createdAt: daysAgo(enquiry.daysAgo),
        followUps: enquiry.followUp
          ? {
              create: [
                {
                  channel: enquiry.followUp.channel,
                  note: enquiry.followUp.note,
                  nextFollowUpAt: enquiry.followUp.nextFollowUpAt,
                  user: { connect: { id: owner.id } },
                  createdAt: daysAgo(Math.max(0, enquiry.daysAgo - 1))
                }
              ]
            }
          : undefined
      }
    });
  }

  await prisma.sellLead.createMany({
    data: [
      {
        name: "Arjun Bhatia",
        phone: "+91 98711 22334",
        email: "arjun.bhatia@example.com",
        make: "BMW",
        model: "320d",
        year: 2021,
        kmsDriven: 42000,
        expectedPrice: 2800000,
        message: "Single owner, full BMW service history, white with black interior.",
        status: "NEW",
        createdAt: daysAgo(2)
      },
      {
        name: "Priya Deshpande",
        phone: "+91 98220 55667",
        email: "priya.deshpande@example.com",
        make: "Mercedes-Benz",
        model: "GLA 200",
        year: 2020,
        kmsDriven: 38000,
        expectedPrice: 2650000,
        message: "Second owner, recently serviced, small scratch on rear bumper.",
        status: "CONTACTED",
        createdAt: daysAgo(6)
      },
      {
        name: "Sandeep Grover",
        phone: "+91 98110 99881",
        email: "sandeep.grover@example.com",
        make: "Toyota",
        model: "Fortuner",
        year: 2019,
        kmsDriven: 78000,
        expectedPrice: 2400000,
        message: "Diesel 4x4 automatic, third row rarely used, new tyres.",
        status: "WON",
        createdAt: daysAgo(20)
      }
    ]
  });

  await prisma.testDriveBooking.createMany({
    data: [
      {
        carId: carId("2024-bmw-x3-20d-m-sport"),
        name: "Devika Rana",
        phone: "+91 98730 11224",
        email: "devika.rana@example.com",
        preferredDate: at("2026-12-16"),
        preferredTime: "11:30",
        status: "CONFIRMED",
        notes: "Would like to compare the X3 with the Q7.",
        createdAt: daysAgo(1)
      },
      {
        carId: carId("2021-porsche-911-carrera-s"),
        name: "Karan Malhotra",
        phone: "+91 99100 77889",
        email: "karan.malhotra@example.com",
        preferredDate: at("2026-12-18"),
        preferredTime: "15:00",
        status: "PENDING",
        notes: "Requested a 45-minute drive including a highway section.",
        createdAt: daysAgo(2)
      },
      {
        carId: carId("2023-tata-nexon-ev-max-xz-plus-lux"),
        name: "Ananya Ghosh",
        phone: "+91 98220 33445",
        email: "ananya.ghosh@example.com",
        preferredDate: at("2026-12-06"),
        preferredTime: "12:00",
        status: "COMPLETED",
        notes: "Completed the drive; interested in the battery report.",
        createdAt: daysAgo(9)
      }
    ]
  });

  await prisma.notifyRequest.createMany({
    data: [
      {
        carId: carId("2024-kia-seltos-htx"),
        name: "Ishaan Verma",
        email: "ishaan.verma@example.com",
        phone: "+91 98100 22334",
        message: "Please let me know when the Seltos is available for viewing.",
        status: "PENDING",
        createdAt: daysAgo(3)
      },
      {
        carId: carId("2024-mahindra-thar-roxx-ax7l"),
        name: "Tanvi Desai",
        email: "tanvi.desai@example.com",
        phone: "+91 98330 99887",
        message: "Interested in the Thar Roxx if the first buyer passes.",
        status: "PENDING",
        createdAt: daysAgo(5)
      }
    ]
  });

  await prisma.testimonial.createMany({
    data: TESTIMONIALS.map((testimonial) => ({
      name: testimonial.name,
      city: testimonial.city,
      rating: testimonial.rating,
      quote: testimonial.quote,
      carName: testimonial.carName,
      isPublished: true,
      order: testimonial.order,
      createdAt: daysAgo(30 + testimonial.order * 9)
    }))
  });

  await prisma.faq.createMany({
    data: FAQS.map((faq) => ({
      question: faq.question,
      answer: faq.answer,
      category: faq.category,
      order: faq.order,
      isPublished: true
    }))
  });

  await prisma.blogPost.createMany({
    data: BLOG_POSTS.map((post) => ({
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      content: post.content,
      coverImage: blogCovers.get(post.coverKey) ?? "",
      author: post.author,
      category: post.category,
      readMinutes: post.readMinutes,
      isPublished: true,
      publishedAt: at(post.publishedAt),
      seoTitle: post.seoTitle,
      seoDescription: post.seoDescription
    }))
  });

  await prisma.banner.createMany({
    data: BANNERS.map((banner) => ({
      title: banner.title,
      subtitle: banner.subtitle,
      imageUrl: bannerImages.get(banner.key) ?? "",
      linkUrl: banner.linkUrl,
      placement: banner.placement,
      isActive: true,
      order: banner.order
    }))
  });

  await prisma.founder.createMany({
    data: FOUNDERS.map((founder) => ({
      name: founder.name,
      role: founder.role,
      tagline: founder.tagline,
      headline: founder.headline,
      bio: [...founder.bio],
      stats: founder.stats as unknown as Prisma.InputJsonValue,
      quote: founder.quote,
      quoteAttribution: founder.quoteAttribution,
      phone: founder.phone,
      photoUrl: founder.photoUrl,
      position: founder.position,
      active: founder.active
    }))
  });

  // Seeded clients are active and point at the typographic wordmark images
  // in client/public/logos/clients/. The owner can replace any logo, hide a
  // client or reorder from Admin → Clients.
  await prisma.client.createMany({
    data: CLIENTS.map((client, index) => ({
      name: client.name,
      logoUrl: client.logoUrl,
      position: index + 1,
      active: true
    }))
  });

  // Reviews are seeded empty; settings carry empty Google keys + showReviews.
  for (const setting of SITE_SETTINGS) {
    await prisma.siteSetting.create({
      data: {
        key: setting.key,
        value: (setting.value === null
          ? Prisma.JsonNull
          : setting.value) as unknown as Prisma.InputJsonValue
      }
    });
  }

  await prisma.siteSetting.createMany({
    data: [
      {
        key: "aboutContent",
        value: DEFAULT_ABOUT_CONTENT as unknown as Prisma.InputJsonValue
      },
      {
        key: "clientsContent",
        value: DEFAULT_CLIENTS_CONTENT as unknown as Prisma.InputJsonValue
      }
    ]
  });

  await prisma.pageSeo.createMany({
    data: PAGE_SEO.map((page) => ({
      path: page.path,
      title: page.title,
      description: page.description,
      ogImage: bannerImages.get(page.ogImageKey) ?? null
    }))
  });

  await prisma.auditLog.createMany({
    data: [
      {
        userId: owner.id,
        action: "CREATE",
        entity: "Car",
        entityId: carId("2024-bmw-x3-20d-m-sport"),
        meta: { stockId: "RCB-0001", title: "2024 BMW X3 20d M Sport" },
        ip: "127.0.0.1",
        createdAt: at("2026-09-01")
      },
      {
        userId: owner.id,
        action: "UPDATE_PRICE",
        entity: "Car",
        entityId: carId("2022-mercedes-benz-s-350d"),
        meta: { from: 11500000, to: 11200000, note: "Market review" },
        ip: "127.0.0.1",
        createdAt: at("2026-11-12")
      },
      {
        userId: owner.id,
        action: "UPDATE_STATUS",
        entity: "Car",
        entityId: carId("2024-range-rover-velar-r-dynamic-se"),
        meta: { from: "AVAILABLE", to: "RESERVED", tokenAmount: 250000 },
        ip: "127.0.0.1",
        createdAt: at("2026-11-27")
      },
      {
        userId: owner.id,
        action: "UPDATE_STATUS",
        entity: "Enquiry",
        entityId: null,
        meta: { note: "Marked Vikram Rao enquiry as closed after delivery." },
        ip: "127.0.0.1",
        createdAt: at("2026-12-06")
      },
      {
        userId: owner.id,
        action: "CREATE",
        entity: "Banner",
        entityId: null,
        meta: { placement: "HOME_HERO", title: "The art of arriving." },
        ip: "127.0.0.1",
        createdAt: at("2026-12-01")
      }
    ]
  });

  const counts = {
    cars: await prisma.car.count(),
    featured: await prisma.car.count({ where: { isFeatured: true } }),
    comingSoon: await prisma.car.count({ where: { status: "COMING_SOON" } }),
    images: await prisma.carImage.count(),
    showrooms: await prisma.showroom.count(),
    enquiries: await prisma.enquiry.count(),
    testimonials: await prisma.testimonial.count(),
    faqs: await prisma.faq.count(),
    posts: await prisma.blogPost.count(),
    banners: await prisma.banner.count(),
    founders: await prisma.founder.count(),
    clients: await prisma.client.count(),
    reviews: await prisma.review.count()
  };

  console.log(`
Seed complete.
  Owner:        ${owner.username} (${owner.role})
  Cars:         ${counts.cars} (${counts.featured} featured, ${counts.comingSoon} coming soon)
  Car images:   ${counts.images} placeholder WebP files
  Showrooms:    ${counts.showrooms}
  Enquiries:    ${counts.enquiries}
  Testimonials: ${counts.testimonials} · FAQs: ${counts.faqs} · Posts: ${counts.posts} · Banners: ${counts.banners}
  Founders:     ${counts.founders} · Clients: ${counts.clients} (active, wordmark logos) · Reviews: ${counts.reviews}
`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
